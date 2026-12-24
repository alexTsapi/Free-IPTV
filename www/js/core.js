/* Free IPTV Player – core: networking, M3U / Xtream parsing, merge, storage.
   Plain ES2015 + Promises (no async/await) so it runs on older Samsung / LG TVs. */
var Core = (function () {
  'use strict';
  var NO_GROUP = 'Uncategorized';
  var tr = function () { return window.T ? T.apply(null, arguments) : arguments[0]; };

  // ───────────────────────── networking ─────────────────────────
  function friendly(status, url) {
    if (status === 0) return tr('Cannot connect to the server (no internet, wrong address, or the request was blocked).');
    if (status === 401 || status === 403)
      return tr('Access denied (HTTP {0}).\nWrong username/password, expired subscription, too many devices, or the provider blocks this IP.', status);
    if (status === 404) return tr('Not found (HTTP 404) – check the server address / link.');
    if (status >= 500 || status === 512 || status === 884) return tr('Server error (HTTP {0}) – provider problem, try again later.', status);
    return tr('HTTP error {0}', status);
  }

  function httpGet(url, progress, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.timeout = timeoutMs || 90000;
      x.onprogress = function (e) {
        if (progress && e.loaded) progress(tr('Downloading… {0} MB', (e.loaded / 1048576).toFixed(1)));
      };
      x.onload = function () {
        if (x.status >= 200 && x.status < 300 || (x.status === 0 && x.responseText)) {
          if (!x.responseText || !x.responseText.trim()) reject(new Error(tr('The server returned an empty response (account expired or blocked?).')));
          else resolve(x.responseText);
        } else reject(new Error(friendly(x.status, url)));
      };
      x.onerror = function () { reject(new Error(friendly(0, url))); };
      x.ontimeout = function () { reject(new Error(tr('The server did not answer in time (timeout).'))); };
      x.send();
    });
  }

  function httpJson(url, progress) {
    return httpGet(url, progress).then(function (t) {
      try { return JSON.parse(t); } catch (e) { throw new Error(tr('The server did not return valid data:') + '\n' + t.slice(0, 200)); }
    });
  }

  function asList(x) {
    if (Array.isArray(x)) return x;
    if (x && typeof x === 'object') return Object.keys(x).map(function (k) { return x[k]; });
    return [];
  }

  // ───────────────────────── model ─────────────────────────
  function newGroup(name, section, custom, orig) {
    return { name: name, orig_name: orig || (section + ':' + name), section: section || 'live',
      hidden: false, locked: false, custom: !!custom, channels: [] };
  }

  // what filters / sorting / "NEW" need from an Xtream movie or series (kept small)
  function xtExtra(s, extra) {
    var added = parseInt(s.added || s.last_modified, 10);
    if (added > 0) extra.added = added;
    var r = parseFloat(s.rating);
    if (r > 0) extra.rating = Math.round(r * 10) / 10;
    var y = String(s.year || s.releaseDate || s.release_date || '').match(/(19|20)\d\d/) || String(s.name || '').match(/\((19|20)\d\d\)/);
    if (y) extra.year = parseInt(y[0].replace(/\D/g, ''), 10);
    if (s.genre) extra.genre = String(s.genre).slice(0, 80);
    return extra;
  }

  function newChannel(name, url, key, logo, extra) {
    var c = { name: name, orig_name: name, key: key, url: url, logo: logo || '', tvg_id: '', tvg_name: '',
      opts: [], hidden: false, stream_id: null, series_id: null };
    if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) c[k] = extra[k];
    return c;
  }

  function urlSection(url) {
    var p = url.toLowerCase().split('?')[0];
    if (p.indexOf('/movie/') >= 0) return 'movie';
    if (p.indexOf('/series/') >= 0) return 'series';
    return 'live';
  }

  // ───────────────────────── M3U ─────────────────────────
  var ATTR_RE = /([A-Za-z0-9_-]+)="([^"]*)"/g;

  function splitExtinf(line) {
    var q = false;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      if (ch === '"') q = !q;
      else if (ch === ',' && !q) return [line.slice(0, i), line.slice(i + 1).trim()];
    }
    return [line, ''];
  }

  // M3U → groups. parseM3UAsync works in slices (a few thousand lines at a time) so the screen never freezes,
  // e.g. while the playlist is refreshed in the background. The guide address (url-tvg / x-tvg-url) is kept in groups.tvgUrl.
  function m3uParser() {
    var groups = [], byKey = {}, seen = {};
    var info = null, extgrp = null, opts = [];
    var line1 = function (raw) {
      var line = raw.replace(/^﻿/, '').trim();
      if (!line) return;
      var up = line.slice(0, 11).toUpperCase();
      if (up.indexOf('#EXTM3U') === 0) {
        var hm = /(?:url-tvg|x-tvg-url|tvg-url)="([^"]+)"/i.exec(line);
        if (hm && !groups.tvgUrl) groups.tvgUrl = hm[1].split(',')[0].trim();
      } else if (up.indexOf('#EXTINF') === 0) {
        var parts = splitExtinf(line), attrs = {}, m;
        ATTR_RE.lastIndex = 0;
        while ((m = ATTR_RE.exec(parts[0]))) attrs[m[1].toLowerCase()] = m[2];
        info = { name: parts[1] || attrs['tvg-name'] || 'No name', logo: attrs['tvg-logo'] || '',
          tvg_id: attrs['tvg-id'] || '', tvg_name: attrs['tvg-name'] || '', group: (attrs['group-title'] || '').trim() };
        extgrp = null; opts = [];
      } else if (up.indexOf('#EXTGRP:') === 0) {
        extgrp = line.slice(8).trim();
      } else if (up.indexOf('#EXTVLCOPT:') === 0) {
        opts.push(line.slice(11).trim());
      } else if (line.charAt(0) === '#') {
        return;
      } else {
        if (!info) info = { name: line.replace(/\/$/, '').split('/').pop() || line, logo: '', tvg_id: '', tvg_name: '', group: '' };
        var section = urlSection(line);
        var gname = info.group || extgrp || NO_GROUP;
        var gkey = section + ':' + gname;
        if (!byKey[gkey]) { byKey[gkey] = newGroup(gname, section); groups.push(byKey[gkey]); }
        var sk = gkey + '\x1f' + info.name;
        var n = seen[sk] || 0; seen[sk] = n + 1;
        byKey[gkey].channels.push(newChannel(info.name, line, sk + '\x1f' + n, info.logo,
          { tvg_id: info.tvg_id, tvg_name: info.tvg_name, opts: opts.slice() }));
        info = null; extgrp = null; opts = [];
      }
    };
    return { line: line1, groups: groups };
  }
  function parseM3U(text) {
    var p = m3uParser(), lines = text.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) p.line(lines[i]);
    return p.groups;
  }
  function parseM3UAsync(text) {
    return new Promise(function (res, rej) {
      var p = m3uParser(), lines = text.split(/\r?\n/), i = 0;
      text = null;
      var step = function () {
        try {
          var end = Math.min(lines.length, i + 4000);
          for (; i < end; i++) p.line(lines[i]);
          if (i < lines.length) setTimeout(step, 0); else res(p.groups);
        } catch (e) { rej(e); }
      };
      step();
    });
  }

  function checkM3U(text) {
    var head = text.replace(/^﻿/, '').trim().slice(0, 5000).toUpperCase();
    if (head.indexOf('#EXTM3U') !== 0 && head.indexOf('#EXTINF') < 0)
      throw new Error(tr('This is not an M3U playlist. The server answered:') + '\n\n' + (text.trim().slice(0, 200) || '(empty)'));
    return text;
  }

  function exportM3U(groups) {
    var q = function (s) { return String(s).replace(/"/g, "'"); };
    var out = ['#EXTM3U'];
    groups.forEach(function (g) {
      if (g.hidden) return;
      g.channels.forEach(function (c) {
        if (c.hidden || !c.url) return;
        var a = [];
        if (c.tvg_id) a.push('tvg-id="' + q(c.tvg_id) + '"');
        if (c.tvg_name) a.push('tvg-name="' + q(c.tvg_name) + '"');
        if (c.logo) a.push('tvg-logo="' + q(c.logo) + '"');
        a.push('group-title="' + q(g.name) + '"');
        out.push('#EXTINF:-1 ' + a.join(' ') + ',' + c.name);
        (c.opts || []).forEach(function (o) { out.push('#EXTVLCOPT:' + o); });
        out.push(c.url);
      });
    });
    return out.join('\n') + '\n';
  }

  // ───────────────────────── Xtream ─────────────────────────
  function parseXtreamUrl(url) {
    var m = /^(https?:\/\/[^\/?#]+)\/(?:get|player_api)\.php\?(.*)$/i.exec(url.trim());
    if (!m) return null;
    var q = {};
    m[2].split('&').forEach(function (kv) {
      var p = kv.split('=');
      try { q[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); } catch (e) { /* ignore */ }
    });
    if (!q.username || !q.password) return null;
    return { type: 'xtream', server: m[1], user: q.username, pass: q.password };
  }

  function xtBase(src) {
    return { base: src.server.replace(/\/+$/, ''), u: encodeURIComponent(src.user), p: encodeURIComponent(src.pass) };
  }
  function xtApi(src) { var b = xtBase(src); return b.base + '/player_api.php?username=' + b.u + '&password=' + b.p; }
  function xtM3U(src) { var b = xtBase(src); return b.base + '/get.php?username=' + b.u + '&password=' + b.p + '&type=m3u_plus&output=ts'; }

  function xtreamLoad(src, progress) {
    var b = xtBase(src), api = xtApi(src), msg = '', acc = null;
    progress(tr('Logging in…'));
    return httpJson(api).then(function (info) {
      var ui = info && info.user_info;
      if (!ui || String(ui.auth) === '0') { var e = new Error(tr('Login failed – wrong username / password, or the account is not active.')); e.auth = true; throw e; }
      var exp = ui.exp_date, expTxt = (exp && /^\d+$/.test(String(exp))) ? new Date(parseInt(exp, 10) * 1000).toISOString().slice(0, 10) : tr('never');
      if (String(ui.status || '').toLowerCase() !== 'active') { var e2 = new Error(tr('Account status: {0} (expires: {1}).', ui.status, expTxt)); e2.auth = true; throw e2; }
      msg = tr('Account {0} · expires {1} · max connections {2}', ui.status, expTxt, ui.max_connections || '?');
      acc = accountOf(ui);
      var plan = [['live', 'get_live_categories', 'get_live_streams', 'Live TV'],
        ['movie', 'get_vod_categories', 'get_vod_streams', 'Movies'],
        ['series', 'get_series_categories', 'get_series', 'Series']];
      var groups = [];
      return plan.reduce(function (p, step) {
        return p.then(function () {
          var section = step[0], label = step[3], cats;
          progress(tr('Loading {0} categories…', tr(label)));
          return httpJson(api + '&action=' + step[1]).then(function (c) {
            cats = asList(c);
            if (section !== 'live' && cats.length) {
              // Movies / series: only the categories now. The titles of a category are downloaded when it is
              // opened (like IBO Player) – a full VOD list can be 100k+ titles and does not fit in a TV stick's memory.
              cats.forEach(function (c) {
                if (!c || typeof c !== 'object') return;
                var g = newGroup(String(c.category_name || NO_GROUP).trim(), section);
                g.lazy = true; g.cat_id = String(c.category_id);
                groups.push(g);
              });
              return null;
            }
            progress(tr('Loading {0}…', tr(label)));
            return httpJson(api + '&action=' + step[2], function (t) { progress(tr(label) + ': ' + t); });
          }).then(function (streams) {
            if (streams === null) return;
            streams = asList(streams);
            var byId = {}, secGroups = [], seen = {};
            cats.forEach(function (c) {
              if (!c || typeof c !== 'object') return;
              var g = newGroup(String(c.category_name || NO_GROUP).trim(), section);
              byId[String(c.category_id)] = g; secGroups.push(g);
            });
            streams.forEach(function (s) {
              if (!s || typeof s !== 'object') return;
              var g = byId[String(s.category_id)];
              if (!g) {
                g = byId.__none__;
                if (!g) { g = byId.__none__ = newGroup(NO_GROUP, section); secGroups.push(g); }
              }
              var name = String(s.name || 'No name').trim();
              var sk = g.orig_name + '\x1f' + name, n = seen[sk] || 0; seen[sk] = n + 1;
              var key = sk + '\x1f' + n;
              if (section === 'live') {
                g.channels.push(newChannel(name, b.base + '/live/' + b.u + '/' + b.p + '/' + s.stream_id + '.ts', key,
                  s.stream_icon || '', { tvg_id: s.epg_channel_id || '', tvg_name: name, stream_id: s.stream_id,
                    archive: String(s.tv_archive) === '1' ? (parseInt(s.tv_archive_duration, 10) || 1) : 0 }));
              } else if (section === 'movie') {
                g.channels.push(newChannel(name, b.base + '/movie/' + b.u + '/' + b.p + '/' + s.stream_id + '.' + (s.container_extension || 'mp4'),
                  key, s.stream_icon || '', xtExtra(s, { stream_id: s.stream_id })));
              } else {
                g.channels.push(newChannel(name, '', key, s.cover || '', xtExtra(s, { series_id: s.series_id })));
              }
            });
            secGroups.forEach(function (g) { if (g.channels.length) groups.push(g); });
          }).catch(function (err) {
            if (section === 'live') throw err; // movies / series are optional
          });
        });
      }, Promise.resolve()).then(function () { return { groups: groups, msg: msg, account: true, acc: acc }; });
    });
  }

  // titles of ONE movie / series category (on demand)
  function xtCategory(src, g) {
    var b = xtBase(src), act = g.section === 'movie' ? 'get_vod_streams' : 'get_series';
    return httpJson(xtApi(src) + '&action=' + act + '&category_id=' + encodeURIComponent(g.cat_id)).then(function (list) {
      var seen = {}, out = [];
      asList(list).forEach(function (s) {
        if (!s || typeof s !== 'object') return;
        if (s.category_id != null && String(s.category_id) !== g.cat_id) return;   // some panels ignore category_id
        var name = String(s.name || 'No name').trim();
        var sk = g.orig_name + '\x1f' + name, n = seen[sk] || 0; seen[sk] = n + 1;
        var key = sk + '\x1f' + n;
        if (g.section === 'movie') out.push(newChannel(name, b.base + '/movie/' + b.u + '/' + b.p + '/' + s.stream_id + '.' + (s.container_extension || 'mp4'),
          key, s.stream_icon || '', xtExtra(s, { stream_id: s.stream_id })));
        else out.push(newChannel(name, '', key, s.cover || '', xtExtra(s, { series_id: s.series_id })));
      });
      return out;
    });
  }

  /** 🔍 the whole movie / series list in ONE request (for searching), sorted into the given categories
      – same keys as xtCategory, so favorites / «continue watching» match */
  function xtSectionAll(src, section, groups) {
    var b = xtBase(src), act = section === 'movie' ? 'get_vod_streams' : 'get_series';
    return httpJson(xtApi(src) + '&action=' + act).then(function (list) {
      var by = {};
      groups.forEach(function (g) { by[String(g.cat_id)] = { g: g, seen: {}, out: [] }; });
      asList(list).forEach(function (s) {
        if (!s || typeof s !== 'object') return;
        var e = by[String(s.category_id)];
        if (!e) return;
        var g = e.g, name = String(s.name || 'No name').trim();
        var sk = g.orig_name + '\x1f' + name, n = e.seen[sk] || 0; e.seen[sk] = n + 1;
        var key = sk + '\x1f' + n;
        if (section === 'movie') e.out.push(newChannel(name, b.base + '/movie/' + b.u + '/' + b.p + '/' + s.stream_id + '.' + (s.container_extension || 'mp4'),
          key, s.stream_icon || '', xtExtra(s, { stream_id: s.stream_id })));
        else e.out.push(newChannel(name, '', key, s.cover || '', xtExtra(s, { series_id: s.series_id })));
      });
      return groups.map(function (g) { return { g: g, list: by[String(g.cat_id)].out }; });
    });
  }

  // subscription info (Xtream user_info): exp = expiry in unix seconds, or null = no expiry
  function accountOf(ui) {
    var exp = ui.exp_date;
    return { status: String(ui.status || ''), exp: (exp && /^\d+$/.test(String(exp))) ? parseInt(exp, 10) : null,
      max: ui.max_connections != null ? String(ui.max_connections) : '', active: ui.active_cons != null ? parseInt(ui.active_cons, 10) || 0 : null,
      checked: Math.floor(Date.now() / 1000) };
  }
  // small request: only the account info (works also for get.php M3U links of Xtream panels)
  function xtAccount(src, timeoutMs) {
    var x = src && src.type === 'xtream' ? src : (src && src.location ? parseXtreamUrl(src.location) : null);
    if (!x) return Promise.reject(new Error('not xtream'));
    return (timeoutMs ? httpGet(xtApi(x), null, timeoutMs).then(function (t) { return JSON.parse(t); }) : httpJson(xtApi(x))).then(function (info) {
      var ui = info && info.user_info;
      if (!ui || String(ui.auth) === '0') throw new Error('no user_info');
      return accountOf(ui);
    });
  }

  function xtVodInfo(src, id) {
    return httpJson(xtApi(src) + '&action=get_vod_info&vod_id=' + id).then(function (d) { return (d && d.info) || {}; });
  }

  function xtSeriesInfo(src, id) {
    var b = xtBase(src);
    return httpJson(xtApi(src) + '&action=get_series_info&series_id=' + id).then(function (d) {
      var eps = d && d.episodes, seasons = [];
      if (Array.isArray(eps)) eps.forEach(function (l, i) { seasons.push([String(i + 1), l]); });
      else if (eps && typeof eps === 'object') {
        Object.keys(eps).sort(function (a, c) { return (parseInt(a, 10) || 0) - (parseInt(c, 10) || 0); })
          .forEach(function (k) { seasons.push([k, eps[k]]); });
      }
      var out = [];
      seasons.forEach(function (s) {
        var items = [];
        asList(s[1]).forEach(function (e) {
          if (!e || typeof e !== 'object') return;
          var num = e.episode_num != null ? e.episode_num : '?';
          items.push({ label: 'E' + num + ' · ' + (e.title || ('Episode ' + num)), id: String(e.id), num: parseInt(num, 10) || 0,
            added: parseInt(e.added, 10) || 0, img: (e.info && (e.info.movie_image || e.info.cover_big)) || '',
            url: b.base + '/series/' + b.u + '/' + b.p + '/' + e.id + '.' + (e.container_extension || 'mp4') });
        });
        if (items.length) out.push({ season: s[0], episodes: items });
      });
      return { info: (d && d.info) || {}, seasons: out };
    });
  }

  // ───── Podnapisi.net: free subtitles, no key, no account ─────
  // search: /subtitles/search/old?sXML=1 (XML), download: /subtitles/<pid>/download (zip with the .srt)
  var PN_BASE = 'https://www.podnapisi.net/subtitles/';
  function pnSearchLang(q, lang) {
    var p = ['sXML=1', 'sL=' + encodeURIComponent(lang), 'sK=' + encodeURIComponent(q.query)];
    if (q.year && !q.season) p.push('sY=' + q.year);
    if (q.season) { p.push('sTS=' + q.season); p.push('sTE=' + q.episode); }
    return new Promise(function (res, rej) {
      var r = new XMLHttpRequest();
      r.open('GET', PN_BASE + 'search/old?' + p.join('&'), true);
      r.timeout = 25000;
      r.onload = function () {
        if (r.status !== 200) { rej(new Error('HTTP ' + r.status)); return; }
        var doc = r.responseXML || new DOMParser().parseFromString(r.responseText, 'text/xml');
        var tx = function (el, n) { var x = el.getElementsByTagName(n)[0]; return x ? (x.textContent || '').trim() : ''; };
        res([].slice.call(doc.getElementsByTagName('subtitle')).map(function (s) {
          return { pid: tx(s, 'pid'), lang: tx(s, 'language') || lang, release: tx(s, 'release').split(/\s+/)[0] || tx(s, 'title'),
            title: tx(s, 'title'), dl: parseInt(tx(s, 'downloads'), 10) || 0, hi: tx(s, 'flags').indexOf('n') >= 0 };
        }).filter(function (x) { return x.pid; }));
      };
      r.onerror = r.ontimeout = function () { rej(new Error(tr('No connection'))); };
      r.send();
    });
  }
  function pnSearch(q, langs) {
    var out = [], errs = 0;
    return langs.reduce(function (p, l) {
      return p.then(function () { return pnSearchLang(q, l).then(function (r) { out = out.concat(r); }, function (e) { errs++; if (errs === langs.length) throw e; }); });
    }, Promise.resolve()).then(function () {
      var seen = {};
      return out.filter(function (x) { if (seen[x.pid]) return false; seen[x.pid] = 1; return true; });
    });
  }
  function pnDownloadUrl(pid) { return PN_BASE + pid + '/download'; }

  // SRT → WebVTT (for the browser player on Samsung / LG / web)
  function srtToVtt(t) {
    return 'WEBVTT\n\n' + String(t || '').replace(/\r/g, '').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g, '$1.$2').replace(/^\d+\n(?=\d\d:)/gm, '');
  }

  function b64utf8(s) {
    try { return decodeURIComponent(escape(atob(s))); } catch (e) { return s; }
  }

  // 🕒 4.5 · TV guide time shift (seconds) of the active playlist – set by the app
  var epgShiftFn = function () { return 0; };
  function epgShift() { try { return +epgShiftFn() || 0; } catch (e) { return 0; } }
  function hhmm(t) { var d = new Date(t * 1000); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  // now / next for the channel list: [{s:'21:00', e:'22:00', t:'title', end: unixSec}]
  function xtNowNext(src, id) {
    return httpJson(xtApi(src) + '&action=get_short_epg&stream_id=' + id + '&limit=2').then(function (d) {
      var sh = epgShift();
      return asList(d && d.epg_listings).slice(0, 2).map(function (e) {
        var end = parseInt(e.stop_timestamp || e.end_timestamp, 10), st = parseInt(e.start_timestamp, 10);
        if (sh && st > 0 && end > 0) return { s: hhmm(st + sh), e: hhmm(end + sh), t: b64utf8(e.title || ''), end: end + sh };
        return { s: String(e.start || '').slice(11, 16), e: String(e.end || e.stop || '').slice(11, 16), t: b64utf8(e.title || ''),
          end: isNaN(end) ? 0 : end };
      });
    });
  }

  // 📅 TV guide: the next programmes of one channel, with exact times
  function xtGuide(src, id, limit) {
    return httpJson(xtApi(src) + '&action=get_short_epg&stream_id=' + id + '&limit=' + (limit || 24)).then(function (d) {
      return asList(d && d.epg_listings).map(function (e) {
        var st = parseInt(e.start_timestamp, 10), en = parseInt(e.stop_timestamp || e.end_timestamp, 10);
        if (!(st > 0)) st = Math.floor(new Date(String(e.start || '').replace(' ', 'T')).getTime() / 1000);
        if (!(en > 0)) en = Math.floor(new Date(String(e.end || e.stop || '').replace(' ', 'T')).getTime() / 1000);
        var sh = epgShift();
        return { st: st + sh, en: en + sh, start: String(e.start || ''), t: b64utf8(e.title || ''), d: b64utf8(e.description || ''),
          arch: String(e.has_archive) === '1' || e.has_archive === true, sh: sh };
      }).filter(function (p) { return p.st > 0 && p.en > p.st; }).sort(function (a, b) { return a.st - b.st; });
    });
  }

  // the whole TV guide the server has for one channel (usually several days ahead) – for ⚽ my teams
  function xtGuideAll(src, id) {
    return httpJson(xtApi(src) + '&action=get_simple_data_table&stream_id=' + id).then(function (d) {
      var now = Date.now() / 1000;
      return asList(d && d.epg_listings).map(function (e) {
        var st = parseInt(e.start_timestamp, 10), en = parseInt(e.stop_timestamp || e.end_timestamp, 10);
        if (!(st > 0)) st = Math.floor(new Date(String(e.start || '').replace(' ', 'T')).getTime() / 1000);
        if (!(en > 0)) en = Math.floor(new Date(String(e.end || e.stop || '').replace(' ', 'T')).getTime() / 1000);
        var sh = epgShift();
        return { st: st + sh, en: en + sh, start: String(e.start || ''), t: b64utf8(e.title || ''), d: b64utf8(e.description || ''), arch: false, sh: sh };
      }).filter(function (p) { return p.st > 0 && p.en > p.st && p.en > now; }).sort(function (a, b) { return a.st - b.st; });
    });
  }

  // catch-up: programmes of the last days of a channel (only those the server keeps)
  function xtArchive(src, id) {
    return httpJson(xtApi(src) + '&action=get_simple_data_table&stream_id=' + id).then(function (d) {
      var now = Date.now() / 1000;
      return asList(d && d.epg_listings).map(function (e) {
        var st = parseInt(e.start_timestamp, 10), en = parseInt(e.stop_timestamp || e.end_timestamp, 10);
        var sh = epgShift();
        return { start: String(e.start || ''), st: st + sh, en: en + sh, title: b64utf8(e.title || ''), sh: sh,
          has: String(e.has_archive) === '1' || e.has_archive === true };
      }).filter(function (p) { return p.has && p.en && p.en < now && p.start.length >= 16; })
        .sort(function (a, b) { return b.st - a.st; });
    });
  }
  // timeshift link: /timeshift/USER/PASS/MINUTES/YYYY-MM-DD:HH-MM/STREAM.ts (server time)
  function xtCatchupUrl(src, id, p) {
    var b = xtBase(src), mins = Math.max(1, Math.ceil((p.en - p.st) / 60));        // (shift cancels out in the length)
    var t = p.start.slice(0, 10) + ':' + p.start.slice(11, 13) + '-' + p.start.slice(14, 16);
    return b.base + '/timeshift/' + b.u + '/' + b.p + '/' + mins + '/' + t + '/' + id + '.ts';
  }

  function xtShortEpg(src, id) {
    return httpJson(xtApi(src) + '&action=get_short_epg&stream_id=' + id + '&limit=3').then(function (d) {
      return asList(d && d.epg_listings).map(function (e) {
        return String(e.start || '').slice(11, 16) + '–' + String(e.end || '').slice(11, 16) + '  ' + b64utf8(e.title || '');
      });
    });
  }

  function loadSource(src, progress, fileText) {
    if (src.type === 'm3ufile') {                       // 📁 5.6 · a playlist from a file: the text is kept on the device
      progress(tr('Reading the playlist…'));
      var tp = fileText != null ? Promise.resolve(fileText) : store.get('m3uf_' + src.fid);
      return tp.then(function (t) {
        if (!t) throw new Error(tr('The file of this playlist is not on this device – choose the file again.'));
        return parseM3UAsync(checkM3U(t)).then(function (g) { return { groups: g, msg: tr('Playlist loaded'), tvg: g.tvgUrl || '' }; });
      });
    }
    if (src.type === 'xtream') {
      return xtreamLoad(src, progress).catch(function (apiErr) {
        if (apiErr.auth) throw apiErr;
        progress(tr('Xtream API failed, trying the M3U link…'));
        return httpGet(xtM3U(src), progress, 180000).then(function (t) {
          return parseM3UAsync(checkM3U(t)).then(function (g) { return { groups: g, msg: tr('Loaded via M3U link') }; });
        }).catch(function (m3uErr) {
          throw new Error('Xtream API: ' + apiErr.message + '\n\nM3U link: ' + m3uErr.message);
        });
      });
    }
    progress(tr('Loading playlist…'));
    return httpGet(src.location, progress, 180000).then(function (t) {
      progress(tr('Reading the playlist…'));
      return parseM3UAsync(checkM3U(t)).then(function (g) { return { groups: g, msg: tr('Playlist loaded'), tvg: g.tvgUrl || '' }; });
    });
  }

  function mergeLibrary(old, fresh) {
    var newAll = {}, used = {}, result = [], byOrig = {}, added = 0, lazyNew = {}, lazyUsed = {};
    // 📜 4.3 · what changed: per section, channels / films added and gone, categories added and gone
    var z = function () { return { live: 0, movie: 0, series: 0 }; };
    var diff = { add: z(), del: z(), catAdd: z(), catDel: z(), addNames: [], delNames: [],
      secAdd: { live: [], movie: [], series: [] }, secDel: { live: [], movie: [], series: [] },   // 5.4 · names per section
      catAddNames: [], catDelNames: [] };
    var oldLazy = {};
    old.forEach(function (og) { if (og.lazy) oldLazy[og.orig_name] = 1; });
    fresh.forEach(function (g) { if (g.lazy) lazyNew[g.orig_name] = g; });
    fresh.forEach(function (g) { g.channels.forEach(function (c) { newAll[c.key] = c; }); });
    old.forEach(function (og) {
      var ln = lazyNew[og.orig_name];
      if (ln && !lazyUsed[og.orig_name]) {
        lazyUsed[og.orig_name] = 1;
        og.lazy = true; og.cat_id = ln.cat_id; og.channels = [];
        result.push(og); byOrig[og.orig_name] = og;
        return;
      }
      if (og.lazy) { if (diff.catDel[og.section] != null && !og.custom) { diff.catDel[og.section]++; if (diff.catDelNames.length < 40) diff.catDelNames.push({ s: og.section, n: og.name }); } return; }   // category no longer offered by the provider
      var kept = [];
      og.channels.forEach(function (oc) {
        var nc = newAll[oc.key];
        if (nc && !used[oc.key]) {
          used[oc.key] = 1;
          ['url', 'logo', 'tvg_id', 'tvg_name', 'opts', 'stream_id', 'series_id', 'archive'].forEach(function (k) { oc[k] = nc[k]; });
          kept.push(oc);
        } else if (!nc) {
          if (diff.del[og.section] != null) diff.del[og.section]++;
          if (diff.delNames.length < 15) diff.delNames.push(oc.name);
          if (diff.secDel[og.section] && diff.secDel[og.section].length < 60) diff.secDel[og.section].push(oc.name);
        }
      });
      if (!kept.length && og.channels.length && !og.custom && diff.catDel[og.section] != null) { diff.catDel[og.section]++; if (diff.catDelNames.length < 40) diff.catDelNames.push({ s: og.section, n: og.name }); }
      og.channels = kept;
      if (kept.length || og.custom) { result.push(og); if (!byOrig[og.orig_name]) byOrig[og.orig_name] = og; }
    });
    fresh.forEach(function (ng) {
      if (ng.lazy) {
        if (!lazyUsed[ng.orig_name]) { lazyUsed[ng.orig_name] = 1; result.push(ng); if (!oldLazy[ng.orig_name] && diff.catAdd[ng.section] != null) { diff.catAdd[ng.section]++; if (diff.catAddNames.length < 40) diff.catAddNames.push({ s: ng.section, n: ng.name }); } }
        return;
      }
      ng.channels.forEach(function (nc) {
        if (used[nc.key]) return;
        used[nc.key] = 1;
        var t = byOrig[ng.orig_name];
        if (!t) {
          t = newGroup(ng.name, ng.section, false, ng.orig_name); result.push(t); byOrig[ng.orig_name] = t;
          if (old.length && diff.catAdd[ng.section] != null) { diff.catAdd[ng.section]++; if (diff.catAddNames.length < 40) diff.catAddNames.push({ s: ng.section, n: ng.name }); }
        }
        t.channels.push(nc); added++;
        if (diff.add[ng.section] != null) diff.add[ng.section]++;
        if (diff.addNames.length < 15) diff.addNames.push(nc.name);
        if (diff.secAdd[ng.section] && diff.secAdd[ng.section].length < 60) diff.secAdd[ng.section].push(nc.name);
      });
    });
    return { groups: result, added: added, diff: diff };
  }

  /** 🔄 5.4 · movies / series the provider added (or series that got new episodes) after a moment – from the
      «added» / «last_modified» time of each title, so nothing has to be kept from the last time */
  function xtNewSince(src, section, sinceSec, progress) {
    var act = section === 'movie' ? 'get_vod_streams' : 'get_series';
    return httpJson(xtApi(src) + '&action=' + act, progress).then(function (list) {
      var out = [], n = 0, all = 0;
      asList(list).forEach(function (s) {
        if (!s || typeof s !== 'object') return;
        all++;
        var t = parseInt(section === 'movie' ? s.added : (s.last_modified || s.added), 10) || 0;
        if (t > 1e12) t = Math.floor(t / 1000);
        if (t <= sinceSec || t > Date.now() / 1000 + 86400) return;
        n++;
        out.push({ name: String(s.name || '').trim(), t: t, cat: String(s.category_id || ''), year: s.year || s.releaseDate || '' });
      });
      out.sort(function (a, b) { return b.t - a.t; });
      return { n: n, all: all, items: out.slice(0, 60) };
    });
  }

  function describeSource(src) {
    if (!src) return '';
    var host = function (u) { var m = /^https?:\/\/([^\/:?#]+)/i.exec(u || ''); return m ? m[1] : u; };
    if (src.type === 'm3ufile') return '📁 ' + (src.name || 'M3U');
    return src.type === 'xtream' ? 'Xtream · ' + src.user + ' @ ' + host(src.server) : 'M3U · ' + host(src.location);
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmtMs(ms) {
    var s = Math.max(0, Math.floor((ms || 0) / 1000));
    return s >= 3600 ? Math.floor(s / 3600) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60)
      : Math.floor(s / 60) + ':' + pad(s % 60);
  }

  // ───────────────────────── storage (IndexedDB, localStorage fallback) ─────────────────────────
  var dbp = null;
  function openDb() {
    if (!dbp) dbp = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no indexedDB')); return; }
      var r = indexedDB.open('freeiptv', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    return dbp;
  }
  function req(mode, fn) {
    return openDb().then(function (db) {
      return new Promise(function (res, rej) {
        var r = fn(db.transaction('kv', mode).objectStore('kv'));
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
    });
  }
  var store = {
    get: function (k) {
      return req('readonly', function (s) { return s.get(k); }).catch(function () {
        try { return JSON.parse(localStorage.getItem('fi_' + k)); } catch (e) { return null; }
      });
    },
    set: function (k, v) {
      return req('readwrite', function (s) { return s.put(v, k); }).catch(function () {
        try { localStorage.setItem('fi_' + k, JSON.stringify(v)); } catch (e) { /* full */ }
      });
    },
    del: function (k) {
      return req('readwrite', function (s) { return s['delete'](k); }).catch(function () { localStorage.removeItem('fi_' + k); });
    }
  };

  return { setEpgShift: function (fn) { epgShiftFn = fn; }, httpGet: httpGet, httpJson: httpJson, parseM3U: parseM3U, parseM3UAsync: parseM3UAsync, exportM3U: exportM3U, parseXtreamUrl: parseXtreamUrl,
    xtBase: xtBase, xtCategory: xtCategory, xtSectionAll: xtSectionAll, xtNewSince: xtNewSince, xtAccount: xtAccount, xtVodInfo: xtVodInfo, xtSeriesInfo: xtSeriesInfo, xtShortEpg: xtShortEpg, xtGuide: xtGuide, xtGuideAll: xtGuideAll, xtNowNext: xtNowNext, srtToVtt: srtToVtt, pnSearch: pnSearch, pnDownloadUrl: pnDownloadUrl, xtArchive: xtArchive, xtCatchupUrl: xtCatchupUrl, loadSource: loadSource,
    mergeLibrary: mergeLibrary, newGroup: newGroup, describeSource: describeSource, fmtMs: fmtMs, store: store };
})();
