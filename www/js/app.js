/* Free IPTV Player – user interface, remote-control navigation, playlists, browsing, player */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  };
  var fmt = Core.fmtMs;
  var SECTIONS = { live: ['📺', 'Live TV'], movie: ['🎬', 'Movies'], series: ['📼', 'Series'] };  // names translated with T()
  var ADULT_RE = /(^|[^a-z])(adult|adults|xxx|porn|erotic|for adults|18\s*\+|\+\s*18)([^a-z]|$)/i;
  var CHUNK = /Android|Tizen|Web0S|webOS/i.test(navigator.userAgent) ? 60 : 120, RECENT_LIMIT = 60, SEARCH_LIMIT = 1000;
  var BACK_KEYS = [8, 27, 10009, 461], CH_UP = [33, 427], CH_DOWN = [34, 428];
  var DEFAULT_SETTINGS = { pin: '0000', liveFormat: 'auto', lang: 'auto', player: 'vlc', startup: 'home' };
  var android = Player.mode() === 'native';   // Android app or Python PC app: native player

  var S = {
    meta: null, data: null, loaded: {}, by: {}, unlocked: false, screen: 'home', section: 'live', cur: null, catList: [],
    edit: false, list: [], rendered: 0, selected: null, playing: null, kind: null, posKey: null, vodTitle: '',
    zap: [], full: false, move: null, mpane: 'cats', addType: 'xtream', seasons: [], season: 0, numBuf: '', osdT: 0
  };

  // ───────────────────────── helpers ─────────────────────────
  function isMobile() { return window.innerWidth <= 820; }
  function inArr(k, arr) { return arr.indexOf(k) >= 0; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function now() { var d = new Date(); return d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 5); }
  var toastT;
  function toast(t) {
    var el = $('toast'); el.textContent = t; el.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }
  function emptyData() { return { groups: [], favorites: [], recent: [], positions: {} }; }
  function activeItem() {
    var id = S.meta.active;
    return S.meta.items.filter(function (i) { return i.id === id; })[0] || null;
  }
  function source() { var i = activeItem(); return i ? i.source : null; }
  function settings() { return S.meta.settings; }

  // ───────────────────────── storage ─────────────────────────
  // Two records per playlist: 'pl_<id>' = the (big) channel list, 'st_<id>' = small state.
  // Changing channel / favorites only writes the small one – important for speed on TV boxes.
  // Big playlists (100k+ items) must not be kept in memory at once on TVs / tablets:
  //   'p3_<id>_live' | '_movie' | '_series' = one section each, stored as a compact JSON string,
  //   'st_<id>' = small state (favorites, recent, counts …).
  // Only Live TV is loaded at start; Movies / Series are loaded when opened (and the other one is dropped).
  var SECS = ['live', 'movie', 'series'];
  var saveT, saveAllT, dirtySecs = {};
  function stateOf(d) { return { favorites: d.favorites, recent: d.recent, positions: d.positions, removed: d.removed || null, counts: d.counts || null }; }
  function secKey(id, sec) { return 'p3_' + id + '_' + sec; }
  var CH_DEF = { logo: '', tvg_id: '', tvg_name: '', hidden: false, stream_id: null, series_id: null };
  function packSection(sec) {
    var out = [];
    S.data.groups.forEach(function (g) {
      if (g.section !== sec) return;
      var pg = {}, k;
      for (k in g) if (g.hasOwnProperty(k) && k !== 'channels') pg[k] = g[k];
      pg.channels = g.channels.map(function (c) {
        var o = {}, v;
        for (var key in c) {
          if (!c.hasOwnProperty(key)) continue;
          v = c[key];
          if (CH_DEF.hasOwnProperty(key) && v === CH_DEF[key]) continue;
          if ((key === 'orig_name' || key === 'tvg_name') && v === c.name) continue;
          if (key === 'opts' && (!v || !v.length)) continue;
          o[key] = v;
        }
        return o;
      });
      out.push(pg);
    });
    return JSON.stringify(out);
  }
  function unpackSection(str) {
    var arr = typeof str === 'string' ? JSON.parse(str) : (str || []);
    arr.forEach(function (g) {
      g.channels.forEach(function (c) {
        for (var k in CH_DEF) if (!c.hasOwnProperty(k)) c[k] = CH_DEF[k];
        if (c.orig_name == null) c.orig_name = c.name;
        if (!c.opts) c.opts = [];
      });
      if (g.locked == null) g.locked = false;
    });
    return arr;
  }
  function countSection(sec) {
    var n = 0;
    S.data.groups.forEach(function (g) { if (g.section === sec && !g.hidden) g.channels.forEach(function (c) { if (!c.hidden) n++; }); });
    return n;
  }
  function saveData(now) {
    clearTimeout(saveT);
    var id = S.meta.active, data = S.data;
    if (!id || !data) return;
    var go = function () { Core.store.set('st_' + id, stateOf(data)); };
    if (now) go(); else saveT = setTimeout(go, 600);
  }
  // saveAll(now, secs): writes the given sections (default: the section being edited, else all loaded ones)
  function saveAll(now, secs) {
    var id = S.meta.active, data = S.data;
    if (!id || !data) return;
    if (!secs) secs = (S.section && S.loaded[S.section] && (S.screen === 'browse' || S.screen === 'manage')) ? [S.section]
      : SECS.filter(function (x) { return S.loaded[x]; });
    secs.forEach(function (x) { dirtySecs[x] = 1; });
    clearTimeout(saveAllT);
    if (now) flushSave(); else saveAllT = setTimeout(flushSave, 900);
  }
  function flushSave() {
    clearTimeout(saveAllT);
    var id = S.meta.active, data = S.data;
    if (!id || !data) { dirtySecs = {}; return; }
    if (!data.counts) data.counts = {};
    Object.keys(dirtySecs).forEach(function (sec) {
      if (!S.loaded[sec]) return;
      Core.store.set(secKey(id, sec), packSection(sec));
      data.counts[sec] = countSection(sec);
    });
    dirtySecs = {};
    saveData(true);
  }
  function saveMeta() { Core.store.set('meta', S.meta); }
  function delPlaylistData(id) {
    var ps = [Core.store.del('pl_' + id), Core.store.del('st_' + id)];
    SECS.forEach(function (x) { ps.push(Core.store.del(secKey(id, x))); });
    return Promise.all(ps);
  }
  function loadData(id) {
    flushSave();
    S.loaded = {};
    return Promise.all([Core.store.get('st_' + id), Core.store.get(secKey(id, 'live'))]).then(function (r) {
      var st = r[0], live = r[1], data = emptyData();
      if (st) ['favorites', 'recent', 'positions', 'removed', 'counts'].forEach(function (k) { if (st[k]) data[k] = st[k]; });
      S.data = data;
      if (live != null) { data.groups = unpackSection(live); S.loaded.live = true; rebuild(); return; }
      // older versions: everything in one record 'pl_<id>' → split it once
      return Core.store.get('pl_' + id).then(function (d) {
        if (d) {
          if (d.favorites && !st) ['favorites', 'recent', 'positions', 'removed'].forEach(function (k) { if (d[k]) data[k] = d[k]; });
          data.groups = d.groups || [];
          data.groups.forEach(function (g) { if (!g.section) g.section = 'live'; if (g.locked == null) g.locked = false; });
          SECS.forEach(function (x) { S.loaded[x] = true; });
          rebuild();
          saveAll(true, SECS);
          Core.store.del('pl_' + id);
          unloadSection('movie'); unloadSection('series');
        } else SECS.forEach(function (x) { S.loaded[x] = true; });   // nothing stored yet
        rebuild();
      });
    });
  }
  function ensureSection(sec) {
    if (!S.data || S.loaded[sec]) return Promise.resolve();
    var id = S.meta.active;
    return Core.store.get(secKey(id, sec)).then(function (str) {
      if (S.meta.active !== id || S.loaded[sec]) return;
      var gs = str != null ? unpackSection(str) : [];
      S.data.groups = S.data.groups.concat(gs);
      S.loaded[sec] = true;
      rebuild();
    });
  }
  function ensureAll() { return Promise.all(SECS.map(ensureSection)); }
  function unloadSection(sec) {
    if (!S.data || !S.loaded[sec] || sec === 'live') return;
    if (dirtySecs[sec]) flushSave();
    S.data.groups = S.data.groups.filter(function (g) { return g.section !== sec; });
    S.loaded[sec] = false;
    rebuild();
  }
  function rebuild() {
    S.by = {};
    if (!S.data) return;
    S.data.groups.forEach(function (g) { g.channels.forEach(function (c) { S.by[c.key] = { c: c, g: g }; }); });
  }
  function gname(g) { return g.name === 'Uncategorized' ? T('Uncategorized') : g.name; }
  function removedSet() {
    if (!S.data.removed) S.data.removed = { groups: [], channels: [] };
    return S.data.removed;
  }
  function dropFav(c) {
    var i = S.data.favorites.indexOf(c.key);
    if (i >= 0) S.data.favorites.splice(i, 1);
  }
  // deleted items are remembered so they do not come back after "Reload from provider"
  function removeGroups(list) {
    var r = removedSet();
    list.forEach(function (g) {
      var i = S.data.groups.indexOf(g);
      if (i >= 0) S.data.groups.splice(i, 1);
      if (!g.custom && r.groups.indexOf(g.orig_name) < 0) r.groups.push(g.orig_name);
      g.channels.forEach(dropFav);
    });
  }
  function removeChannels(g, list) {
    var r = removedSet();
    list.forEach(function (c) {
      var i = g.channels.indexOf(c);
      if (i >= 0) g.channels.splice(i, 1);
      if (r.channels.indexOf(c.key) < 0) r.channels.push(c.key);
      dropFav(c);
    });
  }
  function applyRemoved(groups) {
    var r = S.data && S.data.removed;
    if (!r || (!r.groups.length && !r.channels.length)) return groups;
    var rg = {}, rc = {};
    r.groups.forEach(function (x) { rg[x] = 1; });
    r.channels.forEach(function (x) { rc[x] = 1; });
    return groups.filter(function (g) { return !rg[g.orig_name]; }).filter(function (g) {
      g.channels = g.channels.filter(function (c) { return !rc[c.key]; });
      return g.channels.length || g.custom;
    });
  }
  function allowed(e) { return e && !(e.g.locked && !S.unlocked) && !e.g.hidden && !e.c.hidden; }

  // ───────────────────────── navigation (spatial, for remotes) ─────────────────────────
  function visible(el) { return !!el && el.offsetParent !== null && (el.offsetWidth > 0 || el.offsetHeight > 0); }
  var candStamp = 0;
  function modalOpen() { return !$('modal').classList.contains('hidden'); }
  var Nav = {
    cur: null, last: {},
    root: function () { return modalOpen() ? $('modal') : $('s-' + S.screen); },
    // Rows of long lists that are far off screen are skipped WITHOUT measuring what is inside them:
    // measuring inside an off-screen row makes the browser lay it out (seconds on a TV with 1000s of rows).
    cands: function () {
      var vh = window.innerHeight, out = [], stamp = ++candStamp;
      [].forEach.call(this.root().querySelectorAll('[data-f]'), function (el) {
        var row = el, p = el.parentNode;
        while (p && p.classList && !p.classList.contains('list')) { row = p; p = p.parentNode; }
        if (p && p.classList) {
          if (row.__cs !== stamp) { var r = row.getBoundingClientRect(); row.__cs = stamp; row.__off = r.bottom < -vh || r.top > 2 * vh || (!r.width && !r.height); }
          if (row.__off) return;
        }
        if (visible(el)) out.push(el);
      });
      return out;
    },
    focus: function (el) {
      if (this.cur && this.cur !== el) this.cur.classList.remove('focus');
      this.cur = el || null;
      if (!el) return;
      el.classList.add('focus');
      var z = el.getAttribute('data-zone');
      if (z) this.last[S.screen + ':' + z] = el;
      ensureVisible(el);
      onFocus(el);
    },
    reset: function (el) {
      if (el && visible(el)) { this.focus(el); return; }
      var c = this.cands();
      this.focus(c[0] || null);
    },
    move: function (dir) {
      var c = this.cur;
      if (c && (dir === 'left' || dir === 'right') && c.parentNode && (c.parentNode.classList.contains('erow') || c.parentNode.classList.contains('ebtns'))) {
        var er0 = c.classList.contains('ibtn') ? c.parentNode.parentNode : c.parentNode;
        var seq = [].slice.call(er0.querySelectorAll('[data-f]')), at = seq.indexOf(c), nx = seq[at + (dir === 'right' ? 1 : -1)];
        if (nx) { this.focus(nx); return; }
      }
      if (c && (dir === 'up' || dir === 'down') && c.classList.contains('ibtn')) {
        var er = c.parentNode.parentNode, act = c.getAttribute('data-act'), tb = null;
        do { er = dir === 'down' ? er.nextElementSibling : er.previousElementSibling; tb = er && er.querySelector('[data-act="' + act + '"]'); }
        while (er && !(tb && visible(tb)));
        if (tb) { this.focus(tb); return; }
        var lab = c.parentNode.parentNode.querySelector('[data-act="cat"],[data-act="item"]');
        if (lab) { this.cur = lab; c.classList.remove('focus'); }
        c = this.cur;
      }
      if (c && (dir === 'up' || dir === 'down') && !c.classList.contains('card') && visible(c)) {
        var z0 = c.getAttribute('data-zone'), sib = c;
        do {
          sib = dir === 'down' ? sib.nextElementSibling : sib.previousElementSibling;
        }
        while (sib && !((sib.hasAttribute('data-f') || sib.classList.contains('erow')) && visible(sib)));
        if (sib && sib.classList.contains('erow')) sib = sib.querySelector('[data-f][data-zone="' + z0 + '"]');
        if (sib && z0 && sib.getAttribute('data-zone') === z0) { this.focus(sib); return; }
        var row = c.parentNode;
        if (!sib && row && (row.classList.contains('erow') || row.classList.contains('mrow'))) {
          var r2 = row, t2 = null;
          do { r2 = dir === 'down' ? r2.nextElementSibling : r2.previousElementSibling; t2 = r2 && r2.querySelector('[data-f][data-zone="' + z0 + '"]'); }
          while (r2 && !(t2 && visible(t2)));
          if (t2) { this.focus(t2); return; }
          if (r2 === null) {
            var out = dir === 'down' ? row.nextElementSibling : row.previousElementSibling;
            if (out && out.hasAttribute('data-f') && visible(out)) { this.focus(out); return; }
          }
        }
      }
      var cands = this.cands();
      if (!c || cands.indexOf(c) < 0) { this.focus(cands[0] || null); return; }
      var r = c.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var best = null, bs = 1e9;
      cands.forEach(function (el) {
        if (el === c) return;
        var b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, p, s;
        if (dir === 'right') { if (bx <= cx + 1 || b.left < r.left + r.width * 0.5) return; p = Math.max(0, b.left - r.right); s = Math.max(0, b.top - r.bottom, r.top - b.bottom) + Math.abs(by - cy) * 0.02; }
        else if (dir === 'left') { if (bx >= cx - 1 || b.right > r.right - r.width * 0.5) return; p = Math.max(0, r.left - b.right); s = Math.max(0, b.top - r.bottom, r.top - b.bottom) + Math.abs(by - cy) * 0.02; }
        else if (dir === 'down') { if (by <= cy + 1 || b.top < r.top + r.height * 0.5) return; p = Math.max(0, b.top - r.bottom); s = Math.max(0, b.left - r.right, r.left - b.right) + Math.abs(bx - cx) * 0.02; }
        else { if (by >= cy - 1 || b.bottom > r.bottom - r.height * 0.5) return; p = Math.max(0, r.top - b.bottom); s = Math.max(0, b.left - r.right, r.left - b.right) + Math.abs(bx - cx) * 0.02; }
        var score = p + s * 2.5;
        if (score < bs) { bs = score; best = el; }
      });
      if (!best) return;
      var zb = best.getAttribute('data-zone'), zc = c.getAttribute('data-zone');
      if (zb && zb !== zc && !best.hasAttribute('data-nomem') && !c.hasAttribute('data-nomem')) {
        var l = this.last[S.screen + ':' + zb];
        if (l && l !== c && cands.indexOf(l) >= 0) best = l;
      }
      this.focus(best);
    }
  };

  function ensureVisible(el) {
    var p = el.parentElement;
    while (p && p !== document.body) {
      var oy = getComputedStyle(p).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) break;
      p = p.parentElement;
    }
    if (!p || p === document.body) return;
    var er = el.getBoundingClientRect(), pr = p.getBoundingClientRect(), m = 10;
    if (er.top < pr.top + m) p.scrollTop -= (pr.top + m - er.top);
    else if (er.bottom > pr.bottom - m) p.scrollTop += (er.bottom - (pr.bottom - m));
  }

  function activate(el) {
    if (!el) return;
    if (el.tagName === 'INPUT') { el.focus(); return; }
    var a = el.getAttribute('data-act');
    if (a) act(a, el);
  }

  var catT, infoT;
  function onFocus(el) {
    var a = el.getAttribute('data-act');
    if (a === 'mg-more') {
      var st = MG.rendered;
      mgAppend();
      var nx0 = $('mg-list').querySelectorAll('[data-act="mg-toggle"]')[st];
      if (nx0) Nav.focus(nx0);
      return;
    }
    if (a === 'mg-toggle' && MG && +el.getAttribute('data-vi') >= MG.rendered - 10) mgAppend();
    if (S.screen !== 'browse') return;
    if (a === 'cat' && !S.move) {
      clearTimeout(catT);
      catT = setTimeout(function () {
        var c = S.catList[+el.getAttribute('data-i')];
        if (c && (c.g || c.v === 'fav' || c.v === 'recent' || c.v === 'all') && !sameCat(c)) selectCat(+el.getAttribute('data-i'));
      }, 300);
    } else if (a === 'item') {
      var i = +el.getAttribute('data-i');
      if (i >= S.rendered - 8 && S.rendered < S.list.length) appendItems();
      if (S.section !== 'live' && !S.edit && !isMobile()) {
        clearTimeout(infoT);
        infoT = setTimeout(function () { if (S.list[i] && S.selected !== S.list[i]) showInfo(S.list[i]); }, 350);
      }
    } else if (a === 'more') {
      var start = S.rendered;
      appendItems();
      var nx = $('items').querySelector('[data-act="item"][data-i="' + start + '"]');
      if (nx) Nav.focus(nx);
    }
  }

  // ───────────────────────── screens ─────────────────────────
  function showScreen(name, focusEl) {
    S.screen = name;
    ['home', 'playlists', 'add', 'browse', 'settings', 'manage'].forEach(function (n) { $('s-' + n).classList.toggle('active', n === name); });
    if (name === 'home') renderHome();
    if (name === 'playlists') { renderPlaylists(); renderPair(); }
    if (name === 'settings') renderSettings();
    if (focusEl !== false) Nav.reset(focusEl || Nav.last[name + ':' + (name === 'home' ? 'tiles' : '')]);
  }

  // ⏳ time left on the IPTV subscription (Xtream exp_date)
  function subInfo() {
    var it = activeItem(), a = it && it.acc;
    if (!a) return null;
    if (!a.exp) return { text: '⏳ ' + T('Unlimited'), cls: 'ok', title: '' };
    var ms = a.exp * 1000 - Date.now(), date = new Date(a.exp * 1000).toLocaleDateString();
    if (ms <= 0) return { text: '⛔ ' + T('Subscription expired'), cls: 'bad', title: T('Expires: {0}', date) };
    var days = Math.floor(ms / 86400000), parts = [];
    var unit = function (n, one, many) { return n + ' ' + T(n === 1 ? one : many); };
    if (days >= 365) {
      var y = Math.floor(days / 365), mo = Math.floor((days % 365) / 30);
      parts.push(unit(y, 'year', 'years')); if (mo) parts.push(unit(mo, 'month', 'months'));
    } else if (days >= 31) {
      var m = Math.floor(days / 30), d = days % 30;
      parts.push(unit(m, 'month', 'months')); if (d) parts.push(unit(d, 'day', 'days'));
    } else if (days >= 1) parts.push(unit(days, 'day', 'days'));
    else parts.push(unit(Math.max(1, Math.ceil(ms / 3600000)), 'hour', 'hours'));
    return { text: '⏳ ' + T('{0} left', parts.join(' ')), cls: days <= 7 ? 'bad' : days <= 30 ? 'warn' : 'ok', title: T('Expires: {0}', date) };
  }
  function renderSub() {
    var si = subInfo();
    ['home-sub', 'b-sub'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      if (!si) { el.className = 'sub-badge hidden'; return; }
      el.textContent = si.text;
      el.className = 'sub-badge ' + si.cls;
      el.title = si.title;
    });
  }
  var accBusy = false;
  function refreshAccount(force) {
    var it = activeItem(), src = it && it.source;
    if (!src || src.type !== 'xtream' || accBusy) return;
    if (!force && it.acc && Date.now() / 1000 - (it.acc.checked || 0) < 6 * 3600) return;
    accBusy = true;
    Core.xtAccount(src).then(function (a) { accBusy = false; it.acc = a; saveMeta(); renderSub(); })
      ['catch'](function () { accBusy = false; });
  }

  function renderHome() {
    renderSub();
    var item = activeItem(), counts = { live: 0, movie: 0, series: 0 };
    if (S.data) SECS.forEach(function (x) {
      counts[x] = S.loaded[x] ? countSection(x) : ((S.data.counts && S.data.counts[x]) || 0);
    });
    $('home-pl').textContent = item ? T('Playlist: {0}', item.name) : T('No playlist yet – open 📋 Playlists');
    Object.keys(counts).forEach(function (k) { $('cnt-' + k).textContent = T('{0} items', counts[k].toLocaleString()); });
  }

  function tick() {
    var d = new Date(), t = d.toTimeString().slice(0, 5);
    if (t !== S.clockT) { S.clockT = t; $('clock').textContent = t + '   ' + d.toDateString().slice(0, 10); $('o-clock').textContent = t; }
    if (S.full && Date.now() - S.osdT > 5000) $('osd').classList.add('off');
    if (S.full && S.kind === 'vod') {
      var tm = Player.time(), du = Player.duration();
      $('o-fill').style.width = (du > 0 ? Math.min(100, 100 * tm / du) : 0) + '%';
      $('o-time').textContent = fmt(tm) + ' / ' + fmt(du);
    }
  }

  // ───────────────────────── modal ─────────────────────────
  var M = { resolve: null, opts: null, prev: null, btns: [] };
  function modal(o) {
    return new Promise(function (res) {
      if (M.resolve) { var r0 = M.resolve; M.resolve = null; r0(null); }
      M.resolve = res; M.opts = o; if (!modalOpen()) M.prev = Nav.cur;
      $('m-title').textContent = o.title || '';
      $('m-text').textContent = o.text || '';
      $('m-text').classList.toggle('hidden', !o.text);
      var inp = $('m-input');
      if (o.input) {
        inp.classList.remove('hidden'); inp.type = o.input.type || 'text';
        inp.value = o.input.value || ''; inp.placeholder = o.input.placeholder || '';
      } else inp.classList.add('hidden');
      var list = o.list || [];
      $('m-list').innerHTML = list.map(function (l, i) {
        return '<div class="li" data-f data-zone="m" data-act="m-item" data-i="' + i + '"><span class="tx">' + esc(l.label) + '</span></div>';
      }).join('');
      var btns = o.buttons || (o.list ? [{ label: T('Cancel'), value: null }]
        : (o.input ? [{ label: T('OK'), value: '__ok', primary: true }, { label: T('Cancel'), value: null }] : [{ label: T('OK'), value: true, primary: true }]));
      M.btns = btns;
      $('m-btns').innerHTML = btns.map(function (b, i) {
        return '<div class="btn' + (b.primary ? ' primary' : '') + '" data-f data-zone="m" data-act="m-btn" data-i="' + i + '">' + esc(b.label) + '</div>';
      }).join('');
      $('modal').classList.remove('hidden');
      var first = o.input ? inp : (o.focus != null ? $('m-list').children[o.focus] : null) || $('m-list').firstChild || $('m-btns').firstChild;
      Nav.focus(first || null);
      if (o.input && (Player.platform === 'web' || Player.platform === 'pc' || isMobile())) setTimeout(function () { inp.focus(); }, 60);
    });
  }
  function closeModal(v) {
    if (!modalOpen()) return;
    $('modal').classList.add('hidden');
    $('m-input').blur();
    var r = M.resolve; M.resolve = null; M.opts = null;
    if (M.prev && visible(M.prev)) Nav.focus(M.prev); else Nav.reset();
    if (r) r(v === undefined ? null : v);
  }
  function confirmBox(title, text, okLabel) {
    return modal({ title: title, text: text, buttons: [{ label: okLabel || T('OK'), value: true, primary: true }, { label: T('Cancel'), value: null }] });
  }
  function askText(title, value, type) {
    return modal({ title: title, input: { value: value || '', type: type } }).then(function (v) { return v == null ? null : String(v).trim(); });
  }
  function askPin() {
    if (S.unlocked) return Promise.resolve(true);
    return askText(T('Parental PIN'), '', 'password').then(function (v) {
      if (v == null) return false;
      if (v === settings().pin) { S.unlocked = true; return true; }
      toast(T('Wrong PIN'));
      return false;
    });
  }

  // ───────────────────────── playlists ─────────────────────────
  function renderPlaylists() {
    var items = S.meta.items;
    $('pl-list').innerHTML = items.length ? items.map(function (it) {
      var act = it.id === S.meta.active;
      return '<div class="li" data-f data-zone="pl" data-act="pl" data-arg="' + it.id + '">' + (act ? '● ' : '') +
        '<b>' + esc(it.name) + '</b><div class="small">' + esc(Core.describeSource(it.source)) +
        (it.info ? ' · ' + esc(it.info) : '') + (it.updated ? ' · ' + esc(T('updated {0}', it.updated)) : '') + '</div></div>';
    }).join('') : '<div class="more">' + esc(T('No playlists yet. Press “Add playlist”.')) + '</div>';
  }

  function playlistMenu(id) {
    var it = S.meta.items.filter(function (i) { return i.id === id; })[0];
    if (!it) return;
    modal({ title: it.name, list: [{ label: T('✔ Use this playlist'), value: 'use' }, { label: T('🔄 Reload from provider'), value: 'reload' },
      { label: T('✎ Rename'), value: 'rename' }, { label: T('🗑 Delete'), value: 'delete' }] }).then(function (v) {
      if (v === 'use') activatePlaylist(id, false);
      else if (v === 'reload') activatePlaylist(id, true);
      else if (v === 'rename') askText(T('Rename playlist'), it.name).then(function (n) { if (n) { it.name = n; saveMeta(); renderPlaylists(); Nav.reset(); } });
      else if (v === 'delete') confirmBox(T('Delete playlist'), T('Delete “{0}”?', it.name), T('Delete')).then(function (ok) {
        if (!ok) return;
        S.meta.items = S.meta.items.filter(function (i) { return i.id !== id; });
        delPlaylistData(id);
        var p = Promise.resolve();
        if (S.meta.active === id) {
          S.meta.active = S.meta.items.length ? S.meta.items[0].id : null;
          S.data = null; S.by = {};
          if (S.meta.active) p = loadData(S.meta.active);
        }
        saveMeta();
        p.then(function () { renderPlaylists(); Nav.reset(); });
      });
    });
  }

  function activatePlaylist(id, reload) {
    saveData(true);
    S.meta.active = id; saveMeta();
    loadData(id).then(function () {
      var it = activeItem();
      if (reload || (!S.data.groups.length && !(S.data.counts && (S.data.counts.movie || S.data.counts.series)))) loadPlaylist(it.source, { merge: true });
      else { toast(T('Playlist: {0}', it.name)); showScreen('home'); }
    });
  }

  function reloadActive() {
    var it = activeItem();
    if (!it) { showScreen('playlists'); return; }
    loadPlaylist(it.source, { merge: true });
  }

  function openAdd() {
    ['f-name', 'f-url', 'f-server', 'f-user', 'f-pass'].forEach(function (id) { $(id).value = ''; });
    setAddType('xtream');
    showScreen('add', $('t-xtream'));
  }
  function setAddType(t) {
    S.addType = t;
    $('t-xtream').classList.toggle('on', t === 'xtream');
    $('t-m3u').classList.toggle('on', t === 'm3u');
    $('g-xt').classList.toggle('hidden', t !== 'xtream');
    $('g-m3u').classList.toggle('hidden', t !== 'm3u');
  }
  function addSave() {
    var name = $('f-name').value.trim(), src;
    if (S.addType === 'm3u') {
      var url = $('f-url').value.trim();
      if (!/^https?:\/\//i.test(url)) { toast(T('Enter a link starting with http:// or https://')); return; }
      src = Core.parseXtreamUrl(url) || { type: 'm3u', location: url };
    } else {
      var server = $('f-server').value.trim().replace(/\/+$/, ''), user = $('f-user').value.trim(), pass = $('f-pass').value;
      if (!server || !user || !pass) { toast(T('Fill in server, username and password')); return; }
      if (!/^https?:\/\//i.test(server)) server = 'http://' + server;
      src = { type: 'xtream', server: server, user: user, pass: pass };
    }
    if (!name) { var m = /^https?:\/\/([^\/:?#]+)/i.exec(src.server || src.location); name = m ? m[1] : T('My TV'); }
    loadPlaylist(src, { newName: name });
  }

  function loadPlaylist(src, opts) {
    modal({ title: T('Loading playlist'), text: T('Connecting to {0} …', Core.describeSource(src)), buttons: [], noClose: true });
    var res;
    return Core.loadSource(src, function (t) { $('m-text').textContent = t; }).then(function (r0) {
      res = r0;
      return opts.newName ? null : ensureAll();
    }).then(function () {
      if (!res.groups.length) throw new Error(T('The playlist contains no channels.'));
      if (opts.newName) {
        saveData(true);
        var item = { id: uid(), name: opts.newName, source: src, info: '', updated: '' };
        S.meta.items.push(item);
        S.meta.active = item.id;
        flushSave();
        S.data = emptyData();
        S.loaded = { live: true, movie: true, series: true };
      }
      var it = activeItem(), msg = res.msg;
      if (opts.merge && S.data.groups.length) {
        var r = Core.mergeLibrary(S.data.groups, res.groups);
        S.data.groups = r.groups;
        msg += ' · ' + T('new items: {0}', r.added);
      } else S.data.groups = res.groups;
      S.data.groups = applyRemoved(S.data.groups);
      var autoLocked = 0;
      S.data.groups.forEach(function (g) {
        if (g.lockChecked) return;
        g.lockChecked = true;
        if (!g.locked && ADULT_RE.test(g.name)) { g.locked = true; autoLocked++; }
      });
      if (res.acc) it.acc = res.acc;
      if (res.account) it.info = res.msg;
      it.updated = now();
      rebuild(); saveAll(true, SECS); saveMeta();
      unloadSection('movie'); unloadSection('series');     // keep memory low on TVs
      closeModal();
      toast(msg);
      showScreen('home');
      if (autoLocked) setTimeout(function () { toast(T('🔒 {0} adult categories were locked with the PIN', autoLocked)); }, 2800);
      var liveCats = S.data.groups.filter(function (g) { return g.section === 'live'; }).length;
      if (opts.newName && liveCats > 12) {
        return modal({ title: T('Choose categories'), text: T('Your playlist has {0} live TV categories.\nDo you want to choose now which ones to keep?', liveCats),
          buttons: [{ label: T('Choose now'), value: true, primary: true }, { label: T('Later'), value: null }] })
          .then(function (v) { if (v) openManage('cats', null, 'live', 'home'); });
      }
    })['catch'](function (e) {
      closeModal();
      return modal({ title: T('Could not load the playlist'), text: e.message || String(e) });
    });
  }

  // ───────────────────────── send from phone (local Wi-Fi, Android) ─────────────────────────
  // The Android app runs a tiny web server. The phone (same Wi-Fi) scans the QR code and sends the playlist
  // straight to the TV – no internet service, no account. Samsung / LG apps cannot run a server.
  var LAN = null, pairRetry = 0;
  function lanInfo() {
    if (!(window.AndroidApp && AndroidApp.localServer)) return null;
    try { var t = AndroidApp.localServer(); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function renderPair() {
    LAN = lanInfo();
    $('pair').classList.toggle('hidden', !LAN);
    if (!LAN) {
      if (window.AndroidApp && pairRetry++ < 5) setTimeout(function () { if (S.screen === 'playlists') renderPair(); }, 1500);
      return;
    }
    pairRetry = 0;
    var link = LAN.url + '/?k=' + LAN.key + '&l=' + I18N.lang();
    $('pair-url').textContent = LAN.url.replace(/^https?:\/\//, '');
    $('pair-code').textContent = LAN.key;
    $('pair-status').textContent = T('Waiting… the TV loads it automatically.');
    try {
      var qr = qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      $('pair-qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
    } catch (e) { $('pair-qr').innerHTML = ''; }
  }
  function receivePlaylists(items) {
    if (modalOpen() && M.opts && M.opts.noClose) { setTimeout(function () { receivePlaylists(items); }, 1500); return; }
    toast(T('📱 Playlist received from your phone'));
    var p = Promise.resolve();
    items.forEach(function (it) {
      if (!it || !it.source) return;
      p = p.then(function () {
        var same = S.meta.items.filter(function (x) { return JSON.stringify(x.source) === JSON.stringify(it.source); })[0];
        if (same) {                       // already have it → just switch to it and refresh it
          saveData(true);
          S.meta.active = same.id; saveMeta();
          return loadData(same.id).then(function () { return loadPlaylist(same.source, { merge: true }); });
        }
        var host = /^https?:\/\/([^\/:?#]+)/i.exec(it.source.server || it.source.location || '');
        return loadPlaylist(it.source, { newName: it.name || (host ? host[1] : T('From phone')) });
      });
    });
    return p;
  }

  // ───────────────────────── settings ─────────────────────────
  function renderSettings() {
    var f = settings().liveFormat;
    $('v-format').textContent = f === 'auto' ? T('Auto ({0})', autoFormat()) : f.toUpperCase();
    var si = subInfo();
    $('v-account').textContent = si ? si.text.replace(/^\S+\s/, '') : T('not available');
    $('v-start').textContent = settings().startup === 'last' ? T('Last live channel') : T('Home screen');
    var pl = settings().player;
    $('row-player').classList.toggle('hidden', Player.platform !== 'android');
    $('v-player').textContent = pl === 'exo' ? 'ExoPlayer' : 'VLC';
    LAN = lanInfo();
    $('v-code').textContent = LAN ? T('code {0} · {1}', LAN.key, LAN.url.replace(/^https?:\/\//, '')) : T('Android app only');
    $('about').textContent = T('Free IPTV Player 1.0 · device: {0} · player: {1}', Player.platform, Player.mode()) +
      '\n' + T('Free and open – no MAC address, no activation, no account. Your playlists stay on this device.');
    var lg = settings().lang;
    $('v-lang').textContent = lg === 'auto' ? T('Auto (device language)') + ' – ' + I18N.names[I18N.lang()] : I18N.names[lg];
  }
  function autoFormat() { return (android || Player.mode() === 'tizen') ? 'ts' : 'm3u8'; }
  function settingAction(a) {
    if (a === 'set-format') {
      modal({ title: T('Live stream format'), text: T('Change it if live channels do not play.'), list: [
        { label: T('Auto (recommended)'), value: 'auto' }, { label: 'TS (MPEG-TS)', value: 'ts' }, { label: 'HLS (m3u8)', value: 'm3u8' }] })
        .then(function (v) { if (v) { settings().liveFormat = v; saveMeta(); renderSettings(); } });
    } else if (a === 'set-pin') {
      S.unlocked = false;
      askPin().then(function (ok) {
        if (!ok) return null;
        return askText(T('New PIN (4+ digits)'), '', 'password');
      }).then(function (p) {
        if (p == null) return;
        if (p.length < 4) { toast(T('PIN too short')); return; }
        settings().pin = p; saveMeta(); toast(T('PIN changed'));
      });
    } else if (a === 'set-code') {
      if (!LAN) modal({ title: T('Send from phone'), text: T('Sending a playlist from the phone works in the Android app (Android TV, boxes, phones): the phone must be on the same Wi-Fi.\n\nSamsung and LG TVs do not allow apps to receive data this way – type the playlist with the remote there.') });
      else showScreen('playlists');
    } else if (a === 'set-account') {
      var it = activeItem(), ac = it && it.acc;
      if (!ac) { modal({ title: T('👤 Account'), text: T('Account details are only available for Xtream playlists.') }); return; }
      var lines = [T('Status: {0}', ac.status || '?'),
        T('Expires: {0}', ac.exp ? new Date(ac.exp * 1000).toLocaleDateString() : T('Unlimited')),
        (subInfo() || {}).text || '',
        T('Connections: {0} in use of {1}', ac.active || '?', ac.max || '?')];
      if (ac.trial) lines.push(T('Trial account'));
      modal({ title: T('👤 Account') + ' – ' + it.name, text: lines.join('\n'),
        buttons: [{ label: T('🔄 Refresh'), value: 'r' }, { label: T('OK'), value: null, primary: true }] })
        .then(function (v) { if (v === 'r') { refreshAccount(true); toast(T('Loading…')); setTimeout(renderSettings, 2500); } });
    } else if (a === 'set-start') {
      var cs = settings().startup;
      modal({ title: T('▶ On start'), list: [{ label: (cs !== 'last' ? '✓ ' : '') + T('Home screen'), value: 'home' },
        { label: (cs === 'last' ? '✓ ' : '') + T('Last live channel'), value: 'last' }] })
        .then(function (v) { if (v) { settings().startup = v; saveMeta(); renderSettings(); } });
    } else if (a === 'set-player') {
      var cp = settings().player;
      modal({ title: T('▶ Player'), text: T('Change it if channels do not play on this TV.'), list: [
        { label: (cp !== 'exo' ? '✓ ' : '') + T('VLC – built in, plays everything (recommended)'), value: 'vlc' },
        { label: (cp === 'exo' ? '✓ ' : '') + T('ExoPlayer – built in, lighter'), value: 'exo' }] })
        .then(function (v) { if (v) { settings().player = v; saveMeta(); renderSettings(); Nav.reset($('row-player')); } });
    } else if (a === 'set-lang') {
      var cur = settings().lang;
      modal({ title: T('Language'), list: [{ label: (cur === 'auto' ? '✓ ' : '') + T('Auto (device language)'), value: 'auto' },
        { label: (cur === 'en' ? '✓ ' : '') + 'English', value: 'en' }, { label: (cur === 'el' ? '✓ ' : '') + 'Ελληνικά', value: 'el' },
        { label: (cur === 'de' ? '✓ ' : '') + 'Deutsch', value: 'de' }] })
        .then(function (v) {
          if (!v) return;
          settings().lang = v; saveMeta();
          I18N.set(v);
          renderSettings(); renderHome();
          Nav.reset($('s-settings').querySelector('[data-act="set-lang"]'));
        });
    } else if (a === 'set-reset') {
      confirmBox(T('Delete everything'), T('Delete all playlists, favorites and settings on this device?'), T('Delete')).then(function (ok) {
        if (!ok) return;
        var ps = [];
        S.meta.items.forEach(function (i) { ps.push(delPlaylistData(i.id)); });
        ps.push(Core.store.del('meta'));
        Promise.all(ps).then(function () { location.reload(); });
      });
    }
  }

  // ───────────────────────── browse ─────────────────────────
  function secGroups() { return S.data.groups.filter(function (g) { return g.section === S.section; }); }
  function visibleCount(g) { return g.channels.filter(function (c) { return !c.hidden; }).length; }
  function allCount() {
    var n = 0;
    secGroups().forEach(function (g) { if (!g.hidden && !(g.locked && !S.unlocked)) n += visibleCount(g); });
    return n;
  }
  function sameCat(c) {
    if (!S.cur) return false;
    return c.g ? S.cur.g === c.g : S.cur.v === c.v;
  }

  function openSection(sec) {
    if (!S.data) { toast(T('Add or load a playlist first')); showScreen('playlists'); return; }
    if (!S.loaded[sec]) {
      toast(T('Loading…'));
      ensureSection(sec).then(function () {
        SECS.forEach(function (x) { if (x !== sec && x !== 'live') unloadSection(x); });
        openSection(sec);
      });
      return;
    }
    SECS.forEach(function (x) { if (x !== sec && x !== 'live') unloadSection(x); });
    if (!secGroups().length && !S.data.groups.length) { toast(T('Add or load a playlist first')); showScreen('playlists'); return; }
    S.section = sec; S.edit = false; S.cur = null; S.selected = null; S.move = null;
    $('b-title').textContent = SECTIONS[sec][0] + '  ' + T(SECTIONS[sec][1]);
    $('s-browse').classList.toggle('vod', sec !== 'live');
    $('s-browse').classList.remove('editing');
    $('b-edit').textContent = T('✏️ Edit');
    $('b-search').value = '';
    $('movebar').classList.add('hidden');
    $('d-live').classList.toggle('hidden', sec !== 'live');
    $('d-info').classList.toggle('hidden', sec === 'live');
    $('pv-title').textContent = ''; $('pv-epg').textContent = '';
    clearInfo();
    renderSub();
    refreshAccount(false);
    showScreen('browse', false);
    setMPane('cats');
    renderCats();
    focusCurCat();
  }

  function setMPane(p) {
    S.mpane = p;
    ['cats', 'items', 'detail'].forEach(function (n) { $('p-' + n).classList.toggle('mshow', n === p); });
  }

  function renderCats() {
    var list = [];
    if (S.edit) list.push({ v: 'new' }); else list.push({ v: 'fav' }, { v: 'recent' }, { v: 'all' });
    secGroups().forEach(function (g) { if (!g.hidden || S.edit) list.push({ g: g }); });
    S.catList = list;
    if (S.cur && S.cur.g && list.every(function (c) { return c.g !== S.cur.g; })) S.cur = null;
    if (!S.cur || (S.edit && !S.cur.g)) {
      var first = 0;
      for (var i = 0; i < list.length; i++) if (list[i].g) { first = i; break; }
      if (!list[first]) { S.cur = null; } else S.cur = list[first].g ? { g: list[first].g } : { v: list[first].v };
    }
    $('cats').innerHTML = list.map(catRowHtml).join('');
    renderItems();
  }
  function catRowHtml(c, i) {
      var label, cls = 'li', cnt = '';
      if (c.v === 'fav') label = T('⭐ Favorites');
      else if (c.v === 'recent') label = T('🕘 Recently watched');
      else if (c.v === 'all') { label = T('📋 All'); cnt = allCount(); }
      else if (c.v === 'new') label = T('＋ New category');
      else { label = (c.g.locked ? '🔒 ' : '') + esc(gname(c.g)); cnt = visibleCount(c.g); if (c.g.hidden) { cls += ' dim'; label += T(' · hidden'); } }
      if (sameCat(c)) cls += ' sel';
      var row = '<div class="' + cls + '" data-f data-zone="cats" data-act="cat" data-i="' + i + '"><span class="tx">' + label + '</span>' +
        (cnt !== '' ? '<span class="ct">' + cnt + '</span>' : '') + '</div>';
      if (S.edit && c.g) row = '<div class="erow">' + row + sideButtons('cat', i, c.g.hidden) + '</div>';
      return row;
  }
  // redraw only rows i and j (instead of the whole list) and keep focus on the same button
  function redrawRows(box, html, idxs, act, focusIdx) {
    idxs.forEach(function (i) {
      var lab = box.querySelector('[data-act="' + (box.id === 'cats' ? 'cat' : 'item') + '"][data-i="' + i + '"]');
      if (!lab) return;
      var old = lab.parentNode.classList.contains('erow') ? lab.parentNode : lab;
      var tmp = document.createElement('div');
      tmp.innerHTML = html(i);
      var nel = tmp.firstChild;
      old.parentNode.replaceChild(nel, old);
      lazyImages(nel);
    });
    Nav.cur = null;
    Nav.focus(box.querySelector('[data-act="' + act + '"][data-i="' + focusIdx + '"]'));
  }

  function catEl(obj) {
    for (var i = 0; i < S.catList.length; i++) {
      var c = S.catList[i];
      if (obj ? c.g === obj : sameCat(c)) return $('cats').querySelector('[data-act="cat"][data-i="' + i + '"]');
    }
    return null;
  }
  function focusCurCat() { Nav.focus(catEl() || $('cats').firstChild); }

  function selectCat(i) {
    var c = S.catList[i];
    if (!c) return;
    S.cur = c.g ? { g: c.g } : { v: c.v };
    [].forEach.call($('cats').querySelectorAll('[data-act="cat"]'), function (el) { el.classList.toggle('sel', +el.getAttribute('data-i') === i); });
    if ($('b-search').value) $('b-search').value = '';
    renderItems();
  }

  function currentChannels() {
    var c = S.cur;
    if (!c || !S.data) return [];
    if (c.g) {
      if (c.g.locked && !S.unlocked && !S.edit) return null;
      return S.edit ? c.g.channels.slice() : c.g.channels.filter(function (x) { return !x.hidden; });
    }
    if (c.v === 'fav' || c.v === 'recent') {
      var keys = c.v === 'fav' ? S.data.favorites : S.data.recent;
      return keys.map(function (k) { return S.by[k]; }).filter(function (e) { return e && e.g.section === S.section && allowed(e); })
        .map(function (e) { return e.c; });
    }
    if (c.v === 'all') {
      var all = [];
      secGroups().forEach(function (g) {
        if (g.hidden || (g.locked && !S.unlocked)) return;
        g.channels.forEach(function (x) { if (!x.hidden) all.push(x); });
      });
      return all;
    }
    if (c.v === 'search') {
      var out = [], q = c.q;
      secGroups().some(function (g) {
        if (g.hidden || (g.locked && !S.unlocked)) return false;
        g.channels.some(function (x) { if (!x.hidden && x.name.toLowerCase().indexOf(q) >= 0) out.push(x); return out.length >= SEARCH_LIMIT; });
        return out.length >= SEARCH_LIMIT;
      });
      return out;
    }
    return [];
  }

  function catTitle() {
    var c = S.cur;
    if (!c) return '';
    if (c.g) return gname(c.g);
    return { fav: T('Favorites'), recent: T('Recently watched'), all: T('All'), search: T('Search: “{0}”', c.q) }[c.v] || '';
  }

  function renderItems() {
    var list = currentChannels(), box = $('items');
    var grid = S.section !== 'live' && !S.edit;
    box.classList.toggle('grid', grid);
    box.scrollTop = 0;
    S.list = list || []; S.rendered = 0;
    box.innerHTML = '';
    if (list === null) {
      $('items-title').textContent = '🔒 ' + catTitle();
      box.innerHTML = '<div class="li" data-f data-zone="items" data-act="unlock"><span class="tx">' + esc(T('🔒 Locked – press OK and enter the PIN')) + '</span></div>';
      return;
    }
    $('items-title').textContent = catTitle() + '  (' + list.length + (list.length >= SEARCH_LIMIT && S.cur.v === 'search' ? '+' : '') + ')';
    if (!list.length) {
      box.innerHTML = '<div class="more">' + esc(S.cur && S.cur.v === 'fav' ? T('No favorites yet – press RED (or long-press) on a channel to add it.')
        : S.cur && S.cur.v === 'recent' ? T('Nothing watched yet.') : T('Empty')) + '</div>';
      return;
    }
    appendItems();
  }

  function itemHtml(c, i) {
    var fav = S.data.favorites.indexOf(c.key) >= 0;
    var cls = (c === S.playing ? ' playing' : '') + (c.hidden ? ' dim' : '');
    if (S.section !== 'live' && !S.edit) {
      return '<div class="card' + cls + '" data-f data-zone="items" data-act="item" data-i="' + i + '"><div class="pimg">' +
        (c.logo ? '<img data-src="' + esc(c.logo) + '" alt="">' : '🎬') + '</div><div class="cn">' + (fav ? '⭐ ' : '') + esc(c.name) + '</div></div>';
    }
    var num = S.section === 'live' ? '<span class="num">' + (c.hidden ? '–' : (i + 1)) + '</span>' : '';
    var li = '<div class="li' + cls + '" data-f data-zone="items" data-act="item" data-i="' + i + '">' + num +
      (c.logo ? '<img class="logo" data-src="' + esc(c.logo) + '" alt="">' : '') +
      '<span class="tx">' + esc(c.name) + (c.hidden ? T(' · hidden') : '') + '</span>' + (fav ? '<span class="ct">⭐</span>' : '') + '</div>';
    return S.edit && S.cur && S.cur.g ? '<div class="erow">' + li + sideButtons('item', i, c.hidden) + '</div>' : li;
  }

  // ▲ ▼ 👁 next to every category / channel in edit mode – one press, no menus
  function sideButtons(kind, i, hidden) {
    var b = function (act, txt, tip) {
      return '<div class="ibtn" data-f data-nomem data-zone="' + kind + 'b" data-act="' + kind + '-' + act + '" data-i="' + i + '" title="' + esc(tip) + '">' + txt + '</div>';
    };
    return '<div class="ebtns">' + b('up', '▲', T('Move up')) + b('down', '▼', T('Move down')) +
      b('hide', hidden ? '🙈' : '👁', hidden ? T('👁 Show') : T('🙈 Hide')) + '</div>';
  }

  function appendItems() {
    var box = $('items'), end = Math.min(S.list.length, S.rendered + CHUNK), html = [];
    for (var i = S.rendered; i < end; i++) html.push(itemHtml(S.list[i], i));
    var more = box.querySelector('[data-act="more"]');
    if (more) { if (Nav.cur === more) Nav.cur = null; more.parentNode.removeChild(more); }
    box.insertAdjacentHTML('beforeend', html.join(''));
    S.rendered = end;
    if (end < S.list.length)
      box.insertAdjacentHTML('beforeend', '<div class="more li" data-f data-zone="items" data-act="more">' + T('▼ Show more ({0})', S.list.length - end) + '</div>');
    lazyImages(box);
  }

  function itemEl(c) {
    var i = S.list.indexOf(c);
    if (i < 0) return null;
    if (i >= S.rendered) { while (S.rendered <= i) appendItems(); }
    return $('items').querySelector('[data-act="item"][data-i="' + i + '"]');
  }

  function refreshItem(c) {
    var el = itemEl(c);
    if (!el) return;
    var wasFocus = Nav.cur === el;
    var tmp = document.createElement('div');
    tmp.innerHTML = itemHtml(c, +el.getAttribute('data-i'));
    var nel = tmp.firstChild;
    var old = el.parentNode.classList.contains('erow') ? el.parentNode : el;
    old.parentNode.replaceChild(nel, old);
    lazyImages(nel);
    var target = nel.getAttribute('data-act') === 'item' ? nel : nel.querySelector('[data-act="item"]');
    if (wasFocus) { Nav.cur = null; Nav.focus(target); }
  }

  function markPlaying() {
    [].forEach.call($('items').querySelectorAll('[data-act="item"]'), function (el) {
      el.classList.toggle('playing', S.list[+el.getAttribute('data-i')] === S.playing && !!S.playing);
    });
  }

  var io = window.IntersectionObserver ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); loadImg(e.target); } });
  }, { rootMargin: '300px' }) : null;
  function loadImg(im) {
    var s = im.getAttribute('data-src');
    if (!s) return;
    im.removeAttribute('data-src');
    im.onerror = function () { im.style.visibility = 'hidden'; };
    im.src = s;
  }
  function lazyImages(root) {
    var imgs = root.tagName === 'IMG' ? [root] : root.querySelectorAll('img[data-src]');
    [].forEach.call(imgs, function (im) { if (io) io.observe(im); else loadImg(im); });
  }

  function catActivate(i) {
    var c = S.catList[i];
    if (!c) return;
    if (c.v === 'new') { addGroup(); return; }
    if (S.edit && c.g) { catMenu(c.g); return; }
    if (!sameCat(c) || !S.list.length) selectCat(i);
    if (c.g && c.g.locked && !S.unlocked) { unlock(); return; }
    setMPane('items');
    var t = itemEl(S.playing) || itemEl(S.selected) || $('items').querySelector('[data-f]');
    if (t) Nav.focus(t);
  }

  function unlock() {
    askPin().then(function (ok) { if (ok) { renderCats(); setMPane('items'); var f = $('items').querySelector('[data-f]'); if (f) Nav.focus(f); } });
  }

  function itemActivate(i) {
    var c = S.list[i];
    if (!c) return;
    if (S.edit) { itemMenu(c); return; }
    if (S.section === 'live') {
      if (S.playing === c && S.kind === 'live' && !android) goFull();
      else playLive(c);
    } else if (c.series_id && !c.url) {
      showInfo(c); setMPane('detail');
    } else if (S.selected === c && !isMobile()) {
      playVod(c, null, 'ask');
    } else {
      showInfo(c); setMPane('detail'); Nav.focus($('i-play'));
    }
  }

  function sideAction(kind, act, i) {
    if (kind === 'cat') {
      var g = S.catList[i] && S.catList[i].g;
      if (!g) return;
      var other = i;
      if (act === 'hide') g.hidden = !g.hidden;
      else {
        var arr = S.data.groups, idx = [];
        arr.forEach(function (x, j) { if (x.section === S.section) idx.push(j); });
        var pos = idx.indexOf(arr.indexOf(g)), np = pos + (act === 'up' ? -1 : 1);
        if (np < 0 || np >= idx.length) return;
        var t = arr[idx[pos]]; arr[idx[pos]] = arr[idx[np]]; arr[idx[np]] = t;
        other = i + (act === 'up' ? -1 : 1);
        var tc = S.catList[i]; S.catList[i] = S.catList[other]; S.catList[other] = tc;
      }
      saveAll();
      redrawRows($('cats'), function (k) { return catRowHtml(S.catList[k], k); }, other === i ? [i] : [i, other], 'cat-' + act, other);
    } else {
      var grp = S.cur && S.cur.g, ch = grp && grp.channels, c = S.list[i];
      if (!c || !ch) return;
      var oth = i;
      if (act === 'hide') c.hidden = !c.hidden;
      else {
        var a = ch.indexOf(c), z = a + (act === 'up' ? -1 : 1);
        if (z < 0 || z >= ch.length) return;
        var t2 = ch[a]; ch[a] = ch[z]; ch[z] = t2;
        oth = i + (act === 'up' ? -1 : 1);
        var tl = S.list[i]; S.list[i] = S.list[oth]; S.list[oth] = tl;
        if (oth >= S.rendered) appendItems();
      }
      saveAll();
      redrawRows($('items'), function (k) { return itemHtml(S.list[k], k); }, oth === i ? [i] : [i, oth], 'item-' + act, oth);
      var cnt = catEl(grp);
      if (cnt && cnt.querySelector('.ct')) cnt.querySelector('.ct').textContent = visibleCount(grp);
    }
  }

  function catOptions(g) {
    modal({ title: gname(g), list: [{ label: T('🙈 Hide'), value: 'hide' }, { label: g.locked ? T('🔓 Unlock') : T('🔒 Lock with PIN'), value: 'lock' },
      { label: T('☑ Manage') + ' – ' + T('Channels ›'), value: 'manage' }] }).then(function (v) {
      if (v === 'hide') { g.hidden = true; rebuild(); saveAll(); S.cur = null; renderCats(); focusCurCat(); toast(T('Hidden – show it again with ✏️ Edit')); }
      else if (v === 'lock') askPin().then(function (ok) { if (ok) { g.locked = !g.locked; rebuild(); saveAll(); renderCats(); focusCurCat(); } });
      else if (v === 'manage') openManage('chans', g, null, 'browse');
    });
  }

  function itemOptions(c) {
    var fav = S.data.favorites.indexOf(c.key) >= 0;
    modal({ title: c.name, list: [{ label: T('▶ Play'), value: 'play' }, { label: fav ? T('☆ Remove from favorites') : T('⭐ Add to favorites'), value: 'fav' },
      { label: T('🙈 Hide'), value: 'hide' }] })
      .then(function (v) {
        if (v === 'play') itemActivate(S.list.indexOf(c));
        else if (v === 'fav') toggleFav(c);
        else if (v === 'hide') {
          var i0 = S.list.indexOf(c);
          c.hidden = true; rebuild(); saveAll(); renderItems();
          var nx = $('items').querySelector('[data-act="item"][data-i="' + Math.min(i0, S.list.length - 1) + '"]');
          if (nx) Nav.focus(nx); else focusCurCat();
          toast(T('Hidden – show it again with ✏️ Edit'));
        }
      });
  }

  var searchT;
  function runSearch() {
    var q = $('b-search').value.trim().toLowerCase();
    if (!q) { if (S.cur && S.cur.v === 'search') { S.cur = null; renderCats(); } return; }
    if (S.edit) return;
    S.cur = { v: 'search', q: q };
    [].forEach.call($('cats').children, function (el) { el.classList.remove('sel'); });
    renderItems();
    setMPane('items');
  }

  // ───────────────────────── favorites / recent ─────────────────────────
  function toggleFav(c) {
    if (!c) return;
    var f = S.data.favorites, i = f.indexOf(c.key);
    if (i >= 0) { f.splice(i, 1); toast(T('Removed from favorites')); } else { f.unshift(c.key); toast(T('⭐ Added to favorites')); }
    saveData();
    if (S.screen === 'browse') {
      if (S.cur && S.cur.v === 'fav') renderItems(); else refreshItem(c);
      if (S.selected === c) updateFavBtn();
    }
  }
  function addRecent(c) {
    var r = S.data.recent, i = r.indexOf(c.key);
    if (i >= 0) r.splice(i, 1);
    r.unshift(c.key);
    if (r.length > RECENT_LIMIT) r.length = RECENT_LIMIT;
    saveData();
  }
  function updateFavBtn() {
    var c = S.selected;
    $('i-fav').textContent = c && S.data.favorites.indexOf(c.key) >= 0 ? T('★ In favorites') : T('⭐ Favorite');
  }

  // ───────────────────────── info panel (movies / series) ─────────────────────────
  function clearInfo() {
    $('i-title').textContent = T('Choose a title');
    $('i-meta').textContent = ''; $('i-plot').textContent = '';
    $('i-poster').removeAttribute('src');
    ['i-play', 'i-resume', 'i-fav'].forEach(function (id) { $(id).classList.add('hidden'); });
    $('i-seasons').innerHTML = ''; $('i-eps').innerHTML = '';
  }

  function setPoster(url) {
    var im = $('i-poster');
    im.style.visibility = 'visible';
    im.onerror = function () { im.style.visibility = 'hidden'; };
    if (url) im.src = url; else im.removeAttribute('src');
  }

  function showInfo(c) {
    if (!c) return;
    S.selected = c; S.seasons = []; S.season = 0;
    var series = !!(c.series_id && !c.url);
    $('i-title').textContent = c.name;
    $('i-meta').textContent = ''; $('i-plot').textContent = '';
    setPoster(c.logo);
    $('i-play').classList.toggle('hidden', series);
    $('i-fav').classList.remove('hidden');
    var pos = S.data.positions[c.key];
    $('i-resume').classList.toggle('hidden', series || !pos);
    if (pos) $('i-resume').textContent = T('⏯ Resume {0}', fmt(pos));
    updateFavBtn();
    $('i-seasons').innerHTML = ''; $('i-eps').innerHTML = '';
    var src = source();
    if (src && src.type === 'xtream' && (c.stream_id || c.series_id)) {
      $('i-plot').textContent = T('Loading info…');
      var p = series ? Core.xtSeriesInfo(src, c.series_id)
        : Core.xtVodInfo(src, c.stream_id).then(function (info) { return { info: info, seasons: [] }; });
      p.then(function (res) { if (S.selected === c) fillInfo(c, res, series); })['catch'](function () {
        if (S.selected === c) $('i-plot').textContent = series ? T('Could not load the episodes.') : T('No info available.');
      });
    }
  }

  function fillInfo(c, res, series) {
    var info = res.info || {}, meta = [];
    [['releasedate', ''], ['releaseDate', ''], ['genre', ''], ['duration', '⏱ '], ['rating', '★ ']].forEach(function (k) {
      var v = info[k[0]];
      if (v && String(v) !== '0' && meta.indexOf(k[1] + v) < 0) meta.push(k[1] + v);
    });
    if (info.director) meta.push(T('Director: {0}', info.director));
    if (info.cast) meta.push(T('Cast: {0}', info.cast));
    $('i-meta').textContent = meta.join('  ·  ');
    $('i-plot').textContent = info.plot || info.description || '';
    var big = info.movie_image || info.cover_big || info.cover;
    if (big) setPoster(big);
    if (series) {
      S.seasons = res.seasons;
      $('i-seasons').innerHTML = res.seasons.map(function (s, i) {
        return '<div class="btn' + (i === 0 ? ' on' : '') + '" data-f data-zone="seasons" data-act="season" data-i="' + i + '">' + esc(T('Season {0}', s.season)) + '</div>';
      }).join('');
      if (!res.seasons.length) $('i-plot').textContent = ($('i-plot').textContent + '\n\n' + T('No episodes found.')).trim();
      renderEpisodes(0);
    }
  }

  function renderEpisodes(si) {
    S.season = si;
    [].forEach.call($('i-seasons').children, function (el, j) { el.classList.toggle('on', j === si); });
    var s = S.seasons[si];
    $('i-eps').innerHTML = s ? s.episodes.map(function (e, i) {
      var pos = S.data.positions[S.selected.key + '|' + e.id];
      return '<div class="li" data-f data-zone="eps" data-act="ep" data-i="' + i + '"><span class="tx">' + esc(e.label) + '</span>' +
        (pos ? '<span class="ct">⏯ ' + fmt(pos) + '</span>' : '') + '</div>';
    }).join('') : '';
  }

  // ───────────────────────── playback ─────────────────────────
  function streamUrl(c) {
    var src = source(), e = S.by[c.key];
    if (src && src.type === 'xtream' && c.stream_id && e && e.g.section === 'live') {
      var b = Core.xtBase(src), f = settings().liveFormat;
      if (f === 'auto') f = autoFormat();
      return b.base + '/live/' + b.u + '/' + b.p + '/' + c.stream_id + '.' + f;
    }
    return c.url;
  }

  function placeMini() {
    var r = $('preview').getBoundingClientRect(), P = $('player');
    P.style.left = r.left + 'px'; P.style.top = r.top + 'px'; P.style.width = r.width + 'px'; P.style.height = r.height + 'px';
    Player.setRect({ left: r.left, top: r.top, width: r.width, height: r.height });
  }

  function openPlayer(mode) {
    var P = $('player');
    P.classList.remove('hidden');
    if (mode === 'mini') {
      P.classList.remove('full'); P.classList.add('mini');
      S.full = false; document.body.classList.remove('playing-full');
      placeMini();
    } else {
      P.classList.remove('mini'); P.classList.add('full');
      P.style.left = P.style.top = P.style.width = P.style.height = '';
      S.full = true; document.body.classList.add('playing-full');
      Player.setRect(null);
      showOsd();
    }
  }
  function goFull() { if (S.playing) { openPlayer('full'); updateOsd(); } }
  function exitFull() {
    if (S.kind === 'live' && S.screen === 'browse' && S.section === 'live' && !isMobile()) {
      openPlayer('mini');
      var el = itemEl(S.playing); if (el) Nav.focus(el);
    } else closePlayer();
  }

  function closePlayer() {
    saveVodPos();
    Player.stop();
    $('player').classList.add('hidden');
    $('player').classList.remove('full', 'mini');
    document.body.classList.remove('playing-full');
    S.full = false;
    var wasVod = S.kind === 'vod' || S.kind === 'vod-done';
    S.playing = null; S.kind = null; S.posKey = null;
    $('o-msg').textContent = ''; $('o-sub').textContent = '';
    markPlaying();
    $('pv-title').textContent = ''; $('pv-epg').textContent = '';
    if (wasVod && S.selected) {
      var c = S.selected, si = S.season;
      var pos = S.data.positions[c.key];
      $('i-resume').classList.toggle('hidden', !pos || !!c.series_id);
      if (pos) $('i-resume').textContent = T('⏯ Resume {0}', fmt(pos));
      var target = $('i-play');
      if (S.seasons.length) { renderEpisodes(si); target = $('i-eps').children[S.epIdx || 0] || target; }
      Nav.reset(visible(target) ? target : itemEl(c));
    }
  }

  function playLive(c) {
    saveVodPos();
    S.playing = c; S.kind = 'live'; S.posKey = null;
    S.zap = S.list.filter(function (x) { return !x.hidden; });
    if (S.zap.indexOf(c) < 0) S.zap = [c];
    addRecent(c);
    markPlaying();
    $('pv-title').textContent = (S.zap.indexOf(c) + 1) + '. ' + c.name;
    $('pv-epg').textContent = ''; $('o-epg').textContent = '';
    loadEpg(c);
    if (android) {
      Player.nativePlay({ lang: I18N.lang(), player: settings().player, live: true, index: S.zap.indexOf(c), startMs: 0,
        items: S.zap.map(function (x) { return { url: streamUrl(x), title: x.name, key: x.key }; }) });
      return;
    }
    if (!S.full) openPlayer(isMobile() || S.screen !== 'browse' ? 'full' : 'mini');
    $('o-msg').textContent = T('Loading…');
    Player.play(streamUrl(c), { live: true });
    updateOsd();
    if (S.full) showOsd();
  }

  function playVod(c, ep, how) {
    var url = ep ? ep.url : c.url;
    if (!url) return;
    var pk = ep ? c.key + '|' + ep.id : c.key, start = S.data.positions[pk] || 0;
    var go = function (st) {
      saveVodPos();
      S.playing = c; S.kind = 'vod'; S.posKey = pk;
      S.vodTitle = ep ? c.name + ' · S' + S.seasons[S.season].season + ' ' + ep.label : c.name;
      addRecent(c);
      if (android) {
        Player.nativePlay({ lang: I18N.lang(), player: settings().player, live: false, index: 0, startMs: st, items: [{ url: url, title: S.vodTitle, key: pk }] });
        return;
      }
      openPlayer('full');
      $('o-msg').textContent = T('Loading…'); $('o-epg').textContent = '';
      Player.play(url, { live: false, startMs: st });
      updateOsd();
    };
    if (how === 'start' || !start) go(0);
    else if (how === 'resume') go(start);
    else modal({ title: T('Continue watching?'), text: T('You stopped at {0}.', fmt(start)),
      buttons: [{ label: T('⏯ Resume'), value: 'r', primary: true }, { label: T('⏮ From start'), value: 's' }] })
      .then(function (v) { if (v === 'r') go(start); else if (v === 's') go(0); });
  }

  function saveVodPos() {
    if (S.kind !== 'vod' || android || !S.posKey) return;
    var t = Player.time(), d = Player.duration(), p = S.data.positions;
    if (t > 60000 && (d <= 0 || t < d - 120000)) p[S.posKey] = t; else delete p[S.posKey];
    saveData();
  }

  function loadEpg(c) {
    var src = source();
    if (!(src && src.type === 'xtream' && c.stream_id)) return;
    Core.xtShortEpg(src, c.stream_id).then(function (l) {
      if (S.playing !== c || !l.length) return;
      var t = T('NOW') + '   ' + l[0] + (l[1] ? '\n' + T('NEXT') + '  ' + l[1] : '');
      $('pv-epg').textContent = t; $('o-epg').textContent = t;
    })['catch'](function () { /* no EPG */ });
  }

  function zap(d) {
    var z = S.zap;
    if (S.kind !== 'live' || !z.length) return;
    var i = z.indexOf(S.playing);
    playLive(z[(i + d + z.length) % z.length]);
  }

  var numT;
  function numEntry(n) {
    if (S.kind !== 'live' && !(S.screen === 'browse' && S.section === 'live')) return;
    S.numBuf = (S.numBuf + n).slice(-4);
    $('o-num').textContent = S.numBuf;
    if (!S.full) toast(T('Channel {0}', S.numBuf));
    clearTimeout(numT);
    numT = setTimeout(function () {
      var list = S.kind === 'live' ? S.zap : S.list.filter(function (x) { return !x.hidden; });
      var c = list[parseInt(S.numBuf, 10) - 1];
      S.numBuf = ''; $('o-num').textContent = '';
      if (c) playLive(c); else toast(T('No such channel'));
    }, 1500);
  }

  function showOsd() { S.osdT = Date.now(); $('osd').classList.remove('off'); }
  function updateOsd() {
    var live = S.kind === 'live', c = S.playing;
    $('o-title').textContent = !c ? '' : live ? (S.zap.indexOf(c) + 1) + '. ' + c.name : S.vodTitle;
    $('o-prog').classList.toggle('hidden', live);
    [].forEach.call(document.querySelectorAll('[data-pact="prev"],[data-pact="next"]'), function (b) { b.classList.toggle('hidden', !live); });
    [].forEach.call(document.querySelectorAll('[data-pact="back10"],[data-pact="fwd30"]'), function (b) { b.classList.toggle('hidden', live); });
  }
  function seekBy(sec) { if (S.kind === 'vod') { Player.seek(Player.time() + sec * 1000); showOsd(); } }

  function trackMenu(kind) {
    var t = Player.tracks(kind);
    if (!t.length) { toast(kind === 'audio' ? T('No other audio tracks') : T('No subtitles')); return; }
    modal({ title: kind === 'audio' ? T('Audio track') : T('Subtitles'),
      list: t.map(function (x) { return { label: (x.active ? '✓ ' : '   ') + (x.id < 0 ? T('Off') : x.name), value: String(x.id) }; }) })
      .then(function (v) { if (v != null) Player.selectTrack(kind, parseInt(v, 10)); });
  }

  function playerAction(a) {
    showOsd();
    if (a === 'prev') zap(-1);
    else if (a === 'next') zap(1);
    else if (a === 'pause') Player.togglePause();
    else if (a === 'back10') seekBy(-10);
    else if (a === 'fwd30') seekBy(30);
    else if (a === 'audio') trackMenu('audio');
    else if (a === 'subs') trackMenu('text');
    else if (a === 'fav') toggleFav(S.playing);
    else if (a === 'close') exitFull();
  }

  function playerKey(k) {
    showOsd();
    if (k === 38) { if (S.kind === 'live') zap(-1); }
    else if (k === 40) { if (S.kind === 'live') zap(1); }
    else if (inArr(k, CH_UP)) zap(1);
    else if (inArr(k, CH_DOWN)) zap(-1);
    else if (k === 37) seekBy(-10);
    else if (k === 39) seekBy(30);
    else if (k === 13) { if (S.kind === 'vod') Player.togglePause(); }
    else if (k === 10252 || k === 415 || k === 19 || k === 32) Player.togglePause();
    else if (k === 417) seekBy(60);
    else if (k === 412) seekBy(-60);
    else if (k === 413) closePlayer();
    else if (k === 404 || k === 71) trackMenu('audio');
    else if (k === 405 || k === 89) trackMenu('text');
    else if (k === 403 || k === 82) toggleFav(S.playing);
    else if (k >= 48 && k <= 57) numEntry(k - 48);
    else return false;
    return true;
  }

  Player.on('playing', function () { $('o-msg').textContent = ''; });
  Player.on('buffering', function (b) { $('o-msg').textContent = b ? T('Loading…') : ''; });
  Player.on('subtitle', function (t) { $('o-sub').textContent = t || ''; });
  Player.on('error', function () {
    $('o-msg').textContent = T('⚠ This stream could not be played.\nIt may be offline, or your account limit is reached.');
    if (S.full) showOsd();
  });
  Player.on('ended', function () {
    if (S.kind === 'vod') { delete S.data.positions[S.posKey]; saveData(); S.kind = null; closePlayer(); }
    else $('o-msg').textContent = T('Stream ended');
  });

  // ───────────────────────── manage (checklist: select all / none, hide, delete) ─────────────────────────
  var MG = null;
  function openManage(mode, g, section, from, parent) {
    if (section) S.section = section;
    if (!S.data) return;
    var objs = mode === 'cats' ? secGroups() : g.channels;
    MG = { mode: mode, group: g, rows: objs.map(function (o) { return { obj: o, on: !o.hidden }; }),
      view: [], rendered: 0, dirty: false, from: from || S.screen, parent: parent || null };
    $('mg-title').textContent = mode === 'cats' ? T('Manage categories – {0}', T(SECTIONS[S.section][1])) : T('Manage channels – {0}', gname(g));
    $('mg-filter').value = '';
    showScreen('manage', false);
    mgFilter();
    Nav.reset($('mg-list').querySelector('[data-f]') || $('s-manage').querySelector('[data-act="mg-all"]'));
  }
  function mgFilter() {
    var raw = $('mg-filter').value.trim(), q = raw.toLowerCase();
    // "GR", "DE", "UK"… typed in capitals = exact country code (so "GR" does not also match "Group")
    var code = /^[A-Z0-9]{2,4}$/.test(raw) ? new RegExp('(^|[^A-Za-z0-9])' + raw + '([^A-Za-z0-9]|$)') : null;
    MG.view = [];
    MG.rows.forEach(function (r, i) {
      var n = MG.mode === 'cats' ? gname(r.obj) : r.obj.name;
      if (!raw || (code ? code.test(n) : n.toLowerCase().indexOf(q) >= 0)) MG.view.push(i);
    });
    $('mg-list').innerHTML = '';
    $('mg-list').scrollTop = 0;
    MG.rendered = 0;
    mgAppend();
    mgCount();
  }
  function mgRowHtml(i, vi) {
    var r = MG.rows[i], o = r.obj, cats = MG.mode === 'cats';
    return '<div class="mrow"><div class="li chk' + (r.on ? ' on' : '') + '" data-f data-zone="mg" data-act="mg-toggle" data-i="' + i + '" data-vi="' + vi + '">' +
      '<span class="box">' + (r.on ? '☑' : '☐') + '</span><span class="tx">' + esc(cats ? gname(o) : o.name) + '</span>' +
      (cats ? '<span class="ct">' + o.channels.length + '</span>' : '') + '</div>' +
      (cats ? '<div class="btn mini" data-f data-zone="mgc" data-act="mg-chans" data-i="' + i + '">' + esc(T('Channels ›')) + '</div>' : '') + '</div>';
  }
  function mgAppend() {
    var box = $('mg-list'), end = Math.min(MG.view.length, MG.rendered + 200), h = [];
    for (var k = MG.rendered; k < end; k++) h.push(mgRowHtml(MG.view[k], k));
    var more = box.querySelector('[data-act="mg-more"]');
    if (more) { if (Nav.cur === more) Nav.cur = null; more.parentNode.removeChild(more); }
    box.insertAdjacentHTML('beforeend', h.join(''));
    MG.rendered = end;
    if (end < MG.view.length)
      box.insertAdjacentHTML('beforeend', '<div class="more li" data-f data-zone="mg" data-act="mg-more">' + T('▼ Show more ({0})', MG.view.length - end) + '</div>');
  }
  function mgPaint(el) {
    var r = MG.rows[+el.getAttribute('data-i')];
    el.classList.toggle('on', r.on);
    el.querySelector('.box').textContent = r.on ? '☑' : '☐';
  }
  function mgCount() {
    var on = MG.rows.filter(function (r) { return r.on; }).length;
    $('mg-count').textContent = T('{0} of {1} selected', on, MG.rows.length);
  }
  function mgToggle(el) {
    var r = MG.rows[+el.getAttribute('data-i')];
    r.on = !r.on; MG.dirty = true;
    mgPaint(el); mgCount();
  }
  function mgSetAll(on) {
    MG.view.forEach(function (i) { MG.rows[i].on = on; });
    MG.dirty = true;
    [].forEach.call($('mg-list').querySelectorAll('[data-act="mg-toggle"]'), mgPaint);
    mgCount();
  }
  function mgApply() {
    var shown = 0, hid = 0;
    MG.rows.forEach(function (r) { r.obj.hidden = !r.on; if (r.on) shown++; else hid++; });
    MG.dirty = false;
    rebuild(); saveAll(true);
    return [shown, hid];
  }
  function mgSave() {
    var n = mgApply();
    toast(T('Saved: {0} shown, {1} hidden', n[0], n[1]));
    mgClose();
  }
  function mgDelete() {
    var del = MG.rows.filter(function (r) { return !r.on; });
    if (!del.length) { toast(T('Nothing selected to delete')); return; }
    confirmBox(T('🗑 Delete unchecked'), T('Delete {0} unchecked items permanently?\nHidden items can be shown again later – deleted ones cannot (they also stay deleted after a reload).', del.length), T('Delete'))
      .then(function (ok) {
        if (!ok) return;
        var objs = del.map(function (r) { return r.obj; });
        if (MG.mode === 'cats') removeGroups(objs); else removeChannels(MG.group, objs);
        MG.rows = MG.rows.filter(function (r) { return r.on; });
        MG.rows.forEach(function (r) { r.obj.hidden = false; });
        MG.dirty = false;
        rebuild(); saveAll(true);
        toast(T('Deleted: {0}', del.length));
        $('mg-filter').value = '';
        mgFilter();
        Nav.reset($('mg-list').querySelector('[data-f]') || $('s-manage').querySelector('[data-act="mg-save"]'));
      });
  }
  function mgChans(i) {
    if (MG.dirty) mgApply();
    var g = MG.rows[i].obj;
    openManage('chans', g, null, 'manage', MG);
  }
  function mgClose(force) {
    if (!MG) return;
    if (MG.dirty && !force) {
      modal({ title: T('Save changes?'), buttons: [{ label: T('Save'), value: 's', primary: true }, { label: T('Discard'), value: 'd' }, { label: T('Cancel'), value: null }] })
        .then(function (v) { if (v === 's') mgSave(); else if (v === 'd') mgClose(true); });
      return;
    }
    var parent = MG.parent, from = MG.from, g = MG.group;
    if (parent) {
      openManage('cats', null, null, parent.from);
      var el = null;
      MG.rows.forEach(function (r, i) { if (r.obj === g) el = $('mg-list').querySelector('[data-act="mg-chans"][data-i="' + i + '"]'); });
      if (el) Nav.focus(el);
      return;
    }
    MG = null;
    if (from === 'browse') {
      showScreen('browse', false);
      S.cur = null;
      renderCats();
      focusCurCat();
    } else showScreen(from === 'manage' ? 'home' : (from || 'home'));
  }

  // ───────────────────────── edit mode ─────────────────────────
  function toggleEdit() {
    if (!S.edit && !S.unlocked && secGroups().some(function (g) { return g.locked; })) {
      askPin().then(function (ok) { if (ok) toggleEdit(); });
      return;
    }
    S.edit = !S.edit;
    $('s-browse').classList.toggle('editing', S.edit);
    $('b-edit').textContent = S.edit ? T('✅ Done') : T('✏️ Edit');
    $('b-search').value = '';
    if (S.cur && !S.cur.g) S.cur = null;
    rebuild(); saveAll();
    renderCats();
    setMPane('cats');
    focusCurCat();
    toast(S.edit ? T('Edit mode: press OK on a category or channel for options') : T('Changes saved'));
  }

  function catMenu(g) {
    modal({ title: gname(g), list: [{ label: T('↕ Move (▲▼)'), value: 'move' }, { label: T('✎ Rename'), value: 'rename' },
      { label: g.hidden ? T('👁 Show') : T('🙈 Hide'), value: 'hide' }, { label: g.locked ? T('🔓 Unlock') : T('🔒 Lock with PIN'), value: 'lock' },
      { label: T('☑ Manage') + ' – ' + T('Channels ›'), value: 'manage' },
      { label: T('🔤 Sort channels A–Z'), value: 'sortch' }, { label: T('🔤 Sort all categories A–Z'), value: 'sortcat' },
      { label: T('🗑 Delete'), value: 'delete' }] }).then(function (v) {
      if (v === 'move') startMove('cat', g);
      else if (v === 'rename') askText(T('Rename category'), g.name).then(function (n) { if (n) { g.name = n; afterEdit(g); } });
      else if (v === 'hide') { g.hidden = !g.hidden; afterEdit(g); }
      else if (v === 'lock') askPin().then(function (ok) { if (ok) { g.locked = !g.locked; afterEdit(g); } });
      else if (v === 'manage') openManage('chans', g);
      else if (v === 'sortch') { g.channels.sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }); }); afterEdit(g); toast(T('Sorted A–Z')); }
      else if (v === 'sortcat') {
        var arr = S.data.groups, idx = [], mine = [];
        arr.forEach(function (x, j) { if (x.section === S.section) { idx.push(j); mine.push(x); } });
        mine.sort(function (a, b) { return gname(a).localeCompare(gname(b), undefined, { numeric: true, sensitivity: 'base' }); });
        idx.forEach(function (j, k) { arr[j] = mine[k]; });
        afterEdit(g); toast(T('Sorted A–Z'));
      }
      else if (v === 'delete') confirmBox(T('Delete category'), T('Delete “{0}” with {1} items?', gname(g), g.channels.length), T('Delete'))
        .then(function (ok) { if (ok) { removeGroups([g]); S.cur = null; afterEdit(null); } });
    });
  }

  function itemMenu(c) {
    var g = S.cur && S.cur.g;
    if (!g) return;
    modal({ title: c.name, list: [{ label: T('↕ Move (▲▼)'), value: 'move' }, { label: T('✎ Rename'), value: 'rename' },
      { label: c.hidden ? T('👁 Show') : T('🙈 Hide'), value: 'hide' }, { label: T('➜ Move to another category'), value: 'to' },
      { label: S.data.favorites.indexOf(c.key) >= 0 ? T('☆ Remove from favorites') : T('⭐ Add to favorites'), value: 'fav' },
      { label: T('🗑 Delete'), value: 'delete' }] }).then(function (v) {
      if (v === 'move') startMove('item', c);
      else if (v === 'rename') askText(T('Rename'), c.name).then(function (n) { if (n) { c.name = n; afterEdit(g, c); } });
      else if (v === 'hide') { c.hidden = !c.hidden; afterEdit(g, c); }
      else if (v === 'fav') toggleFav(c);
      else if (v === 'to') {
        var others = secGroups().filter(function (x) { return x !== g; });
        if (!others.length) { toast(T('Create another category first')); return; }
        modal({ title: T('Move “{0}” to', c.name), list: others.map(function (x, i) { return { label: gname(x), value: String(i) }; }) })
          .then(function (iv) {
            if (iv == null) return;
            g.channels.splice(g.channels.indexOf(c), 1);
            others[+iv].channels.push(c);
            afterEdit(g);
          });
      } else if (v === 'delete') confirmBox(T('Delete'), T('Delete “{0}”?', c.name), T('Delete'))
        .then(function (ok) { if (ok) { removeChannels(g, [c]); afterEdit(g); } });
    });
  }

  function afterEdit(g, c) {
    rebuild(); saveAll();
    if (g) S.cur = { g: g };
    renderCats();
    var el = c ? itemEl(c) : null;
    Nav.focus(el || catEl(g) || $('cats').firstChild);
  }

  function addGroup() {
    askText(T('New category name'), '').then(function (n) {
      if (!n) return;
      var g = Core.newGroup(n, S.section, true, 'custom:' + uid());
      var groups = S.data.groups, cur = S.cur && S.cur.g, idx = cur ? groups.indexOf(cur) + 1 : groups.length;
      groups.splice(idx, 0, g);
      afterEdit(g);
    });
  }

  function startMove(kind, obj) {
    S.move = { kind: kind, obj: obj };
    $('move-text').textContent = T('↕ Moving “{0}” – ▲▼ then OK', obj.name);
    $('movebar').classList.remove('hidden');
    Nav.focus(kind === 'cat' ? catEl(obj) : itemEl(obj));
  }
  function moveStep(d) {
    var m = S.move;
    if (!m) return;
    if (m.kind === 'cat') {
      var arr = S.data.groups, idx = [];
      arr.forEach(function (g, i) { if (g.section === S.section) idx.push(i); });
      var pos = idx.indexOf(arr.indexOf(m.obj)), np = pos + d;
      if (np < 0 || np >= idx.length) return;
      var t = arr[idx[pos]]; arr[idx[pos]] = arr[idx[np]]; arr[idx[np]] = t;
      S.cur = { g: m.obj };
      renderCats();
      Nav.focus(catEl(m.obj));
    } else {
      var ch = S.cur.g.channels, i = ch.indexOf(m.obj), j = i + d;
      if (j < 0 || j >= ch.length) return;
      var t2 = ch[i]; ch[i] = ch[j]; ch[j] = t2;
      renderItems();
      Nav.focus(itemEl(m.obj));
    }
    saveAll();
  }
  function endMove() {
    S.move = null;
    $('movebar').classList.add('hidden');
    rebuild(); saveAll(true);
    toast(T('Saved'));
  }

  // ───────────────────────── back / exit ─────────────────────────
  function exitApp() {
    saveData(true);
    try {
      if (window.tizen && tizen.application) { tizen.application.getCurrentApplication().exit(); return; }
      if (window.webOS && webOS.platformBack) { webOS.platformBack(); return; }
      if (window.AndroidApp && AndroidApp.exit) { AndroidApp.exit(); return; }
    } catch (e) { /* */ }
    window.close();
  }

  function back() {
    if (modalOpen()) { if (!(M.opts && M.opts.noClose)) closeModal(null); return; }
    if (S.full) { exitFull(); return; }
    if (S.move) { endMove(); return; }
    var z = Nav.cur && Nav.cur.getAttribute('data-zone');
    switch (S.screen) {
      case 'browse':
        if (isMobile() && S.mpane !== 'cats') {
          var to = S.mpane === 'detail' ? 'items' : 'cats';
          setMPane(to);
          Nav.reset(to === 'items' ? (itemEl(S.selected) || $('items').querySelector('[data-f]')) : catEl());
          return;
        }
        if (S.cur && S.cur.v === 'search') { $('b-search').value = ''; S.cur = null; renderCats(); focusCurCat(); return; }
        if (z === 'info' || z === 'eps' || z === 'seasons') { Nav.focus(itemEl(S.selected) || $('items').querySelector('[data-f]')); return; }
        if (z === 'items') { focusCurCat(); return; }
        if (S.edit) { toggleEdit(); return; }
        closePlayer();
        showScreen('home', Nav.last['home:tiles']);
        return;
      case 'add': showScreen('playlists'); return;
      case 'manage': mgClose(); return;
      case 'playlists': case 'settings': showScreen('home'); return;
      default:
        confirmBox(T('Exit'), T('Close Free IPTV Player?'), T('Exit')).then(function (ok) { if (ok) exitApp(); });
    }
  }

  // ───────────────────────── actions ─────────────────────────
  function act(a, el) {
    var arg = el.getAttribute('data-arg'), i = +el.getAttribute('data-i');
    switch (a) {
      case 'section': openSection(arg); break;
      case 'playlists': showScreen('playlists'); break;
      case 'settings': showScreen('settings'); break;
      case 'reload': reloadActive(); break;
      case 'home': showScreen('home'); break;
      case 'back': back(); break;
      case 'pl': playlistMenu(arg); break;
      case 'pl-add': openAdd(); break;
      case 'add-type': setAddType(arg); break;
      case 'add-save': addSave(); break;
      case 'edit': toggleEdit(); break;
      case 'manage': openManage('cats', null, null, 'browse'); break;
      case 'mg-back': mgClose(); break;
      case 'mg-toggle': mgToggle(el); break;
      case 'mg-all': mgSetAll(true); break;
      case 'mg-none': mgSetAll(false); break;
      case 'mg-save': mgSave(); break;
      case 'mg-delete': mgDelete(); break;
      case 'mg-chans': mgChans(i); break;
      case 'mg-more': onFocus(el); break;
      case 'set-lang': case 'set-player': settingAction(a); break;
      case 'cat': catActivate(i); break;
      case 'item': itemActivate(i); break;
      case 'cat-up': case 'cat-down': case 'cat-hide': sideAction('cat', a.slice(4), i); break;
      case 'item-up': case 'item-down': case 'item-hide': sideAction('item', a.slice(5), i); break;
      case 'set-account': case 'set-start': settingAction(a); break;
      case 'unlock': unlock(); break;
      case 'more': onFocus(el); break;
      case 'i-play': playVod(S.selected, null, 'start'); break;
      case 'i-resume': playVod(S.selected, null, 'resume'); break;
      case 'i-fav': toggleFav(S.selected); break;
      case 'season': renderEpisodes(i); break;
      case 'ep': S.epIdx = i; playVod(S.selected, S.seasons[S.season].episodes[i], 'ask'); break;
      case 'set-pin': case 'set-format': case 'set-reset': case 'set-code': settingAction(a); break;
      case 'move-up': moveStep(-1); break;
      case 'move-down': moveStep(1); break;
      case 'move-done': endMove(); break;
      case 'm-btn': var b = M.btns[i]; closeModal(b && b.value === '__ok' ? $('m-input').value : (b ? b.value : null)); break;
      case 'm-item': var l = M.opts && M.opts.list && M.opts.list[i]; closeModal(l ? (l.value !== undefined ? l.value : i) : null); break;
    }
  }

  // ───────────────────────── keys ─────────────────────────
  function handleKey(k) {
    if (inArr(k, BACK_KEYS)) { back(); return true; }
    if (modalOpen()) {
      if (k >= 37 && k <= 40) Nav.move(['left', 'up', 'right', 'down'][k - 37]);
      else if (k === 13) activate(Nav.cur);
      else return false;
      return true;
    }
    if (S.full) return playerKey(k);
    if (S.move) {
      if (k === 38) moveStep(-1); else if (k === 40) moveStep(1); else if (k === 13) endMove(); else return false;
      return true;
    }
    if (k >= 37 && k <= 40) { Nav.move(['left', 'up', 'right', 'down'][k - 37]); return true; }
    if (k === 13) { activate(Nav.cur); return true; }
    if (S.screen === 'browse') {
      var cur = Nav.cur && Nav.cur.getAttribute('data-act') === 'item' ? S.list[+Nav.cur.getAttribute('data-i')] : null;
      if (inArr(k, CH_UP)) { zap(1); return true; }
      if (inArr(k, CH_DOWN)) { zap(-1); return true; }
      if (k === 403 || k === 82) { toggleFav(cur || S.selected || S.playing); return true; }
      if (k === 457 || k === 79) {
        var ca = Nav.cur && Nav.cur.getAttribute('data-act') === 'cat' ? S.catList[+Nav.cur.getAttribute('data-i')] : null;
        if (cur && !S.edit) itemOptions(cur);
        else if (ca && ca.g && !S.edit) catOptions(ca.g);
        return true;
      }
      if (k === 70 || k === 10252 || k === 415) { goFull(); return true; }
      if (k >= 48 && k <= 57 && S.section === 'live') { numEntry(k - 48); return true; }
    }
    return false;
  }

  function bindEvents() {
    document.addEventListener('keydown', function (e) {
      var k = e.keyCode, ae = document.activeElement;
      if (ae && ae.tagName === 'INPUT') {
        if (k === 13 || k === 65376) {
          e.preventDefault(); ae.blur();
          if (ae.id === 'm-input') closeModal(ae.value);
          else if (ae.id === 'b-search') runSearch();
          else if (ae.id === 'mg-filter') mgFilter();
          return;
        }
        if (k === 65385 || k === 27 || k === 10009 || k === 461) { e.preventDefault(); ae.blur(); return; }
        if (k === 38 || k === 40) { e.preventDefault(); ae.blur(); Nav.move(k === 38 ? 'up' : 'down'); return; }
        return;
      }
      if (handleKey(k)) e.preventDefault();
    });
    document.addEventListener('click', function (e) {
      var t = e.target;
      var pa = t.closest('[data-pact]');
      if (pa) { playerAction(pa.getAttribute('data-pact')); return; }
      if (t.closest('#player')) { if (S.full) { if ($('osd').classList.contains('off')) showOsd(); else $('osd').classList.add('off'); } else goFull(); return; }
      if (t.id === 'modal' && !(M.opts && M.opts.noClose)) { closeModal(null); return; }
      var el = t.closest('[data-act], input[data-f]');
      if (!el) return;
      if (el.hasAttribute('data-f')) Nav.focus(el);
      activate(el);
    });
    document.addEventListener('contextmenu', function (e) {
      var ce = e.target.closest('[data-act="cat"]');
      if (ce && !S.edit) {
        var cc = S.catList[+ce.getAttribute('data-i')];
        if (cc && cc.g) { e.preventDefault(); Nav.focus(ce); catOptions(cc.g); }
        return;
      }
      var el = e.target.closest('[data-act="item"]');
      if (!el) return;
      e.preventDefault();
      var c = S.list[+el.getAttribute('data-i')];
      if (c) { Nav.focus(el); if (S.edit) itemMenu(c); else itemOptions(c); }
    });
    document.addEventListener('mousemove', function () { if (S.full) showOsd(); });
    $('b-search').addEventListener('input', function () { clearTimeout(searchT); searchT = setTimeout(runSearch, 450); });
    var mgT;
    $('mg-filter').addEventListener('input', function () { clearTimeout(mgT); mgT = setTimeout(function () { if (MG) mgFilter(); }, 300); });
    $('mg-list').addEventListener('scroll', function () {
      var b = $('mg-list');
      if (MG && b.scrollTop + b.clientHeight > b.scrollHeight - 500 && MG.rendered < MG.view.length) mgAppend();
    });
    $('items').addEventListener('scroll', function () {
      var b = $('items');
      if (b.scrollTop + b.clientHeight > b.scrollHeight - 500 && S.rendered < S.list.length) appendItems();
    });
    window.addEventListener('resize', function () { if (!S.full && !$('player').classList.contains('hidden')) placeMini(); });
    window.addEventListener('beforeunload', function () { saveVodPos(); saveData(true); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { saveVodPos(); saveData(true); if (S.playing && !android) closePlayer(); }
    });
    if (window.tizen && tizen.tvinputdevice) {
      ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'ChannelUp', 'ChannelDown',
        'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'Info', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']
        .forEach(function (k) { try { tizen.tvinputdevice.registerKey(k); } catch (e) { /* */ } });
    }
  }

  // ───────────────────────── native (Android) callbacks ─────────────────────────
  window.app = {
    onBack: function () { back(); return 'ok'; },
    onPhonePlaylist: function (json) {
      var it; try { it = JSON.parse(json); } catch (e) { return; }
      if (it && it.source && (it.source.type === 'xtream' || it.source.type === 'm3u')) receivePlaylists([it]);
    },
    onNativeResult: function (json) {
      var r; try { r = JSON.parse(json); } catch (e) { return; }
      if (r.live) {
        var c = S.zap[r.index];
        if (c) { S.playing = c; addRecent(c); markPlaying(); $('pv-title').textContent = (r.index + 1) + '. ' + c.name; loadEpg(c); }
        S.kind = null;
        var el = itemEl(c); if (el) Nav.focus(el);
      } else {
        var p = S.data.positions;
        if (r.pos > 60000 && (r.dur <= 0 || r.pos < r.dur - 120000)) p[r.key] = r.pos; else delete p[r.key];
        saveData();
        S.kind = 'vod-done'; closePlayer();
      }
    },
    _key: handleKey, _state: S
  };

  // ───────────────────────── start ─────────────────────────
  function start() {
    document.body.classList.add(Player.platform);
    if (Player.platform === 'android' || Player.platform === 'tizen' || Player.platform === 'webos') document.body.classList.add('tv-lite');
    Player.init($('player'), $('video'));
    Core.store.get('meta').then(function (m) {
      S.meta = m || { active: null, items: [], settings: {} };
      if (!S.meta.settings) S.meta.settings = {};
      Object.keys(DEFAULT_SETTINGS).forEach(function (k) { if (S.meta.settings[k] == null) S.meta.settings[k] = DEFAULT_SETTINGS[k]; });
      I18N.set(S.meta.settings.lang);
      if (S.meta.settings.player !== 'exo') S.meta.settings.player = 'vlc';   // older versions: 'builtin' / 'external'
      return S.meta.active ? loadData(S.meta.active) : null;
    }).then(function () {
      bindEvents();
      window.__readyMs = Math.round(performance.now());
      window.addEventListener('pagehide', function () { flushSave(); });
      setInterval(tick, 500); tick();
      if (S.meta.items.length) {
        showScreen('home');
        refreshAccount(false);
        var last = settings().startup === 'last' && S.data && S.by[S.data.recent[0]];
        if (last && last.g.section === 'live' && allowed(last)) {
          openSection('live');
          S.cur = { g: last.g };
          renderCats();
          var le = itemEl(last.c);
          if (le) Nav.focus(le);
          playLive(last.c);
        }
      }
      else { showScreen('playlists'); toast(T('Welcome! Add your first playlist.')); }
    })['catch'](function (e) { document.body.innerHTML = '<pre style="color:#fff;padding:2em">Start error: ' + esc(e && e.stack || e) + '</pre>'; });
  }
  start();
})();
