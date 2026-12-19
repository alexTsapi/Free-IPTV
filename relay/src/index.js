// Thea relay — a small, private "post office" for the Thea IPTV app.
//
// It only carries the app's own messages: they are locked (AES-GCM) by the app or the phone page before they
// leave the device, so the relay sees scrambled text only. Each QR code / pairing has its own random channel
// ("topic"). Messages are kept 12 hours, then they are gone.
//
//   POST /<topic>                         publish one message (text, max 2 MB, must be in the app's format)
//   GET  /<topic>/json?poll=1&since=…     messages since a time (unix seconds, 12h …), a message id or "all", one JSON per line
//   GET  /<topic>/ws?since=…              live: a WebSocket that gets every new message (sleeps while idle = free)
//
// Abuse protection: only the app's topic names and message format are accepted, and web pages may only
// publish from the app's own phone pages (alextsapi.github.io). Other websites get 403.

const TOPIC_RE = /^fiptv[a-z]{0,2}_[A-Za-z0-9_-]{8,64}$/;
const MSG_RE = /^(fv1\.[zp]\.[A-Za-z0-9_-]+|fvc\.[A-Za-z0-9_-]+\.\d{1,4}\.\d{1,4}\.[A-Za-z0-9_.-]*)$/;
const MAX_BODY = 2 * 1024 * 1024;  // a backup with big playlists can be a few hundred KB
const KEEP_S = 12 * 3600;         // messages live 12 hours (a transfer code can be typed in later)
const KEEP_N = 200;               // and at most 200 per channel
const PER_MIN = 600;              // publishes per channel per minute (the phone remote sends many small ones)
const PAGES = ['https://alextsapi.github.io'];

function originOk(req) {
  const o = req.headers.get('Origin');
  if (!o || o === 'null') return true;                       // the Android / PC app, curl, Tizen / LG file pages
  if (!/^https?:\/\//i.test(o)) return true;                 // file://, app:// … (TV apps)
  if (PAGES.indexOf(o) >= 0) return true;
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o); // local tests
}
function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': o && originOk(req) ? o : '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function answer(req, code, body, type) {
  return new Response(body, { status: code, headers: Object.assign({ 'Content-Type': type || 'application/json', 'Cache-Control': 'no-store' }, cors(req)) });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    const parts = url.pathname.split('/').filter(Boolean);
    if (!parts.length) return answer(req, 200, 'Thea relay – nothing to see here.', 'text/plain; charset=utf-8');
    if (!originOk(req)) return answer(req, 403, '{"error":"not allowed from this website"}');
    const topic = parts[0], what = parts[1] || '';
    if (!TOPIC_RE.test(topic) || parts.length > 2) return answer(req, 404, '{"error":"not found"}');
    const isPub = (req.method === 'POST' || req.method === 'PUT') && !what;
    const isPoll = req.method === 'GET' && what === 'json';
    const isWs = req.method === 'GET' && what === 'ws';
    if (!isPub && !isPoll && !isWs) return answer(req, 404, '{"error":"not found"}');
    if (isWs && req.headers.get('Upgrade') !== 'websocket') return answer(req, 426, '{"error":"websocket only"}');
    if (isPub) {
      const len = +(req.headers.get('Content-Length') || 0);
      if (len > MAX_BODY) return answer(req, 413, '{"error":"too big"}');
    }
    const stub = env.TOPIC.get(env.TOPIC.idFromName(topic));
    const res = await stub.fetch(req);
    if (isWs) return res;                                     // the 101 switch carries no CORS
    return answer(req, res.status, await res.text());
  },
};

export class Topic {
  constructor(ctx) {
    this.ctx = ctx;
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS m (id TEXT PRIMARY KEY, t INTEGER, msg TEXT)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS mt ON m (t)');
    this.pubs = [];
    try { ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); } catch (e) { /* older runtime */ }
  }

  list(since) {
    const now = Math.floor(Date.now() / 1000);
    this.sql.exec('DELETE FROM m WHERE t < ?', now - KEEP_S);
    if (since === 'all' || since === '' || since == null) return this.sql.exec('SELECT id, t, msg FROM m ORDER BY rowid').toArray();
    if (/^\d{9,}$/.test(since)) return this.sql.exec('SELECT id, t, msg FROM m WHERE t >= ? ORDER BY rowid', +since).toArray();   // unix time
    const d = /^(\d+)([smhd])$/.exec(since);                                                                                      // 10m, 12h …
    if (d) return this.sql.exec('SELECT id, t, msg FROM m WHERE t >= ? ORDER BY rowid', now - d[1] * { s: 1, m: 60, h: 3600, d: 86400 }[d[2]]).toArray();
    const at = this.sql.exec('SELECT rowid AS r FROM m WHERE id = ?', since).toArray();                                         // after a message id
    return at.length ? this.sql.exec('SELECT id, t, msg FROM m WHERE rowid > ? ORDER BY rowid', at[0].r).toArray() : [];
  }
  static line(topic, r) {
    return JSON.stringify({ id: r.id, time: r.t, expires: r.t + KEEP_S, event: 'message', topic: topic, message: r.msg });
  }

  async fetch(req) {
    const url = new URL(req.url);
    const topic = url.pathname.split('/').filter(Boolean)[0];
    const what = url.pathname.split('/').filter(Boolean)[1] || '';
    const since = url.searchParams.get('since');

    if (what === 'ws') {
      const pair = new WebSocketPair();
      this.ctx.acceptWebSocket(pair[1]);                      // hibernation: no cost while nothing happens
      pair[1].serializeAttachment({ topic: topic });
      pair[1].send(JSON.stringify({ event: 'open', topic: topic, time: Math.floor(Date.now() / 1000) }));
      if (since != null) for (const r of this.list(since)) pair[1].send(Topic.line(topic, r));
      return new Response(null, { status: 101, webSocket: pair[0] });
    }

    if (what === 'json') {
      return new Response(this.list(since).map((r) => Topic.line(topic, r)).join('\n') + '\n', { status: 200 });
    }

    // publish
    const now = Date.now();
    this.pubs = this.pubs.filter((t) => now - t < 60000);
    if (this.pubs.length >= PER_MIN) return new Response('{"error":"too many messages, wait a minute"}', { status: 429 });
    const body = (await req.text()).trim();
    if (body.length > MAX_BODY) return new Response('{"error":"too big"}', { status: 413 });
    if (!MSG_RE.test(body)) return new Response('{"error":"only messages of the Thea app"}', { status: 400 });
    this.pubs.push(now);
    const id = randomId(), t = Math.floor(now / 1000);
    this.list(t);                                             // also clears old ones
    this.sql.exec('INSERT INTO m (id, t, msg) VALUES (?, ?, ?)', id, t, body);
    const n = this.sql.exec('SELECT COUNT(*) AS n FROM m').one().n;
    if (n > KEEP_N) this.sql.exec('DELETE FROM m WHERE rowid IN (SELECT rowid FROM m ORDER BY t, rowid LIMIT ?)', n - KEEP_N);
    const out = Topic.line(topic, { id: id, t: t, msg: body });
    for (const ws of this.ctx.getWebSockets()) { try { ws.send(out); } catch (e) { /* gone */ } }
    return new Response(out, { status: 200 });
  }

  webSocketMessage(ws, data) { if (data === 'ping') { try { ws.send('pong'); } catch (e) { /* */ } } }
  webSocketClose(ws, code) { try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch (e) { /* */ } }
  webSocketError() { }
}

function randomId() {
  const a = new Uint8Array(9); crypto.getRandomValues(a);
  return btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
