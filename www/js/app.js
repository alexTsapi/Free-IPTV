/* Free IPTV Player – user interface, remote-control navigation, playlists, browsing, player */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  };
  var fmt = Core.fmtMs;
  var SECTIONS = { live: ['📺', 'Live TV'], movie: ['🎬', 'Movies'], series: ['📼', 'Series'] };
  var CHUNK = 120, RECENT_LIMIT = 60, SEARCH_LIMIT = 1000;
  var BACK_KEYS = [8, 27, 10009, 461], CH_UP = [33, 427], CH_DOWN = [34, 428];
  var DEFAULT_SETTINGS = { pin: '0000', liveFormat: 'auto' };
  var android = Player.platform === 'android';

  var S = {
    meta: null, data: null, by: {}, unlocked: false, screen: 'home', section: 'live', cur: null, catList: [],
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
  var saveT;
  function saveData(now) {
    clearTimeout(saveT);
    var id = S.meta.active, data = S.data;
    if (!id || !data) return;
    if (now) Core.store.set('pl_' + id, data);
    else saveT = setTimeout(function () { Core.store.set('pl_' + id, data); }, 400);
  }
  function saveMeta() { Core.store.set('meta', S.meta); }
  function loadData(id) {
    return Core.store.get('pl_' + id).then(function (d) {
      var data = emptyData();
      if (d) for (var k in d) if (d.hasOwnProperty(k)) data[k] = d[k];
      data.groups.forEach(function (g) { if (!g.section) g.section = 'live'; if (g.locked == null) g.locked = false; });
      S.data = data;
      rebuild();
    });
  }
  function rebuild() {
    S.by = {};
    if (!S.data) return;
    S.data.groups.forEach(function (g) { g.channels.forEach(function (c) { S.by[c.key] = { c: c, g: g }; }); });
  }
  function allowed(e) { return e && !(e.g.locked && !S.unlocked) && !e.g.hidden && !e.c.hidden; }

  // ───────────────────────── navigation (spatial, for remotes) ─────────────────────────
  function visible(el) { return !!el && el.offsetParent !== null && (el.offsetWidth > 0 || el.offsetHeight > 0); }
  function modalOpen() { return !$('modal').classList.contains('hidden'); }
  var Nav = {
    cur: null, last: {},
    root: function () { return modalOpen() ? $('modal') : $('s-' + S.screen); },
    cands: function () { return [].slice.call(this.root().querySelectorAll('[data-f]')).filter(visible); },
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
      var c = this.cur, cands = this.cands();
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
      if (zb && zb !== zc) {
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
    if (S.screen !== 'browse') return;
    if (a === 'cat' && !S.edit && !S.move) {
      clearTimeout(catT);
      catT = setTimeout(function () {
        var c = S.catList[+el.getAttribute('data-i')];
        if (c && (c.g || c.v === 'fav' || c.v === 'recent') && !sameCat(c)) selectCat(+el.getAttribute('data-i'));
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
    ['home', 'playlists', 'add', 'browse', 'settings'].forEach(function (n) { $('s-' + n).classList.toggle('active', n === name); });
    if (name === 'home') renderHome();
    if (name === 'playlists') renderPlaylists();
    if (name === 'settings') renderSettings();
    if (focusEl !== false) Nav.reset(focusEl || Nav.last[name + ':' + (name === 'home' ? 'tiles' : '')]);
  }

  function renderHome() {
    var item = activeItem(), counts = { live: 0, movie: 0, series: 0 };
    if (S.data) S.data.groups.forEach(function (g) {
      if (!g.hidden) counts[g.section] += g.channels.filter(function (c) { return !c.hidden; }).length;
    });
    $('home-pl').textContent = item ? 'Playlist: ' + item.name : 'No playlist yet – open 📋 Playlists';
    Object.keys(counts).forEach(function (k) { $('cnt-' + k).textContent = counts[k].toLocaleString() + ' items'; });
  }

  function tick() {
    var d = new Date(), t = d.toTimeString().slice(0, 5);
    $('clock').textContent = t + '   ' + d.toDateString().slice(0, 10);
    $('o-clock').textContent = t;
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
      var btns = o.buttons || (o.list ? [{ label: 'Cancel', value: null }]
        : (o.input ? [{ label: 'OK', value: '__ok', primary: true }, { label: 'Cancel', value: null }] : [{ label: 'OK', value: true, primary: true }]));
      M.btns = btns;
      $('m-btns').innerHTML = btns.map(function (b, i) {
        return '<div class="btn' + (b.primary ? ' primary' : '') + '" data-f data-zone="m" data-act="m-btn" data-i="' + i + '">' + esc(b.label) + '</div>';
      }).join('');
      $('modal').classList.remove('hidden');
      var first = o.input ? inp : (o.focus != null ? $('m-list').children[o.focus] : null) || $('m-list').firstChild || $('m-btns').firstChild;
      Nav.focus(first || null);
      if (o.input && (Player.platform === 'web' || isMobile())) setTimeout(function () { inp.focus(); }, 60);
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
    return modal({ title: title, text: text, buttons: [{ label: okLabel || 'OK', value: true, primary: true }, { label: 'Cancel', value: null }] });
  }
  function askText(title, value, type) {
    return modal({ title: title, input: { value: value || '', type: type } }).then(function (v) { return v == null ? null : String(v).trim(); });
  }
  function askPin() {
    if (S.unlocked) return Promise.resolve(true);
    return askText('Parental PIN', '', 'password').then(function (v) {
      if (v == null) return false;
      if (v === settings().pin) { S.unlocked = true; return true; }
      toast('Wrong PIN');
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
        (it.info ? ' · ' + esc(it.info) : '') + (it.updated ? ' · updated ' + esc(it.updated) : '') + '</div></div>';
    }).join('') : '<div class="more">No playlists yet. Press “Add playlist”.</div>';
  }

  function playlistMenu(id) {
    var it = S.meta.items.filter(function (i) { return i.id === id; })[0];
    if (!it) return;
    modal({ title: it.name, list: [{ label: '✔ Use this playlist', value: 'use' }, { label: '🔄 Reload from provider', value: 'reload' },
      { label: '✎ Rename', value: 'rename' }, { label: '🗑 Delete', value: 'delete' }] }).then(function (v) {
      if (v === 'use') activatePlaylist(id, false);
      else if (v === 'reload') activatePlaylist(id, true);
      else if (v === 'rename') askText('Rename playlist', it.name).then(function (n) { if (n) { it.name = n; saveMeta(); renderPlaylists(); Nav.reset(); } });
      else if (v === 'delete') confirmBox('Delete playlist', 'Delete “' + it.name + '”?', 'Delete').then(function (ok) {
        if (!ok) return;
        S.meta.items = S.meta.items.filter(function (i) { return i.id !== id; });
        Core.store.del('pl_' + id);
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
      if (reload || !S.data.groups.length) loadPlaylist(it.source, { merge: true });
      else { toast('Playlist: ' + it.name); showScreen('home'); }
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
      if (!/^https?:\/\//i.test(url)) { toast('Enter a link starting with http:// or https://'); return; }
      src = Core.parseXtreamUrl(url) || { type: 'm3u', location: url };
    } else {
      var server = $('f-server').value.trim().replace(/\/+$/, ''), user = $('f-user').value.trim(), pass = $('f-pass').value;
      if (!server || !user || !pass) { toast('Fill in server, username and password'); return; }
      if (!/^https?:\/\//i.test(server)) server = 'http://' + server;
      src = { type: 'xtream', server: server, user: user, pass: pass };
    }
    if (!name) { var m = /^https?:\/\/([^\/:?#]+)/i.exec(src.server || src.location); name = m ? m[1] : 'My TV'; }
    loadPlaylist(src, { newName: name });
  }

  function loadPlaylist(src, opts) {
    modal({ title: 'Loading playlist', text: 'Connecting to ' + Core.describeSource(src) + ' …', buttons: [], noClose: true });
    Core.loadSource(src, function (t) { $('m-text').textContent = t; }).then(function (res) {
      if (!res.groups.length) throw new Error('The playlist contains no channels.');
      if (opts.newName) {
        saveData(true);
        var item = { id: uid(), name: opts.newName, source: src, info: '', updated: '' };
        S.meta.items.push(item);
        S.meta.active = item.id;
        S.data = emptyData();
      }
      var it = activeItem(), msg = res.msg;
      if (opts.merge && S.data.groups.length) {
        var r = Core.mergeLibrary(S.data.groups, res.groups);
        S.data.groups = r.groups;
        msg += ' · new items: ' + r.added;
      } else S.data.groups = res.groups;
      if (res.msg.indexOf('Account') === 0) it.info = res.msg;
      it.updated = now();
      rebuild(); saveData(true); saveMeta();
      closeModal();
      toast(msg);
      showScreen('home');
    })['catch'](function (e) {
      closeModal();
      modal({ title: 'Could not load the playlist', text: e.message || String(e) });
    });
  }

  // ───────────────────────── settings ─────────────────────────
  function renderSettings() {
    var f = settings().liveFormat;
    $('v-format').textContent = f === 'auto' ? 'Auto (' + autoFormat() + ')' : f.toUpperCase();
    $('about').textContent = 'Free IPTV Player 1.0 · device: ' + Player.platform + ' · player: ' + Player.mode() +
      '\nFree and open – no MAC address, no activation, no account. Your playlists stay on this device.';
  }
  function autoFormat() { return (android || Player.mode() === 'tizen') ? 'ts' : 'm3u8'; }
  function settingAction(a) {
    if (a === 'set-format') {
      modal({ title: 'Live stream format', text: 'Change it if live channels do not play.', list: [
        { label: 'Auto (recommended)', value: 'auto' }, { label: 'TS (MPEG-TS)', value: 'ts' }, { label: 'HLS (m3u8)', value: 'm3u8' }] })
        .then(function (v) { if (v) { settings().liveFormat = v; saveMeta(); renderSettings(); } });
    } else if (a === 'set-pin') {
      S.unlocked = false;
      askPin().then(function (ok) {
        if (!ok) return null;
        return askText('New PIN (4+ digits)', '', 'password');
      }).then(function (p) {
        if (p == null) return;
        if (p.length < 4) { toast('PIN too short'); return; }
        settings().pin = p; saveMeta(); toast('PIN changed');
      });
    } else if (a === 'set-reset') {
      confirmBox('Delete everything', 'Delete all playlists, favorites and settings on this device?', 'Delete').then(function (ok) {
        if (!ok) return;
        var ps = S.meta.items.map(function (i) { return Core.store.del('pl_' + i.id); });
        ps.push(Core.store.del('meta'));
        Promise.all(ps).then(function () { location.reload(); });
      });
    }
  }

  // ───────────────────────── browse ─────────────────────────
  function secGroups() { return S.data.groups.filter(function (g) { return g.section === S.section; }); }
  function visibleCount(g) { return g.channels.filter(function (c) { return !c.hidden; }).length; }
  function sameCat(c) {
    if (!S.cur) return false;
    return c.g ? S.cur.g === c.g : S.cur.v === c.v;
  }

  function openSection(sec) {
    if (!S.data || !S.data.groups.length) { toast('Add or load a playlist first'); showScreen('playlists'); return; }
    S.section = sec; S.edit = false; S.cur = null; S.selected = null; S.move = null;
    $('b-title').textContent = SECTIONS[sec][0] + '  ' + SECTIONS[sec][1];
    $('s-browse').classList.toggle('vod', sec !== 'live');
    $('s-browse').classList.remove('editing');
    $('b-edit').textContent = '✏️ Edit';
    $('b-search').value = '';
    $('movebar').classList.add('hidden');
    $('d-live').classList.toggle('hidden', sec !== 'live');
    $('d-info').classList.toggle('hidden', sec === 'live');
    $('pv-title').textContent = ''; $('pv-epg').textContent = '';
    clearInfo();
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
    if (S.edit) list.push({ v: 'new' }); else list.push({ v: 'fav' }, { v: 'recent' });
    secGroups().forEach(function (g) { if (!g.hidden || S.edit) list.push({ g: g }); });
    S.catList = list;
    if (S.cur && S.cur.g && list.every(function (c) { return c.g !== S.cur.g; })) S.cur = null;
    if (!S.cur || (S.edit && !S.cur.g)) {
      var first = 0;
      for (var i = 0; i < list.length; i++) if (list[i].g) { first = i; break; }
      if (!list[first]) { S.cur = null; } else S.cur = list[first].g ? { g: list[first].g } : { v: list[first].v };
    }
    $('cats').innerHTML = list.map(function (c, i) {
      var label, cls = 'li', cnt = '';
      if (c.v === 'fav') label = '⭐ Favorites';
      else if (c.v === 'recent') label = '🕘 Recently watched';
      else if (c.v === 'new') label = '＋ New category';
      else { label = (c.g.locked ? '🔒 ' : '') + esc(c.g.name); cnt = visibleCount(c.g); if (c.g.hidden) { cls += ' dim'; label += ' · hidden'; } }
      if (sameCat(c)) cls += ' sel';
      return '<div class="' + cls + '" data-f data-zone="cats" data-act="cat" data-i="' + i + '"><span class="tx">' + label + '</span>' +
        (cnt !== '' ? '<span class="ct">' + cnt + '</span>' : '') + '</div>';
    }).join('');
    renderItems();
  }

  function catEl(obj) {
    for (var i = 0; i < S.catList.length; i++) {
      var c = S.catList[i];
      if (obj ? c.g === obj : sameCat(c)) return $('cats').querySelector('[data-i="' + i + '"]');
    }
    return null;
  }
  function focusCurCat() { Nav.focus(catEl() || $('cats').firstChild); }

  function selectCat(i) {
    var c = S.catList[i];
    if (!c) return;
    S.cur = c.g ? { g: c.g } : { v: c.v };
    [].forEach.call($('cats').children, function (el, j) { el.classList.toggle('sel', j === i); });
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
    if (c.g) return c.g.name;
    return { fav: 'Favorites', recent: 'Recently watched', search: 'Search: “' + c.q + '”' }[c.v] || '';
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
      box.innerHTML = '<div class="li" data-f data-zone="items" data-act="unlock"><span class="tx">🔒 Locked – press OK and enter the PIN</span></div>';
      return;
    }
    $('items-title').textContent = catTitle() + '  (' + list.length + (list.length >= SEARCH_LIMIT && S.cur.v === 'search' ? '+' : '') + ')';
    if (!list.length) {
      box.innerHTML = '<div class="more">' + (S.cur && S.cur.v === 'fav' ? 'No favorites yet – press RED (or long-press) on a channel to add it.'
        : S.cur && S.cur.v === 'recent' ? 'Nothing watched yet.' : 'Empty') + '</div>';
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
    return '<div class="li' + cls + '" data-f data-zone="items" data-act="item" data-i="' + i + '">' + num +
      (c.logo ? '<img class="logo" data-src="' + esc(c.logo) + '" alt="">' : '') +
      '<span class="tx">' + esc(c.name) + (c.hidden ? ' · hidden' : '') + '</span>' + (fav ? '<span class="ct">⭐</span>' : '') + '</div>';
  }

  function appendItems() {
    var box = $('items'), end = Math.min(S.list.length, S.rendered + CHUNK), html = [];
    for (var i = S.rendered; i < end; i++) html.push(itemHtml(S.list[i], i));
    var more = box.querySelector('[data-act="more"]');
    if (more) { if (Nav.cur === more) Nav.cur = null; more.parentNode.removeChild(more); }
    box.insertAdjacentHTML('beforeend', html.join(''));
    S.rendered = end;
    if (end < S.list.length)
      box.insertAdjacentHTML('beforeend', '<div class="more li" data-f data-zone="items" data-act="more">▼ Show more (' + (S.list.length - end) + ')</div>');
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
    el.parentNode.replaceChild(nel, el);
    lazyImages(nel);
    if (wasFocus) { Nav.cur = null; Nav.focus(nel); }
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

  function itemOptions(c) {
    var fav = S.data.favorites.indexOf(c.key) >= 0;
    modal({ title: c.name, list: [{ label: '▶ Play', value: 'play' }, { label: fav ? '☆ Remove from favorites' : '⭐ Add to favorites', value: 'fav' }] })
      .then(function (v) {
        if (v === 'play') itemActivate(S.list.indexOf(c));
        else if (v === 'fav') toggleFav(c);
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
    if (i >= 0) { f.splice(i, 1); toast('Removed from favorites'); } else { f.unshift(c.key); toast('⭐ Added to favorites'); }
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
    $('i-fav').textContent = c && S.data.favorites.indexOf(c.key) >= 0 ? '★ In favorites' : '⭐ Favorite';
  }

  // ───────────────────────── info panel (movies / series) ─────────────────────────
  function clearInfo() {
    $('i-title').textContent = 'Choose a title';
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
    if (pos) $('i-resume').textContent = '⏯ Resume ' + fmt(pos);
    updateFavBtn();
    $('i-seasons').innerHTML = ''; $('i-eps').innerHTML = '';
    var src = source();
    if (src && src.type === 'xtream' && (c.stream_id || c.series_id)) {
      $('i-plot').textContent = 'Loading info…';
      var p = series ? Core.xtSeriesInfo(src, c.series_id)
        : Core.xtVodInfo(src, c.stream_id).then(function (info) { return { info: info, seasons: [] }; });
      p.then(function (res) { if (S.selected === c) fillInfo(c, res, series); })['catch'](function () {
        if (S.selected === c) $('i-plot').textContent = series ? 'Could not load the episodes.' : 'No info available.';
      });
    }
  }

  function fillInfo(c, res, series) {
    var info = res.info || {}, meta = [];
    [['releasedate', ''], ['releaseDate', ''], ['genre', ''], ['duration', '⏱ '], ['rating', '★ ']].forEach(function (k) {
      var v = info[k[0]];
      if (v && String(v) !== '0' && meta.indexOf(k[1] + v) < 0) meta.push(k[1] + v);
    });
    if (info.director) meta.push('Director: ' + info.director);
    if (info.cast) meta.push('Cast: ' + info.cast);
    $('i-meta').textContent = meta.join('  ·  ');
    $('i-plot').textContent = info.plot || info.description || '';
    var big = info.movie_image || info.cover_big || info.cover;
    if (big) setPoster(big);
    if (series) {
      S.seasons = res.seasons;
      $('i-seasons').innerHTML = res.seasons.map(function (s, i) {
        return '<div class="btn' + (i === 0 ? ' on' : '') + '" data-f data-zone="seasons" data-act="season" data-i="' + i + '">Season ' + esc(s.season) + '</div>';
      }).join('');
      if (!res.seasons.length) $('i-plot').textContent = ($('i-plot').textContent + '\n\nNo episodes found.').trim();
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
      if (pos) $('i-resume').textContent = '⏯ Resume ' + fmt(pos);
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
      Player.nativePlay({ live: true, index: S.zap.indexOf(c), startMs: 0,
        items: S.zap.map(function (x) { return { url: streamUrl(x), title: x.name, key: x.key }; }) });
      return;
    }
    if (!S.full) openPlayer(isMobile() || S.screen !== 'browse' ? 'full' : 'mini');
    $('o-msg').textContent = 'Loading…';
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
        Player.nativePlay({ live: false, index: 0, startMs: st, items: [{ url: url, title: S.vodTitle, key: pk }] });
        return;
      }
      openPlayer('full');
      $('o-msg').textContent = 'Loading…'; $('o-epg').textContent = '';
      Player.play(url, { live: false, startMs: st });
      updateOsd();
    };
    if (how === 'start' || !start) go(0);
    else if (how === 'resume') go(start);
    else modal({ title: 'Continue watching?', text: 'You stopped at ' + fmt(start) + '.',
      buttons: [{ label: '⏯ Resume', value: 'r', primary: true }, { label: '⏮ From start', value: 's' }] })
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
      var t = 'NOW   ' + l[0] + (l[1] ? '\nNEXT  ' + l[1] : '');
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
    if (!S.full) toast('Channel ' + S.numBuf);
    clearTimeout(numT);
    numT = setTimeout(function () {
      var list = S.kind === 'live' ? S.zap : S.list.filter(function (x) { return !x.hidden; });
      var c = list[parseInt(S.numBuf, 10) - 1];
      S.numBuf = ''; $('o-num').textContent = '';
      if (c) playLive(c); else toast('No such channel');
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
    if (!t.length) { toast(kind === 'audio' ? 'No other audio tracks' : 'No subtitles'); return; }
    modal({ title: kind === 'audio' ? 'Audio track' : 'Subtitles',
      list: t.map(function (x) { return { label: (x.active ? '✓ ' : '   ') + x.name, value: String(x.id) }; }) })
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
  Player.on('buffering', function (b) { $('o-msg').textContent = b ? 'Loading…' : ''; });
  Player.on('subtitle', function (t) { $('o-sub').textContent = t || ''; });
  Player.on('error', function () {
    $('o-msg').textContent = '⚠ This stream could not be played.\nIt may be offline, or your account limit is reached.';
    if (S.full) showOsd();
  });
  Player.on('ended', function () {
    if (S.kind === 'vod') { delete S.data.positions[S.posKey]; saveData(); S.kind = null; closePlayer(); }
    else $('o-msg').textContent = 'Stream ended';
  });

  // ───────────────────────── edit mode ─────────────────────────
  function toggleEdit() {
    if (!S.edit && !S.unlocked && secGroups().some(function (g) { return g.locked; })) {
      askPin().then(function (ok) { if (ok) toggleEdit(); });
      return;
    }
    S.edit = !S.edit;
    $('s-browse').classList.toggle('editing', S.edit);
    $('b-edit').textContent = S.edit ? '✅ Done' : '✏️ Edit';
    $('b-search').value = '';
    if (S.cur && !S.cur.g) S.cur = null;
    rebuild(); saveData();
    renderCats();
    setMPane('cats');
    focusCurCat();
    toast(S.edit ? 'Edit mode: press OK on a category or channel for options' : 'Changes saved');
  }

  function catMenu(g) {
    modal({ title: g.name, list: [{ label: '↕ Move (▲▼)', value: 'move' }, { label: '✎ Rename', value: 'rename' },
      { label: g.hidden ? '👁 Show' : '🙈 Hide', value: 'hide' }, { label: g.locked ? '🔓 Unlock' : '🔒 Lock with PIN', value: 'lock' },
      { label: '🗑 Delete', value: 'delete' }] }).then(function (v) {
      if (v === 'move') startMove('cat', g);
      else if (v === 'rename') askText('Rename category', g.name).then(function (n) { if (n) { g.name = n; afterEdit(g); } });
      else if (v === 'hide') { g.hidden = !g.hidden; afterEdit(g); }
      else if (v === 'lock') askPin().then(function (ok) { if (ok) { g.locked = !g.locked; afterEdit(g); } });
      else if (v === 'delete') confirmBox('Delete category', 'Delete “' + g.name + '” with ' + g.channels.length + ' items?', 'Delete')
        .then(function (ok) { if (ok) { S.data.groups.splice(S.data.groups.indexOf(g), 1); S.cur = null; afterEdit(null); } });
    });
  }

  function itemMenu(c) {
    var g = S.cur && S.cur.g;
    if (!g) return;
    modal({ title: c.name, list: [{ label: '↕ Move (▲▼)', value: 'move' }, { label: '✎ Rename', value: 'rename' },
      { label: c.hidden ? '👁 Show' : '🙈 Hide', value: 'hide' }, { label: '➜ Move to another category', value: 'to' },
      { label: S.data.favorites.indexOf(c.key) >= 0 ? '☆ Remove from favorites' : '⭐ Add to favorites', value: 'fav' },
      { label: '🗑 Delete', value: 'delete' }] }).then(function (v) {
      if (v === 'move') startMove('item', c);
      else if (v === 'rename') askText('Rename', c.name).then(function (n) { if (n) { c.name = n; afterEdit(g, c); } });
      else if (v === 'hide') { c.hidden = !c.hidden; afterEdit(g, c); }
      else if (v === 'fav') toggleFav(c);
      else if (v === 'to') {
        var others = secGroups().filter(function (x) { return x !== g; });
        if (!others.length) { toast('Create another category first'); return; }
        modal({ title: 'Move “' + c.name + '” to', list: others.map(function (x, i) { return { label: x.name, value: String(i) }; }) })
          .then(function (iv) {
            if (iv == null) return;
            g.channels.splice(g.channels.indexOf(c), 1);
            others[+iv].channels.push(c);
            afterEdit(g);
          });
      } else if (v === 'delete') confirmBox('Delete', 'Delete “' + c.name + '”?', 'Delete')
        .then(function (ok) { if (ok) { g.channels.splice(g.channels.indexOf(c), 1); afterEdit(g); } });
    });
  }

  function afterEdit(g, c) {
    rebuild(); saveData();
    if (g) S.cur = { g: g };
    renderCats();
    var el = c ? itemEl(c) : null;
    Nav.focus(el || catEl(g) || $('cats').firstChild);
  }

  function addGroup() {
    askText('New category name', '').then(function (n) {
      if (!n) return;
      var g = Core.newGroup(n, S.section, true, 'custom:' + uid());
      var groups = S.data.groups, cur = S.cur && S.cur.g, idx = cur ? groups.indexOf(cur) + 1 : groups.length;
      groups.splice(idx, 0, g);
      afterEdit(g);
    });
  }

  function startMove(kind, obj) {
    S.move = { kind: kind, obj: obj };
    $('move-text').textContent = '↕ Moving “' + obj.name + '” – ▲▼ then OK';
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
    saveData();
  }
  function endMove() {
    S.move = null;
    $('movebar').classList.add('hidden');
    rebuild(); saveData(true);
    toast('Saved');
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
      case 'playlists': case 'settings': showScreen('home'); return;
      default:
        confirmBox('Exit', 'Close Free IPTV Player?', 'Exit').then(function (ok) { if (ok) exitApp(); });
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
      case 'cat': catActivate(i); break;
      case 'item': itemActivate(i); break;
      case 'unlock': unlock(); break;
      case 'more': onFocus(el); break;
      case 'i-play': playVod(S.selected, null, 'start'); break;
      case 'i-resume': playVod(S.selected, null, 'resume'); break;
      case 'i-fav': toggleFav(S.selected); break;
      case 'season': renderEpisodes(i); break;
      case 'ep': S.epIdx = i; playVod(S.selected, S.seasons[S.season].episodes[i], 'ask'); break;
      case 'set-pin': case 'set-format': case 'set-reset': settingAction(a); break;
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
      if (k === 457 || k === 79) { if (cur && !S.edit) itemOptions(cur); return true; }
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
      var el = e.target.closest('[data-act="item"]');
      if (!el) return;
      e.preventDefault();
      var c = S.list[+el.getAttribute('data-i')];
      if (c) { Nav.focus(el); if (S.edit) itemMenu(c); else itemOptions(c); }
    });
    document.addEventListener('mousemove', function () { if (S.full) showOsd(); });
    $('b-search').addEventListener('input', function () { clearTimeout(searchT); searchT = setTimeout(runSearch, 450); });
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
    Player.init($('player'), $('video'));
    Core.store.get('meta').then(function (m) {
      S.meta = m || { active: null, items: [], settings: {} };
      if (!S.meta.settings) S.meta.settings = {};
      Object.keys(DEFAULT_SETTINGS).forEach(function (k) { if (S.meta.settings[k] == null) S.meta.settings[k] = DEFAULT_SETTINGS[k]; });
      return S.meta.active ? loadData(S.meta.active) : null;
    }).then(function () {
      bindEvents();
      setInterval(tick, 500); tick();
      if (S.meta.items.length) showScreen('home'); else { showScreen('playlists'); toast('Welcome! Add your first playlist.'); }
    })['catch'](function (e) { document.body.innerHTML = '<pre style="color:#fff;padding:2em">Start error: ' + esc(e && e.stack || e) + '</pre>'; });
  }
  start();
})();
