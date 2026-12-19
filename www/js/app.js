/* Thea – user interface, remote-control navigation, playlists, browsing, player */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  };
  var fmt = Core.fmtMs;
  // ───── 🧾 log for help: the last few hundred events / errors, kept in memory only ─────
  var LOGB = [];
  function dlog(msg) {
    try {
      var d = new Date(), p2 = function (n) { return (n < 10 ? '0' : '') + n; };
      LOGB.push(p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds()) + ' ' + String(msg).slice(0, 600));
      if (LOGB.length > 500) LOGB.splice(0, LOGB.length - 500);
    } catch (e) { /* */ }
  }
  (function () {
    ['error', 'warn'].forEach(function (k) {
      var o = console[k];
      console[k] = function () {
        try { dlog(k.toUpperCase() + ' ' + [].map.call(arguments, function (a) { return a && a.stack ? a.stack : (a && typeof a === 'object' ? JSON.stringify(a) : String(a)); }).join(' ')); } catch (e) { /* */ }
        return o && o.apply(console, arguments);
      };
    });
    window.addEventListener('error', function (e) { dlog('ERROR ' + e.message + ' @ ' + String(e.filename || '').split('/').pop() + ':' + e.lineno + ':' + e.colno + (e.error && e.error.stack ? '\n' + e.error.stack : '')); });
    window.addEventListener('unhandledrejection', function (e) { var r = e.reason; dlog('PROMISE ' + (r && (r.stack || r.message) || r)); });
  })();
  var SECTIONS = { live: ['📺', 'Live TV'], movie: ['🎬', 'Movies'], series: ['📼', 'Series'] };  // names translated with T()
  var CHUNK = /Android|Tizen|Web0S|webOS/i.test(navigator.userAgent) ? 60 : 120, RECENT_LIMIT = 60, SEARCH_LIMIT = 1000;
  var BACK_KEYS = [8, 27, 10009, 461], CH_UP = [33, 427], CH_DOWN = [34, 428];
  // ⚠ raise this with every new APK (same as versionName in android/app/build.gradle) – shown top right
  var APP_VERSION = '4.5.6';
  var APP_AUTHOR = 'Alexandros Tsapournias';
  /** 📰 What's new – newest first. Every line is English and is translated through i18n.js */
  var CHANGES = [
    { v: '4.5.6', d: '20.12.2026', items: [
      '📱 Organise from the phone, easier with the finger: swipe a row = hide / show, hold a row = its menu, position numbers, «To the bottom», «To position…» and «📌 Move…» (tap the place – also for several at once)',
      '📺 Manage on the TV can now do the same with the remote: ⋯ on a row (or the INFO key) – move with ▲▼, to the top / bottom / a position, rename, lock, delete – and ↩ Undo',
      '🖐 Phone remote: new Touchpad – swipe for the arrows, tap = OK, hold = menu, two fingers = back'] },
    { v: '4.5.5', d: '20.12.2026', items: [
      '🔧 Phone as remote, organise from the phone and sending a playlist from another network work again – from any network. Thea now has its own small relay (ntfy.sh stopped taking messages from web pages)'] },
    { v: '4.5.4', d: '19.12.2026', items: [
      '🔧 «📱 Organise from the phone» works again: the phone now talks to the TV over your home Wi-Fi (ntfy.sh stopped taking messages from web pages). Faster, and no outside service at all'] },
    { v: '4.5.3', d: '19.12.2026', items: [
      '🔧 Fixed: «📱 Organise from the phone» stayed at «The TV does not answer» with big playlists – the list now goes to the phone in small pieces'] },
    { v: '4.5.2', d: '19.12.2026', items: [
      '📱 Organise the playlist from the phone: scan a QR code, then drag categories into order, hide, delete, rename and lock them – also the channels inside',
      '🌍 Countries: keep only the countries you want («GR |», «DE |» …) with one choice – also asked when a big playlist is added',
      '♻ Playlists → ⋯ → Reset the organisation: back to the list exactly as the provider sends it',
      '↩ Undo from the phone for every change'] },
    { v: '4.5.1', d: '19.12.2026', items: [
      '🔧 Fixed: «⚠ The account is already playing» came up on almost every channel – the live preview of this TV was counted as another device',
      '🔕 The warning has a «Do not check again» button, and ⚙ Settings → Player turns it on or off',
      '▶ «Play anyway» is remembered for 30 minutes'] },
    { v: '4.5', d: '16.12.2026', items: [
      '📱 Phone as remote: the phone becomes a remote – arrows, OK, channels, volume and search with the phone keyboard, from any network (⚙ Settings → General)',
      '⬇ Download films and episodes (Android) and watch them without internet – also a whole season at once',
      '📡 Radar in Live TV: what started a little while ago and what starts in the next 2 hours on all your channels, by kind',
      '🕒 Playlists → ⋯ → TV guide time: move a guide that is in the wrong time zone',
      '🌙 «Sound only» in the player for music channels and radio: the picture goes off, the sound goes on',
      '🎨 Settings → Player → Colour buttons: choose what red, green, yellow and blue do'] },
    { v: '4.4', d: '12.12.2026', items: [
      '✨ New modern look: the picture of the film fills the top of the screen, round buttons, coloured cards, new line icons and new fonts',
      '🎨 Settings → Look → Colour: choose the main colour (blue, violet, teal, green, orange, pink, red)',
      '⚙ Settings, TV guide, lists and the player got the same new style'] },
    { v: '4.3', d: '12.12.2026', items: [
      '🔌 Before playing, Thea checks whether your account is already playing on another device (connection limit) and tells you, instead of a black screen',
      '🧠 A channel that only worked in the other format or from a backup source starts that way the next time – faster',
      '⚡ A channel that does not start at all goes to the backup source after 9 seconds (was 20)',
      '📜 Playlists → ⋯ → Changes: what the provider added or removed at each refresh'] },
    { v: '4.2', d: '10.12.2026', items: [
      '🌐 Settings → Subtitles: choose the languages for the subtitle search – only these are searched, the first one is preferred',
      '🕵 Own User-Agent per playlist (Playlists → ⋯), for providers that ask for one',
      '⌨ PC: Ctrl+K, Ctrl+F or / opens the search',
      '💻 Windows installer and Linux package (.deb) – Thea runs on Android, Fire TV, Samsung, LG, Windows and Linux'] },
    { v: '4.1', d: '09.12.2026', items: [
      '💬 More sites for subtitles: now also OpenSubtitles (the biggest, many Greek ones) and YIFY (films) – no account needed'] },
    { v: '4.0', d: '09.12.2026', items: [
      '🎨 New look 4.0 for every TV, Fire TV and Android box (Xiaomi, Lenovo …): a big spotlight on top shows the film, series or channel you are on, with its story and picture',
      '🆕 «New movies» and «New series» with big posters right on the start screen – also for big lists, the newest categories are fetched in the background',
      '⚡ Light and fast: no heavy effects, pictures load only when they are needed (the classic look stays in Settings → Look)'] },
    { v: '3.6', d: '09.12.2026', items: [
      '💬 The subtitle search shows what it is doing: which name it searches, on which site, and what each site found (✔ / ✕ / ⚠ no answer)'] },
    { v: '3.5', d: '09.12.2026', items: [
      '🧭 Movies & series with the remote: ▶ from the categories goes to the films, ▲ from the top goes to 🔍 search, ▼ back to the films, the film page never jumps to the top bar',
      '🔍 OK on the search box opens the search with the on-screen keyboard',
      '🎬 OK on a film opens its page first (Play, Favorite, Trailer, Subtitles) – it no longer starts playing by itself'] },
    { v: '3.4', d: '09.12.2026', items: [
      '🔊 «Soundbar» button in the player bar: Dolby to the soundbar on / off right there – the choice is kept',
      '🧭 Easier with the remote: ▼ from a row of buttons goes down at once (no walking through every tab), the settings tabs open as you move over them'] },
    { v: '3.3', d: '08.12.2026', items: [
      '🗣 Zima subtitles: every person gets their own line, a quick exchange is shown with «-» like in real subtitles',
      '🗣 When the Zima already has Greek subtitles for a film, they switch on by themselves',
      '🗣 Better translation on the Zima (bigger translation model)'] },
    { v: '3.2', d: '08.12.2026', items: [
      '🗣 Closing the film also stops the Zima subtitles (except «Prepare Greek subtitles», which goes on)',
      '⬆ Faster updates: each device downloads only its own, smaller version'] },
    { v: '3.1', d: '08.12.2026', items: [
      '🗣 Greek subtitles from your own Zima home server: it listens to the film and translates it with AI – at home, no account (Settings → Subtitles)'] },
    { v: '3.0', d: '08.12.2026', items: [
      '🔍 New search: a keyboard on the screen for the remote, results while you type, in ALL categories of movies and series at once',
      '🔍 Greek without accents works: «ταινια» finds «Ταινία»'] },
    { v: '2.9', d: '08.12.2026', items: [
      '🔧 Fire TV: a channel that did not open could close the whole app. Dolby passthrough and frame-rate switching are now off by default (⚙ Settings → Player to turn on)',
      '🛟 If the player ever closes the app, the next start switches those extras off by itself'] },
    { v: '2.8', d: '08.12.2026', items: [
      '🔧 Fixed: the app closed by itself when another device used the same IPTV account. Now only the video stops – and only if something was playing'] },
    { v: '2.7', d: '08.12.2026', items: [
      '🪶 New: choose the look in ⚙ Settings → Look: «Modern» or «Classic» (light, like before 2.0). Fire TV starts with Classic'] },
    { v: '2.6', d: '08.12.2026', items: [
      '🔧 Fixed: black screen and frozen remote on Fire TV after leaving the app with the Home button',
      '➖ «Same on all my TVs» removed – it made TV sticks slow. Every TV keeps its own favorites and «Continue watching» again'] },
    { v: '2.5', d: '08.12.2026', items: [
      '📺 New: one device at a time – when the IPTV account opens on another TV, this one stops and closes by itself'] },
    { v: '2.4', d: '08.12.2026', items: [
      '🔧 Fixed: TVs with «Same on all my TVs» kept sending to each other every minute – the app froze on Fire TV and tablets',
      '⏹ Exit now really closes the app: no video, no checks in the background (important with one IPTV connection)',
      '⚡ Lighter on Fire TV sticks and boxes'] },
    { v: '2.3', d: '07.12.2026', items: [
      '🔗 New: «Same on all my TVs» – continue watching, favorites, my list and playlists shared between your TVs with one home code',
      '👁 New name and icon: Thea (θέα – «view» in ancient Greek)'] },
    { v: '2.2', d: '06.12.2026', items: [
      '📰 New: this «What\'s new» window after every update, and «About» in the settings'] },
    { v: '2.1', d: '06.12.2026', items: [
      '🧹 «Continue watching»: new «Clean up» button – remove one by one or everything',
      '✓ «Finished – remove» button on the big card at the top',
      '✕ on every card on phones, tablets and PC',
      '🔧 Fixed: films stopped during the credits no longer stay in «Continue watching»'] },
    { v: '2.0', d: '06.12.2026', items: [
      '🏠 New home like Netflix: big card at the top and rows (your channels, my teams, my list, new films and series)',
      '☰ Menu on the left on TVs, bar at the bottom on phones',
      '📺 Channel list over the picture: press OK while watching Live TV – logo, what is on now and next',
      '🎬 Films and series fill the screen with a big picture, season tabs and episode cards',
      '👆 Phone gestures in the player: brightness, volume, ±10 s, change channel, pinch to fill the screen',
      '📱 Tablets: list and details side by side',
      '⚙ Settings in tabs',
      '👋 Welcome steps on the first start',
      '👤 Profiles with a face and their own PIN, favorites and «Continue watching»'] },
    { v: '1.x', d: '', items: [
      '📡 Google Cast and screen mirroring from phones and tablets to the TV',
      '⚽ My teams: finds the matches of your teams in the channels',
      '🔖 My list, 🆕 new episodes and 🎞 trailers',
      '📅 Full TV guide (also XMLTV), 🎞 frame rate matching and Dolby passthrough',
      '⏭ Series continue by themselves to the next episode and season',
      '🇬🇷 Dubbed films are recognised – no subtitle search needed',
      '🏠 Android TV home screen channels'] }
  ];
  var ZAP_WINDOW = 200;
  // in-app update: GitHub releases of this repository (the build publishes the APK there)
  var UPDATE_REPO = 'alexTsapi/Free-IPTV';
  var LANGS = [['el', 'Ελληνικά'], ['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['it', 'Italiano'], ['es', 'Español'], ['tr', 'Türkçe']];
  // 💬 4.2 · languages the subtitle search may use (the player sites know all of these)
  var SUB_LANGS = [['el', 'Ελληνικά'], ['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['it', 'Italiano'], ['es', 'Español'], ['tr', 'Türkçe'],
    ['ro', 'Română'], ['pl', 'Polski'], ['pt', 'Português'], ['nl', 'Nederlands'], ['ru', 'Русский'], ['bg', 'Български'], ['sr', 'Srpski'], ['hr', 'Hrvatski'], ['ar', 'العربية']];
  function subSearchLangs() { var l = settings().subSearch; return Array.isArray(l) && l.length ? l : null; }
  function langName(v) { var l = SUB_LANGS.filter(function (x) { return x[0] === v; })[0]; return l ? l[1] : v; }
  var DEFAULT_SETTINGS = { pin: '0000', liveFormat: 'auto', lang: 'auto', player: 'vlc' };
  var android = Player.mode() === 'native';   // Android app or Python PC app: native player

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
  // Two records per playlist: 'pl_<id>' = the (big) channel list, 'st_<id>' = small state.
  // Changing channel / favorites only writes the small one – important for speed on TV boxes.
  var saveT, saveAllT;
  function stateOf(d) { pruneVod(d); return { favorites: d.favorites, recent: d.recent, positions: d.positions, removed: d.removed || null, vod: d.vod || null, watched: d.watched || null, cw: d.cw || null, visit: d.visit || null, wl: d.wl || null, epn: d.epn || null, cwDel: d.cwDel || null, _mt: d._mt || null }; }
  // Movies / series of on-demand categories are not stored – only the ones in favorites / recently watched (small).
  function pruneVod(d) {
    if (!d.vod) return;
    var keep = {};
    d.favorites.concat(d.recent).forEach(function (k) { keep[k] = 1; });
    (d.cw || []).forEach(function (x) { keep[x.key] = 1; });
    (d.wl || []).forEach(function (x) { keep[x.key] = 1; });
    Object.keys(d.vod).forEach(function (k) { if (!keep[k]) delete d.vod[k]; });
  }
  function rememberVod(c) {
    var e = S.by[c.key];
    if (!e || !e.g.lazy) return;
    if (!S.data.vod) S.data.vod = {};
    var o = {}; for (var k in c) if (c.hasOwnProperty(k)) o[k] = c[k];
    S.data.vod[c.key] = { c: o, g: e.g.orig_name };
  }
  function packGroups(groups) {
    return groups.map(function (g) {
      if (!g.lazy || !g.channels.length) return g;
      var o = {}; for (var k in g) if (g.hasOwnProperty(k)) o[k] = g[k];
      o.channels = [];
      return o;
    });
  }
  // 2.0 · every profile has its own favorites, continue watching, my list, watched … (the main profile keeps the old record)
  var PERSONAL = ['favorites', 'recent', 'positions', 'vod', 'watched', 'cw', 'wl', 'epn', 'cwDel', '_mt'];
  function personalKey(id) { var p = curProfile(), ps = profiles(); return p && ps.length && p.id !== ps[0].id ? 'st_' + id + '~' + p.id : null; }
  function applyPersonal(data, pst) {
    var e = emptyData();
    PERSONAL.forEach(function (k) { data[k] = pst && pst[k] ? pst[k] : (e[k] !== undefined ? e[k] : null); });
  }
  function saveData(now) {
    clearTimeout(saveT);
    var id = S.meta.active, data = S.data;
    if (!id || !data) return;
    var pk = personalKey(id);
    var go = function () {
      if (syncMark(data)) syncSoon();
      if (!pk) { Core.store.set('st_' + id, stateOf(data)); return; }
      var all = stateOf(data), mine = {};
      PERSONAL.forEach(function (k) { mine[k] = all[k]; });
      Core.store.set(pk, mine);
      Core.store.get('st_' + id).then(function (b) { b = b || {}; b.removed = all.removed; Core.store.set('st_' + id, b); });
    };
    if (now) go(); else saveT = setTimeout(go, 600);
    homeRowsSoon();
  }
  function saveAll(now) {
    clearTimeout(saveAllT);
    var id = S.meta.active, data = S.data;
    if (!id || !data) return;
    var go = function () { Core.store.set('pl_' + id, { groups: packGroups(data.groups) }); };
    saveData(now);
    if (now) go(); else saveAllT = setTimeout(go, 800);
  }
  function saveMeta() { Core.store.set('meta', S.meta); }
  function loadData(id) {
    var pk = personalKey(id);
    return Promise.all([Core.store.get('pl_' + id), Core.store.get('st_' + id), pk ? Core.store.get(pk) : null]).then(function (r) {
      var d = r[0], st = r[1], data = emptyData();
      if (d) for (var k in d) if (d.hasOwnProperty(k)) data[k] = d[k];          // older versions kept everything here
      if (st) ['favorites', 'recent', 'positions', 'removed', 'vod', 'watched', 'cw', 'visit', 'wl', 'epn', 'cwDel', '_mt'].forEach(function (k) { if (st[k]) data[k] = st[k]; });
      if (pk) applyPersonal(data, r[2]);
      data.groups.forEach(function (g) { if (!g.section) g.section = 'live'; if (g.locked == null) g.locked = false; if (g.lazy) g.channels = []; });
      lazyLoaded = [];
      S.data = data;
      syncBase(data);
      // 🆕 "new" = added since the last time the app was opened (and always the last 3 days)
      var now = Math.floor(Date.now() / 1000), last = (data.visit && data.visit.last) || 0;
      S.newSince = Math.min(last || now, now - 3 * 86400);
      data.visit = { last: now };
      rebuild();
      setTimeout(xmltvInit, 3000);                       // 📅 guide of an M3U list
    });
  }
  function rebuild() {
    S.by = {};
    if (!S.data) return;
    var byOrig = {};
    S.data.groups.forEach(function (g) {
      if (g.lazy) byOrig[g.orig_name] = g;
      g.channels.forEach(function (c) { S.by[c.key] = { c: c, g: g }; });
    });
    var v = S.data.vod || {};
    Object.keys(v).forEach(function (k) { var g = byOrig[v[k].g]; if (!S.by[k] && g) S.by[k] = { c: v[k].c, g: g }; });
  }

  // ───── on-demand categories (Xtream movies / series): download the titles when the category is opened ─────
  var lazyLoaded = [], LAZY_KEEP = 6;
  function loadLazy(g) {
    if (g.loading) return g.loading;
    var src = source();
    g.loading = Core.xtCategory(src, g).then(function (list) {
      g.loading = null;
      var rc = {};
      ((S.data.removed && S.data.removed.channels) || []).forEach(function (x) { rc[x] = 1; });
      var hid = g.hiddenKeys || {};
      g.channels = list.filter(function (c) { return !rc[c.key]; });
      g.channels.forEach(function (c) { if (hid[c.key]) c.hidden = true; });
      g.fetched = true;
      // keep only the last few categories in memory (TV sticks have little RAM)
      lazyLoaded = lazyLoaded.filter(function (x) { return x !== g; });
      lazyLoaded.push(g);
      while (lazyLoaded.length > LAZY_KEEP) { var old = lazyLoaded.shift(); if (old !== (S.cur && S.cur.g)) { old.channels = []; old.fetched = false; } }
      rebuild();
    }, function (e) { g.loading = null; throw e; });
    return g.loading;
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
      return g.channels.length || g.custom || g.lazy;
    });
  }
  function allowed(e) { return e && !(e.g.locked && !S.unlocked) && !e.g.hidden && !e.c.hidden && kidsOK(e.g); }

  // ───────────────────────── navigation (spatial, for remotes) ─────────────────────────
  function visible(el) { return !!el && el.offsetParent !== null && (el.offsetWidth > 0 || el.offsetHeight > 0); }
  function modalOpen() { return !$('modal').classList.contains('hidden'); }
  var Nav = {
    cur: null, last: {},
    root: function () { return modalOpen() ? $('modal') : $('s-' + S.screen); },
    cands: function () {
      var l = [].slice.call(this.root().querySelectorAll('[data-f]'));
      if (!modalOpen() && document.body.classList.contains('has-nav')) l = l.concat([].slice.call($('nav').querySelectorAll('[data-f]')));
      return l.filter(visible);
    },
    focus: function (el) {
      if (this.cur && this.cur !== el) this.cur.classList.remove('focus');
      this.cur = el || null;
      if (!el) return;
      el.classList.add('focus');
      document.body.classList.toggle('nav-open', !!el.closest('#nav') && !isMobile());     // the menu opens with its names
      fullDetail(el);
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
      // 🧭 3.5 · movies / series: clear paths for the remote
      //   lists ◀ ▶ grid ◀ ▶ film page · ▲ from the top of the lists / grid → 🔍 search · ▼ from the search → back to the grid
      if (c && S.screen === 'browse' && S.section !== 'live' && !modalOpen() && !c.closest('#nav')) {
        var zc0 = c.getAttribute('data-zone'), vis = function (sel) { return [].slice.call(document.querySelectorAll(sel)).filter(visible); };
        var gridBack = function () { var it = itemEl(S.selected); return it && visible(it) ? it : vis('#items [data-f]')[0]; };
        var rowOf = function (el, list) { var t = el.getBoundingClientRect().top; return list.filter(function (x) { return Math.abs(x.getBoundingClientRect().top - t) < 8; }); };
        if (zc0 === 'cats') {
          if (dir === 'right') { var g0 = gridBack(); if (g0) { this.focus(g0); return; } }
          if (dir === 'up' && vis('#cats [data-f]')[0] === c) { this.focus($('b-search')); return; }
          if (dir === 'left' && !document.body.classList.contains('has-nav')) return;      // nothing on the left
        } else if (zc0 === 'items') {
          var all = vis('#items [data-f]'), row = rowOf(c, all);
          if (dir === 'up' && row.indexOf(all[0]) >= 0) { this.focus($('b-search')); return; }
          if (dir === 'left' && row[0] === c) { var cc = $('cats').querySelector('.on[data-f]') || this.last['browse:cats'] || vis('#cats [data-f]')[0]; if (cc && visible(cc)) { this.focus(cc); return; } }
        } else if (c.id === 'b-search' || c.id === 'b-filter') {
          if (dir === 'down') { var g1 = gridBack() || $('cats').querySelector('.on[data-f]') || vis('#cats [data-f]')[0]; if (g1) { this.focus(g1); return; } }
          if (c.id === 'b-search' && dir === 'left' && visible($('b-filter'))) { this.focus($('b-filter')); return; }
          if (c.id === 'b-filter' && dir === 'right') { this.focus($('b-search')); return; }
          if (c.id === 'b-filter' && dir === 'up') { this.focus($('b-search')); return; }
        } else if ($('p-detail').contains(c)) {
          var dl = vis('#p-detail [data-f]');
          if (dir === 'up' && rowOf(c, dl).indexOf(dl[0]) >= 0) return;                     // the top of the film page: stay
          if (dir === 'right' && rowOf(c, dl).slice(-1)[0] === c) {                         // end of a row: the next row
            var nx = dl[dl.indexOf(c) + 1]; if (nx) this.focus(nx); return;
          }
        }
      }
      // Movies / series: ← → only between the list and the details on the right (never jump to the search box)
      if (c && S.screen === 'browse' && S.section !== 'live' && (dir === 'left' || dir === 'right') && !modalOpen()) {
        var inDet = $('p-detail').contains(c), inItems = $('items').contains(c);
        if ((inItems && dir === 'right') || (inDet && dir === 'left')) {
          var box = inItems ? $('items') : $('p-detail'), rr = c.getBoundingClientRect(), best = null, bd = 1e9;
          [].forEach.call(box.querySelectorAll('[data-f]'), function (el) {
            if (el === c || !visible(el)) return;
            var q = el.getBoundingClientRect();
            if (dir === 'right' ? q.left < rr.right - 4 : q.right > rr.left + 4) return;
            var dy = Math.abs((q.top + q.bottom) / 2 - (rr.top + rr.bottom) / 2);
            if (dy > Math.max(rr.height, q.height) * 0.75) return;          // same row only
            var d = (dir === 'right' ? q.left - rr.right : rr.left - q.right) + dy * 2;
            if (d < bd) { bd = d; best = el; }
          });
          if (best) { this.focus(best); return; }
          if (inItems) {
            var it = S.list[+c.getAttribute('data-i')];
            if (it && S.selected !== it) { S.wantDetail = true; showInfo(it); setMPane('detail'); }
            var t = detailTarget();
            if (t) { this.focus(t); return; }
          } else {
            var back = itemEl(S.selected) || $('items').querySelector('[data-f]');
            if (back) { this.focus(back); return; }
          }
        }
      }
      // 2.0 menu: ◀ at the left edge of a screen opens the menu, ▶ from the menu goes back
      if (c && document.body.classList.contains('has-nav') && !modalOpen() && !isMobile()) {
        var inNav = !!c.closest('#nav');
        if (dir === 'left' && !inNav) {
          var rc = c.getBoundingClientRect(), anyLeft = this.cands().some(function (el) { if (el === c || el.closest('#nav')) return false; var q = el.getBoundingClientRect(); return q.right <= rc.left + 2 && q.bottom > rc.top - rc.height && q.top < rc.bottom + rc.height; });
          if (!anyLeft) { this.backTo = c; this.focus($('nav').querySelector('.nv.on') || $('nav').querySelector('.nv')); return; }
        } else if (dir === 'right' && inNav) {
          var bt = this.backTo && visible(this.backTo) && $('s-' + S.screen).contains(this.backTo) ? this.backTo : null;
          this.focus(bt || this.cands().filter(function (el) { return !el.closest('#nav'); })[0] || c);
          return;
        } else if (inNav && (dir === 'up' || dir === 'down')) {
          var nvs = [].slice.call($('nav').querySelectorAll('.nv')).filter(visible), ix = nvs.indexOf(c) + (dir === 'down' ? 1 : -1);
          if (nvs[ix]) this.focus(nvs[ix]);
          return;
        }
      }
      if (c && (dir === 'up' || dir === 'down') && !c.classList.contains('card') && visible(c)) {
        var z0 = c.getAttribute('data-zone'), sib = c;
        do { sib = dir === 'down' ? sib.nextElementSibling : sib.previousElementSibling; }
        while (sib && !(sib.hasAttribute('data-f') && visible(sib)));
        // only when the next one really is below / above (a row of buttons side by side is not a list: ▼ leaves the row)
        if (sib && z0 && sib.getAttribute('data-zone') === z0) {
          var r0 = c.getBoundingClientRect(), r1 = sib.getBoundingClientRect();
          if (dir === 'down' ? r1.top >= r0.bottom - r0.height * 0.5 : r1.bottom <= r0.top + r0.height * 0.5) { this.focus(sib); return; }
        }
      }
      // ⚙ settings: ▲ from the first row goes to the tab that is open (not to a random tab)
      if (c && dir === 'up' && S.screen === 'settings' && !modalOpen() && c.getAttribute('data-zone') === 'set') {
        var rows = [].slice.call($('s-settings').querySelectorAll('[data-zone="set"]')).filter(visible);
        if (rows[0] === c) { var tb = $('set-tabs').querySelector('.on') || $('set-tabs').querySelector('[data-f]'); if (tb) { this.focus(tb); return; } }
      }
      // ⚙ settings: ▼ from the tabs goes to the first row of that tab
      if (c && dir === 'down' && S.screen === 'settings' && !modalOpen() && c.getAttribute('data-zone') === 'settabs') {
        var first = [].slice.call($('s-settings').querySelectorAll('[data-zone="set"]')).filter(visible)[0];
        if (first) { this.focus(first); return; }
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
      if (zb && zb !== zc) {
        var l = this.last[S.screen + ':' + zb];
        if (l && l !== c && cands.indexOf(l) >= 0) best = l;
      }
      this.focus(best);
    }
  };

  function ensureVisible(el) {
    // rows that scroll sideways (home): keep the card in view
    var h = el.parentElement;
    while (h && h !== document.body) {
      var ox = getComputedStyle(h).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && h.scrollWidth > h.clientWidth + 2) {
        var r1 = el.getBoundingClientRect(), r2 = h.getBoundingClientRect(), mg = 24;
        if (r1.left < r2.left + mg) h.scrollLeft -= (r2.left + mg - r1.left);
        else if (r1.right > r2.right - mg) h.scrollLeft += (r1.right - (r2.right - mg));
        break;
      }
      h = h.parentElement;
    }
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
    if (el.id === 'b-search' && !isMobile()) { globalSearch(); return; }   // 🔍 3.5: OK = the search with the remote keyboard (not the TV's keyboard)
    if (el.tagName === 'INPUT') { el.focus(); return; }
    var a = el.getAttribute('data-act');
    if (a) act(a, el);
  }

  var catT, infoT;
  function onFocus(el) {
    var a = el.getAttribute('data-act');
    if ((a === 'hc' || a === 'cw') && S.screen === 'home') spotFor(el);                  // 🎨 4.0 spotlight
    if (a === 'set-tab' && S.setTab !== el.getAttribute('data-arg')) settingsTab(el.getAttribute('data-arg'));   // ⚙ ◀ ▶ on the tabs opens them at once
    if (a === 'mg-more') {
      var st = MG.rendered;
      mgAppend();
      var nx0 = $('mg-list').querySelectorAll('[data-act="mg-toggle"]')[st];
      if (nx0) Nav.focus(nx0);
      return;
    }
    if (a === 'mg-toggle' && MG && +el.getAttribute('data-vi') >= MG.rendered - 10) mgAppend();
    if (S.screen !== 'browse') return;
    if (a === 'ep') {
      S.epIdx = +el.getAttribute('data-i');                       // 💬 subtitles are searched for this episode
      var se0 = S.seasons && S.seasons[S.season];
      if (S.selected && se0 && se0.episodes[S.epIdx]) prefetchSubs(S.selected, se0.episodes[S.epIdx]);
    }
    if (a === 'i-play' || a === 'i-resume') prefetchSubs(S.selected, null);
    if (a === 'cat' && !S.edit && !S.move) {
      clearTimeout(catT);
      catT = setTimeout(function () {
        var c = S.catList[+el.getAttribute('data-i')];
        if (c && (c.g || c.v === 'fav' || c.v === 'wl' || c.v === 'recent' || c.v === 'all') && !sameCat(c)) selectCat(+el.getAttribute('data-i'));
      }, 300);
    } else if (a === 'item') {
      var i = +el.getAttribute('data-i');
      if (i >= S.rendered - 8 && S.rendered < S.list.length) appendItems();
      if (S.from && i < S.from + 12) prependItems();
      if (S.section === 'live' && !S.edit && previewMode() === 'focus' && canPreview()) {
        clearTimeout(pvT);
        pvT = setTimeout(function () { if (Nav.cur === el && S.list[i] && S.pv !== S.list[i]) startPreview(S.list[i]); }, 1100);
      }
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
    if (name !== 'browse') stopPreview();
    S.screen = name;
    ['home', 'playlists', 'add', 'browse', 'settings', 'manage', 'guide', 'search', 'welcome'].forEach(function (n) { $('s-' + n).classList.toggle('active', n === name); });
    navUpdate();
    if (name === 'home') renderHome();
    if (name === 'playlists') { renderPlaylists(); renderPair(); }
    if (name === 'settings') renderSettings();
    if (focusEl !== false) Nav.reset(focusEl || (name === 'home' ? Nav.last['home:tiles'] || $('home-hero').querySelector('[data-f]') : Nav.last[name + ':']));
  }

  // ⏳ days left on the IPTV subscription + expiry date (top right)
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtDate(sec) { var d = new Date(sec * 1000); return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function subInfo() {
    var it = activeItem(), a = it && it.acc;
    if (!a) return null;
    if (!a.exp) return { text: '⏳ ' + T('No expiry'), cls: 'ok' };
    var date = fmtDate(a.exp), ms = a.exp * 1000 - Date.now();
    if (ms <= 0) return { text: '⛔ ' + T('Expired {0}', date), cls: 'bad' };
    var days = Math.ceil(ms / 86400000);
    var txt = days <= 1 && new Date(a.exp * 1000).toDateString() === new Date().toDateString() ? T('Expires today') :
      (days === 1 ? T('1 day left · expires {0}', date) : T('{0} days left · expires {1}', days, date));
    return { text: '⏳ ' + txt, cls: days <= 7 ? 'bad' : days <= 30 ? 'warn' : 'ok' };
  }
  function renderSub() {
    var si = subInfo();
    ['home-sub', 'b-sub'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      if (!si) { el.className = 'sub-badge hidden'; return; }
      el.textContent = si.text;
      el.className = 'sub-badge ' + si.cls;
    });
  }
  var accBusy = false;
  function refreshAccount(force) {
    var it = activeItem();
    if (!it || !it.source || accBusy) return;
    if (!force && it.acc && Date.now() / 1000 - (it.acc.checked || 0) < 6 * 3600) return;
    accBusy = true;
    Core.xtAccount(it.source).then(function (a) { accBusy = false; it.acc = a; saveMeta(); renderSub(); },
      function () { accBusy = false; });
  }

  function renderHome() {
    if (typeof SY !== 'undefined') SY.homeDirty = false;
    renderSub();
    renderUpdateBtn();
    var item = activeItem(), counts = { live: 0, movie: 0, series: 0 };
    var lazyCats = { live: 0, movie: 0, series: 0 };
    renderProfileBtn();
    if (S.data) S.data.groups.forEach(function (g) {
      if (g.hidden || !kidsOK(g)) return;
      if (g.lazy) lazyCats[g.section]++;
      else counts[g.section] += g.channels.filter(function (c) { return !c.hidden; }).length;
    });
    $('home-pl').textContent = item ? T('Playlist: {0}', item.name) : T('No playlist yet – open 📋 Playlists');
    renderCW();
    renderMyListBtn();
    if (classicUi()) { $('home-hero').innerHTML = ''; $('home-hero').classList.add('hidden'); $('home-rows').innerHTML = ''; }
    else { renderRows(); renderHero(); homeFeed(); }
    setTimeout(warnExpiry, 1500);
    var cnt = {};
    Object.keys(counts).forEach(function (k) {
      cnt[k] = lazyCats[k] ? T('{0} categories', lazyCats[k].toLocaleString()) : T('{0} items', counts[k].toLocaleString());
      if (S.loadingData) cnt[k] = (item && item.cnt && item.cnt[k] ? item.cnt[k] : '') + ' ⏳';
      $('cnt-' + k).textContent = cnt[k];
    });
    if (S.data && item && !S.loadingData && JSON.stringify(item.cnt || {}) !== JSON.stringify(cnt)) { item.cnt = cnt; saveMeta(); }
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
      pvShow(false);
      $('m-title').textContent = o.title || '';
      if (o.html) $('m-text').innerHTML = o.html; else $('m-text').textContent = o.text || '';
      $('m-text').classList.toggle('hidden', !o.text && !o.html);
      var inp = $('m-input');
      if (o.input) {
        inp.classList.remove('hidden'); inp.type = o.input.type || 'text';
        inp.value = o.input.value || ''; inp.placeholder = o.input.placeholder || '';
      } else inp.classList.add('hidden');
      var list = o.list || [];
      $('m-list').innerHTML = list.map(function (l, i) {
        return '<div class="li" data-f data-zone="m" data-act="m-item" data-i="' + i + '"><span class="tx">' + (l.html || esc(l.label)) + '</span></div>';
      }).join('');
      var btns = o.buttons || (o.list ? [{ label: T('Cancel'), value: null }]
        : (o.input ? [{ label: T('OK'), value: '__ok', primary: true }, { label: T('Cancel'), value: null }] : [{ label: T('OK'), value: true, primary: true }]));
      M.btns = btns;
      $('m-btns').innerHTML = btns.map(function (b, i) {
        return '<div class="btn' + (b.primary ? ' primary' : '') + '" data-f data-zone="m" data-act="m-btn" data-i="' + i + '">' + esc(b.label) + '</div>';
      }).join('');
      $('modal').classList.remove('hidden');
      $('modal').querySelector('.mbox').classList.toggle('wide', !!o.wide);
      var first = o.input ? inp : (o.focusSel ? $('m-text').querySelector(o.focusSel) : null) || (o.focus != null ? $('m-list').children[o.focus] : null) || $('m-list').firstChild || $('m-btns').firstChild;
      Nav.focus(first || null);
      if (o.input && (Player.platform === 'web' || Player.platform === 'pc' || isMobile())) setTimeout(function () { inp.focus(); }, 60);
    });
  }
  function closeModal(v) {
    if (!modalOpen()) return;
    $('modal').classList.add('hidden');
    pvShow(true);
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

  // 🕒 4.5 · the TV guide of a playlist is in the wrong time zone → move it by ± hours
  function shiftText(h) { h = +h || 0; var a = Math.abs(h), m = Math.round((a % 1) * 60); return (h < 0 ? '−' : '+') + Math.floor(a) + (m ? ':' + ('0' + m).slice(-2) : '') + ' h'; }
  function epgShiftOf() { var it = activeItem(); return it && it.epgShift ? +it.epgShift * 3600 : 0; }
  Core.setEpgShift(epgShiftOf);
  function epgShiftMenu(it) {
    var vals = [-6, -5, -4, -3, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6], cur = +it.epgShift || 0;
    modal({ title: T('🕒 TV guide time'), text: T('If the programmes in the TV guide start too early or too late, move them here. It applies to this playlist only.'),
      list: vals.map(function (h) { return { label: (h === cur ? '✓ ' : '') + (h ? shiftText(h) : T('No change')), value: String(h) }; }) }).then(function (v) {
      if (v == null) return;
      var h = +v; if (h) it.epgShift = h; else delete it.epgShift;
      saveMeta();
      Object.keys(EPG).forEach(function (k) { delete EPG[k]; }); Object.keys(GUIDE).forEach(function (k) { delete GUIDE[k]; }); XMLTV.cache = {};
      if (S.screen === 'browse' && S.section === 'live') renderItems();
      toast(h ? T('🕒 TV guide moved by {0}', shiftText(h)) : T('🕒 TV guide time as sent by the provider'));
    });
  }
  function playlistMenu(id) {
    var it = S.meta.items.filter(function (i) { return i.id === id; })[0];
    if (!it) return;
    modal({ title: it.name, list: [{ label: T('✔ Use this playlist'), value: 'use' }, { label: T('🔄 Reload from provider'), value: 'reload' },
      { label: T('✎ Rename'), value: 'rename' }, { label: T('🕵 User-Agent') + (it.ua ? ' ✓' : ''), value: 'ua' }, { label: T('📜 Changes') + (it.hist && it.hist.length ? ' (' + it.hist.length + ')' : ''), value: 'hist' },
      { label: T('🕒 TV guide time') + (it.epgShift ? ' (' + shiftText(it.epgShift) + ')' : ''), value: 'shift' },
      { label: T('📱 Organise from the phone'), value: 'pm' }, { label: T('🌍 Countries'), value: 'ctry' }, { label: T('♻ Reset the organisation'), value: 'reset' },
      { label: T('🗑 Delete'), value: 'delete' }] }).then(function (v) {
      if ((v === 'pm' || v === 'ctry' || v === 'reset') && S.meta.active !== id) { activatePlaylist(id, false); return; }
      if (v === 'pm') pmOpen();
      else if (v === 'ctry') countriesWizard(false);
      else if (v === 'reset') resetOrganisation();
      else if (v === 'use') activatePlaylist(id, false);
      else if (v === 'shift') epgShiftMenu(it);
      else if (v === 'reload') activatePlaylist(id, true);
      else if (v === 'hist') histShow(it);
      else if (v === 'ua') askText(T('🕵 User-Agent for this playlist – only if the provider asks for one (empty = normal)'), it.ua || '').then(function (n) {
        if (n == null) return; n = n.trim();
        if (n) it.ua = n.slice(0, 300); else delete it.ua;
        saveMeta(); toast(n ? T('🕵 User-Agent saved') : T('🕵 Normal User-Agent'));
      });
      else if (v === 'rename') askText(T('Rename playlist'), it.name).then(function (n) { if (n) { it.name = n; saveMeta(); renderPlaylists(); Nav.reset(); } });
      else if (v === 'delete') confirmBox(T('Delete playlist'), T('Delete “{0}”?', it.name), T('Delete')).then(function (ok) {
        if (!ok) return;
        S.meta.items = S.meta.items.filter(function (i) { return i.id !== id; });
        Core.store.del('pl_' + id); Core.store.del('st_' + id);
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
    SQ.idx = null; SQ.idxFor = '';
    saveData(true);
    S.meta.active = id; saveMeta();
    setTimeout(oneListen, 1500);
    loadData(id).then(function () {
      var it = activeItem();
      if (reload || it.needsReload || !S.data.groups.length) loadPlaylist(it.source, { merge: true });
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
    var t0 = Date.now();
    dlog('load playlist ' + Core.describeSource(src));
    return Core.loadSource(src, function (t) { $('m-text').textContent = t; }).then(function (res) {
      dlog('loaded in ' + (Date.now() - t0) + ' ms: ' + res.groups.length + ' categories · ' + (res.msg || ''));
      if (!res.groups.length) throw new Error(T('The playlist contains no channels.'));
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
        var dtx = histAdd(activeItem(), r.diff);
        msg += ' · ' + (dtx || T('no changes'));
      } else S.data.groups = res.groups;
      S.data.groups = applyRemoved(S.data.groups);
      S.data.groups.forEach(function (g) { if (g.lazy && !g.channels.length) { g.fetched = false; g.loading = null; } });
      lazyLoaded = [];
      if (res.account) it.info = res.msg;
      delete it.needsReload;
      if (res.acc) it.acc = res.acc;
      if (res.tvg != null && it.source.type === 'm3u') it.tvg = res.tvg;
      it.updated = now(); it.updatedAt = Date.now();
      rebuild(); saveAll(true); saveMeta();
      setTimeout(xmltvInit, 2000);
      closeModal();
      toast(msg);
      showScreen('home');
      var liveCats = S.data.groups.filter(function (g) { return g.section === 'live'; }).length;
      if (opts.newName && liveCats > 12) {
        if (countryCodes().length >= 2) return countriesWizard(true);              // 🌍 4.5.2 · keep only the countries you want
        return modal({ title: T('Choose categories'), text: T('Your playlist has {0} live TV categories.\nDo you want to choose now which ones to keep?', liveCats),
          buttons: [{ label: T('Choose now'), value: true, primary: true }, { label: T('📱 From the phone'), value: 'phone' }, { label: T('Later'), value: null }] })
          .then(function (v) { if (v === 'phone') pmOpen(); else if (v) openManage('cats', null, 'live', 'home'); });
      }
    })['catch'](function (e) {
      dlog('LOAD FAILED after ' + (Date.now() - t0) + ' ms: ' + (e && e.stack || e));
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
    var anywhere = cryptoOK();
    $('pair').classList.toggle('hidden', !LAN && !anywhere);
    $('pair-lan').classList.toggle('hidden', !LAN);
    if (!LAN && !anywhere) return;
    if (LAN) {
      $('pair-url').textContent = LAN.url.replace(/^https?:\/\//, '');
      $('pair-code').textContent = LAN.key;
    } else if (window.AndroidApp && pairRetry++ < 5) setTimeout(function () { if (S.screen === 'playlists') renderPair(); }, 1500);
    $('pair-status').textContent = T('Waiting… the TV loads it automatically.');
    $('pair-far').classList.toggle('hidden', !anywhere);
    if (anywhere) { $('pair-tvcode').textContent = tvCode(); $('pair-page').textContent = SEND_PAGE.replace(/^https:\/\//, ''); }
    var link = anywhere ? rxLink() : LAN.url + '/?k=' + LAN.key + '&l=' + I18N.lang();
    try {
      var qr = qrcode(0, 'M');
      qr.addData(link);
      qr.make();
      $('pair-qr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true });
    } catch (e) { $('pair-qr').innerHTML = ''; }
    rxRun(anywhere);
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

  // ───────────────────────── backup / restore (phone ⇄ TV over Wi-Fi, no account) ─────────────────────────
  // What is kept: playlists (logins), settings, favorites, recently watched, resume points, the order / names /
  // hidden / locked state of categories and channels. Channel links are NOT stored – they come back from the provider.
  function buildBackup(noSettings) {
    saveData(true); saveAll(true);
    var out = { app: 'FreeIPTV', ver: 1, created: new Date().toISOString(), appVersion: APP_VERSION,
      settings: noSettings ? null : S.meta.settings, active: S.meta.active, playlists: [] };
    return S.meta.items.reduce(function (p, it) {
      return p.then(function () {
        return Promise.all([Core.store.get('st_' + it.id), Core.store.get('pl_' + it.id)]).then(function (r) {
          var groups = (it.id === S.meta.active && S.data) ? S.data.groups : ((r[1] && r[1].groups) || []);
          var item = {}; for (var k in it) if (it.hasOwnProperty(k) && k !== 'acc') item[k] = it[k];
          out.playlists.push({ item: item, state: r[0] || null, layout: groups.map(function (g) {
            var o = { o: g.orig_name, n: g.name, s: g.section, h: g.hidden ? 1 : 0, l: g.locked ? 1 : 0, c: g.custom ? 1 : 0 };
            if (g.lazy) { o.z = 1; o.cat = g.cat_id; return o; }
            o.ch = g.channels.map(function (c) { return c.key; });
            var hid = g.channels.filter(function (c) { return c.hidden; }).map(function (c) { return c.key; });
            if (hid.length) o.hid = hid;
            g.channels.forEach(function (c) { if (c.name !== c.orig_name) { (o.ren = o.ren || {})[c.key] = c.name; } });
            return o;
          }) });
        });
      });
    }, Promise.resolve()).then(function () { return JSON.stringify(out); });
  }
  function openBackup() {
    LAN = lanInfo();
    if (!LAN) {
      modal({ title: T('💾 Backup / restore'), text: T('Backup works in the Android app and the PC app (the phone connects to it over Wi-Fi). Connect this device to Wi-Fi and try again.') });
      return;
    }
    var link = LAN.url + '/backup?k=' + LAN.key + '&l=' + I18N.lang(), svg = '';
    try { var qr = qrcode(0, 'M'); qr.addData(link); qr.make(); svg = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { svg = ''; }
    buildBackup().then(function (json) {
      try { AndroidApp.setBackup(json); } catch (e) { /* PC app / old APK */ }
      modal({ title: T('💾 Backup / restore with your phone'), html:
        '<div class="bk"><div class="bk-qr">' + svg + '</div><div class="bk-txt">' +
        esc(T('1. Phone on the same Wi-Fi')) + '<br>' + esc(T('2. Scan the QR code – or open')) + ' <b>' + esc(link.replace(/^https?:\/\//, '')) + '</b><br>' +
        esc(T('3. On the phone: ⬇ Save backup, or ⬆ Restore a saved backup')) + '<br><span class="hint left">' +
        esc(T('Saved: playlists, settings, favorites, order, hidden and locked categories/channels. ({0} KB)', Math.max(1, Math.round(json.length / 1024)))) +
        '</span></div></div>' });
    })['catch'](function (e) { toast(T('Error: {0}', e && e.message || e)); });
  }
  function restoreBackup(json, share, auto) {
    var b;
    try { b = typeof json === 'string' ? JSON.parse(json) : json; if (b && b.data) b = typeof b.data === 'string' ? JSON.parse(b.data) : b.data; } catch (e) { b = null; }
    if (!b || b.app !== 'FreeIPTV' || !b.playlists) { toast(T('This is not a Thea backup file.')); return; }
    var when = (b.created || '').slice(0, 10);
    (auto ? Promise.resolve(true) : share ? confirmBox(T('📥 Lists from {0}', b.from || T('another device')),
        T('{0} playlist(s) with their categories, order and favorites. Accept? Playlists with the same login are replaced, the others stay.', b.playlists.length), T('Accept'))
      : confirmBox(T('📱 Restore backup?'), T('Backup from {0} with {1} playlist(s). Playlists with the same login are replaced, the others stay.', when, b.playlists.length), T('Restore')))
      .then(function (ok) {
        if (!ok) return;
        flushPending();
        var activeId = null, ps = [];
        b.playlists.forEach(function (p) {
          if (!p || !p.item || !p.item.source) return;
          var same = S.meta.items.filter(function (x) { return JSON.stringify(x.source) === JSON.stringify(p.item.source); })[0];
          var id = same ? same.id : uid();
          var item = {}; for (var k in p.item) if (p.item.hasOwnProperty(k)) item[k] = p.item[k];
          item.id = id; item.needsReload = true;
          if (same) S.meta.items[S.meta.items.indexOf(same)] = item; else S.meta.items.push(item);
          if (p.item.id === b.active) activeId = id;
          var groups = (p.layout || []).map(function (o) {
            var g = { name: o.n, orig_name: o.o, section: o.s || 'live', hidden: !!o.h, locked: !!o.l, custom: !!o.c, channels: [] };
            if (o.z) { g.lazy = true; g.cat_id = o.cat; return g; }
            var hid = {}; (o.hid || []).forEach(function (k) { hid[k] = 1; });
            g.channels = (o.ch || []).map(function (key) {
              var nm = String(key).split('\x1f')[1] || key;
              return { name: (o.ren && o.ren[key]) || nm, orig_name: nm, key: key, url: '', logo: '', tvg_id: '', tvg_name: '', opts: [],
                hidden: !!hid[key], stream_id: null, series_id: null };
            });
            return g;
          });
          ps.push(Core.store.set('pl_' + id, { groups: groups }));
          ps.push(Core.store.set('st_' + id, p.state || {}));
        });
        // this device keeps its own code, reminders and kids counters
        if (b.settings && !share) Object.keys(b.settings).forEach(function (k) { if (['rxCode', 'rxSince', 'kidsUse', 'reminders'].indexOf(k) < 0) S.meta.settings[k] = b.settings[k]; });
        if (auto) toast(T('🛟 Your family set up this TV remotely'));
        I18N.set(S.meta.settings.lang);
        applyLook();
        return Promise.all(ps).then(function () {
          S.data = null;
          S.meta.active = activeId || (S.meta.items[0] && S.meta.items[0].id) || null;
          saveMeta();
          closeModal();
          toast(share ? T('✔ Lists received – loading the channels…') : T('✔ Backup restored – loading the channels…'));
          if (S.meta.active) activatePlaylist(S.meta.active, true); else showScreen('playlists');
        });
      });
  }
  // ───── send my lists to another device of the app on the same Wi-Fi (TV, box, phone, tablet, PC) ─────
  // requests to other devices go through the app itself (Android / PC) – the web view may block local addresses
  var NET = {}, netSeq = 0;
  function netError(code, status) {
    var e = new Error(code === -1 ? T('the app is not open there, or a firewall blocks it') :
      code === -2 ? T('no answer – check the address and that both are on the same Wi-Fi') :
      code === -3 ? T('this address cannot be reached from here') :
      code === 404 ? T('the other device has an old version – update it first') :
      code > 0 ? 'HTTP ' + code : T('no answer'));
    e.code = code;
    return e;
  }
  function netText(method, url, body, timeout) {
    if (window.AndroidApp && AndroidApp.net) {
      return new Promise(function (res, rej) {
        var id = 'n' + (++netSeq);
        NET[id] = function (code, text) { if (code >= 200 && code < 300) res(text); else { dlog('NET ' + code + ' ' + method + ' ' + String(url).slice(0, 160)); rej(netError(code)); } };
        try { AndroidApp.net(id, method, url, body == null ? '' : body, timeout || 15000); }
        catch (e) { delete NET[id]; rej(netError(-4)); }
      });
    }
    return new Promise(function (res, rej) {
      var r = new XMLHttpRequest();
      r.open(method, url, true);
      r.timeout = timeout || 15000;
      r.onload = function () { if (r.status >= 200 && r.status < 300) res(r.responseText); else { dlog('NET ' + r.status + ' ' + method + ' ' + String(url).slice(0, 160)); rej(netError(r.status)); } };
      r.onerror = function () { dlog('NET -1 ' + method + ' ' + String(url).slice(0, 160)); rej(netError(-1)); };
      r.ontimeout = function () { dlog('NET timeout ' + method + ' ' + String(url).slice(0, 160)); rej(netError(-2)); };
      if (body != null) { r.setRequestHeader('Content-Type', 'text/plain'); r.send(body); } else r.send();
    });
  }
  function xhr(method, url, body, timeout) {
    return netText(method, url, body, timeout).then(function (t) { try { return JSON.parse(t); } catch (e) { return {}; } });
  }

  // ───────────────────────── 🌍 lists from anywhere (other networks) ─────────────────────────
  // The phone page (GitHub Pages) or another device locks the data with AES-GCM and hands it to ntfy.sh, a free open
  // relay (no account). The key never leaves the QR code / the transfer code, so the relay only sees scrambled text.
  // Thea's own relay (a small Cloudflare Worker, folder relay/): ntfy.sh stopped taking messages from web pages
  // on 17.12.2026, so the phone pages could no longer reach the TV. Same kind of API: POST /topic, GET /topic/json, /topic/ws
  var RELAY = 'https://free-iptv.tsapournias-alex.workers.dev/', SEND_PAGE = 'https://alextsapi.github.io/Free-IPTV/send.html';
  if (window.FIPTV_RELAY) RELAY = window.FIPTV_RELAY;                       // tests only
  var CODE_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  function b64u(bytes) {
    var s = '', u = new Uint8Array(bytes);
    for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64u(t) {
    t = String(t).replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var s = atob(t), u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function randBytes(n) { var u = new Uint8Array(n); crypto.getRandomValues(u); return u; }
  function cryptoOK() { return !!(window.crypto && crypto.subtle && window.TextEncoder); }
  function streamBytes(bytes, Kind, mode) {
    return new Response(new Blob([bytes]).stream().pipeThrough(new Kind(mode))).arrayBuffer();
  }
  function lockData(keyBytes, obj) {
    var raw = new TextEncoder().encode(JSON.stringify(obj)), iv = randBytes(12);
    var zip = typeof CompressionStream === 'function' && raw.length > 600;
    return (zip ? streamBytes(raw, CompressionStream, 'gzip') : Promise.resolve(raw)).then(function (data) {
      return crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['encrypt']).then(function (k) {
        return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, data);
      }).then(function (ct) {
        var all = new Uint8Array(12 + ct.byteLength); all.set(iv, 0); all.set(new Uint8Array(ct), 12);
        return 'fv1.' + (zip ? 'z' : 'p') + '.' + b64u(all);
      });
    });
  }
  function unlockData(keyBytes, text) {
    var m = /^fv1\.([zp])\.([A-Za-z0-9_-]+)$/.exec(String(text).trim());
    if (!m) return Promise.reject(new Error('not ours'));
    var all = unb64u(m[2]);
    return crypto.subtle.importKey('raw', keyBytes, 'AES-GCM', false, ['decrypt']).then(function (k) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, k, all.subarray(12));
    }).then(function (data) {
      return m[1] === 'z' ? streamBytes(data, DecompressionStream, 'gzip') : data;
    }).then(function (data) { return JSON.parse(new TextDecoder().decode(data)); });
  }
  /** live messages of a topic over a WebSocket – looks like an EventSource to the code that uses it */
  function relayStream(topic, since) {
    var es = { readyState: 0, onmessage: null, onerror: null, closed: false, ws: null, ping: null };
    es.close = function () { es.closed = true; es.readyState = 2; clearInterval(es.ping); try { if (es.ws) es.ws.close(); } catch (e) { /* */ } };
    try { es.ws = new WebSocket(RELAY.replace(/^http/, 'ws') + topic + '/ws' + (since != null ? '?since=' + encodeURIComponent(since) : '')); }
    catch (e) { es.readyState = 2; setTimeout(function () { if (!es.closed && es.onerror) es.onerror({}); }, 0); return es; }
    es.ws.onopen = function () { es.readyState = 1; es.ping = setInterval(function () { try { es.ws.send('ping'); } catch (e) { /* */ } }, 40000); };
    es.ws.onmessage = function (ev) { if (ev.data !== 'pong' && es.onmessage && !es.closed) es.onmessage({ data: ev.data }); };
    es.ws.onclose = function () { clearInterval(es.ping); if (es.closed) return; es.readyState = 2; if (es.onerror) es.onerror({}); };
    return es;
  }
  function relayPost(topic, text) { return netText('POST', RELAY + topic, text, 120000).then(function (t) { try { return JSON.parse(t); } catch (e) { return {}; } }); }
  /** messages on a topic, oldest first; big ones were turned into a file by the relay and are downloaded */
  function relayPoll(topic, since) {
    return netText('GET', RELAY + topic + '/json?poll=1&since=' + encodeURIComponent(since || 'all'), null, 20000).then(function (t) {
      return String(t || '').split('\n').map(function (l) { try { return JSON.parse(l); } catch (e) { return null; } })
        .filter(function (m) { return m && m.event === 'message'; });
    });
  }
  function relayBody(m) {
    if (m.attachment && m.attachment.url) return netText('GET', m.attachment.url, null, 120000);
    return Promise.resolve(m.message || '');
  }

  // ── QR on this device: the phone page sends a playlist or a backup file to it, from any network ──
  var RX = null;
  function rxInit() {
    if (RX && Date.now() - RX.made < 6 * 3600000) return RX;
    var key = randBytes(16);
    RX = { topic: 'fiptv_' + b64u(randBytes(15)), key: key, k64: b64u(key), made: Date.now(), since: Math.floor(Date.now() / 1000) - 60, seen: {}, busy: false };
    return RX;
  }
  function rxLink() {
    var r = rxInit();
    return SEND_PAGE + '#t=' + r.topic + '&k=' + r.k64 + '&l=' + I18N.lang();
  }
  function rxPoll() {
    var r = RX;
    if (!r || r.busy || !cryptoOK()) return;
    r.busy = true;
    relayPoll(r.topic, r.since).then(function (list) {
      return list.reduce(function (p, m) {
        return p.then(function () {
          if (r.seen[m.id]) return;
          r.seen[m.id] = 1;
          return relayBody(m).then(function (body) { return unlockData(r.key, body); }).then(function (o) { rxHandle(o, r); }, function () { /* not for us */ });
        });
      }, Promise.resolve());
    }).then(function () { r.busy = false; }, function () { r.busy = false; });
  }
  function rxHandle(o, r) {
    if (!o || !o.type) return;
    if (o.type === 'ack') return;
    lockData(r.key, { type: 'ack', at: Date.now() }).then(function (t) { return relayPost(r.topic, t); })['catch'](function () { /* */ });
    if (o.type === 'logreq' && o.code) { sendLog(String(o.code), true); return; }
    if (o.type === 'playlist' && o.source) app.onPhonePlaylist(JSON.stringify({ name: o.name || '', source: o.source }));
    else if (o.type === 'backup' && o.data) {
      if (S.screen === 'playlists') showScreen('home');
      restoreBackup(o.data, !o.full, !!(o.remote && settings().remoteAuto));
    }
  }
  var rxT = null;
  function rxRun(on) {
    clearInterval(rxT); rxT = null;
    if (on && cryptoOK()) { rxPoll(); tvCodePoll(); rxT = setInterval(function () {
      if (S.screen !== 'playlists' && !(modalOpen() && M.opts && M.opts.rx)) { clearInterval(rxT); rxT = null; return; }
      rxPoll(); tvCodePoll();
    }, 3000); }
  }

  // ═════════ 📱 4.5 · the phone as the remote: a page on the phone sends encrypted key presses over the relay ═════════
  // The pairing (topic + key) is kept, so the page saved on the phone keeps working after a restart.
  var REMOTE_PAGE = 'https://alextsapi.github.io/Free-IPTV/remote.html';
  var RC = { es: null, seen: {}, n: 0, retry: null };
  var RC_KEYS = { up: [19, 38], down: [20, 40], left: [21, 37], right: [22, 39], ok: [23, 13], back: [4, 27], play: [85, 415],
    chup: [166, 33], chdown: [167, 34], red: [183, 403], green: [184, 404], yellow: [185, 405], blue: [186, 406], menu: [82, 457],
    volup: [24, 447], voldown: [25, 448], mute: [164, 449], info: [165, 457] };
  for (var rci = 0; rci <= 9; rci++) RC_KEYS['n' + rci] = [7 + rci, 48 + rci];
  function rcPair(fresh) {
    var st = settings();
    if (fresh || !st.rc || !st.rc.t) { st.rc = { t: 'fiptvr_' + b64u(randBytes(15)), k: b64u(randBytes(16)) }; saveMeta(); }
    return st.rc;
  }
  function rcLink() { var p = rcPair(false); return REMOTE_PAGE + '#t=' + p.t + '&k=' + p.k + '&l=' + I18N.lang(); }
  function rcStop() { if (RC.es) { try { RC.es.close(); } catch (e) { } RC.es = null; } clearTimeout(RC.retry); }
  function rcListen() {
    var p = settings().rc;
    if (!p || !p.t || settings().rcOff || !cryptoOK() || !window.WebSocket) { rcStop(); return; }
    if (RC.es && RC.es.__t === p.t && RC.es.readyState !== 2) return;
    rcStop();
    var key = unb64u(p.k), es = relayStream(p.t, Math.floor(Date.now() / 1000));
    es.__t = p.t;
    es.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (!m || m.event !== 'message' || !m.message || RC.seen[m.id]) return;
      RC.seen[m.id] = 1;
      if (++RC.n > 400) { RC.seen = {}; RC.seen[m.id] = 1; RC.n = 0; }      // keep the memory small on long evenings
      unlockData(key, m.message).then(function (o) { rcHandle(o, key, p.t); }, function () { /* not ours */ });
    };
    es.onerror = function () { if (es.readyState === 2) { RC.es = null; clearTimeout(RC.retry); RC.retry = setTimeout(rcListen, 20000); } };
    RC.es = es;
  }
  function rcState() {
    var c = S.playing, st = { type: 'state', at: Date.now(), name: (S.meta.items.length && activeItem() ? activeItem().name : ''), screen: S.screen };
    if (c && (S.full || S.nativeOn)) { st.now = c.name; st.kind = S.kind; }
    return st;
  }
  function rcHandle(o, key, topic) {
    if (!o || !o.type || o.type === 'state') return;
    if (o.type === 'key' && RC_KEYS[o.k]) {                                    // n = several presses at once (a swipe on the phone touchpad)
      var reps = Math.max(1, Math.min(12, o.n | 0 || 1));
      for (var ri = 0; ri < reps; ri++) (function (ri) { setTimeout(function () { rcKey(o.k); }, ri * 90); })(ri);
    }
    else if (o.type === 'text' && typeof o.q === 'string') {
      if (S.nativeOn && window.AndroidApp && AndroidApp.stopPlayer) AndroidApp.stopPlayer();
      if (S.full) exitFull();
      if (modalOpen()) closeModal(null);
      globalSearch();
      setTimeout(function () { SQ.q = o.q.slice(0, 80); var inp = $('sr-q'); if (inp) inp.value = SQ.q; searchShow(); searchRun(false); }, 250);
    }
    else if (o.type === 'act' && o.a) {
      if (S.nativeOn && window.AndroidApp && AndroidApp.stopPlayer && o.a !== 'fav') AndroidApp.stopPlayer();
      setTimeout(function () { runKeyAct(o.a); }, S.nativeOn ? 600 : 0);
    }
    if (o.type === 'hello' || o.type === 'text' || o.type === 'act' || o.k === 'ok' || o.k === 'back' || o.k === 'chup' || o.k === 'chdown') {
      setTimeout(function () { lockData(key, rcState()).then(function (t) { return relayPost(topic, t); })['catch'](function () { }); }, o.type === 'hello' ? 0 : 1200);
    }
    if (o.type === 'hello') toast(T('📱 Phone remote connected'));
  }
  function rcKey(name) {
    var c = RC_KEYS[name];
    S.lastKeyAt = Date.now();
    if (window.AndroidApp && AndroidApp.remoteKey) { try { AndroidApp.remoteKey(c[0]); return; } catch (e) { } }
    if (name === 'volup' || name === 'voldown' || name === 'mute') {               // browser / Samsung / LG: the volume of our own video
      var v = document.querySelector('#player video') || document.querySelector('video');
      if (v) { if (name === 'mute') v.muted = !v.muted; else v.volume = Math.max(0, Math.min(1, v.volume + (name === 'volup' ? 0.1 : -0.1))); toast('🔊 ' + Math.round(v.volume * 100) + '%'); }
      return;
    }
    if (handleKey(c[1]) === false && c[1] === 13 && Nav.cur) activate(Nav.cur);
  }
  function rcMenu() {
    if (!cryptoOK() || !window.WebSocket) { modal({ title: T('📱 Phone as remote'), text: T('This TV cannot do it (its browser is too old).') }); return; }
    var link = rcLink(), qr = '';
    try { var q = qrcode(0, 'M'); q.addData(link); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { }
    if (settings().rcOff) { delete settings().rcOff; saveMeta(); }
    rcListen();
    modal({ title: T('📱 Phone as remote'), html: '<div class="rc-qr">' + qr + '</div><p class="rc-t">' + esc(T('Scan with the phone camera. Arrows, OK, channels, volume, search with the phone keyboard – from any network. Add the page to your home screen: it keeps working.')) + '</p>',
      buttons: [{ label: T('OK'), value: '', primary: true }, { label: T('🔄 New code (old phones stop)'), value: 'new' }, { label: T('⏸ Turn off'), value: 'off' }] })
      .then(function (v) {
        if (v === 'new') { rcPair(true); rcStop(); rcListen(); rcMenu(); }
        else if (v === 'off') { settings().rcOff = 1; saveMeta(); rcStop(); renderSettings(); toast(T('📱 Phone remote off')); }
        else renderSettings();
      });
  }

  // ── transfer code: this device sends all its lists, the other one types the code (any network) ──
  function cleanCode(code) { return String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/I/g, '1'); }
  /** a short code → relay topic + AES key (the same on every device and on the phone page) */
  function codeParts(code, kind) {
    var c = cleanCode(code), tv = kind === 'tv', lg = kind === 'log', sy = kind === 'sync';
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode((sy ? 'freeiptv-sync:' : tv ? 'freeiptv-tv:' : lg ? 'freeiptv-log:' : 'freeiptv-transfer:') + c)).then(function (h) {
      var u = new Uint8Array(h);
      return { clean: c, topic: (sy ? 'fiptvs_' : tv ? 'fiptvt_' : lg ? 'fiptvl_' : 'fiptvc_') + b64u(u.subarray(0, 15)), key: u.slice(16, 32) };
    });
  }
  // ───────────── 📺 one device at a time: the IPTV account opens on another TV → this one stops and closes ─────────────
  // Every device with the same IPTV login listens on the same encrypted relay channel (no code needed – the login is the key).
  var ONE = { es: null, topic: '', key: null, src: '', lastTake: 0, cd: null, retry: null };
  function oneOn() { return settings().oneDevice !== false && cryptoOK() && !!window.WebSocket; }
  function oneSrc() {
    var src = source();
    if (!src) return '';
    return [src.type || '', String(src.server || src.location || src.url || '').toLowerCase().replace(/\/+$/, ''), src.user || '', src.pass || ''].join('|');
  }
  function oneParts() {
    var k = oneSrc();
    if (!k) return Promise.reject(new Error('none'));
    if (ONE.key && ONE.src === k) return Promise.resolve({ topic: ONE.topic, key: ONE.key });
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('freeiptv-account:' + k)).then(function (h) {
      var u = new Uint8Array(h);
      ONE.src = k; ONE.topic = 'fiptva_' + b64u(u.subarray(0, 15)); ONE.key = u.slice(16, 32);
      return { topic: ONE.topic, key: ONE.key };
    });
  }
  function oneStop() { if (ONE.es) { try { ONE.es.close(); } catch (e) { /* */ } ONE.es = null; } clearTimeout(ONE.retry); }
  /** listen (one open connection, no polling) */
  function oneListen() {
    if (!oneOn() || away()) { oneStop(); return; }
    oneParts().then(function (p) {
      if (ONE.es && ONE.es.__topic === p.topic && ONE.es.readyState !== 2) return;
      oneStop();
      var es = relayStream(p.topic, Math.floor(Date.now() / 1000));
      es.__topic = p.topic;
      es.onmessage = function (ev) {
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (!m || m.event !== 'message' || !m.message) return;
        unlockData(p.key, m.message).then(function (o) {
          if (!o || o.dev === syncDev() || o.type !== 'take') return;
          if (m.time && ONE.myTime && m.time < ONE.myTime) return;   // relay clock: I started later – I keep it
          if (Date.now() - ONE.lastTake < 8000) return;            // I just pressed play – mine wins
          oneTaken(o);
        }, function () { /* not ours */ });
      };
      es.onerror = function () {
        if (es.readyState === 2) { ONE.es = null; clearTimeout(ONE.retry); ONE.retry = setTimeout(oneListen, 30000); }
      };
      ONE.es = es;
    }, function () { /* no playlist yet */ });
  }
  /** this device uses the account now: tell the others */
  function oneTake(why) {
    if (!oneOn()) return;
    var now = Date.now();
    if (why !== 'play' && now - ONE.lastTake < 20000) return;
    ONE.lastTake = now;
    if (ONE.cd) oneCancel();
    oneParts().then(function (p) {
      return lockData(p.key, { type: 'take', dev: syncDev(), name: syncName(), at: now, why: why || '' }).then(function (t) { return relayPost(p.topic, t); });
    }).then(function (r) { if (r && r.time) ONE.myTime = r.time; })['catch'](function () { /* offline – nothing to do */ });
    oneListen();
  }
  function oneCancel() { if (ONE.cd) { clearInterval(ONE.cd); ONE.cd = null; } }
  /** another device took the account: stop at once, then close */
  function oneTaken(o) {
    var playing = !!(S.nativeOn || S.full || S.playing);
    dlog('ONE taken by ' + (o.name || '?') + (playing ? ' – stopping' : ' – idle, nothing to do'));
    if (!playing) return;                                  // nothing plays here → nothing to free, nothing to close
    try { if (window.AndroidApp && AndroidApp.stopPlayer) AndroidApp.stopPlayer(); } catch (e) { /* */ }
    try { if (S.full) exitFull(); } catch (e) { /* */ }
    try { Player.stop(); } catch (e) { /* */ }
    try { pvShow(false); } catch (e) { /* */ }
    S.nativeOn = false;
    if (modalOpen() && M.opts && M.opts.one) return;
    modal({ title: T('📺 Now playing on another device'), one: true,
      text: T('Your IPTV account started a video on «{0}». The video here stopped, so the picture there does not freeze.', o.name || T('another device')),
      buttons: [{ label: T('OK'), value: 'ok', primary: true }, { label: T('▶ Watch here instead'), value: 'here' }, { label: T('⏹ Close the app'), value: 'close' }] })
      .then(function (v) {
        if (v === 'here') { ONE.lastTake = 0; oneTake('here'); toast(T('▶ The connection is here now – the other device stops')); }
        else if (v === 'close') exitApp();
      });
  }
  // ───────────── 🔗 the same on all my TVs: continue watching, favorites, my list, watched, playlists ─────────────
  // Every TV with the same home code shares its state through the encrypted relay (works on every network, also far away).
  // Each part keeps the time it last changed (_mt): the newest wins; «Continue watching» is merged item by item.
  var SYNC_F = ['favorites', 'recent', 'positions', 'vod', 'watched', 'cw', 'wl', 'epn'];
  var SY = { parts: null, code: '', busy: false, pubT: null, seen: {}, lastPub: 0, lastIn: 0 };
  function syncCfg() { return settings().sync || null; }
  function syncOn() { return false; }               // 2.6: «Same on all my TVs» switched off – too heavy for TV sticks
  function syncDev() { var st = settings(); if (!st.syncDev) { st.syncDev = uid(); saveMeta(); } return st.syncDev; }
  function syncParts() {
    var c = syncCfg();
    if (!c || !c.code) return Promise.reject(new Error('off'));
    if (SY.parts && SY.code === c.code) return Promise.resolve(SY.parts);
    return codeParts(c.code, 'sync').then(function (p) { SY.parts = p; SY.code = c.code; return p; });
  }
  /** the same playlist on every device = the same login / link */
  function srcId(src) {
    src = src || {};
    var t = [src.type || '', String(src.server || src.location || src.url || '').toLowerCase().replace(/\/+$/, ''), src.user || '', src.pass || ''].join('|'), h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + t.length.toString(36);
  }
  function profSync(p, i) { return i === 0 ? '' : String(p.name || (p.kids ? 'kids' : 'p')).toLowerCase(); }
  function sigOf(v) { try { return JSON.stringify(v == null ? null : v); } catch (e) { return ''; } }
  /** remember how every part looks now, to see later what changed */
  var SYNC_W = ['favorites', 'recent', 'positions', 'watched', 'cw', 'wl', 'epn'];        // what is watched for changes
  function syncBase(d) { if (!d) return; var sg = {}; SYNC_W.forEach(function (f) { sg[f] = sigOf(d[f]); }); d._sg = sg; }
  function syncMark(d) {
    if (!d || !syncOn()) return false;
    if (!d._sg) { syncBase(d); return false; }
    var ch = false, now = Date.now();
    SYNC_W.forEach(function (f) {
      var s = sigOf(d[f]);
      if (d._sg[f] !== s) { d._sg[f] = s; (d._mt || (d._mt = {}))[f] = now; ch = true; }
    });
    return ch;
  }
  function syncSoon(ms) {
    if (!syncOn()) return;
    clearTimeout(SY.pubT);
    SY.pubT = setTimeout(syncPublish, ms || 12000);
  }
  function pickState(st) {
    var o = {}; st = st || {};
    SYNC_F.forEach(function (f) { if (st[f] != null) o[f] = st[f]; });
    o.cwDel = st.cwDel || null; o._mt = st._mt || {};
    return o;
  }
  function syncSnapshot() {
    var ps = profiles(), live = S.data && S.meta.active, cur = curProfile();
    var out = { type: 'sync', dev: syncDev(), name: syncName(), at: Date.now(), profT: settings().profT || 0, items: [], profiles: [], st: {} };
    S.meta.items.forEach(function (it) {
      var o = {}; for (var k in it) if (it.hasOwnProperty(k) && k !== 'id' && k !== 'acc' && k !== 'needsReload') o[k] = it[k];
      out.items.push(o);
    });
    var idToSrc = {}; S.meta.items.forEach(function (it) { idToSrc[it.id] = srcId(it.source); });
    ps.forEach(function (p, i) {
      var al = {}; Object.keys(p.allow || {}).forEach(function (id) { if (idToSrc[id]) al[idToSrc[id]] = p.allow[id]; });
      out.profiles.push({ name: p.name || '', kids: !!p.kids, av: p.av || '', pin: p.pin || '', allowS: al, i: i });
    });
    return S.meta.items.reduce(function (pr, it) {
      return pr.then(function () {
        return Promise.all(ps.map(function (p, i) {
          var key = srcId(it.source) + '|' + profSync(p, i);
          if (live === it.id && cur.id === p.id) { out.st[key] = pickState(stateOf(S.data)); return null; }
          return Core.store.get(i === 0 ? 'st_' + it.id : 'st_' + it.id + '~' + p.id).then(function (st) { if (st) out.st[key] = pickState(st); });
        }));
      });
    }, Promise.resolve()).then(function () { return out; });
  }
  function syncName() {
    var n = '';
    try { n = window.AndroidApp && AndroidApp.deviceInfo ? String(AndroidApp.deviceInfo()).split(' · ')[0] : ''; } catch (e) { n = ''; }
    return n || (Player.platform === 'pc' ? 'PC' : Player.platform === 'tizen' ? 'Samsung TV' : Player.platform === 'webos' ? 'LG TV' : 'TV');
  }
  function syncPublish() {
    if (!syncOn()) return Promise.resolve();
    clearTimeout(SY.pubT);
    return Promise.all([syncParts(), syncSnapshot()]).then(function (r) {
      var snap = r[1], sg = sigOf([snap.items, snap.profiles, snap.st]), c0 = syncCfg() || {};
      if (sg === SY.lastSig && Date.now() - (c0.lastPub || 0) < 3 * 3600000 && !SY.force) throw new Error('same');
      SY.lastSig = sg; SY.force = false;
      return lockData(r[0].key, snap).then(function (t) { return relayPost(r[0].topic, t); });
    }).then(function () {
      SY.lastPub = Date.now(); var c = syncCfg(); if (c) { c.lastPub = SY.lastPub; saveMeta(); }
    })['catch'](function (e) { if (!(e && e.message === 'same')) dlog('SYNC publish ' + (e && e.message || e)); });
  }
  function syncHello() {
    return syncParts().then(function (p) {
      return lockData(p.key, { type: 'hello', dev: syncDev(), name: syncName(), at: Date.now() }).then(function (t) { return relayPost(p.topic, t); });
    })['catch'](function () { /* offline */ });
  }
  function syncPoll() {
    if (!syncOn() || SY.busy) return Promise.resolve();
    SY.busy = true;
    var c = syncCfg(), me = syncDev(), latest = {};
    return syncParts().then(function (p) {
      return relayPoll(p.topic, typeof c.since === 'number' ? c.since - 2 : 'all').then(function (list) {
        return list.reduce(function (pr, m) {
          return pr.then(function () {
            if (SY.seen[m.id]) return;
            SY.seen[m.id] = 1;
            if (m.time && m.time > (c.since || 0)) c.since = m.time;
            return relayBody(m).then(function (b) { return unlockData(p.key, b); }).then(function (o) {
              if (!o || o.dev === me) return;
              (c.devs || (c.devs = {}))[o.dev] = { name: o.name || 'TV', at: o.at || Date.now() };
              if (o.type === 'hello') { if (Date.now() - SY.lastPub > 60000) syncSoon(4000); return; }
              if (o.type === 'sync' && (!latest[o.dev] || latest[o.dev].at < o.at)) latest[o.dev] = o;
            }, function () { /* not ours */ });
          });
        }, Promise.resolve());
      });
    }).then(function () {
      saveMeta();
      var ds = Object.keys(latest).map(function (k) { return latest[k]; }).sort(function (a, b) { return a.at - b.at; });
      return ds.reduce(function (pr, o) { return pr.then(function () { return syncApply(o); }); }, Promise.resolve());
    }).then(function () {
      SY.busy = false;
      if (!S.meta.active && S.meta.items.length) { S.meta.active = S.meta.items[0].id; saveMeta(); activatePlaylist(S.meta.active, true); }
      if (Date.now() - (SY.lastPub || (syncCfg() || {}).lastPub || 0) > 3 * 3600000) syncSoon(3000);    // the relay forgets after a few hours
    }, function (e) { SY.busy = false; dlog('SYNC poll ' + (e && e.message || e)); });
  }
  function uniqBy(arr, keyOf) {
    var seen = {}, out = [];
    (arr || []).forEach(function (x) { var k = keyOf(x); if (!seen[k]) { seen[k] = 1; out.push(x); } });
    return out;
  }
  function pickOne(x, y) {
    if (x === undefined) return y; if (y === undefined) return x;
    if (typeof x === 'number' && typeof y === 'number') return Math.max(x, y);
    return sigOf(x) >= sigOf(y) ? x : y;                  // the same choice on both sides
  }
  function mergeMaps(a, b) { var o = {}, k; a = a || {}; b = b || {}; for (k in b) o[k] = b[k]; for (k in a) o[k] = pickOne(a[k], o[k]); return o; }
  /** mine + theirs → one state; also tells if mine had something theirs did not (then we answer) */
  function mergeState(a, b) {
    a = a || {}; b = b || {};
    var ma = a._mt || {}, mb = b._mt || {}, out = { _mt: {} };
    SYNC_F.forEach(function (f) {
      var ta = ma[f] || 0, tb = mb[f] || 0, va = a[f], vb = b[f];
      out._mt[f] = Math.max(ta, tb);
      if (f === 'cw') return;
      if (f === 'watched' || f === 'vod') { out[f] = (va || vb) ? mergeMaps(va, vb) : null; return; }        // never lost
      if (tb > ta) { out[f] = vb; return; }
      if (ta > tb) { out[f] = va; return; }
      if (f === 'favorites' || f === 'recent') out[f] = uniqBy((va || []).concat(vb || []), function (x) { return x; });
      else if (f === 'wl') out[f] = uniqBy((va || []).concat(vb || []), function (x) { return x && x.key; });
      else if (f === 'positions' || f === 'epn') out[f] = mergeMaps(va, vb);
      else out[f] = va != null ? va : vb;
    });
    // ⏯ item by item: the newest wins, removed stays removed (unless watched again later)
    var del = {}, by = {};
    [a.cwDel, b.cwDel].forEach(function (m) { Object.keys(m || {}).forEach(function (k) { if (!(del[k] >= m[k])) del[k] = m[k]; }); });
    (a.cw || []).concat(b.cw || []).forEach(function (x) { if (x && x.pk && (!by[x.pk] || (x.t || 0) > (by[x.pk].t || 0))) by[x.pk] = x; });
    out.cw = Object.keys(by).map(function (k) { return by[k]; }).filter(function (x) { return !(del[x.pk] >= (x.t || 0)); })
      .sort(function (x, y) { return (y.t || 0) - (x.t || 0); }).slice(0, CW_MAX);
    out.cwDel = del;
    var srt = function (v) { return sigOf(Array.isArray(v) ? v.slice().map(sigOf).sort() : v); };
    out.extra = SYNC_F.some(function (f) {
      if (f === 'cw') return srt((out.cw || []).map(function (x) { return x.pk + ':' + x.t; })) !== srt((b.cw || []).map(function (x) { return x.pk + ':' + x.t; }));
      return srt(out[f]) !== srt(b[f] == null ? null : b[f]);
    });
    return out;
  }
  function syncApply(R) {
    var st = settings(), metaCh = false, newPl = 0;
    // 📋 playlists: what the other TV has and this one not
    (R.items || []).forEach(function (it) {
      if (!it || !it.source) return;
      var k = srcId(it.source);
      if (S.meta.items.some(function (x) { return srcId(x.source) === k; })) return;
      var n = {}; for (var q in it) if (it.hasOwnProperty(q)) n[q] = it[q];
      n.id = uid(); n.needsReload = true;
      S.meta.items.push(n); metaCh = true; newPl++;
    });
    // 👤 profiles: new ones arrive, faces / PINs follow the newest change
    var ps = profiles(), srcToId = {};
    S.meta.items.forEach(function (it) { srcToId[srcId(it.source)] = it.id; });
    (R.profiles || []).forEach(function (rp) {
      if (rp.i === 0) return;
      var key = String(rp.name || (rp.kids ? 'kids' : 'p')).toLowerCase();
      var mine = ps.filter(function (p, i) { return i > 0 && profSync(p, i) === key; })[0];
      if (!mine) {
        var al = {}; Object.keys(rp.allowS || {}).forEach(function (sk) { if (srcToId[sk]) al[srcToId[sk]] = rp.allowS[sk]; });
        ps.push({ id: uid(), name: rp.name, kids: !!rp.kids, av: rp.av, pin: rp.pin, allow: al }); metaCh = true;
      } else if ((R.profT || 0) > (st.profT || 0)) {
        if (mine.av !== rp.av || mine.pin !== rp.pin) { mine.av = rp.av; mine.pin = rp.pin; metaCh = true; }
      }
    });
    if ((R.profT || 0) > (st.profT || 0)) st.profT = R.profT;
    if (metaCh) { saveMeta(); SY.profSig = sigOf(profiles().map(function (p) { return [p.name, p.av, p.pin]; })); renderProfileBtn(); }
    // ⏯ ⭐ 🔖 states of every playlist × profile
    var extra = false, liveCh = false, cur = curProfile();
    var jobs = Object.keys(R.st || {}).map(function (key) {
      var cut = key.indexOf('|'), sk = key.slice(0, cut), pn = key.slice(cut + 1), id = srcToId[sk];
      if (!id) return null;
      var ps2 = profiles(), pi = -1;
      ps2.forEach(function (p, i) { if (pi < 0 && profSync(p, i) === pn) pi = i; });
      if (pi < 0) return null;
      var p = ps2[pi], skey = pi === 0 ? 'st_' + id : 'st_' + id + '~' + p.id;
      var live = !!S.data && S.meta.active === id && cur.id === p.id;
      return (live ? Promise.resolve(stateOf(S.data)) : Core.store.get(skey)).then(function (loc) {
        var m = mergeState(loc || {}, R.st[key]);
        if (m.extra) extra = true;
        if (live) {
          var heavy = sigOf(S.data.vod) !== sigOf(m.vod) || sigOf(S.data.favorites) !== sigOf(m.favorites);
          if (heavy) SY.needRebuild = true;
          var before = SYNC_W.map(function (f) { return sigOf(S.data[f]); }).join('');
          SYNC_F.forEach(function (f) { S.data[f] = m[f] != null ? m[f] : (f === 'favorites' || f === 'recent' ? [] : f === 'positions' ? {} : null); });
          S.data._mt = m._mt; S.data.cwDel = m.cwDel;
          syncBase(S.data);
          if (before !== SYNC_W.map(function (f) { return sigOf(S.data[f]); }).join('') || heavy) liveCh = true;
          return;
        }
        loc = loc || {};
        SYNC_F.forEach(function (f) { if (m[f] != null) loc[f] = m[f]; });
        loc._mt = m._mt; loc.cwDel = m.cwDel;
        return Core.store.set(skey, loc);
      });
    });
    return Promise.all(jobs).then(function () {
      SY.lastIn = Date.now();
      if (liveCh) {
        if (SY.needRebuild) { SY.needRebuild = false; rebuild(); }
        saveData();
        SY.homeDirty = true;
        syncRefreshHome();
      }
      if (newPl) { toast(T('🔗 {0} new playlist(s) from your other TVs', newPl)); if (S.screen === 'playlists') renderPlaylists(); }
      if (extra) syncSoon(5000);
      return newPl;
    });
  }
  /** show what came from the other TVs on the home screen – only when nobody is pressing buttons */
  function syncRefreshHome() {
    if (!SY.homeDirty) return;
    if (S.screen !== 'home' || modalOpen() || S.full || S.nativeOn) return;          // done next time home opens
    if (Date.now() - (S.lastKeyAt || 0) < 20000) { setTimeout(syncRefreshHome, 20000); return; }
    SY.homeDirty = false;
    renderHome();
  }
  /** profiles changed here (new, face, PIN)? then they win on the other TVs */
  function syncProfCheck() {
    var sg = sigOf(profiles().map(function (p) { return [p.name, p.av, p.pin]; }));
    if (SY.profSig != null && SY.profSig !== sg) { settings().profT = Date.now(); saveMeta(); syncSoon(); }
    SY.profSig = sg;
  }
  var syncT = null;
  function syncStart(first) {
    clearInterval(syncT); syncT = null;
    if (settings().sync) { settings().sync = null; saveMeta(); }
    if (!syncOn()) return;
    SY.profSig = null; syncProfCheck();
    syncHello().then(function () { return syncPoll(); }).then(function () { if (first) syncPublish(); });
    syncT = setInterval(function () { if (away()) return; syncProfCheck(); syncPoll(); }, 60000);
  }
  function syncMenu() {
    var c = syncCfg();
    if (!cryptoOK()) { modal({ title: T('🔗 Same on all my TVs'), text: T('This device cannot encrypt – update its web browser / system.') }); return; }
    if (!c || !c.code) {
      modal({ title: T('🔗 Same on all my TVs'), wide: true,
        text: T('Continue watching, favorites, «My list», what you watched and the playlists become the same on all your TVs – also in another house. Encrypted, no account.'),
        list: [{ label: T('➕ Start: make a home code on this TV'), value: 'new' }, { label: T('⌨ I have a home code from another TV'), value: 'join' }] })
        .then(function (v) {
          if (v === 'new') { var a = newCode().replace('-', '') + newCode().replace('-', ''); syncJoin(a.slice(0, 4) + '-' + a.slice(4, 8) + '-' + a.slice(8, 12), true); }
          else if (v === 'join') askText(T('⌨ Home code (12 characters)'), '').then(function (t) {
            if (t == null) return;
            var cc = cleanCode(t);
            if (cc.length !== 12) { toast(T('The home code has 12 characters')); syncMenu(); return; }
            syncJoin(cc.slice(0, 4) + '-' + cc.slice(4, 8) + '-' + cc.slice(8), false);
          });
        });
      return;
    }
    var devs = c.devs || {}, n = Object.keys(devs).length, names = Object.keys(devs).map(function (k) { return devs[k].name; });
    modal({ title: T('🔗 Same on all my TVs'), wide: true,
      html: '<div class="sync-box"><div class="sync-l">' + esc(T('Home code – type it on your other TVs:')) + '</div><div class="sync-code">' + esc(c.code) + '</div>' +
        '<div class="sync-l">' + esc(n ? T('Connected with {0} other device(s): {1}', n, names.join(', ')) : T('No other TV yet – type this code on another TV: ⚙ Settings → 🔗 Same on all my TVs.')) + '</div>' +
        (SY.lastIn ? '<div class="sync-l dim">' + esc(T('Last update: {0}', (function (d) { return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); })(new Date(SY.lastIn)))) + '</div>' : '') + '</div>',
      buttons: [{ label: T('🔄 Sync now'), value: 'now', primary: true }, { label: T('⛔ Turn off on this TV'), value: 'off' }, { label: T('OK'), value: null }] })
      .then(function (v) {
        if (v === 'now') { toast(T('🔄 Syncing…')); saveData(true); SY.force = true; syncPublish().then(syncPoll).then(function () { toast(T('✔ Done')); }); }
        else if (v === 'off') confirmBox(T('⛔ Turn off on this TV'), T('This TV stops sharing. What it has now stays here.'), T('Turn off')).then(function (ok) {
          if (!ok) return;
          settings().sync = null; saveMeta(); clearInterval(syncT); syncT = null; renderSettings(); toast(T('🔗 Off'));
        });
      });
  }
  function syncJoin(code, fresh) {
    settings().sync = { code: code, since: 'all', devs: {} };
    SY.parts = null; SY.seen = {};
    saveMeta();
    if (S.data) { if (!S.data._mt) S.data._mt = {}; syncBase(S.data); }
    renderSettings();
    toast(fresh ? T('🔗 Home code made') : T('🔗 Connecting…'));
    syncStart(true);
    setTimeout(syncMenu, fresh ? 300 : 6000);
  }
  // ── this TV's own code (stays the same): somebody far away types it on the phone page and sends a list ──
  var TVC = null;
  function tvCode() {
    var st = settings();
    if (!st.rxCode) { var c = newCode().replace('-', ''); st.rxCode = c.slice(0, 4) + '-' + c.slice(4, 8); saveMeta(); }
    return st.rxCode;
  }
  function tvCodePoll() {
    if (!cryptoOK() || !S.meta) return;
    var code = tvCode();
    var go = function () {
      if (TVC.busy) return;
      TVC.busy = true;
      relayPoll(TVC.topic, TVC.since).then(function (list) {
        return list.reduce(function (p, m) {
          return p.then(function () {
            if (TVC.seen[m.id]) return;
            TVC.seen[m.id] = 1;
            if (m.time && m.time > TVC.since) { TVC.since = m.time; settings().rxSince = m.time; saveMeta(); }
            return relayBody(m).then(function (body) { return unlockData(TVC.key, body); }).then(function (o) { rxHandle(o, TVC); }, function () { /* */ });
          });
        }, Promise.resolve());
      }).then(function () { TVC.busy = false; }, function () { TVC.busy = false; });
    };
    if (TVC && TVC.code === code) { go(); return; }
    codeParts(code, 'tv').then(function (p) {
      TVC = { code: code, topic: p.topic, key: p.key, since: settings().rxSince || Math.floor(Date.now() / 1000) - 600, seen: {}, busy: false };
      go();
    });
  }
  function newCode() {
    var r = randBytes(10), c = '';
    for (var i = 0; i < 10; i++) c += CODE_ABC[r[i] % 32];
    return c.slice(0, 5) + '-' + c.slice(5);
  }
  function sendWithCode() {
    if (!cryptoOK()) { modal({ title: T('🌍 Send with a code'), text: T('This device cannot encrypt – update the system web view, or use the same Wi-Fi.') }); return; }
    var code = newCode();
    toast(T('📤 Sending…'));
    buildBackup(true).then(function (json) {
      var b = JSON.parse(json); b.from = (lanInfo() && LAN && LAN.name) || T('another device');
      return codeParts(code).then(function (p) { return lockData(p.key, { type: 'backup', data: b }).then(function (t) { return relayPost(p.topic, t); }); });
    }).then(function () {
      modal({ title: T('🌍 Code for the other device'), html: '<div class="xcode">' + esc(code) + '</div>' +
        esc(T('On the other device (any network, any house): 📋 Playlists → 📥 Receive with a code → type this code. It works for 3 hours.')) });
    }, function (e) { modal({ title: T('📤 Not sent'), text: T('Could not reach the relay ({0}). Is there internet?', e && e.message || e) }); });
  }
  function receiveWithCode() {
    if (!cryptoOK()) { modal({ title: T('📥 Receive with a code'), text: T('This device cannot encrypt – update the system web view, or use the same Wi-Fi.') }); return; }
    askText(T('Code from the other device (10 letters / numbers)'), '').then(function (code) {
      if (!code) return;
      toast(T('Checking…'));
      codeParts(code).then(function (p) {
        if (p.clean.length !== 10) throw new Error(T('the code has 10 characters'));
        return relayPoll(p.topic, 'all').then(function (list) {
          if (!list.length) throw new Error(T('nothing found – check the code (it works for 3 hours)'));
          return relayBody(list[list.length - 1]).then(function (body) { return unlockData(p.key, body); });
        });
      }).then(function (o) {
        if (!o || o.type !== 'backup') throw new Error(T('nothing found – check the code (it works for 3 hours)'));
        restoreBackup(o.data, true);
      })['catch'](function (e) { modal({ title: T('📥 Receive with a code'), text: T('Not received: {0}', e && e.message || e) }); });
    });
  }

  function findDevices(progress) {
    var me = /^http:\/\/([\d.]+):(\d+)/.exec((LAN && LAN.url) || '');
    if (!me) return Promise.resolve([]);
    var parts = me[1].split('.'), base = parts.slice(0, 3).join('.') + '.', mine = me[1];
    var targets = [], found = [], done = 0;
    for (var h = 1; h < 255; h++) [8099, 8100].forEach(function (p) { if (base + h !== mine || String(p) !== me[2]) targets.push(base + h + ':' + p); });
    return new Promise(function (res) {
      var next = 0, running = 0;
      var pump = function () {
        while (running < 48 && next < targets.length) {
          var t = targets[next++]; running++;
          (function (t) {
            xhr('GET', 'http://' + t + '/api/hello', null, 1500).then(function (d) {
              if (d && d.app === 'FreeIPTV' && t.split(':')[0] !== mine) found.push({ addr: t, name: d.name || t });
            }, function () { /* nobody there */ }).then(function () {
              running--; done++;
              if (progress) progress(done, targets.length, found.length);
              if (done === targets.length) res(found); else pump();
            });
          })(t);
        }
      };
      pump();
    });
  }
  function sendToDevice() {
    LAN = lanInfo();
    if (!LAN) { if (cryptoOK()) sendWithCode(); else modal({ title: T('📤 Send my lists'), text: T('This works in the Android app and the PC app, with both devices on the same Wi-Fi.') }); return; }
    modal({ title: T('📤 Send my lists'), text: T('Searching the Wi-Fi for TVs and phones with the app open…') });
    var myName = '';
    xhr('GET', LAN.url + '/api/hello', null, 2000).then(function (d) { myName = d.name || ''; }, function () { /* */ });
    findDevices(function (d, all, n) {
      if (modalOpen() && M.opts && !M.opts.list) $('m-text').textContent = T('Searching the Wi-Fi for TVs and phones with the app open…') + '  ' + Math.round(d * 100 / all) + '%  ·  ' + T('{0} found', n);
    }).then(function (list) {
      if (!modalOpen()) return;                                // the user cancelled
      var opts = list.map(function (d) { return { label: '📺 ' + d.name + '   (' + d.addr.split(':')[0] + ')', value: d.addr }; });
      opts.push({ label: T('✍ Type the address shown on the other device'), value: '__type' });
      if (cryptoOK()) opts.push({ label: T('🌍 Other network / other house – with a code'), value: '__code' }, { label: T('🛟 Set up a TV far away (its code, with settings)'), value: '__remote' });
      var mine = T('This device: {0}', LAN.url.replace(/^http:\/\//, ''));
      modal({ title: T('📤 Send my lists to…'), text: (list.length ? T('The app must be open on the other device.') : T('No device found. Open the app on the other device (same Wi-Fi) and try again.')) + '\n' + mine, list: opts })
        .then(function (addr) {
          if (!addr) return;
          if (addr === '__code') { sendWithCode(); return; }
          if (addr === '__remote') { remoteSetup(); return; }
          if (addr === '__type') {
            askText(T('Address on the other device (Playlists screen), e.g. 192.168.1.20:8099'), '').then(function (a) {
              a = String(a || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
              if (!a) return;
              if (a.indexOf(':') < 0) a += ':8099';
              toast(T('Checking…'));
              xhr('GET', 'http://' + a + '/api/hello', null, 4000).then(function (d) {
                if (d && d.app === 'FreeIPTV') doSend(a, myName);
                else modal({ title: T('📤 Not sent'), text: T('At {0} answers something else, not the app.', a) });
              }, function (e) {
                modal({ title: T('📤 Not sent'), text: T('The other device did not answer ({0}). Is the app open there and on the same Wi-Fi?', e.message) + '\n' + T('Tip: on the other device open «Playlists» – its address is shown there. On a PC allow the app in the Windows firewall.') });
              });
            });
          } else doSend(addr, myName);
        });
    });
  }
  function doSend(addr, myName) {
    toast(T('📤 Sending…'));
    buildBackup(true).then(function (json) {
      var b = JSON.parse(json); b.from = myName || T('another device');
      return xhr('POST', 'http://' + addr + '/api/share', JSON.stringify(b), 60000);
    }).then(function () {
      modal({ title: T('✔ Sent'), text: T('Now press «Accept» on the other device.') });
    }, function (e) {
      var tip = e && e.code === 404 ? '' : '\n' + T('Tip: on the other device open «Playlists» – its address is shown there. On a PC allow the app in the Windows firewall.');
      modal({ title: T('📤 Not sent'), text: T('The other device did not answer ({0}). Is the app open there and on the same Wi-Fi?', e && e.message || e) + tip });
    });
  }

  function flushPending() { if (S.data && S.meta.active) { saveData(true); saveAll(true); } }

  // ───────────────────────── settings ─────────────────────────
  // ───────────────────────── in-app update (Android) ─────────────────────────
  function verNum(v) { return String(v || '').replace(/^v/i, '').split('.').map(function (x) { return parseInt(x, 10) || 0; }); }
  function newer(a, b) {             // is version a newer than b?
    var x = verNum(a), y = verNum(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
    return false;
  }
  function canUpdate() { return !!(window.AndroidApp && AndroidApp.installUpdate && !AndroidApp.pc); }
  var UPD = null, updAsked = {};
  function renderUpdateBtn() {
    var b = $('home-upd');
    if (!b) return;
    b.classList.toggle('hidden', !UPD);
    if (UPD) b.textContent = T('⬆ New version {0} – install', UPD.tag.replace(/^v/i, ''));
  }
  function checkUpdate(manual) {
    if (!canUpdate() && !(manual && window.AndroidApp && AndroidApp.pc)) { if (manual) toast(T('Updates are installed from the app on Android devices.')); return; }
    if (manual) toast(T('Checking…'));
    // every 5 minutes only a tiny file is read (no GitHub limits); the release list is asked only when it shows a newer version
    var pre = manual ? Promise.resolve(true) : netText('GET', 'https://raw.githubusercontent.com/' + UPDATE_REPO + '/main/android/app/build.gradle?t=' + Date.now(), null, 15000)
      .then(function (t) { var m = /versionName\s+"([^"]+)"/.exec(t || ''); return !m || newer(m[1], APP_VERSION); }, function () { return true; });
    pre.then(function (maybe) {
      if (!maybe) { UPD = null; renderUpdateBtn(); return null; }
      return Core.httpJson('https://api.github.com/repos/' + UPDATE_REPO + '/releases/latest');
    }).then(function (r) {
      if (r === null) return;
      var tag = r && r.tag_name, apk = ((r && r.assets) || []).filter(function (a) { return /\.apk$/i.test(a.name); })[0];
      if (!tag || !newer(tag, APP_VERSION)) { UPD = null; renderUpdateBtn(); if (manual) toast(T('✔ You have the newest version (v{0})', APP_VERSION)); return; }
      if (AndroidApp.pc) { modal({ title: T('⬆ New version {0}', tag), text: T('Download the new files from GitHub and replace the program folder.') }); return; }
      // ⬆ 3.2: the APK made only for this device's processor (much smaller → faster); the big one for all as a fallback
      var abi = ''; try { abi = AndroidApp.abi ? String(AndroidApp.abi()) : ''; } catch (e) { /* older APK */ }
      var want = /arm64/.test(abi) ? 'arm64' : /armeabi|arm/.test(abi) ? 'arm32' : /x86_64/.test(abi) ? 'x86_64' : '';
      var small = want && ((r && r.assets) || []).filter(function (a) { return a.name === 'FreeIPTV-Player-' + want + '.apk'; })[0];
      if (small) apk = small;
      if (!apk) return;
      UPD = { tag: tag, url: apk.browser_download_url };
      renderUpdateBtn();                                    // stays on the home screen until installed
      if (manual) askUpdate(true);                          // pressed «Check for a new version»: right here, right now
      else if (Date.now() - (updAsked[tag] || 0) > 3600000) askUpdate();   // by itself: once, again after 1 h if «Later»
    }, function (e) { if (manual) toast(T('Could not check: {0}', e && e.message || e)); });
  }
  var askT = null;
  function askUpdate(now) {
    if (!UPD) return;
    clearTimeout(askT);
    // on any screen, but not while watching, and only when nobody is pressing keys (an OK meant for something else must not install)
    var saver = $('saver') && !$('saver').classList.contains('hidden');
    if (!now && (modalOpen() || S.full || S.nativeOn || S.move || saver || S.screen === 'manage' || Date.now() - (S.lastKeyAt || 0) < 4000)) {
      askT = setTimeout(askUpdate, 5000); return;
    }
    if (now && modalOpen()) closeModal(null);
    updAsked[UPD.tag] = Date.now();
    modal({ title: T('⬆ New version {0}', UPD.tag.replace(/^v/i, '')), text: T('You have v{0}. Install the new version now? Your playlists and settings stay.', APP_VERSION),
      buttons: [{ label: T('⬇ Install'), value: 'go', primary: true }, { label: T('Later'), value: 'later' }] })
      .then(function (v) { if (v === 'go') startUpdate(); });
    Nav.focus($('m-btns').querySelector('[data-i="1"]'));    // focus on «Later»: a stray OK does nothing
  }
  function startUpdate() {
    if (!UPD) { checkUpdate(true); return; }
    toast(T('⬇ Downloading the update…'));
    AndroidApp.installUpdate(UPD.url);
  }

  // ───── 🌙 screen saver: after some minutes without keys the menu goes dark with a moving clock (OLED-safe) ─────
  function saverMin() { var v = settings().saver; return v == null ? 10 : v; }
  function saverPoke() { S.lastKeyAt = Date.now(); saverOff(); }
  function saverOff() {
    var el = $('saver');
    if (!el || el.classList.contains('hidden')) return false;
    el.classList.add('hidden');
    if (S.screen === 'browse' && S.section === 'live' && Nav.cur) onFocus(Nav.cur);   // preview back
    return true;
  }
  function saverTick() {
    var el = $('saver'), m = saverMin();
    if (!el) return;
    if (!el.classList.contains('hidden')) {
      var d = new Date();
      $('sv-time').textContent = d.toTimeString().slice(0, 5);
      $('sv-date').textContent = d.toLocaleDateString(I18N.lang() === 'el' ? 'el-GR' : I18N.lang() === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
      if (d.getSeconds() < 5) { el.firstElementChild.style.left = (5 + Math.random() * 55) + '%'; el.firstElementChild.style.top = (8 + Math.random() * 62) + '%'; }
      return;
    }
    if (!m || S.full || S.nativeOn || S.move || S.screen === 'manage') return;
    if (Date.now() - (S.lastKeyAt || Date.now()) < m * 60000) return;
    stopPreview();
    el.classList.remove('hidden');
    el.firstElementChild.style.left = '30%'; el.firstElementChild.style.top = '35%';
    saverTick();
  }
  function saverMenu() {
    var cur = saverMin();
    modal({ title: T('🌙 Screen saver'), text: T('After some minutes without pressing a key, the menu goes dark and shows a clock – protects OLED TVs. Never during playback.'),
      list: [0, 3, 5, 10, 20, 30].map(function (v) { return { label: (v === cur ? '✓ ' : '') + (v ? T('After {0} minutes', v) : T('Off')), value: String(v) }; }) })
      .then(function (v) { if (v != null) { settings().saver = parseInt(v, 10); saveMeta(); renderSettings(); } });
  }

  // ───── ⚠ subscription about to end: once a day on the home screen, 7 days before ─────
  function warnExpiry() {
    var it = activeItem(), a = it && it.acc;
    if (!a || !a.exp || S.screen !== 'home') return;
    var days = Math.ceil((a.exp * 1000 - Date.now()) / 86400000), today = new Date().toDateString();
    if (days > 7 || it.expWarned === today) return;
    if (modalOpen() || S.full || S.nativeOn) { setTimeout(warnExpiry, 15000); return; }
    it.expWarned = today; saveMeta();
    var date = fmtDate(a.exp);
    modal({ title: days <= 0 ? T('⛔ Your IPTV subscription has ended') : T('⚠ Your IPTV subscription ends soon'),
      text: (days <= 0 ? T('It ended on {0}. Channels and films will stop working.', date)
        : days === 1 ? T('1 day left – it ends on {0}.', date) : T('{0} days left – it ends on {1}.', days, date)) +
        '\n\n' + T('Playlist: {0}', it.name) + (a.max ? '\n' + T('Connections: {0}', a.max) : '') +
        '\n\n' + T('Renew it with your IPTV provider so nothing stops. This app is free and does not sell subscriptions.'),
      buttons: [{ label: T('OK'), value: 'ok', primary: true }] });
  }

  // ───── 🩺 check live channels in the background, then offer to hide the dead ones ─────
  var CHK = null;
  function probe(url) {
    return new Promise(function (res) {
      if (!(window.AndroidApp && AndroidApp.probe)) { res(true); return; }
      var id = 'p' + (++netSeq);
      NET[id] = function (code, text) { res(code >= 200 && code < 400 && text !== '0'); };
      try { AndroidApp.probe(id, url, 8000); } catch (e) { delete NET[id]; res(true); }
    });
  }
  function checkChannels() {
    if (!(window.AndroidApp && AndroidApp.probe)) { modal({ title: T('🩺 Check live channels'), text: T('This works in the Android app and on the PC.') }); return; }
    if (CHK) { modal({ title: T('🩺 Check live channels'), text: T('Checking… {0} of {1}', CHK.done, CHK.list.length), buttons: [{ label: T('⏹ Stop'), value: 'stop' }, { label: T('OK'), value: '', primary: true }] })
      .then(function (v) { if (v === 'stop' && CHK) CHK.stop = true; }); return; }
    var groups = S.data ? S.data.groups.filter(function (g) { return g.section === 'live' && !g.hidden && !g.lazy && kidsOK(g); }) : [];
    var all = 0; groups.forEach(function (g) { all += g.channels.filter(function (c) { return !c.hidden; }).length; });
    var favs = S.data ? S.data.favorites.map(function (k) { return S.by[k]; }).filter(function (e) { return e && e.g.section === 'live'; }).map(function (e) { return e.c; }) : [];
    var opts = [{ label: T('⭐ My favorites ({0})', favs.length), value: 'fav' }];
    groups.forEach(function (g, i) { var n = g.channels.filter(function (c) { return !c.hidden; }).length; if (n) opts.push({ label: gname(g) + '  (' + n + ')', value: 'g' + i }); });
    opts.push({ label: T('📺 All live channels ({0}) – slow', all), value: 'all' });
    modal({ title: T('🩺 Check live channels'), text: T('Opens every channel for a moment to see if it answers. It runs in the background – you can keep using the app. Do not watch TV meanwhile (your account may allow only 1 connection).'), list: opts })
      .then(function (v) {
        if (!v) return;
        var list = v === 'fav' ? favs : v === 'all' ? [].concat.apply([], groups.map(function (g) { return g.channels.filter(function (c) { return !c.hidden; }); }))
          : groups[+v.slice(1)].channels.filter(function (c) { return !c.hidden; });
        if (!list.length) return;
        runCheck(list);
      });
  }
  function runCheck(list) {
    CHK = { list: list, done: 0, dead: [], stop: false };
    var badge = $('chk-badge');
    var show = function () { badge.classList.remove('hidden'); badge.textContent = '🩺 ' + CHK.done + ' / ' + CHK.list.length + (CHK.dead.length ? '  ·  ✖ ' + CHK.dead.length : ''); };
    show();
    var i = 0;
    var next = function () {
      if (!CHK || CHK.stop) return finish();
      if (S.full || S.nativeOn) { setTimeout(next, 3000); return; }       // pause while watching
      if (i >= list.length) return finish();
      var c = list[i++];
      probe(streamUrl(c)).then(function (ok) {
        if (ok) return true;
        return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return probe(streamUrl(c)); });   // one more try
      }).then(function (ok) {
        if (!CHK) return;
        if (!ok) CHK.dead.push(c);
        CHK.done++; show();
        setTimeout(next, 350);
      });
    };
    var finish = function () {
      var r = CHK; CHK = null;
      badge.classList.add('hidden');
      if (!r) return;
      if (!r.dead.length) { modal({ title: T('🩺 Check live channels'), text: T('All {0} checked channels answer. 👍', r.done) }); return; }
      var names = r.dead.slice(0, 40).map(function (c) { return '• ' + c.name; }).join('\n') + (r.dead.length > 40 ? '\n… +' + (r.dead.length - 40) : '');
      modal({ title: T('🩺 {0} of {1} channels do not answer', r.dead.length, r.done),
        text: names + '\n\n' + T('Hide them? You can show them again from ☑ Manage. (Some channels only broadcast at certain hours.)'),
        buttons: [{ label: T('🙈 Hide {0}', r.dead.length), value: 'hide', primary: true }, { label: T('Keep'), value: '' }] })
        .then(function (v) {
          if (v !== 'hide') return;
          r.dead.forEach(function (c) { c.hidden = true; });
          saveAll(); toast(T('{0} channels hidden', r.dead.length));
          if (S.screen === 'browse') { renderCats(); renderItems(); } else renderHome();
        });
    };
    next();
  }


  // ═════════════════════════ 📅 TV guide (grid) + 🔔 reminders ═════════════════════════
  var GUIDE = {}, GQ = [], gBusy = 0;
  var G = { rows: [], row: 0, top: 0, per: 8, t0: 0, span: 3 * 3600, sel: null, from: 'home' };
  function guideOK() { var s = source(); return !!(s && s.type === 'xtream') || !!XMLTV.data; }
  /** where the guide of a channel is kept: Xtream stream id, or the XMLTV guide of an M3U list */
  function gk(c) { return c.stream_id ? c.stream_id : 'x:' + c.key; }
  function hasGuide(c) {
    if (c.stream_id) { var s = source(); return !!(s && s.type === 'xtream'); }
    var l = xmltvList(c); return !!(l && l.length);
  }
  function guideChannels() {
    // the category open in Live TV, otherwise favorites, otherwise everything
    var list = [];
    if (S.section === 'live' && S.cur && S.list && S.list.length) list = S.list.filter(function (c) { return !c.hidden && hasGuide(c); });
    if (!list.length && S.data) {
      list = S.data.favorites.map(function (k) { return S.by[k]; }).filter(function (e) { return e && e.g.section === 'live' && allowed(e) && hasGuide(e.c); }).map(function (e) { return e.c; });
    }
    if (!list.length && S.data) S.data.groups.forEach(function (g) {
      if (g.section !== 'live' || g.hidden || g.lazy || !kidsOK(g) || (g.locked && !S.unlocked)) return;
      g.channels.forEach(function (c) { if (!c.hidden && hasGuide(c) && list.length < 3000) list.push(c); });
    });
    return list;
  }
  function openGuide() {
    if (!guideOK()) { modal({ title: T('📅 TV guide'), text: XMLTV.busy ? T('The TV guide is being downloaded – try again in a minute.') : T('The TV guide needs an Xtream login, or an M3U list with a guide link (XMLTV) – you can add one in ⚙ Settings.') }); return; }
    G.rows = guideChannels();
    if (!G.rows.length) { toast(T('No channels')); return; }
    G.from = S.screen;
    var at = S.playing ? G.rows.indexOf(S.playing) : -1;
    G.row = at >= 0 ? at : 0; G.top = Math.max(0, G.row - 2);
    var now = Date.now() / 1000;
    G.t0 = Math.floor(now / 1800) * 1800; G.sel = null; G.selT = now;
    stopPreview();
    showScreen('guide', false);
    G.per = Math.max(4, Math.floor(($('gd-rows').clientHeight || 400) / guideRowH()));
    renderGuide();
  }
  // ═════════ 📡 4.5 · Radar: what started a little while ago and what starts soon, on all your channels ═════════
  var RADAR_KIND = {
    sport: /sport|football|soccer|match|liga|league|cup\b|nba|nfl|tennis|f1|formula|moto|basket|ποδόσφαιρ|μπάσκετ|αγών|σπορ|αθλητ|fußball|bundesliga|spiel/i,
    film: /movie|film|cinema|ταινί|σινεμ|kino/i,
    news: /news|ειδήσ|δελτίο|nachricht|tagesschau|journal/i,
    kids: /kids|cartoon|junior|disney|nick|παιδ|κινούμ|kinder/i };
  function radarKind(c, p) { var t = (p.t || '') + ' ' + (p.d || '').slice(0, 120) + ' ' + (S.by[c.key] && S.by[c.key].g ? gname(S.by[c.key].g) : ''); for (var k in RADAR_KIND) if (RADAR_KIND[k].test(t)) return k; return ''; }
  function radarChannels() {
    var seen = {}, out = [], add = function (c) { if (c && !seen[c.key] && !c.hidden && hasGuide(c)) { seen[c.key] = 1; out.push(c); } };
    var xtOnly = !XMLTV.data, cap = xtOnly ? 120 : 4000;
    if (S.data) {
      S.data.favorites.concat(S.data.recent).forEach(function (k) { var e = S.by[k]; if (e && e.g.section === 'live' && allowed(e)) add(e.c); });
      if (S.section === 'live' && S.list) S.list.forEach(function (c) { if (out.length < cap) add(c); });
      S.data.groups.forEach(function (g) {
        if (g.section !== 'live' || g.hidden || g.lazy || !kidsOK(g) || (g.locked && !S.unlocked)) return;
        g.channels.forEach(function (c) { if (out.length < cap) add(c); });
      });
    }
    return out;
  }
  function radarGuide(c) {
    var sid = gk(c), g = GUIDE[sid], now = Date.now() / 1000;
    if (g && g.until > now) return Promise.resolve(g.l);
    if (!c.stream_id) { var l = xmltvList(c) || []; GUIDE[sid] = { l: l, until: now + 1800 }; return Promise.resolve(l); }
    return Core.xtGuide(source(), c.stream_id, 8).then(function (l) { GUIDE[sid] = { l: l, until: now + 1800 }; return l; }, function () { return []; });
  }
  function openRadar(kind) {
    if (!guideOK()) { modal({ title: T('📡 Radar'), text: T('The TV guide needs an Xtream login, or an M3U list with a guide link (XMLTV) – you can add one in ⚙ Settings.') }); return; }
    var chans = radarChannels();
    if (!chans.length) { toast(T('No channels')); return; }
    var i = 0, done = 0, res = [], now = Date.now() / 1000, busy = true;
    toast(T('📡 Looking at {0} channels…', chans.length));
    var finish = function () {
      busy = false;
      var started = res.filter(function (x) { return x.p.st <= now && x.p.st > now - 1800 && x.p.en > now; }).sort(function (a, b) { return b.p.st - a.p.st; });
      var soon = res.filter(function (x) { return x.p.st > now && x.p.st <= now + 7200; }).sort(function (a, b) { return a.p.st - b.p.st; });
      var f = function (x) { return !kind || x.k === kind; };
      started = started.filter(f); soon = soon.filter(f);
      var list = [], rows = [];
      var push = function (x, pre) { rows.push(x); list.push({ label: pre + fmtHM(x.p.st) + '  ·  ' + x.c.name + '  –  ' + x.p.t, value: String(rows.length - 1) }); };
      if (started.length) { list.push({ label: '— ' + T('▶ Started in the last 30 minutes') + ' —', value: 'h1' }); started.slice(0, 60).forEach(function (x) { push(x, '▶ '); }); }
      if (soon.length) { list.push({ label: '— ' + T('⏭ Starts in the next 2 hours') + ' —', value: 'h2' }); soon.slice(0, 120).forEach(function (x) { push(x, (hasReminder(x.c, x.p) ? '🔔 ' : '')); }); }
      if (!rows.length) list.push({ label: T('Nothing found'), value: 'h0' });
      var kinds = [['', T('All')], ['sport', T('⚽ Sports')], ['film', T('🎬 Films')], ['news', T('📰 News')], ['kids', T('🧸 Kids')]];
      modal({ title: T('📡 Radar') + (kind ? ' · ' + kinds.filter(function (k) { return k[0] === kind; })[0][1] : ''), wide: true,
        text: T('OK on a running programme starts the channel, on a coming one it sets a 🔔 reminder.'), list: list,
        buttons: kinds.filter(function (k) { return k[0] !== (kind || ''); }).map(function (k) { return { label: k[1], value: 'k:' + k[0] }; }) })
        .then(function (v) {
          if (v == null) return;
          if (String(v).indexOf('k:') === 0) { openRadarCached(String(v).slice(2)); return; }
          var x = rows[+v]; if (!x) { if (/^h/.test(v)) openRadarCached(kind); return; }
          if (x.p.st <= Date.now() / 1000) { S.list = chans; playLive(x.c); }
          else { if (hasReminder(x.c, x.p)) delReminder(x.c, x.p); else addReminder(x.c, x.p); openRadarCached(kind); }
        });
    };
    RADAR.res = res; RADAR.at = now; RADAR.chans = chans;
    var step = function () {
      while (busy && i < chans.length && (i - done) < 4) {
        (function (c) {
          i++;
          radarGuide(c).then(function (l) {
            l.forEach(function (p) { if (p.en > now && p.st <= now + 7200 && p.st > now - 1800) res.push({ c: c, p: p, k: radarKind(c, p) }); });
          }).then(function () { done++; if (done >= chans.length) finish(); else step(); });
        })(chans[i]);
      }
    };
    step();
  }
  var RADAR = { res: null, at: 0, chans: null };
  function openRadarCached(kind) { RADAR.at = 0; openRadar(kind); }
  function guideRowH() { var r = document.querySelector('#gd-rows .gr'); return r ? r.offsetHeight : 56; }
  function guideFetch(c) {
    var sid = gk(c);
    if (!c.stream_id) {
      var g0 = GUIDE[sid];
      if (!g0 || g0.until < Date.now() / 1000) {
        GUIDE[sid] = { l: xmltvList(c) || [], until: Date.now() / 1000 + 1800 };
        clearTimeout(G.xt); G.xt = setTimeout(function () { if (S.screen === 'guide') renderGuide(true); }, 0);
      }
      return;
    }
    if (GQ.indexOf(sid) >= 0) return;
    var g = GUIDE[sid];
    if (g && g.until > Date.now() / 1000) return;
    GQ.push(sid); pumpGuide();
  }
  function pumpGuide() {
    while (gBusy < 3 && GQ.length) {
      var sid = GQ.shift(), src = source();
      if (!src) return;
      gBusy++;
      (function (sid) {
        Core.xtGuide(src, sid, 30).then(function (l) { GUIDE[sid] = { l: l, until: Date.now() / 1000 + 1800 }; },
          function () { GUIDE[sid] = { l: [], until: Date.now() / 1000 + 600 }; })
          .then(function () { gBusy--; if (S.screen === 'guide') renderGuide(true); pumpGuide(); });
      })(sid);
    }
  }
  function fmtHM(t) { var d = new Date(t * 1000); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function hasReminder(c, p) { return (settings().reminders || []).some(function (r) { return r.key === c.key && r.st === p.st; }); }
  function renderGuide(keepFocus) {
    var now = Date.now() / 1000, t0 = G.t0, t1 = t0 + G.span, w = 100 / G.span;
    var head = '';
    for (var t = t0; t < t1; t += 1800) head += '<div class="gh" style="left:' + ((t - t0) * w) + '%">' + fmtHM(t) + '</div>';
    $('gd-time').innerHTML = head + (now >= t0 && now < t1 ? '<div class="gnow" style="left:' + ((now - t0) * w) + '%"></div>' : '');
    var html = [], rows = G.rows.slice(G.top, G.top + G.per);
    rows.forEach(function (c, i) {
      var r = G.top + i, e = GUIDE[gk(c)], cells = '';
      guideFetch(c);
      if (!e) cells = '<div class="gp gload" style="left:0;width:100%">' + esc(T('Loading…')) + '</div>';
      else if (!e.l.length) cells = '<div class="gp gempty" style="left:0;width:100%">' + esc(T('No programme info')) + '</div>';
      else e.l.forEach(function (p, j) {
        if (p.en <= t0 || p.st >= t1) return;
        var a = Math.max(p.st, t0), b = Math.min(p.en, t1);
        var cls = 'gp' + (p.st <= now && p.en > now ? ' gon' : '') + (p.en <= now ? ' gpast' : '') + (hasReminder(c, p) ? ' grem' : '');
        cells += '<div class="' + cls + '" data-r="' + r + '" data-j="' + j + '" style="left:' + ((a - t0) * w) + '%;width:' + ((b - a) * w) + '%">' +
          '<b>' + esc(p.t) + '</b><span>' + fmtHM(p.st) + ' – ' + fmtHM(p.en) + (p.arch && p.en <= now ? ' · ⏪' : '') + (hasReminder(c, p) ? ' · 🔔' : '') + '</span></div>';
      });
      var nowLine = now >= t0 && now < t1 ? '<div class="gnow" style="left:' + ((now - t0) * w) + '%"></div>' : '';
      html.push('<div class="gr' + (r === G.row ? ' gsel' : '') + '"><div class="gc">' + (c.logo ? '<img src="' + esc(c.logo) + '" alt="">' : '') +
        '<span>' + (r + 1) + '. ' + esc(c.name) + '</span></div><div class="gl">' + cells + nowLine + '</div></div>');
    });
    $('gd-rows').innerHTML = html.join('');
    $('gd-info').textContent = T('{0} of {1} channels', Math.min(G.row + 1, G.rows.length), G.rows.length) + '   ·   ' +
      new Date(t0 * 1000).toLocaleDateString(I18N.lang() === 'el' ? 'el-GR' : I18N.lang() === 'de' ? 'de-DE' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    guideMark(keepFocus);
  }
  /** the programme under the "cursor": same time in the new row */
  function guideMark() {
    [].forEach.call(document.querySelectorAll('#gd-rows .gp.gfoc'), function (el) { el.classList.remove('gfoc'); });
    var c = G.rows[G.row], e = c && GUIDE[gk(c)];
    G.sel = null;
    if (e && e.l.length) {
      var best = null;
      e.l.forEach(function (p, j) { if (p.st <= G.selT && p.en > G.selT) best = j; });
      if (best == null) e.l.forEach(function (p, j) { if (best == null && p.en > G.selT) best = j; });
      if (best == null) best = e.l.length - 1;
      G.sel = best;
      var el = document.querySelector('#gd-rows .gp[data-r="' + G.row + '"][data-j="' + best + '"]');
      if (el) el.classList.add('gfoc');
      var p = e.l[best];
      $('gd-desc').innerHTML = '<b>' + esc(p.t) + '</b>  ' + esc(fmtHM(p.st) + ' – ' + fmtHM(p.en) + ' · ' + c.name) + (p.d ? '<br>' + esc(p.d) : '');
    } else $('gd-desc').textContent = c ? c.name : '';
  }
  function guideMove(dr, dp) {
    var now = Date.now() / 1000;
    if (dr) {
      G.row = Math.max(0, Math.min(G.rows.length - 1, G.row + dr));
      if (G.row < G.top) G.top = G.row; else if (G.row >= G.top + G.per) G.top = G.row - G.per + 1;
      renderGuide(); return;
    }
    var c = G.rows[G.row], e = c && GUIDE[gk(c)];
    if (e && e.l.length && G.sel != null) {
      var j = Math.max(0, Math.min(e.l.length - 1, G.sel + dp)), p = e.l[j];
      G.selT = Math.max(p.st, Math.min(p.en - 1, p.st + 60));
      if (p.st >= G.t0 + G.span - 1800) G.t0 = Math.floor(p.st / 1800) * 1800 - 1800;
      if (p.en <= G.t0 + 60) G.t0 = Math.max(Math.floor((now - 3 * 3600) / 1800) * 1800, Math.floor(p.st / 1800) * 1800);
    } else {
      G.selT += dp * 1800;
      if (G.selT >= G.t0 + G.span) G.t0 += 1800; if (G.selT < G.t0) G.t0 -= 1800;
    }
    renderGuide();
  }
  function guideOpenProg() {
    var c = G.rows[G.row], e = c && GUIDE[gk(c)], p = e && G.sel != null ? e.l[G.sel] : null;
    if (!c) return;
    if (!p) { guideWatch(c); return; }
    var now = Date.now() / 1000, btns = [];
    if (p.st <= now && p.en > now) btns.push({ label: T('▶ Watch now'), value: 'watch', primary: true });
    if (p.en <= now && p.arch && c.archive) btns.push({ label: T('⏪ Watch (catch-up)'), value: 'catch', primary: true });
    if (p.st > now) btns.push(hasReminder(c, p) ? { label: T('🔕 Cancel reminder'), value: 'unrem' } : { label: T('🔔 Remind me'), value: 'rem', primary: true });
    btns.push({ label: T('📺 Go to the channel'), value: 'watch' });
    modal({ title: p.t, text: fmtHM(p.st) + ' – ' + fmtHM(p.en) + '  ·  ' + c.name + (p.d ? '\n\n' + p.d : ''), buttons: btns }).then(function (v) {
      if (v === 'watch') guideWatch(c);
      else if (v === 'catch') { guideLeave(); playCatchup(c, { start: p.start, st: p.st, en: p.en, title: p.t }); }
      else if (v === 'rem') { addReminder(c, p); renderGuide(); }
      else if (v === 'unrem') { delReminder(c, p); renderGuide(); }
    });
  }
  function guideLeave() { if (S.screen === 'guide') showScreen(G.from === 'browse' ? 'browse' : 'home'); }
  function guideWatch(c) {
    var rows = G.rows;
    guideLeave();
    if (S.section !== 'live' || S.screen !== 'browse') { S.list = rows; }
    S.list = S.list && S.list.indexOf(c) >= 0 ? S.list : rows;
    playLive(c);
  }
  function guideKey(k) {
    if (k === 38) guideMove(-1, 0);
    else if (k === 40) guideMove(1, 0);
    else if (k === 37) guideMove(0, -1);
    else if (k === 39) guideMove(0, 1);
    else if (k === 13) guideOpenProg();
    else if (inArr(k, CH_UP) || k === 33) guideMove(-G.per, 0);
    else if (inArr(k, CH_DOWN) || k === 34) guideMove(G.per, 0);
    else return false;
    return true;
  }

  function addReminder(c, p) {
    var l = settings().reminders || (settings().reminders = []);
    l.push({ key: c.key, ch: c.name, sid: c.stream_id, st: p.st, en: p.en, t: p.t });
    saveMeta();
    toast(T('🔔 I will remind you at {0}', fmtHM(p.st - 60)));
  }
  function delReminder(c, p) {
    settings().reminders = (settings().reminders || []).filter(function (r) { return !(r.key === c.key && r.st === p.st); });
    saveMeta(); toast(T('🔕 Reminder cancelled'));
  }
  function checkReminders() {
    var l = settings && S.meta ? settings().reminders : null;
    if (!l || !l.length) return;
    var now = Date.now() / 1000, due = l.filter(function (r) { return r.st - now <= (r.pre || 90) && r.en > now; });
    var keep = l.filter(function (r) { return r.st - now > (r.pre || 90) && r.en > now; });
    if (keep.length === l.length) return;
    settings().reminders = keep; saveMeta();
    due.forEach(function (r) {
      var msg = r.pre && r.st > now + 60 ? T('⚽ At {0}: {1} on {2}', fmtHM(r.st), r.t, r.ch) : T('🔔 Starts now: {0} on {1}', r.t, r.ch);
      try { if ((S.nativeOn || r.pre) && window.AndroidApp && AndroidApp.notify) AndroidApp.notify(msg); } catch (e) { /* */ }
      modal({ title: T('🔔 Reminder'), text: msg + '\n' + fmtHM(r.st) + ' – ' + fmtHM(r.en),
        buttons: [{ label: T('▶ Watch now'), value: 'go', primary: true }, { label: T('Close'), value: '' }] }).then(function (v) {
        if (v !== 'go') return;
        var e = S.by[r.key];
        if (!e) { toast(T('Channel not found in this playlist')); return; }
        if (S.screen === 'guide') guideLeave();
        S.list = S.list && S.list.indexOf(e.c) >= 0 ? S.list : [e.c];
        playLive(e.c);
      });
    });
  }

  // ═════════════════════════ 🔁 backup sources: the same channel elsewhere in the list ═════════════════════════
  var ALT = null;
  function altName(n) {
    return String(n || '').toLowerCase()
      .replace(/^\s*[\[(]?[a-z]{2,3}[\])]?\s*[:|\-–]\s*/, '')
      .replace(/\b(uhd|fhd|hd|sd|4k|8k|hevc|h\.?26[45]|1080p?|720p?|2160p?|50 ?fps|60 ?fps|backup|raw|vip|multi|ᴴᴰ|ᶠᴴᴰ|ᵁᴴᴰ)\b/g, ' ')
      .replace(/[\s.,:;|\-–—_+!?'"()\[\]\/\\*#@&~^]+/g, '');
  }
  function altIndex() {
    if (ALT && ALT.data === S.data) return ALT.map;
    var map = {};
    if (S.data) S.data.groups.forEach(function (g) {
      if (g.section !== 'live') return;
      g.channels.forEach(function (c) { var k = altName(c.name); if (k.length >= 2) (map[k] = map[k] || []).push(c); });
    });
    ALT = { data: S.data, map: map };
    return map;
  }
  function altsFor(c) {
    var l = altIndex()[altName(c.name)] || [], out = [];
    l.forEach(function (x) { if (x !== c && out.length < 3) { var u = streamUrl(x); if (u && u !== streamUrl(c) && out.indexOf(u) < 0) out.push(u); } });
    return out;
  }

  // ═════════════════════════ 🎨 themes and text size ═════════════════════════
  // 4.4 · 🎨 the main colour – chosen by the user
  var ACCENTS = { blue: ['#3b82f6', '#7cb0ff', '59,130,246', 'Blue'], violet: ['#8b5cf6', '#b9a3ff', '139,92,246', 'Violet'], teal: ['#14b8a6', '#5eead4', '20,184,166', 'Teal'],
    green: ['#22c55e', '#86efac', '34,197,94', 'Green'], orange: ['#f97316', '#fdba74', '249,115,22', 'Orange'], pink: ['#ec4899', '#f9a8d4', '236,72,153', 'Pink'], red: ['#ef4444', '#fca5a5', '239,68,68', 'Red'] };
  function accentOf() { return ACCENTS[settings().accent] ? settings().accent : 'blue'; }
  function accentMenu() {
    var cur = accentOf();
    modal({ title: T('🎨 Colour'), list: Object.keys(ACCENTS).map(function (k) {
      return { label: (k === cur ? '✓ ' : '') + T(ACCENTS[k][3]), value: k, html: '<span class="acc-dot" style="background:' + ACCENTS[k][0] + '"></span> ' + esc((k === cur ? '✓ ' : '') + T(ACCENTS[k][3])) };
    }) }).then(function (v) { if (!v) return; settings().accent = v; saveMeta(); applyLook(); renderSettings(); });
  }
  function applyLook() {
    var st = settings(), th = st.theme || 'dark', fs = st.textSize || 'm';
    var a = ACCENTS[accentOf()], rs = document.documentElement.style;
    rs.setProperty('--acc', a[0]); rs.setProperty('--acc2', a[1]); rs.setProperty('--acc-rgb', a[2]);
    ['light', 'oled'].forEach(function (t) { document.body.classList.toggle('theme-' + t, th === t); });
    ['s', 'l', 'xl'].forEach(function (f) { document.documentElement.classList.toggle('fs-' + f, fs === f); });
  }
  function lookMenu(kind) {
    var st = settings(), cur = kind === 'theme' ? (st.theme || 'dark') : (st.textSize || 'm');
    var opts = kind === 'theme' ? [['dark', T('🌑 Dark (default)')], ['oled', T('⚫ OLED black')], ['light', T('☀ Light')]]
      : [['s', T('Small')], ['m', T('Normal')], ['l', T('Large')], ['xl', T('Extra large')]];
    modal({ title: kind === 'theme' ? T('🎨 Theme') : T('🔠 Text size'), list: opts.map(function (o) { return { label: (o[0] === cur ? '✓ ' : '') + o[1], value: o[0] }; }) })
      .then(function (v) { if (!v) return; st[kind === 'theme' ? 'theme' : 'textSize'] = v; saveMeta(); applyLook(); renderSettings(); });
  }

  // ═════════════════════════ 👶 kids: daily limit and bedtime ═════════════════════════
  function todayStr() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function kidsUse(p) {
    var u = settings().kidsUse || (settings().kidsUse = {});
    if (!u[p.id] || u[p.id].d !== todayStr()) u[p.id] = { d: todayStr(), ms: 0 };
    return u[p.id];
  }
  function hmToMin(t) { var m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : -1; }
  function inBedtime(p, d) {
    var a = hmToMin(p.bedFrom), b = hmToMin(p.bedTo);
    if (a < 0 || b < 0) return false;
    var m = d.getHours() * 60 + d.getMinutes();
    return a < b ? (m >= a && m < b) : (m >= a || m < b);
  }
  /** ms the kids profile may still watch now (Infinity = no limit) */
  function kidsLeft() {
    var p = curProfile();
    if (!p || !p.kids || (S.kidsFree && S.kidsFree > Date.now())) return Infinity;
    var now = new Date(), left = Infinity;
    if (inBedtime(p, now)) return 0;
    var a = hmToMin(p.bedFrom);
    if (a >= 0 && hmToMin(p.bedTo) >= 0) { var to = new Date(now); to.setHours(Math.floor(a / 60), a % 60, 0, 0); if (to <= now) to.setDate(to.getDate() + 1); left = to - now; }
    if (p.limitMin > 0) {
      var used = kidsUse(p).ms + (S.kidsStart ? Date.now() - S.kidsStart : 0);
      left = Math.min(left, p.limitMin * 60000 - used);
    }
    return Math.max(0, left);
  }
  function kidsGate() {
    if (!kidsMode() || kidsLeft() > 0) return true;
    var p = curProfile(), bed = inBedtime(p, new Date());
    modal({ title: bed ? T('🌙 Bedtime') : T('⏰ Time is up for today'),
      text: bed ? T('Television is off until {0}. Good night!', p.bedTo) : T('Today’s {0} minutes are used up. See you tomorrow!', p.limitMin),
      buttons: [{ label: T('OK'), value: '', primary: true }, { label: T('🔓 Parent: +1 hour (PIN)'), value: 'pin' }] }).then(function (v) {
      if (v === 'pin') askPin().then(function (ok) { if (ok) { S.kidsFree = Date.now() + 3600000; toast(T('🔓 Unlocked for 1 hour')); } });
    });
    return false;
  }
  function kidsStartTrack() {
    if (!kidsMode()) return;
    kidsStopTrack();
    S.kidsStart = Date.now();
    var left = kidsLeft();
    if (left !== Infinity && window.AndroidApp && AndroidApp.sleepTimer) {
      S.kidsTimer = true;
      try { AndroidApp.sleepTimer(Math.max(1, Math.ceil(left / 60000))); } catch (e) { /* */ }
    }
  }
  function kidsStopTrack() {
    if (!S.kidsStart) return;
    var p = curProfile();
    if (p && p.kids) { kidsUse(p).ms += Date.now() - S.kidsStart; saveMeta(); }
    S.kidsStart = 0;
    if (S.kidsTimer && !S.sleepAt) { S.kidsTimer = false; try { AndroidApp.sleepTimer(0); } catch (e) { /* */ } }
  }
  function kidsTick() {
    if (!S.kidsStart || !kidsMode() || android) return;
    if (kidsLeft() <= 0 && S.full) { try { Player.stop(); } catch (e) { /* */ } closePlayer(); kidsStopTrack(); kidsGate(); }
  }
  function kidsTimeMenu(p) {
    modal({ title: T('⏱ Watching time – {0}', profName(p)), list: [
      { label: T('Daily limit: {0}', p.limitMin ? T('{0} min', p.limitMin) : T('Off')), value: 'lim' },
      { label: T('🌙 Bedtime: {0}', p.bedFrom && p.bedTo ? p.bedFrom + ' – ' + p.bedTo : T('Off')), value: 'bed' },
      { label: T('Watched today: {0} min', Math.round(kidsUse(p).ms / 60000)), value: 'used' }] }).then(function (v) {
      if (v === 'lim') modal({ title: T('Daily limit'), list: [0, 30, 60, 90, 120, 180].map(function (m) { return { label: (m === (p.limitMin || 0) ? '✓ ' : '') + (m ? T('{0} min', m) : T('Off')), value: String(m) }; }) })
        .then(function (x) { if (x != null) { p.limitMin = +x; saveMeta(); } kidsTimeMenu(p); });
      else if (v === 'bed') modal({ title: T('🌙 Bedtime'), list: [['', T('Off')], ['20:00', '20:00 – 07:00'], ['20:30', '20:30 – 07:00'], ['21:00', '21:00 – 07:00'], ['21:30', '21:30 – 07:30'], ['22:00', '22:00 – 08:00']]
        .map(function (o) { return { label: (o[0] === (p.bedFrom || '') ? '✓ ' : '') + o[1], value: o[0] || '-' }; }) })
        .then(function (x) {
          if (x != null) { if (x === '-') { p.bedFrom = p.bedTo = ''; } else { p.bedFrom = x; p.bedTo = { '21:30': '07:30', '22:00': '08:00' }[x] || '07:00'; } saveMeta(); }
          kidsTimeMenu(p);
        });
      else if (v === 'used') { kidsUse(p).ms = 0; saveMeta(); toast(T('Reset')); kidsTimeMenu(p); }
    });
  }

  // ═════════════════════════ 🛟 set up a TV far away with its code ═════════════════════════
  function remoteSetup() {
    if (!cryptoOK()) { modal({ title: T('🛟 Set up a TV far away'), text: T('This device cannot encrypt – update the system web view, or use the same Wi-Fi.') }); return; }
    askText(T('Code of the other TV (8 characters, shown on it under 📋 Playlists)'), '').then(function (code) {
      if (!code) return;
      var parts, sentId;
      codeParts(code, 'tv').then(function (p) {
        if (p.clean.length !== 8) throw new Error(T('the code has 8 characters'));
        parts = p;
        toast(T('📤 Sending…'));
        return buildBackup(false);
      }).then(function (json) {
        var b = JSON.parse(json); b.from = T('remote help');
        return lockData(parts.key, { type: 'backup', full: true, remote: true, data: b });
      }).then(function (t) { return relayPost(parts.topic, t); }).then(function (m) {
        sentId = m && m.id;
        modal({ title: T('🛟 Set up a TV far away'), text: T('✔ Sent. Waiting for the other TV…') });
        var tries = 0;
        var poll = function () {
          relayPoll(parts.topic, sentId || 'all').then(function (list) {
            return list.reduce(function (pr, x) {
              return pr.then(function (found) { return found || relayBody(x).then(function (bd) { return unlockData(parts.key, bd); }).then(function (o) { return o && o.type === 'ack'; }, function () { return false; }); });
            }, Promise.resolve(false));
          }).then(function (found) {
            if (found) { if (modalOpen()) $('m-text').textContent = T('✔ The other TV received everything: playlists, favorites, order and settings.'); return; }
            if (++tries < 20 && modalOpen()) setTimeout(poll, 3000);
            else if (modalOpen()) $('m-text').textContent = T('✔ Sent. The other TV loads it as soon as the app is open there (valid 12 hours).');
          }, function () { if (++tries < 20) setTimeout(poll, 3000); });
        };
        setTimeout(poll, 3000);
      })['catch'](function (e) { modal({ title: T('🛟 Set up a TV far away'), text: T('Not sent: {0}', e && e.message || e) }); });
    });
  }

  // ═════════════════════════ 🔍 one search for everything ═════════════════════════
  var GS = null;
  // 🔍 search: on-screen keyboard for the remote (no system keyboard), results while you type,
  // and the provider's WHOLE movie / series list fetched once (all categories, not only the opened ones)
  var SQ = { q: '', lay: null, idx: null, idxFor: '', loading: false, t: null };
  var KB = {
    el: 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ'.split(''),
    en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
    num: '1234567890-:.&\''.split('')
  };
  /** «Ταινία» = «ταινια» = «ΤΑΙΝΙΑ»: no accents, no case, final ς = σ */
  function sNorm(t) {
    t = String(t || '').toLowerCase();
    try { t = t.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* old engines */ }
    return t.replace(/ς/g, 'σ');
  }
  function globalSearch() {
    if (!S.data) return;
    if (!SQ.lay) SQ.lay = I18N.lang() === 'el' ? 'el' : 'en';
    showScreen('search', false);
    renderKb();
    searchRun(true);
    var mob = isMobile();
    if (mob) { $('sr-q').value = SQ.q; setTimeout(function () { try { $('sr-q').focus(); } catch (e) { /* */ } }, 200); }
    else Nav.reset($('sr-kb').querySelector('[data-f]'));
    searchIndex();
  }
  function renderKb() {
    var keys = KB[SQ.lay] || KB.en;
    var h = keys.map(function (k) { return '<div class="kk" data-f data-zone="kb" data-act="kb" data-arg="' + esc(k) + '">' + esc(k) + '</div>'; });
    h.push('<div class="kk w2" data-f data-zone="kb" data-act="kb" data-arg=" ">' + esc(T('␣ Space')) + '</div>');
    h.push('<div class="kk w2" data-f data-zone="kb" data-act="kb" data-arg="⌫">⌫</div>');
    ['el', 'en', 'num'].forEach(function (l) {
      if (l !== SQ.lay) h.push('<div class="kk w2 lay" data-f data-zone="kb" data-act="kb-lay" data-arg="' + l + '">' + (l === 'el' ? 'ΑΒΓ' : l === 'en' ? 'ABC' : '123') + '</div>');
    });
    h.push('<div class="kk w2" data-f data-zone="kb" data-act="kb" data-arg="✕">' + esc(T('✕ Clear')) + '</div>');
    $('sr-kb').innerHTML = h.join('');
    searchShow();
  }
  function searchShow() {
    $('sr-show').innerHTML = SQ.q ? esc(SQ.q) + '<span class="cur">|</span>' : '<span class="ph">' + esc(T('Type with the remote…')) + '</span>';
    $('sr-title').textContent = SQ.q ? T('🔍 “{0}”', SQ.q) : T('🔍 Search');
  }
  function kbPress(k) {
    if (k === '⌫') SQ.q = SQ.q.slice(0, -1);
    else if (k === '✕') SQ.q = '';
    else if (SQ.q.length < 40) SQ.q += k;
    if (isMobile()) $('sr-q').value = SQ.q;
    searchShow();
    clearTimeout(SQ.t);
    SQ.t = setTimeout(function () { searchRun(true); }, 350);
  }
  /** the whole list of the provider – once per playlist, in the background */
  function searchIndex() {
    var src = source(), id = S.meta.active;
    if (!src || src.type !== 'xtream' || !S.data) return;
    if (SQ.idx && SQ.idxFor === id) return;
    if (SQ.loading) return;
    var lazy = S.data.groups.filter(function (x) { return x.lazy && (x.section === 'movie' || x.section === 'series'); });
    if (!lazy.length) return;
    SQ.loading = true; SQ.idx = null; SQ.idxFor = id;
    searchState();
    var one = function (sec) {
      var gs = lazy.filter(function (g) { return g.section === sec; });
      return gs.length ? Core.xtSectionAll(src, sec, gs) : Promise.resolve([]);
    };
    Promise.all([one('movie'), one('series')]).then(function (r) {
      var idx = [];
      r[0].concat(r[1]).forEach(function (x) { x.list.forEach(function (c) { idx.push([sNorm(c.name), c, x.g]); }); });
      SQ.idx = idx;
    }, function (e) { dlog('SEARCH index ' + (e && e.message || e)); SQ.idx = null; SQ.idxFor = ''; })
      .then(function () { SQ.loading = false; searchState(); if (S.screen === 'search' && SQ.q) searchRun(true); });
  }
  function searchState() {
    if (!$('sr-state')) return;
    $('sr-state').textContent = SQ.loading ? T('⏳ Loading all movies & series of the provider…') : SQ.idx ? T('✔ Searching in {0} movies & series', SQ.idx.length) : '';
  }
  function searchRun(keepKb) {
    var q = String(SQ.q || '').trim();
    GS = { q: q, live: [], epg: [], movie: [], series: [], deep: false, busy: false };
    if (q.length >= 2 && S.data) {
      var n = sNorm(q), seenK = {};
      S.data.groups.forEach(function (g) {
        if (g.hidden || !kidsOK(g) || (g.locked && !S.unlocked)) return;
        g.channels.forEach(function (c) {
          if (c.hidden || !GS[g.section] || GS[g.section].length >= 200 || seenK[c.key]) return;
          if (sNorm(c.name).indexOf(n) >= 0) { seenK[c.key] = 1; GS[g.section].push(c); }
        });
      });
      Object.keys(S.by).forEach(function (k) {
        var e = S.by[k]; if (!e || e.g.section === 'live' || !allowed(e) || seenK[k]) return;
        if (sNorm(e.c.name).indexOf(n) >= 0 && GS[e.g.section].length < 300) { seenK[k] = 1; GS[e.g.section].push(e.c); }
      });
      if (SQ.idx && SQ.idxFor === S.meta.active) {
        SQ.idx.forEach(function (x) {
          var c = x[1], g = x[2];
          if (seenK[c.key] || x[0].indexOf(n) < 0 || g.hidden || !kidsOK(g) || (g.locked && !S.unlocked) || GS[g.section].length >= 300) return;
          seenK[c.key] = 1; GS[g.section].push(c);
          if (!S.by[c.key]) S.by[c.key] = { c: c, g: g };
        });
      }
      var byId = {}, seen = {}, now = Date.now() / 1000;
      S.data.groups.forEach(function (g) { if (g.section === 'live' && !g.hidden && kidsOK(g)) g.channels.forEach(function (c) { byId[gk(c)] = c; }); });
      [GUIDE, EPG].forEach(function (src) {
        Object.keys(src).forEach(function (sid) {
          var c = byId[sid]; if (!c) return;
          (src[sid].l || []).forEach(function (p) {
            var t = p.t || '', st = p.st || 0, en = p.en || p.end || 0;
            var sk = sid + '|' + t + '|' + (p.s || (st ? fmtHM(st) : ''));
            if (GS.epg.length < 150 && sNorm(t).indexOf(n) >= 0 && (!en || en > now) && !seen[sk]) { seen[sk] = 1; GS.epg.push({ c: c, p: { t: t, st: st, en: en, s: p.s } }); }
          });
        });
      });
      GS.epg.sort(function (a, b) { return (a.p.st || 0) - (b.p.st || 0); });
    }
    renderSearch(keepKb);
  }
  function renderSearch(keepKb) {
    var g = GS, html = [], now = Date.now() / 1000;
    if (!g) return;
    if (g.q.length < 2) { $('sr-list').innerHTML = '<div class="more">' + esc(T('Type at least 2 letters – channels, TV programme, movies and series are searched together.')) + '</div>'; return; }
    var sec = function (title, rows) { if (rows.length) html.push('<div class="sr-h">' + esc(title) + '</div>' + rows.join('')); };
    sec(T('📺 Channels ({0})', g.live.length), g.live.slice(0, 60).map(function (c, i) {
      return '<div class="li" data-f data-zone="sr" data-act="sr" data-arg="live" data-i="' + i + '">' + (c.logo ? '<img class="logo" src="' + esc(c.logo) + '" alt="">' : '') + '<span class="tx">' + esc(c.name) + '</span></div>';
    }));
    sec(T('📅 On TV ({0})', g.epg.length), g.epg.slice(0, 60).map(function (x, i) {
      var on = x.p.st && x.p.st <= now && x.p.en > now, when = x.p.st ? fmtHM(x.p.st) + ' – ' + fmtHM(x.p.en) : (x.p.s || '');
      return '<div class="li" data-f data-zone="sr" data-act="sr" data-arg="epg" data-i="' + i + '"><span class="tx">' + (on ? '🔴 ' : '') + esc(x.p.t) + '</span><span class="ct">' + esc(when + ' · ' + x.c.name) + '</span></div>';
    }));
    ['movie', 'series'].forEach(function (k) {
      sec((k === 'movie' ? T('🎬 Movies ({0})', g[k].length) : T('📼 Series ({0})', g[k].length)), g[k].slice(0, 80).map(function (c, i) {
        return '<div class="li" data-f data-zone="sr" data-act="sr" data-arg="' + k + '" data-i="' + i + '">' + (c.logo ? '<img class="logo" data-src="' + esc(c.logo) + '" src="' + esc(c.logo) + '" alt="">' : '') + '<span class="tx">' + esc(c.name) + '</span>' + (c.year ? '<span class="ct">' + c.year + '</span>' : '') + '</div>';
      }));
    });
    var lazy = SQ.idx || SQ.loading ? 0 : S.data.groups.filter(function (x) { return x.lazy && !x.fetched && !x.hidden && kidsOK(x) && !(x.locked && !S.unlocked); }).length;
    if (lazy && !g.deep) html.push('<div class="li sr-more" data-f data-zone="sr" data-act="sr-deep"><span class="tx">' + esc(T('🔎 Search all movies & series of the provider ({0} categories – takes a while)', lazy)) + '</span></div>');
    if (g.busy) html.push('<div class="more">' + esc(T('Searching… {0}', g.busy)) + '</div>');
    if (!html.length) html.push('<div class="more">' + esc(T('Nothing found.')) + '</div>');
    var inList = Nav.cur && $('sr-list').contains(Nav.cur);
    var focusI = inList ? [].indexOf.call($('sr-list').querySelectorAll('[data-f]'), Nav.cur) : -1;
    $('sr-list').innerHTML = html.join('');
    if (keepKb && !inList) return;                       // typing: the cursor stays on the keyboard
    var fs = $('sr-list').querySelectorAll('[data-f]');
    if (inList || !keepKb) Nav.reset(fs[Math.max(0, Math.min(focusI, fs.length - 1))] || $('sr-kb').querySelector('[data-f]'));
  }
  function searchDeep() {
    var g = GS; if (!g || g.deep) return;
    g.deep = true;
    var cats = S.data.groups.filter(function (x) { return x.lazy && !x.fetched && !x.hidden && kidsOK(x) && !(x.locked && !S.unlocked); }), i = 0, src = source();
    var next = function () {
      if (GS !== g || S.screen !== 'search') return;
      if (i >= cats.length) { g.busy = false; renderSearch(); return; }
      var cat = cats[i++];
      g.busy = i + ' / ' + cats.length;
      Core.xtCategory(src, cat).then(function (list) {
        list.forEach(function (c) {
          if (c.name.toLowerCase().indexOf(g.q) >= 0 && g[cat.section].length < 300) { g[cat.section].push(c); if (!S.by[c.key]) S.by[c.key] = { c: c, g: cat }; }
        });
      }, function () { /* skip */ }).then(function () { if (i % 4 === 0 || i >= cats.length) renderSearch(true); next(); });
    };
    renderSearch(true); next();
  }
  function searchOpen(kind, i) {
    var g = GS; if (!g) return;
    if (kind === 'epg') {
      var x = g.epg[i], now = Date.now() / 1000;
      if (!x) return;
      if (x.p.st > now) {
        modal({ title: x.p.t, text: fmtHM(x.p.st) + ' – ' + fmtHM(x.p.en) + ' · ' + x.c.name, buttons: [
          { label: hasReminder(x.c, x.p) ? T('🔕 Cancel reminder') : T('🔔 Remind me'), value: 'rem', primary: true }, { label: T('📺 Go to the channel'), value: 'go' }] })
          .then(function (v) { if (v === 'rem') { if (hasReminder(x.c, x.p)) delReminder(x.c, x.p); else addReminder(x.c, x.p); } else if (v === 'go') { S.list = g.live.indexOf(x.c) >= 0 ? g.live : [x.c]; playLive(x.c); } });
      } else { S.list = [x.c]; playLive(x.c); }
      return;
    }
    var c = g[kind][i];
    if (!c) return;
    openSection(kind);
    clearTimeout(catT);                                  // the category under the cursor must not replace the results
    S.cur = { v: 'gsearch', q: g.q, list: g[kind] };
    [].forEach.call($('cats').children, function (el) { el.classList.remove('sel'); });
    renderItems();
    setMPane('items');
    var el = $('items').querySelector('[data-act="item"][data-i="' + S.list.indexOf(c) + '"]');
    if (el) { Nav.focus(el); if (kind === 'live') playLive(c); else itemActivate(S.list.indexOf(c)); }
  }

  function guardKids(fn) { if (!kidsMode()) { fn(); return; } askPin().then(function (ok) { if (ok) fn(); }); }

  function renderSettings() {
    var cp = curProfile();
    $('v-update').textContent = 'v' + APP_VERSION;
    if ($('v-about')) $('v-about').textContent = 'v' + APP_VERSION + ' · ' + APP_AUTHOR;
    if ($('v-ui')) $('v-ui').textContent = classicUi() ? T('🪶 Classic (light)') : T('✨ 4.0 – new look');
    if ($('v-one')) $('v-one').textContent = settings().oneDevice === false ? T('Off') : T('On');
    if ($('v-sync')) { var sc = syncCfg(), sn = sc && sc.devs ? Object.keys(sc.devs).length : 0; $('v-sync').textContent = sc && sc.code ? T('On') + (sn ? ' · ' + T('{0} TVs', sn + 1) : '') : T('Off'); }
    $('v-prof').textContent = profiles().length > 1 ? profAv(cp) + ' ' + profName(cp) + ' · ' + T('{0} profiles', profiles().length) : T('Off');
    var f = settings().liveFormat;
    $('v-format').textContent = f === 'auto' ? T('Auto ({0})', autoFormat()) : f.toUpperCase();
    var pl = settings().player;
    $('row-player').classList.toggle('hidden', Player.platform !== 'android');
    $('v-player').textContent = pl === 'exo' ? 'ExoPlayer' : 'VLC';
    LAN = lanInfo();
    $('v-code').textContent = LAN ? T('code {0} · {1}', LAN.key, LAN.url.replace(/^https?:\/\//, '')) : T('Android app only');
    $('about').textContent = T('Thea 1.0 · device: {0} · player: {1}', Player.platform, Player.mode()).replace('1.0', 'v' + APP_VERSION) +
      '\n' + T('Free and open – no MAC address, no activation, no account. Your playlists stay on this device.');
    var lg = settings().lang;
    $('v-lang').textContent = lg === 'auto' ? T('Auto (device language)') + ' – ' + I18N.names[I18N.lang()] : I18N.names[lg];
    var al = settings().audioLang || '', sl = settings().subLang || '';
    $('v-alang').textContent = al ? langName(al) : T('Automatic');
    $('v-slang').textContent = sl === 'off' ? T('Off') : sl ? langName(sl) : T('Automatic');
    $('v-epg').textContent = settings().listEpg === 'off' ? T('Off') : T('On');
    $('v-next').textContent = settings().autoNext === 'off' ? T('Off') : T('On');

    $('v-preview').textContent = { focus: T('On stop'), ok: T('On OK'), off: T('Off') }[previewMode()];
    $('v-buffer').textContent = { normal: T('Normal'), large: T('Large'), max: T('Maximum') }[settings().buffer || 'normal'];
    $('v-sleep').textContent = S.sleepAt ? sleepLeft() : T('Off');
    $('v-teams').textContent = teams().length ? teams().join(', ') : T('Off');
    var xi = activeItem(), xu = xi && xmltvUrlOf(xi);
    $('v-xmltv').textContent = xi && xi.source.type === 'xtream' && !xi.epgUrl ? T('from the Xtream account')
      : !xu ? T('Off') : XMLTV.busy ? T('downloading…') : XMLTV.info && XMLTV.info.err ? '⚠ ' + XMLTV.info.err
      : XMLTV.data ? T('{0} channels', Object.keys(XMLTV.data.ch).length) : '…';
    settingsTab(S.setTab || 'gen', true);
    var andr = !!(window.AndroidApp && AndroidApp.hdmiDolby);
    ['row-afr', 'row-pass'].forEach(function (id) { $(id).classList.toggle('hidden', !andr); });
    if (andr) {
      $('v-afr').textContent = (settings().afr2 || 'off') === 'off' ? T('Off') : T('On');
      var pt = settings().pass2 || 'off', ok = false;
      try { ok = AndroidApp.hdmiDolby(); } catch (e) { /* */ }
      $('v-pass').textContent = pt === 'on' ? T('On') : pt === 'off' ? T('Off') : T('Auto') + ' · ' + (ok ? T('✔ your TV / soundbar takes Dolby') : T('TV does not report Dolby → normal sound'));
    }
    $('v-saver').textContent = saverMin() ? T('After {0} minutes', saverMin()) : T('Off');
    $('v-sublangs').textContent = subSearchLangs() ? subSearchLangs().map(langName).join(', ') : T('Automatic') + ' – ' + langsForSubs().split(',').map(langName).join(', ');
    $('v-autosubs').textContent = autoSubLang() ? T('On') + ' – ' + langName(autoSubLang()) : T('Off');
    $('v-zima').textContent = settings().zima ? settings().zima.replace(/^https?:\/\//, '') : T('Off');
    if ($('v-keys')) $('v-keys').textContent = keysText();
    if ($('v-conn')) $('v-conn').textContent = settings().connCheck === 'off' ? T('Off') : T('On');
    if ($('v-rc')) $('v-rc').textContent = settings().rc && !settings().rcOff ? T('On') : T('Off');
    if ($('v-accent')) $('v-accent').innerHTML = '<span class="acc-dot" style="background:' + ACCENTS[accentOf()][0] + '"></span> ' + esc(T(ACCENTS[accentOf()][3]));
    $('v-theme').textContent = { dark: T('🌑 Dark (default)'), oled: T('⚫ OLED black'), light: T('☀ Light') }[settings().theme || 'dark'];
    $('v-text').textContent = { s: T('Small'), m: T('Normal'), l: T('Large'), xl: T('Extra large') }[settings().textSize || 'm'];
    $('v-remauto').textContent = (settings().remoteAuto ? T('Accept automatically') : T('Ask first')) + (cryptoOK() ? '  ·  ' + T('code {0}', tvCode()) : '');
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
    } else if (a === 'set-alang' || a === 'set-slang') {
      var key = a === 'set-alang' ? 'audioLang' : 'subLang', cur = settings()[key] || '';
      var opts = [{ label: T('Automatic (as the stream sends it)'), value: '' }];
      if (key === 'subLang') opts.push({ label: T('Off'), value: 'off' });
      LANGS.forEach(function (l) { opts.push({ label: l[1], value: l[0] }); });
      opts.forEach(function (o) { if (o.value === cur) o.label = '✓ ' + o.label; });
      modal({ title: a === 'set-alang' ? T('🎧 Preferred audio language') : T('💬 Preferred subtitles'),
        text: T('Used by the built-in VLC player when the channel or film has this language.'), list: opts })
        .then(function (v) { if (v != null) { settings()[key] = v; saveMeta(); renderSettings(); } });
    } else if (a === 'set-buffer') {
      var cb = settings().buffer || 'normal';
      var bl = [['normal', T('Normal – live 3 s, films 12 s')], ['large', T('Large – live 6 s, films 25 s')], ['max', T('Maximum – live 10 s, films 45 s')]];
      modal({ title: T('⏳ Buffer (against stuttering)'), text: T('More buffer = fewer stops, but the start takes a few seconds longer.'),
        list: bl.map(function (x) { return { label: (x[0] === cb ? '✓ ' : '') + x[1], value: x[0] }; }) })
        .then(function (v) { if (v) { settings().buffer = v; saveMeta(); renderSettings(); } });
    } else if (a === 'set-preview') {
      var cpv = previewMode(), pl = [['focus', T('When I stop on a channel (1 s)')], ['ok', T('When I press OK (OK again = full screen)')], ['off', T('Off – OK opens full screen')]];
      modal({ title: T('📺 Live TV preview on the right'), list: pl.map(function (x) { return { label: (x[0] === cpv ? '✓ ' : '') + x[1], value: x[0] }; }) })
        .then(function (v) { if (v) { settings().preview = v; saveMeta(); renderSettings(); } });
    } else if (a === 'set-next') {
      settings().autoNext = settings().autoNext === 'off' ? 'on' : 'off'; saveMeta(); renderSettings();
    } else if (a === 'set-epg') {
      settings().listEpg = settings().listEpg === 'off' ? 'on' : 'off'; saveMeta(); renderSettings();
    } else if (a === 'set-sleep') {
      sleepMenu();
    } else if (a === 'set-backup') {
      openBackup();
    } else if (a === 'set-reset') {
      confirmBox(T('Delete everything'), T('Delete all playlists, favorites and settings on this device?'), T('Delete')).then(function (ok) {
        if (!ok) return;
        var ps = [];
        S.meta.items.forEach(function (i) { ps.push(Core.store.del('pl_' + i.id), Core.store.del('st_' + i.id)); });
        ps.push(Core.store.del('meta'));
        Promise.all(ps).then(function () { location.reload(); });
      });
    }
  }

  // ───────────────────────── browse ─────────────────────────
  function secGroups() { return S.data.groups.filter(function (g) { return g.section === S.section && kidsOK(g); }); }

  // ───── profiles: a kids profile only sees the categories chosen for it ─────
  function profiles() {
    var st = settings();
    if (!st.profiles || !st.profiles.length) st.profiles = [{ id: 'main', name: '', kids: false }];
    return st.profiles;
  }
  function curProfile() {
    var ps = profiles(), id = settings().profile;
    return ps.filter(function (p) { return p.id === id; })[0] || ps[0];
  }
  function profName(p) { return p.name || (p.kids ? T('Kids') : T('Main')); }
  function kidsMode() { var p = curProfile(); return !!(p && p.kids); }
  function kidsOK(g) {
    var p = curProfile();
    if (!p || !p.kids) return true;
    var a = (p.allow && p.allow[S.meta.active]) || [];
    return a.indexOf(g.orig_name) >= 0;
  }
  var AVATARS = ['😀', '😎', '🧔', '👩', '👨', '👵', '👴', '👧', '👦', '👶', '🧒', '🐻', '🐱', '🐶', '🦊', '🐼', '🦁', '🐸', '🦄', '🚀', '⚽', '🎮', '🎬', '⭐'];
  function profAv(p) { return p.av || (p.kids ? '👶' : '👤'); }
  function renderProfileBtn() {
    var many = profiles().length > 1, p = curProfile();
    $('home-prof').classList.toggle('hidden', !many);
    $('home-prof').textContent = profAv(p) + ' ' + profName(p);
    document.body.classList.toggle('kids', kidsMode());
  }
  /** «Who is watching?» – big faces, like Netflix */
  function whoIsWatching(atStart) {
    var ps = profiles(), cur = curProfile();
    var html = '<div class="who">' + ps.map(function (p) {
      return '<div class="who-av" data-f data-zone="m" data-act="who" data-arg="' + esc(p.id) + '"><div class="wa">' + profAv(p) + '</div><div class="wn">' + esc(profName(p)) + '</div>' +
        '<div class="wl">' + (p.kids ? esc(T('Kids')) : '&nbsp;') + (p.pin ? ' 🔒' : '') + (p === cur ? ' ✓' : '') + '</div></div>';
    }).join('') + '</div>';
    modal({ title: T('👤 Who is watching?'), html: html, wide: true, focusSel: '.who-av[data-arg="' + cur.id + '"]',
      buttons: [{ label: T('⚙ Manage profiles'), value: '__manage' }, { label: atStart ? T('Continue') : T('Cancel'), value: null }] })
      .then(function (id) {
        if (id === '__manage') { guardKids(function () { profileSettings(); }); return; }
        if (id) switchTo(id);
      });
  }
  function switchProfile() { whoIsWatching(false); }
  function switchTo(id) {
    var ps = profiles(), cur = curProfile();
    if (!id || id === cur.id) return;
    var to = ps.filter(function (p) { return p.id === id; })[0];
    if (!to) return;
    var go = function () {
      saveData(true);                                   // what the old profile did stays with it
      settings().profile = id; saveMeta();
      S.unlocked = false; S.cur = null;
      reloadPersonal().then(function () { renderProfileBtn(); if (S.screen === 'home') renderHome(); else showScreen('home'); homeRowsSoon(); });
      toast(profAv(to) + ' ' + profName(to));
    };
    var pinOf = function () {
      if (!to.pin) { go(); return; }
      askText(T('🔒 PIN of {0}', profName(to)), '', 'password').then(function (v) { if (v == null) return; if (v === to.pin) go(); else toast(T('Wrong PIN')); });
    };
    if (cur.kids) askPin().then(function (ok) { if (ok) pinOf(); }); else pinOf();
  }
  function reloadPersonal() {
    var id = S.meta.active, data = S.data;
    if (!id || !data) return Promise.resolve();
    var pk = personalKey(id);
    return Promise.all([Core.store.get('st_' + id), pk ? Core.store.get(pk) : null]).then(function (r) {
      if (S.data !== data) return;
      if (pk) applyPersonal(data, r[1]);
      else { var st = r[0] || {}; applyPersonal(data, st); }
      syncBase(data);
      rebuild();
    });
  }
  function pickAvatar(cur) {
    return modal({ title: T('😀 Choose a face'), wide: true, focusSel: '.btn',
      html: '<div class="avs">' + AVATARS.map(function (a) { return '<div class="btn' + (a === cur ? ' on' : '') + '" data-f data-zone="m" data-act="who" data-arg="' + a + '">' + a + '</div>'; }).join('') + '</div>',
      buttons: [{ label: T('Cancel'), value: null }] });
  }
  function profileSettings() {
    var ps = profiles();
    var list = ps.map(function (p) { return { label: profAv(p) + '  ' + profName(p) + (p.kids ? '  · ' + T('{0} categories allowed', kidsCount(p)) : '') + (p.pin ? '  🔒' : ''), value: p.id }; });
    list.push({ label: T('➕ New profile'), value: '__new' }, { label: T('➕ New kids profile'), value: '__newkids' },
      { label: T('👀 Ask «Who is watching?» at start: {0}', settings().askWho === 'off' ? T('Off') : T('On')), value: '__ask' });
    modal({ title: T('👤 Profiles'), text: T('Every profile has its own favorites, «Continue watching» and «My list». A kids profile only sees the categories you allow; leaving it needs the PIN.'), list: list }).then(function (v) {
      if (!v) return;
      if (v === '__ask') { settings().askWho = settings().askWho === 'off' ? 'on' : 'off'; saveMeta(); profileSettings(); return; }
      if (v === '__new' || v === '__newkids') {
        var kids = v === '__newkids';
        askText(kids ? T('Name of the kids profile') : T('Name of the profile'), kids ? T('Kids') : '').then(function (n) {
          if (!n) return;
          pickAvatar(kids ? '🧒' : '😀').then(function (av) {
            var p = { id: uid(), name: n, kids: kids, allow: {}, av: av || (kids ? '🧒' : '😀') };
            ps.push(p); saveMeta(); renderSettings(); renderProfileBtn();
            editProfile(p);
          });
        });
        return;
      }
      editProfile(ps.filter(function (p) { return p.id === v; })[0]);
    });
  }
  function kidsCount(p) { return ((p.allow && p.allow[S.meta.active]) || []).length; }
  function editProfile(p) {
    if (!p) return;
    var list = [{ label: T('✏️ Rename'), value: 'ren' }, { label: T('😀 Face: {0}', profAv(p)), value: 'av' },
      { label: p.pin ? T('🔓 Remove the PIN of this profile') : T('🔒 PIN for this profile'), value: 'pin' }];
    if (p.kids) {
      list.push({ label: T('⏱ Daily limit and bedtime'), value: 'time' }, { label: T('📺 Allowed Live TV categories'), value: 'live' }, { label: T('🎬 Allowed movie categories'), value: 'movie' },
        { label: T('📼 Allowed series categories'), value: 'series' });
    }
    if (p !== profiles()[0]) list.push({ label: T('🗑 Delete profile'), value: 'del' });
    modal({ title: (p.kids ? '👶 ' : '👤 ') + profName(p), list: list }).then(function (v) {
      if (v === 'ren') askText(T('✏️ Rename'), profName(p)).then(function (n) { if (n) { p.name = n; saveMeta(); renderSettings(); renderProfileBtn(); } });
      else if (v === 'av') pickAvatar(profAv(p)).then(function (a) { if (a) { p.av = a; saveMeta(); renderSettings(); renderProfileBtn(); } editProfile(p); });
      else if (v === 'pin') {
        if (p.pin) { p.pin = ''; saveMeta(); toast(T('🔓 No PIN')); editProfile(p); }
        else askText(T('🔒 New PIN (4 digits)'), '', 'password').then(function (n) { if (n && /^\d{4,8}$/.test(n)) { p.pin = n; saveMeta(); toast(T('🔒 PIN set')); } else if (n != null) toast(T('Use 4–8 digits')); editProfile(p); });
      }
      else if (v === 'time') kidsTimeMenu(p);
      else if (v === 'del') confirmBox(T('🗑 Delete profile'), profName(p), T('Delete')).then(function (ok) {
        if (!ok) return;
        var ps = profiles(), was = settings().profile === p.id; ps.splice(ps.indexOf(p), 1);
        if (was) settings().profile = ps[0].id;
        (S.meta.items || []).forEach(function (it) { Core.store.del && Core.store.del('st_' + it.id + '~' + p.id); });
        saveMeta(); renderSettings(); renderProfileBtn();
        if (was) reloadPersonal().then(function () { renderHome(); });
      });
      else if (v) { if (!S.data) { toast(T('Add or load a playlist first')); return; } openManage('kids', null, v, 'settings', null, p); }
    });
  }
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
    if (!S.data || !S.data.groups.length) { toast(T('Add or load a playlist first')); showScreen('playlists'); return; }
    if (sec !== 'live') stopPreview();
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
    var lazySec = S.data.groups.some(function (g) { return g.lazy && g.section === S.section; });
    if (S.edit) list.push({ v: 'new' }); else { list.push({ v: 'fav' }); if (S.section !== 'live') list.push({ v: 'wl' }); list.push({ v: 'recent' }); if (!lazySec) list.push({ v: 'all' }); }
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
      if (c.v === 'fav') label = T('⭐ Favorites');
      else if (c.v === 'wl') { label = T('🔖 My list'); var nn = wlNewCount(S.section); if (nn) label += ' <span class="nb">🆕 ' + nn + '</span>'; }
      else if (c.v === 'recent') label = T('🕘 Recently watched');
      else if (c.v === 'all') { label = T('📋 All'); cnt = allCount(); }
      else if (c.v === 'new') label = T('＋ New category');
      else { label = (c.g.locked ? '🔒 ' : '') + esc(gname(c.g)); cnt = c.g.lazy && !c.g.fetched ? '' : visibleCount(c.g); if (c.g.hidden) { cls += ' dim'; label += T(' · hidden'); } }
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
    if (c.v === 'fav' || c.v === 'recent' || c.v === 'wl') {
      var keys = c.v === 'fav' ? S.data.favorites : c.v === 'wl' ? (S.data.wl || []).map(function (x) { return x.key; }) : S.data.recent;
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
    if (c.v === 'gsearch') return c.list.slice();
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
    return { wl: T('🔖 My list'), fav: T('Favorites'), recent: T('Recently watched'), all: T('All'), search: T('Search: “{0}”', c.q), gsearch: T('Search: “{0}”', c.q) }[c.v] || '';
  }

  // ───── 🆕 new titles, ⇅ sorting and filters (movies / series) ─────
  function newSince() { return S.newSince || Math.floor(Date.now() / 1000) - 3 * 86400; }
  function isNew(c) { return !!(c && c.added && c.added > newSince()); }
  function vf() {
    var a = settings().vf || (settings().vf = {});
    return a[S.section] || (a[S.section] = { sort: '', minR: 0, year: 0, genre: '' });
  }
  function vfActive() { var f = vf(); return !!(f.sort || f.minR || f.year || f.genre); }
  function genresOf(c) { return c.genre ? String(c.genre).split(/\s*[,/|&]\s*/).filter(Boolean) : []; }
  var SORTS = { '': 'As in the list', az: 'A – Z', za: 'Z – A', added: '🆕 Newest added', year: 'Year (newest)', rating: 'Rating (best)' };
  function vfLabel() {
    var f = vf(), p = [];
    if (f.sort) p.push(T(SORTS[f.sort]));
    if (f.genre) p.push(f.genre);
    if (f.minR) p.push('★ ' + f.minR + '+');
    if (f.year) p.push(f.year + '+');
    return '⇅ ' + (p.length ? p.join(' · ') : T('Sort / filter'));
  }
  function applyVF(list) {
    var f = vf();
    if (!vfActive()) return list;
    var out = list.filter(function (c) {
      if (f.minR && !(c.rating >= f.minR)) return false;
      if (f.year && !(c.year >= f.year)) return false;
      if (f.genre && genresOf(c).map(function (g) { return g.toLowerCase(); }).indexOf(f.genre.toLowerCase()) < 0) return false;
      return true;
    });
    var by = {
      az: function (a, b) { return a.name.localeCompare(b.name); },
      za: function (a, b) { return b.name.localeCompare(a.name); },
      added: function (a, b) { return (b.added || 0) - (a.added || 0); },
      year: function (a, b) { return (b.year || 0) - (a.year || 0) || (b.added || 0) - (a.added || 0); },
      rating: function (a, b) { return (b.rating || 0) - (a.rating || 0); }
    }[f.sort];
    return by ? out.slice().sort(by) : out;
  }
  function filterMenu() {
    var f = vf(), yNow = new Date().getFullYear();
    var genres = {};
    (S.cur && S.cur.g ? S.cur.g.channels : S.list || []).forEach(function (c) { genresOf(c).forEach(function (g) { genres[g] = (genres[g] || 0) + 1; }); });
    var gl = Object.keys(genres).sort(function (a, b) { return genres[b] - genres[a]; }).slice(0, 30);
    var rows = [
      { label: T('⇅ Sort: {0}', T(SORTS[f.sort])), value: 'sort' },
      { label: T('★ Rating: {0}', f.minR ? f.minR + '+' : T('All')), value: 'minR' },
      { label: T('📅 Year: {0}', f.year ? T('from {0}', f.year) : T('All')), value: 'year' }];
    if (gl.length) rows.push({ label: T('🎭 Genre: {0}', f.genre || T('All')), value: 'genre' });
    rows.push({ label: T('↺ Show everything (reset)'), value: 'reset' });
    modal({ title: T('⇅ Sort / filter'), text: T('Kept for all categories of {0}.', S.section === 'movie' ? T('Movies') : T('Series')), list: rows }).then(function (v) {
      if (!v) return;
      if (v === 'reset') { f.sort = ''; f.minR = 0; f.year = 0; f.genre = ''; return done(); }
      var opts;
      if (v === 'sort') opts = Object.keys(SORTS).map(function (k) { return { label: T(SORTS[k]), value: k || '-' }; });
      if (v === 'minR') opts = [0, 5, 6, 7, 8, 9].map(function (r) { return { label: r ? '★ ' + r + '+' : T('All'), value: String(r) }; });
      if (v === 'year') opts = [0, yNow, yNow - 1, yNow - 3, yNow - 5, 2015, 2010, 2000, 1990].filter(function (y, i, a) { return a.indexOf(y) === i; })
        .map(function (y) { return { label: y ? T('from {0}', y) : T('All'), value: String(y) }; });
      if (v === 'genre') opts = [{ label: T('All'), value: '-' }].concat(gl.map(function (g) { return { label: g + '  (' + genres[g] + ')', value: g }; }));
      opts.forEach(function (o) {
        var cur = v === 'sort' ? (f.sort || '-') : v === 'genre' ? (f.genre || '-') : String(f[v] || 0);
        if (o.value === cur) o.label = '✓ ' + o.label;
      });
      modal({ title: rows.filter(function (r) { return r.value === v; })[0].label, list: opts }).then(function (x) {
        if (x == null) return filterMenu();
        if (v === 'sort') f.sort = x === '-' ? '' : x;
        else if (v === 'genre') f.genre = x === '-' ? '' : x;
        else f[v] = parseInt(x, 10) || 0;
        done();
      });
    });
    function done() {
      saveMeta();
      renderItems();
      var b = $('b-filter'); if (b) Nav.focus(b);
    }
  }

  function renderItems() {
    var lg = S.cur && S.cur.g;
    if (lg && lg.lazy && !lg.fetched && !(lg.locked && !S.unlocked && !S.edit)) {
      var bx = $('items');
      S.list = []; S.rendered = 0; S.from = 0; S.spaceTop = 0;
      bx.classList.remove('grid');
      $('items-title').textContent = catTitle();
      bx.innerHTML = '<div class="more">' + esc(T('Loading…')) + '</div>';
      loadLazy(lg).then(function () {
        if (S.cur && S.cur.g === lg && S.screen === 'browse') {
          var hadFocus = Nav.cur && $('items').contains(Nav.cur);
          renderItems();
          var ce = catEl(lg), ct = ce && ce.querySelector('.ct');
          if (ce && !ct) ce.insertAdjacentHTML('beforeend', '<span class="ct">' + visibleCount(lg) + '</span>');
          if (hadFocus || S.mpane === 'items') { var f = $('items').querySelector('[data-f]'); if (f) Nav.focus(f); }
        }
      }, function (e) {
        if (S.cur && S.cur.g === lg) bx.innerHTML = '<div class="more">' + esc(T('Could not load: {0}', (e && e.message) || e)) + '</div>';
      });
      return;
    }
    var list = currentChannels(), box = $('items');
    var grid = S.section !== 'live' && !S.edit;
    box.classList.toggle('grid', grid);
    box.scrollTop = 0;
    S.list = list || []; S.rendered = 0; S.from = 0; S.spaceTop = 0;
    box.innerHTML = '';
    if (list === null) {
      $('items-title').textContent = '🔒 ' + catTitle();
      box.innerHTML = '<div class="li" data-f data-zone="items" data-act="unlock"><span class="tx">' + esc(T('🔒 Locked – press OK and enter the PIN')) + '</span></div>';
      return;
    }
    var vfOn = S.section !== 'live' && !S.edit;
    if (vfOn) list = applyVF(list);
    S.list = list;
    $('items-title').textContent = catTitle() + '  (' + list.length + (list.length >= SEARCH_LIMIT && S.cur.v === 'search' ? '+' : '') + ')';
    $('b-filter').textContent = vfOn ? vfLabel() : '';
    $('b-filter').classList.toggle('on', vfOn && vfActive());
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
        (c.logo ? '<img data-src="' + esc(c.logo) + '" alt="">' : '🎬') + (isNew(c) ? '<span class="nb">' + esc(T('NEW')) + '</span>' : '') +
        (c.rating ? '<span class="rb">★ ' + c.rating + '</span>' : '') +
        '</div><div class="cn">' + (fav ? '⭐ ' : '') + esc(c.name) + '</div></div>';
    }
    var num = S.section === 'live' ? '<span class="num">' + (c.hidden ? '–' : (i + 1)) + '</span>' : '';
    var epg = S.section === 'live' && !S.edit && epgOn() && (c.stream_id || XMLTV.data) ? epgHtml(c) : '';
    return '<div class="li' + cls + (epg ? ' has-epg' : '') + '" data-f data-zone="items" data-act="item" data-i="' + i + '">' + num +
      (c.logo ? '<img class="logo" data-src="' + esc(c.logo) + '" alt="">' : '') +
      (epg ? '<span class="tx2"><span class="tx">' + esc(c.name) + '</span>' + epg + '</span>'
        : '<span class="tx">' + esc(c.name) + (c.hidden ? T(' · hidden') : '') + '</span>') +
      (fav ? '<span class="ct">⭐</span>' : '') + '</div>';
  }

  // ───── now / next under every visible live channel (Xtream). Only rows on screen are asked, 2 at a time. ─────
  var EPG = {}, epgQ = [], epgBusy = 0;
  function epgOn() { var s = source(); return settings().listEpg !== 'off' && ((s && s.type === 'xtream') || !!XMLTV.data); }
  function epgText(l) {
    if (!l || !l.length) return '';
    return '▶ ' + (l[0].s ? l[0].s + ' ' : '') + l[0].t + (l[1] ? '   ›  ' + (l[1].s ? l[1].s + ' ' : '') + l[1].t : '');
  }
  function epgHtml(c) {
    if (!c.stream_id) {                                   // M3U list with an XMLTV guide: known at once
      var l = xmltvList(c), now = Date.now() / 1000, nn = [];
      if (!l) return '';
      for (var i = 0; i < l.length && nn.length < 2; i++) if (l[i].en > now) nn.push({ s: nn.length ? fmtHM(l[i].st) : '', t: l[i].t });
      return nn.length ? '<span class="epg">' + esc(epgText(nn)) + '</span>' : '';
    }
    var e = EPG[c.stream_id], fresh = e && e.until > Date.now() / 1000;
    return '<span class="epg" data-sid="' + esc(String(c.stream_id)) + '"' + (fresh ? '' : ' data-need="1"') + '>' + esc(e ? epgText(e.l) : '') + '</span>';
  }
  var eio = window.IntersectionObserver ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { eio.unobserve(e.target); queueEpg(e.target.getAttribute('data-sid')); } });
  }, { rootMargin: '100px' }) : null;
  function watchEpg(root) {
    if (!eio) return;
    [].forEach.call(root.querySelectorAll('.epg[data-need]'), function (el) { eio.observe(el); });
  }
  function queueEpg(sid) {
    if (!sid || epgQ.indexOf(sid) >= 0) return;
    epgQ.push(sid);
    if (epgQ.length > 40) epgQ.shift();            // scrolled away: forget the oldest
    pumpEpg();
  }
  function pumpEpg() {
    while (epgBusy < 2 && epgQ.length) {
      var sid = epgQ.pop(), src = source();         // newest first = what is on screen now
      if (!src) return;
      epgBusy++;
      (function (sid) {
        Core.xtNowNext(src, sid).then(function (l) {
          var now = Date.now() / 1000, end = l[0] && l[0].end > now ? l[0].end : now + 1800;
          EPG[sid] = { l: l, until: Math.min(end, now + 3600) };
        }, function () { EPG[sid] = { l: [], until: Date.now() / 1000 + 1800 }; }).then(function () {
          epgBusy--;
          [].forEach.call($('items').querySelectorAll('.epg[data-sid="' + sid + '"]'), function (el) {
            el.textContent = epgText(EPG[sid].l); el.removeAttribute('data-need');
          });
          pumpEpg();
        });
      })(sid);
    }
  }

  // ⚡ only a window of the list is in the page (about 4 screens): rows that scroll far away are taken out and
  // a spacer keeps their place – 50.000 films scroll as smoothly as 50 (TV sticks have little memory)
  var WIN = CHUNK * 4;
  function itemEls() { return $('items').querySelectorAll('[data-act="item"]'); }
  function itemCols() {
    var els = itemEls(), n = 0;
    if (!els.length || !$('items').classList.contains('grid')) return 1;
    var top = els[0].offsetTop;
    for (var i = 0; i < els.length && els[i].offsetTop === top; i++) n++;
    return Math.max(1, n);
  }
  function spacer() {
    var box = $('items'), sp = box.querySelector('.vspace');
    if (!sp) { sp = document.createElement('div'); sp.className = 'vspace'; box.insertBefore(sp, box.firstChild); }
    return sp;
  }
  function setSpace(h) {
    S.spaceTop = Math.max(0, h);
    var sp = spacer();
    sp.style.height = S.spaceTop + 'px';
    if (!S.spaceTop && !S.from && sp.parentNode) sp.parentNode.removeChild(sp);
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
    if (S.rendered - (S.from || 0) > WIN) trimTop(S.rendered - S.from - WIN);
  }
  function trimTop(n) {
    var cols = itemCols(), els = itemEls();
    n = Math.floor(n / cols) * cols;
    if (n <= 0 || n >= els.length) return;
    for (var j = 0; j < n; j++) if (els[j] === Nav.cur) return;          // never under the cursor
    var keep = els[n], a = keep.getBoundingClientRect().top;
    for (var k = 0; k < n; k++) els[k].parentNode.removeChild(els[k]);
    S.from = (S.from || 0) + n;
    setSpace((S.spaceTop || 0) + (a - keep.getBoundingClientRect().top));
  }
  function prependItems() {
    if (!S.from) return;
    var cols = itemCols(), k = S.from <= CHUNK ? S.from : Math.max(cols, Math.floor(CHUNK / cols) * cols);
    var start = S.from - k, html = [], els = itemEls(), first = els[0];
    if (!first) return;
    for (var i = start; i < S.from; i++) html.push(itemHtml(S.list[i], i));
    var a = first.getBoundingClientRect().top;
    spacer().insertAdjacentHTML('afterend', html.join(''));
    S.from = start;
    var grown = first.getBoundingClientRect().top - a;
    setSpace(S.from ? S.spaceTop - grown : 0);
    if (!S.from) $('items').scrollTop = Math.max(0, $('items').scrollTop);
    lazyImages($('items'));
    // and drop the rows far below
    var all = itemEls(), extra = all.length - WIN;
    if (extra > 0) {
      for (var j = all.length - extra; j < all.length; j++) if (all[j] === Nav.cur) { extra = 0; break; }
      if (extra > 0) {
        for (var x = all.length - extra; x < all.length; x++) all[x].parentNode.removeChild(all[x]);
        S.rendered -= extra;
        var more = $('items').querySelector('[data-act="more"]');
        if (more) more.parentNode.removeChild(more);
        $('items').insertAdjacentHTML('beforeend', '<div class="more li" data-f data-zone="items" data-act="more">' + T('▼ Show more ({0})', S.list.length - S.rendered) + '</div>');
      }
    }
  }

  function itemEl(c) {
    var i = S.list.indexOf(c);
    if (i < 0) return null;
    var guard = 0;
    while (i < (S.from || 0) && guard++ < 2000) prependItems();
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
    if (root.querySelectorAll) watchEpg(root);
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
      if (android && canPreview() && previewMode() !== 'off' && S.pv !== c) { clearTimeout(pvT); startPreview(c); }
      else if (S.playing === c && S.kind === 'live' && !android) goFull();
      else playLive(c);
    } else if (c.series_id && !c.url) {
      S.wantDetail = true; S.epIdx = 0;
      if (S.selected !== c) showInfo(c);                 // already loading / loaded: do not ask again
      setMPane('detail');
      var dt = detailTarget(); if (dt) Nav.focus(dt);
    } else {                                             // 🧭 3.5: OK on a film always opens its page (▶ Play, ⭐, 🎞, 💬, 🗣) – a second OK plays
      if (S.selected !== c) showInfo(c);
      setMPane('detail'); Nav.focus($('i-play'));
    }
  }

  function itemOptions(c) {
    var fav = S.data.favorites.indexOf(c.key) >= 0;
    var list = [{ label: T('▶ Play'), value: 'play' }, { label: fav ? T('☆ Remove from favorites') : T('⭐ Add to favorites'), value: 'fav' }];
    if (S.section === 'live' && c.archive && source() && source().type === 'xtream') list.push({ label: T('⏪ Catch-up – past shows ({0} days)', c.archive), value: 'cu' });
    if (S.section === 'live' && S.prevLive && S.prevLive !== c) list.push({ label: T('⇄ Previous channel: {0}', S.prevLive.name), value: 'prev' });
    list.push({ label: T('🌙 Sleep timer') + (S.sleepAt ? ' (' + sleepLeft() + ')' : ''), value: 'sleep' });
    modal({ title: c.name, list: list })
      .then(function (v) {
        if (v === 'play') itemActivate(S.list.indexOf(c));
        else if (v === 'fav') toggleFav(c);
        else if (v === 'cu') openCatchup(c);
        else if (v === 'prev') playLive(S.prevLive);
        else if (v === 'sleep') sleepMenu();
      });
  }

  // ───── catch-up ─────
  function openCatchup(c) {
    var src = source();
    toast(T('Loading…'));
    Core.xtArchive(src, c.stream_id).then(function (progs) {
      if (!progs.length) { modal({ title: T('⏪ Catch-up'), text: T('No past shows are available for this channel.') }); return; }
      var days = [], byDay = {};
      progs.forEach(function (p) { var d = p.start.slice(0, 10); if (!byDay[d]) { byDay[d] = []; days.push(d); } byDay[d].push(p); });
      var dayName = function (d) {
        var dt = new Date(d + 'T12:00:00'), today = new Date(), y = new Date(Date.now() - 86400000);
        if (dt.toDateString() === today.toDateString()) return T('Today');
        if (dt.toDateString() === y.toDateString()) return T('Yesterday');
        return d.slice(8, 10) + '/' + d.slice(5, 7);
      };
      modal({ title: T('⏪ Catch-up') + ' – ' + c.name, list: days.map(function (d) { return { label: dayName(d) + '  (' + byDay[d].length + ')', value: d }; }) })
        .then(function (d) {
          if (!d) return;
          var ps = byDay[d];
          modal({ title: dayName(d) + ' – ' + c.name, list: ps.map(function (p, i) { return { label: (p.sh ? new Date(p.st * 1000).toTimeString().slice(0, 5) : p.start.slice(11, 16)) + '  ' + p.title, value: String(i) }; }) })
            .then(function (i) { if (i != null) playCatchup(c, ps[+i]); });
        });
    }, function (e) { toast(T('Could not load: {0}', e && e.message || e)); });
  }
  function playCatchup(c, p) {
    var url = Core.xtCatchupUrl(source(), c.stream_id, p), title = '⏪ ' + c.name + ' · ' + (p.sh ? new Date(p.st * 1000).toTimeString().slice(0, 5) : p.start.slice(11, 16)) + ' ' + p.title;
    saveVodPos();
    S.kind = 'vod'; S.posKey = null; S.vodTitle = title;
    if (android) { Player.nativePlay(playPrefs({ live: false, index: 0, startMs: 0, items: [{ url: url, title: title, key: '' }] })); return; }
    openPlayer('full');
    $('o-msg').textContent = T('Loading…'); $('o-epg').textContent = '';
    Player.play(url, { live: false });
    updateOsd();
  }

  // ───── sleep timer ─────
  var sleepT = null;
  function sleepLeft() { return Math.max(1, Math.round((S.sleepAt - Date.now()) / 60000)) + ' ' + T('min'); }
  // ═════════ 🎨 4.5 · the colour buttons of the remote do what you choose ═════════
  var KEYS = [['red', 403, '🔴', 'Red'], ['green', 404, '🟢', 'Green'], ['yellow', 405, '🟡', 'Yellow'], ['blue', 406, '🔵', 'Blue']];
  var KEY_ACTS = [['', 'As before'], ['fav', '⭐ Favorite'], ['audio', '🎧 Audio'], ['subs', '💬 Subtitles'], ['guide', '📅 TV guide'], ['radar', '📡 Radar'],
    ['search', '🔍 Search'], ['prev', '⇄ Previous channel'], ['dark', '🌙 Sound only'], ['live', '📺 Live TV'], ['home', '🏠 Home'], ['sleep', '😴 Sleep timer']];
  function keyMap() { return settings().keys || {}; }
  function keyActName(a) { for (var i = 0; i < KEY_ACTS.length; i++) if (KEY_ACTS[i][0] === (a || '')) return T(KEY_ACTS[i][1]); return T('As before'); }
  function keysText() { var m = keyMap(), n = KEYS.filter(function (k) { return m[k[0]]; }).length; return n ? KEYS.map(function (k) { return k[2]; }).join('') + ' · ' + n : T('As before'); }
  function keysMenu() {
    var m = keyMap();
    modal({ title: T('🎨 Colour buttons of the remote'), text: T('Choose what each colour button does – in the lists and while watching.'),
      list: KEYS.map(function (k) { return { label: k[2] + ' ' + T(k[3]) + '  →  ' + keyActName(m[k[0]]), value: k[0] }; }) }).then(function (b) {
      if (!b) return;
      var kk = KEYS.filter(function (k) { return k[0] === b; })[0];
      modal({ title: kk[2] + ' ' + T(kk[3]), list: KEY_ACTS.map(function (a) { return { label: ((m[b] || '') === a[0] ? '✓ ' : '') + T(a[1]), value: a[0] || '-' }; }) }).then(function (a) {
        if (a == null) return keysMenu();
        var st = settings(); st.keys = st.keys || {};
        if (a === '-') delete st.keys[b]; else st.keys[b] = a;
        saveMeta(); renderSettings(); keysMenu();
      });
    });
  }
  /** a colour key with an action of its own → do it (true = handled) */
  function keyAction(k) {
    var m = keyMap(), b = null;
    KEYS.forEach(function (x) { if (x[1] === k) b = x[0]; });
    var a = b && m[b];
    if (!a || modalOpen()) return false;
    runKeyAct(a);
    return true;
  }
  function runKeyAct(a) {
    var full = S.full, cur = S.screen === 'browse' && Nav.cur && Nav.cur.getAttribute('data-act') === 'item' ? S.list[+Nav.cur.getAttribute('data-i')] : null;
    var nav = function (sel) { var el = document.querySelector(sel); if (el) { if (full) exitFull(); activate(el); } };
    if (a === 'fav') toggleFav(cur || S.selected || S.playing);
    else if (a === 'audio') { if (full) trackMenu('audio'); else toast(T('Only while watching')); }
    else if (a === 'subs') { if (full) trackMenu('text'); else toast(T('Only while watching')); }
    else if (a === 'guide') { if (full) exitFull(); openGuide(); }
    else if (a === 'radar') { if (full) exitFull(); openRadar(''); }
    else if (a === 'search') { if (full) exitFull(); globalSearch(); }
    else if (a === 'prev') { if (S.prevLive) { S.list = S.zap && S.zap.indexOf(S.prevLive) >= 0 ? S.zap : [S.prevLive]; playLive(S.prevLive); } else toast(T('No previous channel')); }
    else if (a === 'dark') { if (full) screenOff(true); else toast(T('Only while watching')); }
    else if (a === 'live') nav('[data-nav="live"]');
    else if (a === 'home') nav('[data-nav="home"]');
    else if (a === 'sleep') sleepMenu();
  }
  function sleepMenu() {
    var opts = [15, 30, 60, 90, 120].map(function (m) { return { label: T('Stop after {0} minutes', m), value: String(m) }; });
    if (S.sleepAt) opts.unshift({ label: T('Off') + ' (' + sleepLeft() + ')', value: '0' });
    modal({ title: T('🌙 Sleep timer'), list: opts }).then(function (v) { if (v != null) setSleep(+v); });
  }
  function setSleep(min) {
    clearTimeout(sleepT); sleepT = null;
    S.sleepAt = min > 0 ? Date.now() + min * 60000 : 0;
    try { if (window.AndroidApp && AndroidApp.sleepTimer) AndroidApp.sleepTimer(min); } catch (e) { /* old APK */ }
    if (min > 0) sleepT = setTimeout(function () { app.onSleep(); }, min * 60000);
    toast(min > 0 ? T('🌙 Playback stops in {0} minutes', min) : T('🌙 Sleep timer off'));
    if (S.screen === 'settings') renderSettings();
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
    if (i >= 0) { f.splice(i, 1); toast(T('Removed from favorites')); } else { f.unshift(c.key); rememberVod(c); toast(T('⭐ Added to favorites')); }
    saveData();
    if (S.screen === 'browse') {
      if (S.cur && S.cur.v === 'fav') renderItems(); else refreshItem(c);
      if (S.selected === c) updateFavBtn();
    }
  }
  // ───── ⏯ Continue watching (home): films / episodes stopped in the middle ─────
  var CW_MAX = 12;
  function cwList() { return (S.data && S.data.cw) || []; }
  function cwFind(pk) { var l = cwList(); for (var i = 0; i < l.length; i++) if (l[i].pk === pk) return i; return -1; }
  function cwStart(c, ep, pk, url) {
    if (!S.data.cw) S.data.cw = [];
    var i = cwFind(pk), old = i >= 0 ? S.data.cw.splice(i, 1)[0] : {};
    var se = ep && S.seasons && S.seasons[S.season];
    S.data.cw.unshift({ pk: pk, key: c.key, name: c.name, url: url, series_id: c.series_id || null,
      ep: ep ? { id: ep.id, label: ep.label, url: ep.url, num: ep.num, season: se ? se.season : '' } : null,
      img: c.logo || '', pos: old.pos || 0, dur: old.dur || 0, t: Date.now() });
    if (S.data.cw.length > CW_MAX) S.data.cw.length = CW_MAX;
  }
  function cwPos(pk, pos, dur, done) {
    var i = cwFind(pk);
    if (i < 0) return;
    if (done || cwDone(pos, dur) || !(pos > 60000)) { cwGone(S.data.cw.splice(i, 1)[0]); return; }
    S.data.cw[i].pos = pos; S.data.cw[i].dur = dur > 0 ? dur : S.data.cw[i].dur; S.data.cw[i].t = Date.now();
  }
  function cwGone(x) {
    if (!x || !S.data) return;
    var d = S.data.cwDel || (S.data.cwDel = {});
    d[x.pk] = Date.now();
    var ks = Object.keys(d);
    if (ks.length > 300) ks.sort(function (a, b) { return d[a] - d[b]; }).slice(0, ks.length - 300).forEach(function (k) { delete d[k]; });
  }
  /** seen to the end: the last 8 % or, for films, the last 6 minutes (credits) */
  function cwDone(pos, dur) { return dur > 0 && (pos >= dur * 0.92 || (dur > 3600000 && dur - pos < 360000)); }
  function cwClean() {
    if (!S.data || !S.data.cw) return;
    var n = S.data.cw.length;
    S.data.cw = S.data.cw.filter(function (x) { if (cwDone(x.pos, x.dur)) { cwGone(x); return false; } return true; });
    if (S.data.cw.length !== n) saveData();
  }
  function renderCW() {
    cwClean();
    var box = $('home-cw'), l = cwList().filter(function (x) { var e = S.by[x.key]; return !e || allowed(e); });
    document.body.classList.toggle('has-cw', l.length > 0);
    if (!l.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="cw-title">' + esc(T('⏯ Continue watching')) +
      '<span class="btn cw-edit" data-f data-zone="cwe" data-act="cw-edit">' + esc(T('🧹 Clean up')) + '</span></div><div class="cw-row">' + l.map(function (x) {
      var pct = x.dur > 0 ? Math.min(100, Math.round(100 * x.pos / x.dur)) : 0;
      return '<div class="cw" data-f data-zone="cw" data-act="cw" data-arg="' + esc(x.pk) + '"><div class="cw-img">' +
        (x.img ? '<img loading="lazy" decoding="async" src="' + esc(x.img) + '" alt="">' : '🎬') + '<div class="cw-bar"><i style="width:' + pct + '%"></i></div>' +
        '<span class="cw-x" data-act="cw-x" data-arg="' + esc(x.pk) + '" title="' + esc(T('✕ Remove from the row')) + '">✕</span></div>' +
        '<div class="cw-n">' + esc(x.name) + '</div><div class="cw-s">' + esc((x.ep ? 'S' + x.ep.season + ' · ' + x.ep.label + ' · ' : '') + fmt(x.pos)) + '</div></div>';
    }).join('') + '</div>';
  }
  function cwPlay(pk) {
    var x = cwList()[cwFind(pk)];
    if (!x) return;
    var e = S.by[x.key], c = e ? e.c : { name: x.name, key: x.key, url: x.ep ? '' : x.url, logo: x.img, series_id: x.series_id };
    if (!x.ep) { S.seasons = []; S.season = 0; playVod(c, null, 'resume'); return; }
    var go = function (seasons) {
      var si = 0, ep = null;
      seasons.forEach(function (s, j) { s.episodes.forEach(function (q) { if (!ep && q.id === x.ep.id) { ep = q; si = j; } }); });
      if (!ep) { seasons = [{ season: x.ep.season, episodes: [x.ep] }]; ep = x.ep; si = 0; }
      S.selected = c; S.seasons = seasons; S.season = si;
      playVod(c, ep, 'resume');
    };
    var src = source();
    if (src && src.type === 'xtream' && x.series_id) {
      toast(T('Loading…'));
      Core.xtSeriesInfo(src, x.series_id).then(function (r) { go(r.seasons); }, function () { go([]); });
    } else go([]);
  }
  function cwRemove(pk, keepFocus) {
    var i = cwFind(pk); if (i < 0) return;
    var x = S.data.cw.splice(i, 1)[0];
    cwGone(x);
    if (x && S.data.positions) delete S.data.positions[pk];            // next time it starts from the beginning
    saveData(); renderCW(); renderHero();
    toast('✕ ' + x.name);
    if (!keepFocus && S.screen === 'home') Nav.reset($('s-home').querySelector('[data-act="cw"]') || $('s-home').querySelector('[data-act="section"]'));
  }
  /** 🧹 one list with everything in «Continue watching»: pick what goes, or clear all */
  function cwEdit(focus) {
    var l = cwList();
    if (!l.length) { renderCW(); return; }
    var list = l.map(function (x) {
      var pct = x.dur > 0 ? ' · ' + Math.min(100, Math.round(100 * x.pos / x.dur)) + '%' : '';
      return { label: '✕  ' + x.name + (x.ep ? '  · S' + x.ep.season + ' ' + x.ep.label : '') + '  · ' + fmt(x.pos) + pct, value: x.pk };
    });
    list.push({ label: T('🗑 Remove everything ({0})', l.length), value: '__all' });
    modal({ title: T('🧹 Clean up «Continue watching»'), text: T('Pick what you have finished or don\'t want to see again.'), list: list, focus: Math.min(focus || 0, list.length - 1),
      buttons: [{ label: T('Done'), value: null }] }).then(function (v) {
      if (!v) return;
      if (v === '__all') {
        confirmBox(T('🗑 Remove everything ({0})', l.length), T('⏯ Continue watching'), T('Delete')).then(function (ok) {
          if (!ok) { cwEdit(); return; }
          S.data.cw.forEach(cwGone); S.data.cw = []; saveData(); renderCW(); renderHero(); toast(T('🧹 Done'));
          if (S.screen === 'home') Nav.reset($('s-home').querySelector('[data-act="section"]'));
        });
        return;
      }
      var at = cwFind(v);
      cwRemove(v, true);
      if (cwList().length) cwEdit(at); else if (S.screen === 'home') Nav.reset($('s-home').querySelector('[data-act="section"]'));
    });
  }

  function addRecent(c) {
    var r = S.data.recent, i = r.indexOf(c.key);
    if (i >= 0) r.splice(i, 1);
    r.unshift(c.key);
    rememberVod(c);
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
    setBackdrop('');
    ['i-play', 'i-resume', 'i-fav', 'i-subs', 'i-wl', 'i-trailer'].forEach(function (id) { $(id).classList.add('hidden'); });
    $('i-seasons').innerHTML = ''; $('i-eps').innerHTML = '';
  }

  /** the big picture behind the details (backdrop of the film, else the poster) */
  function setBackdrop(url) {
    var box = $('d-info'), bd = box.querySelector('.bd');
    if (!bd) { bd = document.createElement('div'); bd.className = 'bd'; box.insertBefore(bd, box.firstChild); }
    bd.style.backgroundImage = url && /^https?:|^data:/i.test(url) ? 'url("' + String(url).replace(/"/g, '%22') + '")' : 'none';
  }
  function setPoster(url) {
    var im = $('i-poster');
    im.style.visibility = 'visible';
    im.onerror = function () { im.style.visibility = 'hidden'; };
    if (url) im.src = url; else im.removeAttribute('src');
  }

  // where the focus goes in the details: first episode (series) or ▶ Play / ⏯ Resume (movies)
  function detailTarget() {
    var c = S.selected;
    if (c && c.series_id && !c.url) {
      var eps = $('i-eps').querySelectorAll('[data-f]');
      return eps[S.epIdx || 0] || eps[0] || $('i-seasons').querySelector('.on') || (visible($('i-fav')) ? $('i-fav') : null);
    }
    return [$('i-resume'), $('i-play'), $('i-fav')].filter(visible)[0] || null;
  }

  function showInfo(c) {
    if (!c) return;
    S.selected = c; S.seasons = []; S.season = 0;
    var series = !!(c.series_id && !c.url);
    $('i-title').textContent = c.name;
    $('i-meta').textContent = ''; $('i-plot').textContent = '';
    setPoster(c.logo);
    setBackdrop(c.logo);
    $('i-play').classList.toggle('hidden', series);
    $('i-subs').classList.remove('hidden');          // 💬 subtitles online: movies and series
    $('i-zima').classList.toggle('hidden', series || !settings().zima);
    $('i-intro').classList.toggle('hidden', !series);
    $('i-intro').textContent = introLabel(c);
    if (dlAvail()) dlRefresh(); dlBtn();
    $('i-fav').classList.remove('hidden');
    $('i-wl').classList.remove('hidden'); $('i-trailer').classList.add('hidden'); S.trailer = '';
    updateWlBtn();
    if (series) epSeen(c.key);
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
    S.info = info; S.infoKey = c.key;
    if (isDubbed(c, null)) meta.push(T('🗣 Dubbed'));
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
    var bd = info.backdrop_path, bdu = (Array.isArray(bd) ? bd[0] : bd) || big || c.logo || '';
    setBackdrop(bdu);
    S.trailer = trailerId(info.youtube_trailer || info.trailer || '');
    $('i-trailer').classList.toggle('hidden', !S.trailer);
    if (series && res.seasons) epBaseline(c.key, res.seasons);
    if (!series) prefetchSubs(c, null);
    if (series) {
      S.seasons = res.seasons;
      $('i-seasons').innerHTML = res.seasons.map(function (s, i) {
        return '<div class="btn' + (i === 0 ? ' on' : '') + '" data-f data-zone="seasons" data-act="season" data-i="' + i + '">' + esc(T('Season {0}', s.season)) + '</div>';
      }).join('');
      if (!res.seasons.length) $('i-plot').textContent = ($('i-plot').textContent + '\n\n' + T('No episodes found.')).trim();
      var hadEp = Nav.cur && $('i-eps').contains(Nav.cur) ? +Nav.cur.getAttribute('data-i') : -1;
      renderEpisodes(0);
      if (hadEp >= 0) { var he = $('i-eps').querySelectorAll('[data-f]')[hadEp]; if (he) Nav.focus(he); }
      // the user already went to the details (OK / →) while the episodes were loading: jump to episode 1
      if (S.wantDetail && (!Nav.cur || $('p-detail').contains(Nav.cur) || $('items').contains(Nav.cur))) {
        S.epIdx = 0;
        var t = detailTarget();
        if (t) Nav.focus(t);
      }
      S.wantDetail = false;
    }
  }

  function renderEpisodes(si) {
    S.season = si;
    [].forEach.call($('i-seasons').children, function (el, j) { el.classList.toggle('on', j === si); });
    var s = S.seasons[si];
    $('i-eps').innerHTML = s ? s.episodes.map(function (e, i) {
      var pk = S.selected.key + '|' + e.id, pos = S.data.positions[pk], seen = isWatched(pk);
      var cw = cwList()[cwFind(pk)], pct = cw && cw.dur > 0 ? Math.min(100, Math.round(100 * pos / cw.dur)) : (pos ? 50 : (seen ? 100 : 0));
      var m = /^(E[^·]*)·\s*(.*)$/.exec(e.label), num = m ? m[1].trim() : '', name = m ? m[2] : e.label;
      return '<div class="li epc' + (seen ? ' seen' : '') + '" data-f data-zone="eps" data-act="ep" data-i="' + i + '">' +
        '<div class="et">' + (e.img ? '<img loading="lazy" src="' + esc(e.img) + '" alt="">' : '▶') + (pct ? '<div class="hpb"><i style="width:' + pct + '%"></i></div>' : '') + '</div>' +
        '<div class="ep-b"><div class="ep-n">' + esc('S' + s.season + ' · ' + num) +
        (e.added && e.added > newSince() ? ' <span class="nb inl">' + esc(T('NEW')) + '</span>' : '') + '</div><div class="tx">' + esc(name) + '</div></div>' +
        (pos ? '<span class="ct">⏯ ' + fmt(pos) + '</span>' : (seen ? '<span class="ct ok">✓</span>' : '')) + '</div>';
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

  // ───── live preview on the right (Android: a small built-in VLC on top of the box; other devices: the mini player) ─────
  var pvT = null;
  function previewMode() { return settings().preview || 'focus'; }
  function canPreview() {
    if (isMobile()) return false;
    return android ? !!(window.AndroidApp && AndroidApp.preview) : true;
  }
  function startPreview(c) {
    if (!c || S.section !== 'live' || S.screen !== 'browse' || S.edit) return;
    if (!android) { if (S.playing !== c || S.kind !== 'live') playLive(c); S.pv = c; return; }
    var box = $('preview'), r = box.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var d = AndroidApp.pc ? 1 : (window.devicePixelRatio || 1);
    S.pv = c;
    S.playing = c; markPlaying();
    $('pv-title').textContent = (S.list.indexOf(c) + 1) + '. ' + c.name;
    $('pv-epg').textContent = '';
    loadEpg(c);
    box.classList.add('pv-on'); box.classList.remove('pv-err');
    try { AndroidApp.preview(streamUrl(c), Math.round(r.left * d), Math.round(r.top * d), Math.round(r.width * d), Math.round(r.height * d)); } catch (e) { /* old APK */ }
  }
  function stopPreview() {
    clearTimeout(pvT);
    if (!S.pv) return;
    S.pv = null;
    CONN.ownAt = Date.now();                       // 🔌 the provider still counts the preview for a while
    $('preview').classList.remove('pv-on');
    if (android) { try { AndroidApp.previewStop(); } catch (e) { /* */ } }
  }
  function pvShow(on) {
    if (!S.pv || !android) return;
    try { AndroidApp.previewShow(!!on && S.screen === 'browse' && S.section === 'live'); } catch (e) { /* */ }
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
    kidsStopTrack();
    saveVodPos();
    Player.stop();
    $('player').classList.add('hidden');
    $('player').classList.remove('full', 'mini');
    document.body.classList.remove('playing-full');
    S.full = false;
    var wasVod = S.kind === 'vod' || S.kind === 'vod-done';
    S.playing = null; S.kind = null; S.posKey = null;
    $('o-msg').textContent = ''; $('o-sub').textContent = '';
    zimaWebStop();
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

  // common options for the built-in player: language, player, preferred audio / subtitle language
  // buffer: how many seconds of video are loaded in advance (live / films & series)
  var BUFFERS = { normal: [3000, 12000], large: [6000, 25000], max: [10000, 45000] };
  function playPrefs(o) {
    var b = BUFFERS[settings().buffer] || BUFFERS.normal;
    o.cacheMs = o.live ? b[0] : b[1];
    o.lang = I18N.lang(); o.player = settings().player;
    o.audioLang = settings().audioLang || ''; o.subLang = settings().subLang || '';
    o.autoSubs = autoSubLang();
    o.afr = settings().afr2 || 'off';                     // 🎞 the TV follows the frame rate (opt-in since 2.9)
    o.passthrough = settings().pass2 || 'off';
    o.accent = ACCENTS[accentOf()][0];
    o.ckeys = keyMap();                                     // 🎨 4.5 · colour buttons
    if (!o.live && settings().zima) o.zima = settings().zima;
    var pit = activeItem(); if (pit && pit.ua) o.ua = pit.ua;          // 🕵 4.2 · the playlist's own User-Agent   // 🗣 3.1 Greek subtitles made by the Zima
    return o;
  }
  function playLive(c) {
    if (!kidsGate()) return;
    if (S.lastLive && S.lastLive !== c) S.prevLive = S.lastLive;
    S.lastLive = c;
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
      // Only a window of channels around the chosen one goes to the player (▲▼ zapping inside it).
      // Sending a whole 10k-channel list froze TV sticks (Android limit for data handed to a screen).
      var at = S.zap.indexOf(c), from = Math.max(0, at - ZAP_WINDOW), to = Math.min(S.zap.length, at + ZAP_WINDOW + 1);
      S.zapOff = from;
      var win = S.zap.slice(from, to), prev = S.prevLive && S.prevLive !== c ? win.indexOf(S.prevLive) : -1;
      if (S.prevLive && S.prevLive !== c && prev < 0) { win.push(S.prevLive); prev = win.length - 1; }
      Player.nativePlay(playPrefs({ live: true, index: at - from, startMs: 0, prev: prev,
        items: win.map(function (x) { return { url: streamUrl(x), title: x.name, key: x.key }; }) }));
      return;
    }
    if (!S.full) openPlayer(isMobile() || S.screen !== 'browse' ? 'full' : 'mini');
    $('o-msg').textContent = T('Loading…');
    Player.play(streamUrl(c), { live: true });
    updateOsd();
    if (S.full) showOsd();
  }

  function playVod(c, ep, how) {
    if (!kidsGate()) return;
    var url = ep ? ep.url : c.url;
    if (!url) return;
    var pk = ep ? c.key + '|' + ep.id : c.key, start = S.data.positions[pk] || 0;
    if (dlAvail()) { dlRefresh(); var lf = dlLocal(pk); if (lf) { url = lf; toast(T('▶ From the device (downloaded)')); } }      // ⬇ 4.5
    var go = function (st) {
      saveVodPos();
      S.epCtx = ep ? { c: c, seasons: S.seasons, si: S.season, i: S.seasons[S.season].episodes.indexOf(ep) } : null;
      S.playing = c; S.kind = 'vod'; S.posKey = pk;
      cwStart(c, ep, pk, url);
      prefetchSubs(c, ep, true);
      if (ep && S.seasons && S.seasons[S.season]) { var nx = S.seasons[S.season].episodes[S.seasons[S.season].episodes.indexOf(ep) + 1]; if (nx) setTimeout(function () { prefetchSubs(c, nx, true); }, 20000); }
      S.vodTitle = ep ? c.name + ' · S' + S.seasons[S.season].season + ' ' + ep.label : c.name;
      addRecent(c);
      if (android) {
        Player.nativePlay(playPrefs({ live: false, index: 0, startMs: st, items: [{ url: url, title: S.vodTitle, key: pk }], introSec: ep ? introOf(c) : 0, dubbed: isDubbed(c, ep),
          subs: S.subFor && S.subFor[pk] ? [S.subFor[pk]] : [], subq: subQuery(c, ep) }));
        return;
      }
      openPlayer('full');
      $('o-msg').textContent = T('Loading…'); $('o-epg').textContent = '';
      Player.play(url, { live: false, startMs: st });
      attachWebSubs(pk);
      zimaAuto(url);
      updateOsd();
    };
    if (how === 'start' || !start) go(0);
    else if (how === 'resume') go(start);
    else modal({ title: T('Continue watching?'), text: T('You stopped at {0}.', fmt(start)),
      buttons: [{ label: T('⏯ Resume'), value: 'r', primary: true }, { label: T('⏮ From start'), value: 's' }] })
      .then(function (v) { if (v === 'r') go(start); else if (v === 's') go(0); });
  }

  // ═════════ ⬇ 4.5 · downloads: films and episodes on the device, to watch without internet (Android) ═════════
  var DL = { map: {}, t: null };
  function dlAvail() { return !!(android && window.AndroidApp && AndroidApp.dlStart); }
  function dlRefresh() {
    if (!dlAvail()) return DL.map;
    var l = []; try { l = JSON.parse(AndroidApp.dlList() || '[]'); } catch (e) { }
    DL.map = {}; l.forEach(function (x) { DL.map[x.key] = x; });
    $('nav-dl').classList.toggle('hidden', !l.length);
    return DL.map;
  }
  function dlLocal(pk) { var x = DL.map[pk]; return x && x.st === 'done' && x.file ? x.file : ''; }
  function gb(b) { return b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB'; }
  function dlState(x) {
    if (!x) return '';
    if (x.st === 'done') return '✔ ' + (x.total > 0 ? gb(x.total) : '');
    if (x.st === 'fail') return '⚠ ' + T('failed');
    if (x.st === 'wait' || x.st === 'pause') return '⏳ ' + T('waiting');
    return '⬇ ' + (x.total > 0 ? Math.floor(100 * x.done / x.total) + '%' : gb(x.done));
  }
  function dlExt(url) { var m = /\.([a-z0-9]{2,4})(?:\?|$)/i.exec(url || ''); return m ? m[1].toLowerCase() : 'mp4'; }
  function dlStart(pk, url, title, c) {
    var it = activeItem(), err = AndroidApp.dlStart(JSON.stringify({ key: pk, url: url, title: title, ext: dlExt(url), ua: (it && it.ua) || '', img: c.logo || '', ck: c.key }));
    if (err) { modal({ title: T('⬇ Download'), text: T('It did not start: {0}', err) }); return false; }
    dlRefresh(); dlWatch();
    return true;
  }
  function dlWatch() {                       // the detail page follows the progress while it is open
    clearInterval(DL.t);
    DL.t = setInterval(function () {
      dlRefresh();
      if (S.screen === 'browse' && S.selected && $('s-browse').classList.contains('full-detail')) dlBtn();
      var run = Object.keys(DL.map).some(function (k) { return /run|wait|pause/.test(DL.map[k].st); });
      if (!run) { clearInterval(DL.t); DL.t = null; }
    }, 3000);
  }
  function dlBtn() {
    var c = S.selected, b = $('i-dl');
    if (!b) return;
    b.classList.toggle('hidden', !dlAvail() || !c || isLiveItem(c));
    if (!dlAvail() || !c) return;
    if (c.series_id && !c.url) {
      var n = Object.keys(DL.map).filter(function (k) { return k.indexOf(c.key + '|') === 0; }).length;
      b.textContent = n ? T('⬇ Downloads ({0})', n) : T('⬇ Download');
    } else { var x = DL.map[c.key]; b.textContent = x ? dlState(x) : T('⬇ Download'); }
  }
  function isLiveItem(c) { var e = S.by[c.key]; return !!(e && e.g.section === 'live'); }
  function spaceText() { try { var s = JSON.parse(AndroidApp.dlSpace()); return s.free >= 0 ? T('Free space on this device: {0}', gb(s.free)) : ''; } catch (e) { return ''; } }
  function dlDetail() {
    var c = S.selected; if (!c) return;
    dlRefresh();
    if (c.series_id && !c.url) return dlSeason(c);
    var x = DL.map[c.key];
    if (!x) {
      modal({ title: T('⬇ Download') + ' – ' + c.name, text: T('The film is saved on this device, so you can watch it without internet. A film is usually 1–4 GB.') + '\n' + spaceText(),
        buttons: [{ label: T('⬇ Download'), value: 'go', primary: true }, { label: T('Cancel'), value: '' }] })
        .then(function (v) { if (v === 'go' && dlStart(c.key, c.url, c.name, c)) { toast(T('⬇ Download started – you can keep using the app')); dlBtn(); } });
      return;
    }
    dlItemMenu(c.key, x);
  }
  function dlSeason(c) {
    var s = S.seasons && S.seasons[S.season];
    if (!s) { toast(T('Open a season first')); return; }
    var opts = [{ label: T('⬇ Whole season {0} ({1} episodes)', s.season, s.episodes.length), value: 'all' }];
    s.episodes.forEach(function (e, i) { var pk = c.key + '|' + e.id, x = DL.map[pk]; opts.push({ label: (x ? dlState(x) + '  ' : '⬇  ') + 'S' + s.season + ' · ' + e.label, value: 'e' + i }); });
    modal({ title: T('⬇ Download') + ' – ' + c.name, text: spaceText(), list: opts }).then(function (v) {
      if (!v) return;
      if (v === 'all') {
        var n = 0;
        s.episodes.forEach(function (e) { var pk = c.key + '|' + e.id; if (!DL.map[pk] && e.url && dlStart(pk, e.url, c.name + ' · S' + s.season + ' ' + e.label, c)) n++; });
        toast(T('⬇ {0} episodes are downloading', n)); dlBtn(); return;
      }
      var e = s.episodes[+v.slice(1)], pk = c.key + '|' + e.id;
      if (DL.map[pk]) dlItemMenu(pk, DL.map[pk]);
      else if (e.url && dlStart(pk, e.url, c.name + ' · S' + s.season + ' ' + e.label, c)) { toast(T('⬇ Download started – you can keep using the app')); dlBtn(); }
    });
  }
  function dlItemMenu(pk, x) {
    var btns = [];
    if (x.st === 'done') btns.push({ label: T('▶ Play'), value: 'play', primary: true });
    btns.push({ label: x.st === 'done' ? T('🗑 Delete from the device') : T('✕ Stop the download'), value: 'del' }, { label: T('Cancel'), value: '' });
    modal({ title: x.title || pk, text: dlState(x) + (x.st === 'fail' ? '\n' + T('The provider stopped the download. Delete it and try again later.') : ''), buttons: btns }).then(function (v) {
      if (v === 'del') { AndroidApp.dlDelete(pk); dlRefresh(); dlBtn(); toast(T('🗑 Deleted')); }
      else if (v === 'play') dlPlay(pk, x);
    });
  }
  function dlPlay(pk, x) {
    var st = S.data.positions[pk] || 0;
    S.playing = S.by[x.ck] ? S.by[x.ck].c : null; S.kind = 'vod'; S.posKey = pk; S.epCtx = null;
    Player.nativePlay(playPrefs({ live: false, index: 0, startMs: st, items: [{ url: x.file, title: x.title, key: pk }], introSec: 0, subs: [] }));
  }
  function dlMenu() {
    dlRefresh();
    var keys = Object.keys(DL.map).sort(function (a, b) { return (DL.map[b].at || 0) - (DL.map[a].at || 0); });
    if (!keys.length) { modal({ title: T('⬇ Downloads'), text: T('Nothing downloaded yet. Open a film or a series and press «⬇ Download».') }); return; }
    var used = 0; keys.forEach(function (k) { if (DL.map[k].st === 'done' && DL.map[k].total > 0) used += DL.map[k].total; });
    modal({ title: T('⬇ Downloads'), text: T('{0} on the device', gb(used)) + ' · ' + spaceText(),
      list: keys.map(function (k) { var x = DL.map[k]; return { label: dlState(x) + '   ' + (x.title || k), value: k }; }) })
      .then(function (k) { if (k && DL.map[k]) { if (DL.map[k].st === 'done') dlPlay(k, DL.map[k]); else dlItemMenu(k, DL.map[k]); } });
  }

  // ✓ watched films / episodes (seen to the end)
  // ⏭ skip intro: seconds per series (default 90), button in the player
  var INTRO_STEPS = [0, 30, 45, 60, 75, 90, 120, 150];
  function introOf(c) { var m = settings().intro || {}; return c && m[c.key] != null ? m[c.key] : 90; }
  function introLabel(c) { var v = introOf(c); return v ? T('⏭ Intro: {0} s', v) : T('⏭ Intro: off'); }
  function cycleIntro() {
    var c = S.selected; if (!c) return;
    var m = settings().intro || (settings().intro = {}), i = INTRO_STEPS.indexOf(introOf(c));
    m[c.key] = INTRO_STEPS[(i + 1) % INTRO_STEPS.length];
    saveMeta();
    $('i-intro').textContent = introLabel(c);
    toast(m[c.key] ? T('In the player, «⏭ Intro» jumps {0} s forward', m[c.key]) : T('No «⏭ Intro» button for this series'));
  }
  function isWatched(k) { return !!(S.data && S.data.watched && S.data.watched[k]); }
  function markWatched(k) {
    if (!k || !S.data) return;
    if (!S.data.watched) S.data.watched = {};
    S.data.watched[k] = 1;
    var ks = Object.keys(S.data.watched);
    if (ks.length > 3000) ks.slice(0, ks.length - 3000).forEach(function (x) { delete S.data.watched[x]; });
    saveData();
  }
  function nearEnd(pos, dur) { return dur > 0 && pos >= dur - Math.max(120000, dur * 0.05); }

  // ⏭ series: when an episode ends, the next one starts by itself (10 s countdown, can be cancelled)
  // ───── 💬 online subtitles (OpenSubtitles.com) ─────
  function cleanTitle(n) {
    return String(n || '').replace(/^[\s\u2600-\u27BF\uD800-\uDFFF★•►▶]+/, '').replace(/^[A-Z0-9]{2,5}\s*[-|:]\s*/, '').replace(/\[[^\]]*\]/g, '').replace(/\((19|20)\d\d\)/g, '')
      .replace(/\b(4K|UHD|FHD|HD|SD|HEVC|H\.?26[45]|MULTI|SUB|SUBS|DUAL|NF|AMZN|GR|GREEK|ΕΛΛΗΝΙΚΟΙ ΥΠΟΤΙΤΛΟΙ)\b/gi, '')
      .replace(/\bS\d{1,2}(\s*E\d{1,3})?\b.*$/i, '').replace(/\b(season|σεζόν)\s*\d+.*$/i, '')
      .replace(/\s(19|20)\d\d\s*$/, '').replace(/[\u2600-\u27BF\uD800-\uDFFF|★•►▶◆■●_#*~^"]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/[-:|\s]+$/, '').replace(/^[-:|\s]+/, '').trim();
  }
  // what the player searches online for this film / episode (🌐 in its subtitle menu)
  function subQuery(c, ep) {
    var info = (S.selected === c && S.info) || {}, q = { langs: langsForSubs() };
    q.query = cleanTitle(info.o_name || info.name || c.name);
    // the same film / series under its other names (original, Greek, as written in the list)
    q.alts = [info.name, info.o_name, info.title, c.name].map(cleanTitle).filter(function (x, i, all) {
      return x && x.toLowerCase() !== q.query.toLowerCase() && all.indexOf(x) === i;
    });
    if (ep) {
      var se = (S.seasons || []).filter(function (x) { return x.episodes.indexOf(ep) >= 0; })[0];
      q.season = se ? (parseInt(se.season, 10) || 1) : 1;
      q.episode = ep.num || ((se ? se.episodes.indexOf(ep) : 0) + 1);
    } else {
      var yr = /\b(19|20)\d\d\b/.exec(c.name + ' ' + (info.releasedate || info.releaseDate || ''));
      if (yr) q.year = yr[0];
    }
    return q;
  }
  function subsTarget() {
    var c = S.selected;
    if (!c) return null;
    var info = S.info || {}, yr = /\b(19|20)\d\d\b/.exec(c.name + ' ' + (info.releasedate || info.releaseDate || ''));
    if (c.series_id && !c.url) {
      var se = S.seasons[S.season || 0], ep = se && se.episodes[S.epIdx || 0];
      if (!ep) return null;
      return { c: c, ep: ep, pk: c.key + '|' + ep.id, title: c.name + ' · S' + se.season + ' ' + ep.label,
        q: { query: cleanTitle(info.name || c.name), parentTmdb: info.tmdb || info.tmdb_id || '', season: parseInt(se.season, 10) || 1, episode: ep.num || (S.epIdx || 0) + 1 } };
    }
    return { c: c, ep: null, pk: c.key, title: c.name,
      q: { query: cleanTitle(info.name || info.o_name || c.name), tmdb: info.tmdb_id || info.tmdb || '', year: yr ? yr[0] : '' } };
  }
  // 💬 films / episodes: find subtitles by themselves in the background (on unless switched off)
  // the app already searches while you choose: the player then finds the subtitles ready
  var pfT = null;
  // 🗣 already spoken in the subtitle language (Greek-dubbed cartoons …) → no subtitles are searched
  var DUB_RE = {
    el: /μεταγλ|greek[\s._-]*(dub|audio)|\bgr[\s._-]*(dub|audio)\b|\bdub[\s._-]*gr\b|ελληνικ\S*\s+(ήχ|ηχ|φων|μεταγλ)|\bgreek\s+version\b/i,
    de: /german[\s._-]*(dub|audio)|\bde[\s._-]*dub\b|\bdeutsch\b|synchronfassung|\bdubbed\s+german\b/i,
    en: /^\b$/
  };
  var LANG3 = { el: /^(el|gr|gre|ell|greek|ελλ)/i, de: /^(de|ger|deu|german)/i, en: /^(en|eng|english)/i };
  function isDubbed(c, ep) {
    var lang = autoSubLang() || (I18N.lang() === 'el' ? 'el' : '');
    var re = DUB_RE[lang];
    if (!re || !c) return false;
    var e = S.by[c.key], txt = [c.name, ep && ep.label, e && gname(e.g)].join(' | ');
    if (re.test(txt)) return true;
    // the provider says which language the sound is
    var a = S.infoKey === c.key && S.info && S.info.audio;
    var al = a && ((a.tags && a.tags.language) || a.language);
    return !!(al && LANG3[lang] && LANG3[lang].test(String(al)));
  }
  function prefetchSubs(c, ep, now) {
    var lang = autoSubLang();
    if (!lang || !c || !(window.AndroidApp && AndroidApp.prefetchSubs)) return;
    if (isDubbed(c, ep)) return;
    clearTimeout(pfT);
    var go = function () {
      try { var q = subQuery(c, ep); q.lang = lang; AndroidApp.prefetchSubs(JSON.stringify(q)); } catch (e) { /* older app */ }
    };
    if (now) go(); else pfT = setTimeout(go, 1200);
  }
  function autoSubLang() {
    var sl = settings().subLang;
    if (settings().autoSubs === 'off' || sl === 'off') return '';
    var ss = subSearchLangs();
    if (ss) return sl && ss.indexOf(sl) >= 0 ? sl : ss[0];        // 4.2: only a language you chose for the search
    return sl || I18N.lang();
  }
  function langsForSubs() {
    var ss = subSearchLangs();
    if (ss) return ss.join(',');                                  // 4.2: exactly the languages chosen in the settings – no others
    var sl = settings().subLang;
    var l = sl && sl !== 'off' ? sl : (I18N.lang() === 'en' ? 'en' : I18N.lang() + ',en');
    return l.indexOf('en') < 0 ? l + ',en' : l;
  }
  var FLAG = { el: '🇬🇷', en: '🇬🇧', de: '🇩🇪', fr: '🇫🇷', it: '🇮🇹', es: '🇪🇸', tr: '🇹🇷' };
  /** 4.2 · tick the languages; the search (internet, automatic, all sites) uses only these, in this order */
  function subLangsMenu() {
    var cur = (subSearchLangs() || langsForSubs().split(',')).slice();
    var list = [{ label: '✔ ' + T('Done'), value: '__done' }].concat(SUB_LANGS.map(function (l) {
      var i = cur.indexOf(l[0]);
      return { label: (i >= 0 ? '☑ ' + (i + 1) + '. ' : '☐ ') + l[1], value: l[0] };
    }));
    modal({ title: T('🌐 Languages to search for subtitles'), text: T('Tick one or more. Only these are searched; the first one is preferred.'), list: list }).then(function (v) {
      if (v == null || v === '__done') {
        if (v === '__done') { settings().subSearch = cur.length ? cur : null; if (!cur.length) delete settings().subSearch; saveMeta(); renderSettings(); toast(cur.length ? T('💬 Subtitles: {0}', cur.map(langName).join(', ')) : T('💬 Subtitles: automatic')); }
        return;
      }
      var i = cur.indexOf(v);
      if (i >= 0) cur.splice(i, 1); else cur.push(v);
      settings().subSearch = cur.length ? cur : null; if (!cur.length) delete settings().subSearch;
      saveMeta(); renderSettings();
      subLangsMenu();
    });
  }
  function onlineSubs() {
    var tg = subsTarget();
    if (!tg) return;
    if (window.AndroidApp && AndroidApp.play) {          // the app's own player searches more sites (GreekSubs, Subtitles.gr, Podnapisi)
      modal({ title: T('💬 Subtitles online'), text: T('Start the film or episode, open the bar, press «💬 Subtitles» and choose «🌐 Search subtitles on the internet». Each film and episode gets its own.') });
      return;
    }
    var langs = langsForSubs().split(',');
    modal({ title: T('💬 Subtitles online'), text: T('Searching subtitles for «{0}»…', tg.title) });
    var tries = [tg.q];
    if (tg.q.year) tries.push({ query: tg.q.query, season: tg.q.season, episode: tg.q.episode });
    var shortQ = String(tg.q.query).split(/\s+[-:|]\s+|:/)[0].trim();
    if (shortQ.length >= 3 && shortQ.toLowerCase() !== String(tg.q.query).toLowerCase()) tries.push({ query: shortQ, season: tg.q.season, episode: tg.q.episode });
    // 3.6 · the screen shows which name is searched where, and what came back
    var steps = [];
    var showSteps = function (extra) {
      if (!modalOpen()) return;
      modal({ title: T('💬 Subtitles online'), text: steps.join('\n') + (extra ? '\n\n' + extra : '') });
    };
    tries.reduce(function (p, q) {
      return p.then(function (found) {
        if (found && found.length) return found;
        var line = '🔎 «' + q.query + (q.year ? ' (' + q.year + ')' : '') + (q.season ? ' S' + q.season + 'E' + q.episode : '') + '»  ·  Podnapisi ';
        steps.push(line + '…'); showSteps();
        return Core.pnSearch(q, langs).then(function (r) {
          steps[steps.length - 1] = line + (r && r.length ? '✔ ' + r.length : '✕');
          return r;
        }, function () { steps[steps.length - 1] = line + T('⚠ no answer'); return null; });
      });
    }, Promise.resolve(null)).then(function (list) {
      list = list || [];
      if (!modalOpen()) return;
      list.sort(function (a, b) { return (langs.indexOf(a.lang) - langs.indexOf(b.lang)) || (b.dl - a.dl); });
      if (!list.length) { showSteps(T('No subtitles found for «{0}».', tg.title)); return; }
      modal({ title: T('💬 Subtitles – {0}', tg.title), list: list.slice(0, 30).map(function (x, i) {
        return { label: (FLAG[x.lang] || '🌐') + ' ' + x.lang.toUpperCase() + '  ·  ' + (x.release || x.title).slice(0, 70) + (x.hi ? '  ♿' : '') + (x.dl ? '   ⬇' + x.dl : ''), value: String(i) };
      }) }).then(function (v) {
        if (v == null) return;
        var x = list[+v];
        if (!S.subFor) S.subFor = {};
        // the player downloads the zip and takes the .srt out of it by itself
        S.subFor[tg.pk] = { url: Core.pnDownloadUrl(x.pid), name: x.release || x.title, lang: x.lang, zip: true };
        toast(T('✔ Subtitles chosen – starting'));
        playVod(tg.c, tg.ep, 'ask');
      });
    }, function (e) { modal({ title: T('💬 Subtitles online'), text: T('Could not search: {0}', e && e.message || e) }); });
  }
  // html5 / Samsung / LG player: put the downloaded subtitles on the video
  function attachWebSubs(pk) {
    var s = S.subFor && S.subFor[pk];
    if (!s || android) return;
    var r = new XMLHttpRequest();
    r.open('GET', s.url, true);
    r.responseType = 'arraybuffer';
    r.onload = function () {
      if (r.status !== 200) return;
      (s.zip ? unzipFirstSub(r.response) : Promise.resolve(new Uint8Array(r.response))).then(function (bytes) {
        if (bytes) Player.addSubtitle(Core.srtToVtt(decodeSub(bytes, s.lang)), s.lang);
      }, function () { toast(T('This TV cannot open the subtitles file.')); });
    };
    r.send();
  }

  // zip (Podnapisi) → bytes of the first subtitle file; needs DecompressionStream (newer TVs)
  function unzipFirstSub(buf) {
    var b = new Uint8Array(buf), dv = new DataView(buf), i = 0;
    while (i + 30 < b.length && dv.getUint32(i, true) === 0x04034b50) {
      var method = dv.getUint16(i + 8, true), size = dv.getUint32(i + 18, true), nl = dv.getUint16(i + 26, true), xl = dv.getUint16(i + 28, true);
      var name = String.fromCharCode.apply(null, b.subarray(i + 30, i + 30 + nl)), start = i + 30 + nl + xl, data = b.subarray(start, start + size);
      if (/\.(srt|sub|txt|ass|ssa|vtt)$/i.test(name)) {
        if (method === 0) return Promise.resolve(data);
        if (method === 8 && window.DecompressionStream) {
          return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()
            .then(function (ab) { return new Uint8Array(ab); });
        }
        return Promise.reject(new Error('unzip'));
      }
      i = start + size;
    }
    return Promise.reject(new Error('no subtitle in zip'));
  }
  // UTF-8, or the old Greek / Western encodings many subtitle files still use
  function decodeSub(bytes, lang) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch (e) { /* not UTF-8 */ }
    try { return new TextDecoder(lang === 'el' ? 'windows-1253' : 'windows-1252').decode(bytes); } catch (e) { return ''; }
  }

  function nextEpisode() {
    var x = S.epCtx;
    if (!x || !x.seasons || !x.seasons[x.si]) return null;
    var eps = x.seasons[x.si].episodes;
    if (x.i + 1 < eps.length) return { si: x.si, i: x.i + 1 };
    for (var s = x.si + 1; s < x.seasons.length; s++) if (x.seasons[s].episodes.length) return { si: s, i: 0 };
    return null;
  }
  var nextT = null;
  function offerNext() {
    if (settings().autoNext === 'off') return;
    var x = S.epCtx;
    if (!x) return;
    var n = nextEpisode();
    if (n) { askNext(x, n); return; }
    // the list we have ends here (e.g. started from «Continue watching», or a new season came out) → ask the server
    var src = source(), cur = x.seasons[x.si] && x.seasons[x.si].episodes[x.i];
    if (!src || src.type !== 'xtream' || !x.c.series_id || !cur) return;
    Core.xtSeriesInfo(src, x.c.series_id).then(function (r) {
      var seasons = r.seasons || [], si = -1, i = -1;
      seasons.forEach(function (s, a) { s.episodes.forEach(function (e, b) { if (e.id === cur.id) { si = a; i = b; } }); });
      if (si < 0) return;
      S.epCtx = { c: x.c, seasons: seasons, si: si, i: i };
      var m = nextEpisode();
      if (m) askNext(S.epCtx, m);
    }, function () { /* no internet – nothing to offer */ });
  }
  function askNext(x, n) {
    var ep = x.seasons[n.si].episodes[n.i], name = 'S' + x.seasons[n.si].season + ' ' + ep.label, left = 10;
    var newSeason = n.si !== x.si;
    var txt = function () { return (newSeason ? T('🎉 Season {0} is over – season {1} starts in {2} s', x.seasons[x.si].season, x.seasons[n.si].season, left) : T('Next episode starts in {0} s', left)) + '\n' + name; };
    clearInterval(nextT);
    modal({ title: newSeason ? T('⏭ Next season') : T('⏭ Next episode'), text: txt(), buttons: [{ label: T('▶ Play now'), value: 'go', primary: true }, { label: T('Cancel'), value: null }] })
      .then(function (v) {
        clearInterval(nextT); nextT = null;
        if (v !== 'go') return;
        S.selected = x.c; S.seasons = x.seasons; S.season = n.si; S.epIdx = n.i;
        if (S.screen === 'browse' && $('i-title').textContent === x.c.name) renderEpisodes(n.si);
        playVod(x.c, ep, S.data.positions[x.c.key + '|' + ep.id] ? 'resume' : 'start');
      });
    nextT = setInterval(function () {
      left--;
      if (!modalOpen()) { clearInterval(nextT); return; }
      if (left <= 0) { clearInterval(nextT); closeModal('go'); return; }
      $('m-text').textContent = txt();
    }, 1000);
  }

  function saveVodPos() {
    if (S.kind !== 'vod' || android || !S.posKey) return;
    var t = Player.time(), d = Player.duration(), p = S.data.positions;
    if (nearEnd(t, d)) markWatched(S.posKey);
    if (t > 60000 && (d <= 0 || t < d - 120000)) p[S.posKey] = t; else delete p[S.posKey];
    cwPos(S.posKey, p[S.posKey] || 0, d, nearEnd(t, d));
    if (S.screen === 'home') renderCW();
    saveData();
  }

  function loadEpg(c) {
    var src = source();
    if (!c.stream_id) {                                     // 📅 XMLTV guide of an M3U list
      var xl = xmltvList(c), nw = Date.now() / 1000, nx = (xl || []).filter(function (p) { return p.en > nw; }).slice(0, 2);
      if (!nx.length) return;
      var f = function (p) { return fmtHM(p.st) + '–' + fmtHM(p.en) + '  ' + p.t; };
      var tx = T('NOW') + '   ' + f(nx[0]) + (nx[1] ? '\n' + T('NEXT') + '  ' + f(nx[1]) : '');
      $('pv-epg').textContent = tx; $('o-epg').textContent = tx;
      return;
    }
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

  // ───────────────────────── 🗣 3.1 · Greek subtitles made by the Zima (Whisper + translation, at home) ─────────────────────────
  function zimaBase(t) {
    t = String(t || '').trim().replace(/\/+$/, '');
    if (!t) return '';
    if (!/^https?:\/\//i.test(t)) t = 'http://' + t;
    if (!/:\d+$/.test(t.replace(/^https?:\/\//i, ''))) t += ':8765';
    return t;
  }
  function zimaPing(base) {
    return xhr('GET', base + '/api/ping', null, 6000).then(function (r) { if (!r || !r.ok) throw new Error('no'); return r; });
  }
  function zimaSetup() {
    askText(T('Address of the Zima (e.g. 192.168.178.40) – empty = off'), (settings().zima || '').replace(/^https?:\/\//, '')).then(function (v) {
      if (v == null) return;
      var b = zimaBase(v);
      if (!b) { delete settings().zima; saveMeta(); renderSettings(); toast(T('🗣 Zima subtitles off')); return; }
      toast(T('Checking…'));
      zimaPing(b).then(function (r) {
        settings().zima = b; saveMeta(); renderSettings();
        var dev = r.device === 'gpu' ? T('graphics card ✔') : r.device === 'cpu' ? T('processor') : r.device === 'loading' ? T('still starting…') : String(r.device || '');
        modal({ title: T('🗣 Zima connected ✔'), text: T('Speech recognition on: {0}', dev) + '\n\n' + T('In the player: 💬 Subtitles → 🗣 Greek subtitles from the Zima.'), buttons: [{ label: T('OK'), value: 1, primary: true }] });
      }, function () {
        modal({ title: T('⚠ The Zima is not answering'), text: T('Is it switched on and is the Thea app installed on it? Save the address anyway?'),
          buttons: [{ label: T('Save anyway'), value: 1 }, { label: T('Cancel'), value: 0, primary: true }] })
          .then(function (x) { if (x === 1) { settings().zima = b; saveMeta(); renderSettings(); } });
      });
    });
  }
  /** 🗣 on the film's page: the Zima prepares the subtitles now, they are ready when you watch */
  function zimaPrepare() {
    var c = S.selected, b = settings().zima;
    if (!c || !c.url || !b) return;
    xhr('POST', b + '/api/job', JSON.stringify({ url: streamUrl(c), title: c.name, from: 0, keep: true }), 8000).then(function (r) {
      toast(r && r.state === 'done' ? T('🗣 The Greek subtitles are ready ✔') : T('🗣 The Zima is preparing the Greek subtitles – a few minutes'));
    }, function () { toast(T('⚠ The Zima is not answering – is it switched on?')); });
  }
  // browser / PC / webOS player: the lines are drawn into #o-sub
  var ZW = null;
  function zimaWebMenu() {
    var t = Player.tracks('text');
    var list = [{ label: (ZW ? '✓ ' : '   ') + T('🗣 Greek subtitles from the Zima (AI)'), value: 'z' }].concat(t.map(function (x) { return { label: (x.active && !ZW ? '✓ ' : '   ') + (x.id < 0 ? T('Off') : x.name), value: String(x.id) }; }));
    if (!t.length) list.push({ label: '   ' + T('Off'), value: '-1' });
    modal({ title: T('Subtitles'), list: list }).then(function (v) {
      if (v == null) return;
      if (v === 'z') { if (ZW) zimaWebStop(); else zimaWebStart(); return; }
      zimaWebStop();
      Player.selectTrack('text', parseInt(v, 10));
    });
  }
  function zimaWebStart() {
    var b = settings().zima, url = S.playing && (S.epCtx && S.epCtx.seasons ? (S.epCtx.seasons[S.epCtx.si].episodes[S.epCtx.i] || {}).url : S.playing.url);
    if (!b || !url) return;
    try { Player.selectTrack('text', -1); } catch (e) { /* */ }
    var z = ZW = { id: '', got: 0, cues: [], state: '', asked: -1, t: null, p: null, said: false };
    var ask = function () {
      var now = Player.time() / 1000;
      z.asked = now;
      return xhr('POST', b + '/api/job', JSON.stringify({ url: url, title: S.vodTitle || '', from: now }), 8000).then(function (r) { z.id = r.id || ''; });
    };
    var poll = function () {
      if (ZW !== z) return;
      (z.id ? Promise.resolve() : ask()).then(function () {
        return xhr('GET', b + '/api/subs/' + z.id + '?since=' + z.got, null, 8000);
      }).then(function (r) {
        if (ZW !== z) return;
        z.state = r.state || '';
        (r.cues || []).forEach(function (c) { z.cues.push(c); });
        z.got += (r.cues || []).length;
        z.cues.sort(function (a, c) { return a[0] - c[0]; });
        var now = Player.time() / 1000, cov = (r.covered || []).some(function (x) { return now >= x[0] && now <= x[1] + 60; });
        if (!cov && z.state !== 'done' && Math.abs(now - z.asked) > 30) z.id = '';      // jumped somewhere not heard yet
        if (z.state === 'error') { toast(T('⚠ The Zima could not listen to this video')); return; }
        z.p = setTimeout(poll, z.state === 'done' ? 30000 : 3000);
      }, function () { if (ZW !== z) return; toast(T('⚠ The Zima is not answering – is it switched on?')); z.p = setTimeout(poll, 10000); });
    };
    z.t = setInterval(function () {
      var now = Player.time() / 1000, txt = '';
      for (var i = z.cues.length - 1; i >= 0; i--) { var c = z.cues[i]; if (c[0] <= now) { if (now <= c[1] + 0.3) txt = c[2]; if (now - c[0] > 30) break; } }
      if ($('o-sub').textContent !== txt) $('o-sub').textContent = txt;
      if (!z.said && z.cues.length) { z.said = true; toast(T('🗣 Greek subtitles from the Zima ✔')); }
    }, 250);
    toast(T('🗣 The Zima is listening… first subtitles in ~1 minute'));
    poll();
  }
  /** 3.3 · the Zima has subtitles for this film already → on by themselves */
  function zimaAuto(url) {
    var b = settings().zima;
    if (!b || ZW) return;
    xhr('POST', b + '/api/check', JSON.stringify({ url: url }), 5000).then(function (r) {
      if (r && r.n > 0 && !ZW && S.kind === 'vod' && S.playing) zimaWebStart();
    }, function () { /* the Zima is off */ });
  }
  function zimaWebStop() {
    if (!ZW) return;
    clearInterval(ZW.t); clearTimeout(ZW.p);
    if (ZW.id && ZW.state !== 'done' && settings().zima) xhr('POST', settings().zima + '/api/stop/' + ZW.id, '{}', 5000).catch(function () { /* the Zima is off */ });
    ZW = null;
    $('o-sub').textContent = '';
  }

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
    else if (a === 'subs') { if (settings().zima && S.kind === 'vod' && !android) zimaWebMenu(); else trackMenu('text'); }
    else if (a === 'fav') toggleFav(S.playing);
    else if (a === 'close') exitFull();
    else if (a === 'dark') screenOff(true);
  }
  // 🌙 4.5 · sound only: black screen over the player, the sound goes on – any key / tap brings the picture back
  function screenOff(on) {
    var b = $('blackout');
    b.classList.toggle('hidden', !on);
    if (on) { $('osd').classList.add('off'); $('bo-hint').style.opacity = '1'; clearTimeout(S.boT); S.boT = setTimeout(function () { $('bo-hint').style.opacity = '0'; }, 4000); }
  }

  function playerKey(k) {
    showOsd();
    if (k === 38) { if (S.kind === 'live') zap(-1); }
    else if (k === 40) { if (S.kind === 'live') zap(1); }
    else if (inArr(k, CH_UP)) zap(1);
    else if (inArr(k, CH_DOWN)) zap(-1);
    else if (k === 37 && S.kind === 'live') { if (S.prevLive) playLive(S.prevLive); else toast(T('No previous channel')); }
    else if (k === 10232) { if (S.prevLive) playLive(S.prevLive); }       // PRE-CH key (Samsung)
    else if (k === 37) seekBy(-10);
    else if (k === 39) seekBy(30);
    else if (k === 13) { if (S.kind === 'vod') Player.togglePause(); }
    else if (k === 10252 || k === 415 || k === 19 || k === 32) Player.togglePause();
    else if ((k === 406 || k === 73) && S.kind === 'vod' && S.epCtx) { var iv = introOf(S.epCtx.c); if (iv) { seekBy(iv); toast('⏭ +' + iv + ' s'); } }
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
  var webAlt = { c: null, n: 0 };
  Player.on('error', function () {
    if (S.kind === 'live' && S.playing) {                       // 🔁 the same channel from another category
      if (webAlt.c !== S.playing) webAlt = { c: S.playing, n: 0 };
      var al = altsFor(S.playing);
      if (webAlt.n < al.length) { var u = al[webAlt.n++]; $('o-msg').textContent = T('⚠ Channel not answering – trying a backup source') + ' (' + webAlt.n + '/' + al.length + ')'; Player.play(u, { live: true }); return; }
    }
    $('o-msg').textContent = T('⚠ This stream could not be played.\nIt may be offline, or your account limit is reached.');
    if (S.full) showOsd();
  });
  Player.on('ended', function () {
    if (S.kind === 'vod') { markWatched(S.posKey); delete S.data.positions[S.posKey]; saveData(); S.kind = null; closePlayer(); if (S.epCtx) offerNext(); }
    else $('o-msg').textContent = T('Stream ended');
  });

  // ═════════ 🌍 4.5.2 · countries: big lists have hundreds of categories like «GR | …», «DE | …» – keep only yours ═════════
  var NOT_COUNTRY = { HD: 1, FHD: 1, UHD: 1, SD: 1, VIP: 1, PPV: 1, TV: 1, '4K': 1, NEW: 1, VOD: 1, ALL: 1, THE: 1, AND: 1 };
  function ctryOf(name) {
    var m = /^\s*[\[(|{]?\s*([A-Z]{2,3}(?:-[A-Z]{2})?)\s*[\])|}:\-–•»▶]/.exec(String(name || ''));
    return m && !NOT_COUNTRY[m[1]] ? m[1] : '';
  }
  function countryCodes() {
    var n = {};
    if (S.data) S.data.groups.forEach(function (g) { var c = ctryOf(g.name); if (c) n[c] = (n[c] || 0) + 1; });
    return Object.keys(n).filter(function (k) { return n[k] >= 2; }).sort(function (a, b) { return n[b] - n[a]; }).map(function (k) { return { c: k, n: n[k] }; });
  }
  var MY_CTRY = { el: ['GR', 'GRE', 'EL', 'CY'], de: ['DE', 'GER', 'AT', 'CH'], en: ['UK', 'US', 'EN', 'USA'] };
  function countriesWizard(first) {
    var codes = countryCodes();
    if (codes.length < 2) { modal({ title: T('🌍 Countries'), text: T('This playlist has no country prefixes like «GR |» or «DE |».') }); return Promise.resolve(); }
    var visible = {}, pick = {}, mine = MY_CTRY[I18N.lang()] || [];
    S.data.groups.forEach(function (g) { var c = ctryOf(g.name); if (c && !g.hidden) visible[c] = 1; });
    codes.forEach(function (x) { pick[x.c] = first ? mine.indexOf(x.c) >= 0 : !!visible[x.c]; });
    if (first && !codes.some(function (x) { return pick[x.c]; })) codes.forEach(function (x) { pick[x.c] = true; });
    var loop = function () {
      var n = codes.filter(function (x) { return pick[x.c]; }).length;
      return modal({ title: T('🌍 Which countries do you want?'), wide: true,
        text: T('Categories of the other countries are hidden (not deleted – you can show them again). Categories without a country stay as they are.'),
        list: [{ label: T('✔ Done – keep {0} countries', n), value: '=ok' }].concat(codes.map(function (x) { return { label: (pick[x.c] ? '☑ ' : '☐ ') + x.c + '   (' + x.n + ')', value: x.c }; }))
          .concat([{ label: T('☑ All'), value: '=all' }, { label: T('☐ None'), value: '=none' }]) })
        .then(function (v) {
          if (v == null) return;
          if (v === '=all' || v === '=none') { codes.forEach(function (x) { pick[x.c] = v === '=all'; }); return loop(); }
          if (v !== '=ok') { pick[v] = !pick[v]; return loop(); }
          if (!codes.some(function (x) { return pick[x.c]; })) { toast(T('Choose at least one country')); return loop(); }
          pmSnapshot();
          var shown = 0, hid = 0;
          S.data.groups.forEach(function (g) {
            var c = ctryOf(g.name); if (!c || !(c in pick)) return;
            if (!pick[c]) g.hidden = true; else if (!visible[c]) g.hidden = false;      // a kept country keeps what you hid by hand
            if (g.hidden) hid++; else shown++;
          });
          rebuild(); saveAll(true); refreshAfterOrganise();
          toast(T('🌍 {0} categories shown, {1} hidden', shown, hid));
        });
    };
    return loop();
  }
  // ♻ back to the playlist exactly as the provider sends it (order, names, hidden, deleted)
  function resetOrganisation() {
    var it = activeItem(); if (!it) return;
    confirmBox(T('♻ Reset the organisation'), T('Order, names, hidden and deleted categories and channels go back to how the provider sends them. Favourites, continue watching and your settings stay. Your own categories are removed.'), T('Reset'))
      .then(function (ok) {
        if (!ok) return;
        S.data.removed = { groups: [], channels: [] };
        S.data.groups = [];
        saveAll(true);
        loadPlaylist(it.source, { merge: false });
      });
  }
  function refreshAfterOrganise() {
    if (S.screen === 'manage' && MG) { var from = MG.from, mode = MG.mode, g = MG.group; MG.dirty = false; if (mode === 'cats') openManage('cats', null, null, from); else if (g && S.data.groups.indexOf(g) >= 0) openManage('chans', g, null, from); else openManage('cats', null, null, from); }
    else if (S.screen === 'browse') { if (S.cur && S.cur.g && S.data.groups.indexOf(S.cur.g) < 0) S.cur = null; renderCats(); }
    else if (S.screen === 'home') renderHome();
  }

  // ═════════ 📱 4.5.2 · organise the playlist from the phone (QR) – drag, hide, delete, rename, lock, countries ═════════
  var MANAGE_PAGE = 'https://alextsapi.github.io/Free-IPTV/manage.html';
  var PM = { es: null, t: '', key: null, k64: '', seen: {}, undo: [], made: 0, ids: [], parts: {} };
  // 4.5.2b · short numeric ids (small messages) and big messages cut into pieces: the relay turns bodies over 4 KB into a
  // file, and the phone's browser may not read that file from the GitHub page – so nothing over 3.5 KB is sent in one piece.
  function pmCatId(g) { if (g.pmId == null || PM.ids[g.pmId] !== g) g.pmId = PM.ids.push(g) - 1; return g.pmId; }
  function pmFind(id) { var g = PM.ids[+id]; return g && S.data.groups.indexOf(g) >= 0 ? g : null; }
  var PIECE = 60000;
  function relayPostPieces(topic, text) {
    if (text.length <= PIECE) return relayPost(topic, text);
    var mid = b64u(randBytes(6)), n = Math.ceil(text.length / PIECE), p = Promise.resolve();
    for (var i = 0; i < n; i++) (function (i) { p = p.then(function () { return relayPost(topic, 'fvc.' + mid + '.' + i + '.' + n + '.' + text.slice(i * PIECE, (i + 1) * PIECE)); }); })(i);
    return p;
  }
  /** a piece of a cut message → the whole text when the last piece is in, else null */
  function joinPieces(store, txt) {
    var m = /^fvc\.([A-Za-z0-9_-]+)\.(\d+)\.(\d+)\.(.*)$/.exec(String(txt));
    if (!m) return txt;
    var b = store[m[1]] || (store[m[1]] = { n: +m[3], p: {}, c: 0, at: Date.now() });
    if (!(m[2] in b.p)) { b.p[m[2]] = m[4]; b.c++; }
    if (b.c < b.n) return null;
    delete store[m[1]];
    var out = ''; for (var i = 0; i < b.n; i++) out += b.p[i];
    return out;
  }
  function pmCats() {
    var secs = { live: [], movie: [], series: [] };
    S.data.groups.forEach(function (g) {
      if (!secs[g.section]) return;
      secs[g.section].push([pmCatId(g), g.name, g.lazy && !g.channels.length ? -1 : g.channels.length, (g.hidden ? 'h' : '') + (g.locked ? 'l' : '') + (g.lazy ? 'z' : '') + (g.custom ? 'c' : '')]);
    });
    var it = activeItem();
    return { type: 'cats', pl: it ? it.name : '', secs: secs, lang: I18N.lang(), undo: PM.undo.length, at: Date.now() };
  }
  function pmSnapshot() {
    if (!S.data) return;
    var snap = { groups: S.data.groups.slice(), removed: JSON.parse(JSON.stringify(S.data.removed || { groups: [], channels: [] })),
      g: S.data.groups.map(function (g) { return { g: g, n: g.name, h: !!g.hidden, l: !!g.locked, ch: g.channels.slice(), hk: g.hiddenKeys ? JSON.parse(JSON.stringify(g.hiddenKeys)) : null,
        cs: g.channels.map(function (c) { return [c.name, !!c.hidden]; }) }; }) };
    PM.undo.push(snap);
    if (PM.undo.length > 15) PM.undo.shift();
  }
  function pmUndo() {
    var snap = PM.undo.pop(); if (!snap) return false;
    S.data.groups = snap.groups; S.data.removed = snap.removed;
    snap.g.forEach(function (x) {
      var g = x.g; g.name = x.n; g.hidden = x.h; g.locked = x.l; g.channels = x.ch; if (x.hk) g.hiddenKeys = x.hk; else delete g.hiddenKeys;
      g.channels.forEach(function (c, i) { if (x.cs[i]) { c.name = x.cs[i][0]; c.hidden = x.cs[i][1]; } });
    });
    rebuild(); saveAll(true); refreshAfterOrganise();
    return true;
  }
  function pmSend(obj) {
    if (!PM.t) return Promise.resolve();
    return lockData(PM.key, obj).then(function (t) { return relayPostPieces(PM.t, t); })['catch'](function (e) { dlog('pm send ' + (e && e.message)); });
  }
  function pmOpen() {
    if (!S.data) return;
    if (!cryptoOK() || !window.WebSocket) { modal({ title: T('📱 Organise from the phone'), text: T('This TV cannot do it (its browser is too old).') }); return; }
    if (!S.unlocked && S.data.groups.some(function (g) { return g.locked; })) { askPin().then(function (ok) { if (ok) { S.unlocked = true; pmOpen(); } }); return; }
    if (!PM.t || Date.now() - PM.made > 6 * 3600000) {
      PM.key = randBytes(16); PM.k64 = b64u(PM.key); PM.t = 'fiptvm_' + b64u(randBytes(15)); PM.made = Date.now(); PM.seen = {}; PM.ids = []; PM.parts = {};
    }
    pmListen();
    var link = MANAGE_PAGE + '#t=' + PM.t + '&k=' + PM.k64 + '&l=' + I18N.lang(), qr = '';
    try { var q = qrcode(0, 'M'); q.addData(link); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { }
    modal({ title: T('📱 Organise from the phone'), html: '<div class="rc-qr">' + qr + '</div><p class="rc-t">' + esc(T('Scan with the phone camera. Drag categories into order, hide, delete, rename and lock them – the TV changes at once. Works from any network.')) + '</p>',
      buttons: [{ label: T('OK'), value: '', primary: true }] });
  }
  function pmListen() {
    if (PM.es && PM.es.readyState !== 2) return;
    var es = relayStream(PM.t, Math.floor(Date.now() / 1000) - 10);
    es.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } pmTake(m); };
    es.onerror = function () { if (es.readyState === 2) { PM.es = null; setTimeout(function () { if (PM.t && Date.now() - PM.made < 6 * 3600000) pmListen(); }, 3000); } };
    PM.es = es;
  }
  /** 📱 a message from the phone page over the local Wi-Fi (the app's own little web server) – it waits for the answer */
  function pmLocal(id, env) {
    var done = false, e = {}, o = null;
    function answer(obj) { if (done) return; done = true; try { AndroidApp.pmReply(id, JSON.stringify(obj || {})); } catch (x) { dlog('pm reply ' + (x && x.message)); } }
    try { e = JSON.parse(env); o = JSON.parse(e.msg); } catch (x) { answer({ type: 'none' }); return; }
    if (!S.data) { answer({ type: 'none' }); return; }
    try { pmHandle(o, answer); } catch (x) { dlog('pm local ' + (x && x.message)); }
    if (!done && o.type !== 'getch') answer(pmCats());
  }
  function pmTake(m) {
    if (!m || m.event !== 'message' || PM.seen[m.id]) return;
    PM.seen[m.id] = 1;
    relayBody(m).then(function (txt) { var whole = joinPieces(PM.parts, txt); return whole == null ? null : unlockData(PM.key, whole); }).then(function (o) { if (o) pmHandle(o); }, function () { });
  }
  function pmHandle(o, out) {
    out = out || pmSend;
    if (!o || !o.type || !S.data || o.type === 'cats' || o.type === 'chans' || o.type === 'done') return;
    if (o.type === 'hello') { var again = Date.now() - (PM.helloAt || 0) < 3000; PM.helloAt = Date.now(); if (again) { out(pmCats()); return; } if (modalOpen() && $('m-title').textContent === T('📱 Organise from the phone')) closeModal(null); toast(T('📱 Phone connected – organise the playlist there')); out(pmCats()); return; }
    if (o.type === 'getch') {
      var g = pmFind(o.g); if (!g) { out({ type: 'chans', g: o.g, err: 1, list: [] }); return; }
      (g.lazy && !g.fetched ? loadLazy(g) : Promise.resolve()).then(function () {
        out({ type: 'chans', g: o.g, lazy: !!g.lazy, list: g.channels.map(function (c) { return [c.key, c.name, c.hidden ? 1 : 0]; }) });
      }, function () { out({ type: 'chans', g: o.g, err: 1, list: [] }); });
      return;
    }
    if (o.type === 'undo') { var ok = pmUndo(); out(pmCats()); toast(ok ? T('↩ Undone') : T('Nothing to undo')); return; }
    if (o.type === 'ops' && o.ops && o.ops.length) {
      pmSnapshot();
      var n = 0;
      o.ops.forEach(function (op) { try { if (pmOp(op)) n++; } catch (e) { dlog('pm op ' + (e && e.message)); } });
      rebuild(); saveAll(true); refreshAfterOrganise();
      toast(T('📱 {0} changes from the phone', n));
      out(o.ch ? { type: 'done', id: o.id, undo: PM.undo.length } : pmCats());
    }
  }
  function pmOp(op) {
    var gs = S.data.groups, g;
    switch (op.o) {
      case 'order': {                                           // full order of one section
        var want = op.ids.map(pmFind).filter(Boolean), set = want.slice(), out = [];
        var secPos = []; gs.forEach(function (x, i) { if (x.section === op.sec) secPos.push(i); });
        gs.filter(function (x) { return x.section === op.sec && set.indexOf(x) < 0; }).forEach(function (x) { want.push(x); });
        out = gs.slice(); secPos.forEach(function (p, k) { out[p] = want[k]; });
        S.data.groups = out; return true;
      }
      case 'hide': op.ids.forEach(function (id) { var x = pmFind(id); if (x) x.hidden = !!op.v; }); return true;
      case 'del': removeGroups(op.ids.map(pmFind).filter(Boolean)); if (S.cur && S.data.groups.indexOf(S.cur.g) < 0) S.cur = null; return true;
      case 'ren': g = pmFind(op.id); if (g && op.n) { g.name = String(op.n).slice(0, 80); return true; } return false;
      case 'lock': g = pmFind(op.id); if (g) { g.locked = !!op.v; return true; } return false;
      case 'top': g = pmFind(op.id); if (g) { gs.splice(gs.indexOf(g), 1); var at = 0; while (at < gs.length && gs[at].section !== g.section) at++; gs.splice(at, 0, g); return true; } return false;
      case 'chide': case 'cdel': case 'corder': case 'cren': case 'ctop': {
        g = pmFind(op.g); if (!g) return false;
        var byKey = {}; g.channels.forEach(function (c) { byKey[c.key] = c; });
        if (op.o === 'chide') (op.keys || []).forEach(function (k) { var c = byKey[k]; if (c) { c.hidden = !!op.v; if (g.lazy) { g.hiddenKeys = g.hiddenKeys || {}; if (op.v) g.hiddenKeys[k] = 1; else delete g.hiddenKeys[k]; } } });
        else if (op.o === 'cdel') removeChannels(g, (op.keys || []).map(function (k) { return byKey[k]; }).filter(Boolean));
        else if (op.o === 'cren') { var c = byKey[op.key]; if (c && op.n) c.name = String(op.n).slice(0, 80); }
        else if (op.o === 'ctop') { var t = byKey[op.key]; if (t) { g.channels.splice(g.channels.indexOf(t), 1); g.channels.unshift(t); } }
        else { var w = op.keys.map(function (k) { return byKey[k]; }).filter(Boolean); g.channels.forEach(function (c) { if (w.indexOf(c) < 0) w.push(c); }); g.channels = w; }
        return true;
      }
    }
    return false;
  }

  // ───────────────────────── manage (checklist: select all / none, hide, delete) ─────────────────────────
  var MG = null;
  function openManage(mode, g, section, from, parent, prof) {
    if (section) S.section = section;
    if (!S.data) return;
    var kids = mode === 'kids', allow = kids ? ((prof.allow && prof.allow[S.meta.active]) || []) : null;
    var objs = kids ? S.data.groups.filter(function (x) { return x.section === S.section && !x.hidden; })
      : mode === 'cats' ? secGroups() : g.channels;
    MG = { mode: mode, group: g, prof: prof || null, rows: objs.map(function (o) { return { obj: o, on: kids ? allow.indexOf(o.orig_name) >= 0 : !o.hidden }; }),
      view: [], rendered: 0, dirty: false, from: from || S.screen, parent: parent || null };
    $('s-manage').classList.toggle('kidsmode', kids);
    $('mg-title').textContent = kids ? T('{0}: allowed categories – {1}', profName(prof), T(SECTIONS[S.section][1]))
      : mode === 'cats' ? T('Manage categories – {0}', T(SECTIONS[S.section][1])) : T('Manage channels – {0}', gname(g));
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
      var n = MG.mode !== 'chans' ? gname(r.obj) : r.obj.name;
      if (!raw || (code ? code.test(n) : n.toLowerCase().indexOf(q) >= 0)) MG.view.push(i);
    });
    $('mg-list').innerHTML = '';
    $('mg-list').scrollTop = 0;
    MG.rendered = 0;
    mgAppend();
    mgCount();
  }
  function mgRowHtml(i, vi) {
    var r = MG.rows[i], o = r.obj, cats = MG.mode === 'cats' || MG.mode === 'kids';
    return '<div class="mrow"><div class="li chk' + (r.on ? ' on' : '') + '" data-f data-zone="mg" data-act="mg-toggle" data-i="' + i + '" data-vi="' + vi + '">' +
      '<span class="box">' + (r.on ? '☑' : '☐') + '</span><span class="tx">' + esc(cats ? gname(o) : o.name) + '</span>' +
      (cats ? '<span class="ct">' + o.channels.length + '</span>' : '') + '</div>' +
      (MG.mode === 'cats' ? '<div class="btn mini" data-f data-zone="mgc" data-act="mg-chans" data-i="' + i + '">' + esc(T('Channels ›')) + '</div>' : '') +
      (MG.mode !== 'kids' ? '<div class="btn mini mg-o" data-f data-zone="mgo" data-act="mg-opt" data-i="' + i + '">⋯</div>' : '') + '</div>';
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
    if (MG.mode === 'kids') {
      var p = MG.prof, sec = S.section, a = ((p.allow = p.allow || {})[S.meta.active] || []).filter(function (o) {
        return !S.data.groups.some(function (g) { return g.orig_name === o && g.section === sec; });
      });
      MG.rows.forEach(function (r) { if (r.on) { a.push(r.obj.orig_name); shown++; } else hid++; });
      p.allow[S.meta.active] = a;
      MG.dirty = false;
      saveMeta();
      return [shown, hid];
    }
    MG.rows.forEach(function (r) { r.obj.hidden = !r.on; if (r.on) shown++; else hid++; });
    MG.dirty = false;
    rebuild(); saveAll(true);
    return [shown, hid];
  }
  function mgSave() {
    var kidsSave = MG.mode === 'kids', n = mgApply();
    toast(kidsSave ? T('Saved: {0} categories allowed', n[0]) : T('Saved: {0} shown, {1} hidden', n[0], n[1]));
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
  // ── the same tools as the phone page, with the remote: ⋯ on a row (or the INFO / O key), ↕ move with ▲▼, ↩ undo ──
  function mgObjs() { return MG.mode === 'chans' ? MG.group.channels : secGroups(); }
  function mgName(o) { return MG.mode === 'chans' ? o.name : gname(o); }
  /** put obj at position "to" (0 = first) of its section / category */
  function mgPlace(obj, to) {
    if (MG.mode === 'chans') {
      var ch = MG.group.channels; ch.splice(ch.indexOf(obj), 1);
      ch.splice(Math.max(0, Math.min(to, ch.length)), 0, obj);
      return;
    }
    var gs = S.data.groups, vis = secGroups(), pos = vis.map(function (x) { return gs.indexOf(x); }).sort(function (x, y) { return x - y; });
    vis.splice(vis.indexOf(obj), 1);
    vis.splice(Math.max(0, Math.min(to, vis.length)), 0, obj);
    pos.forEach(function (p, k) { gs[p] = vis[k]; });
  }
  /** rows follow the new order / names; pending ☑ changes stay */
  function mgResync(focusObj) {
    var old = MG.rows;
    MG.rows = mgObjs().map(function (o) { for (var k = 0; k < old.length; k++) if (old[k].obj === o) return old[k]; return { obj: o, on: !o.hidden }; });
    rebuild(); saveAll(true);
    var keepScroll = $('mg-list').scrollTop;
    mgFilter();
    if (focusObj) mgFocus(focusObj); else $('mg-list').scrollTop = keepScroll;
  }
  function mgFocus(obj) {
    var i = -1; MG.rows.forEach(function (r, k) { if (r.obj === obj) i = k; });
    var vi = MG.view.indexOf(i); if (vi < 0) return;
    while (MG.rendered <= vi) mgAppend();
    var el = $('mg-list').querySelector('[data-act="mg-toggle"][data-i="' + i + '"]');
    if (el) { Nav.focus(el); try { el.scrollIntoView({ block: 'center' }); } catch (e) { el.scrollIntoView(); } }
  }
  function mgOpt(i) {
    var r = MG.rows[i]; if (!r) return;
    var o = r.obj, cats = MG.mode === 'cats', n = mgObjs().length, at = mgObjs().indexOf(o);
    var list = [{ label: T('↕ Move (▲▼)'), value: 'move' }, { label: T('⬆ To the top'), value: 'top' }, { label: T('⬇ To the bottom'), value: 'bottom' },
      { label: T('🔢 Move to position…'), value: 'pos' }, { label: T('✎ Rename'), value: 'rename' }];
    if (cats) list.push({ label: o.locked ? T('🔓 Unlock') : T('🔒 Lock with PIN'), value: 'lock' }, { label: T('Channels ›'), value: 'chans' });
    list.push({ label: T('🗑 Delete'), value: 'delete' });
    modal({ title: mgName(o) + '  ·  ' + (at + 1) + ' / ' + n, list: list }).then(function (v) {
      if (!v) { mgFocus(o); return; }
      if (v === 'move') { pmSnapshot(); MG.moving = o; $('move-text').textContent = T('↕ Moving “{0}” – ▲▼ then OK', mgName(o)); $('movebar').classList.remove('hidden'); mgFocus(o); }
      else if (v === 'top') { pmSnapshot(); mgPlace(o, 0); mgResync(o); toast(T('⬆ To the top')); }
      else if (v === 'bottom') { pmSnapshot(); mgPlace(o, 1e9); mgResync(o); toast(T('⬇ To the bottom')); }
      else if (v === 'pos') askText(T('Move to position (1–{0})', n), String(at + 1), 'number').then(function (t) {
        var p = parseInt(t, 10); if (!p) { mgFocus(o); return; }
        pmSnapshot(); mgPlace(o, p - 1); mgResync(o); toast(T('Moved to position {0}', Math.max(1, Math.min(p, n))));
      });
      else if (v === 'rename') askText(cats ? T('Rename category') : T('Rename'), o.name).then(function (t) { if (t) { pmSnapshot(); o.name = t.slice(0, 80); } mgResync(o); });
      else if (v === 'lock') askPin().then(function (ok) { if (ok) { pmSnapshot(); o.locked = !o.locked; } mgResync(o); });
      else if (v === 'chans') mgChans(i);
      else if (v === 'delete') confirmBox(T('🗑 Delete'), cats ? T('Delete “{0}” with {1} items?', gname(o), o.channels.length) : T('Delete “{0}”?', o.name), T('Delete'))
        .then(function (ok) {
          if (!ok) { mgFocus(o); return; }
          var objs = mgObjs(), next = objs[objs.indexOf(o) + 1] || objs[objs.indexOf(o) - 1];
          pmSnapshot();
          if (cats) removeGroups([o]); else removeChannels(MG.group, [o]);
          mgResync(next); toast(T('Deleted: {0}', 1));
        });
    });
  }
  /** ▲▼ while moving: one step in the list as it is shown (the filter counts) */
  function mgMoveStep(d) {
    var o = MG.moving, i = -1; MG.rows.forEach(function (r, k) { if (r.obj === o) i = k; });
    var vi = MG.view.indexOf(i), ni = MG.view[vi + d];
    if (vi < 0 || ni == null) return;
    var objs = mgObjs(), to = objs.indexOf(MG.rows[ni].obj);
    mgPlace(o, to);
    mgResync(o);
  }
  function mgMoveEnd() {
    var o = MG.moving; MG.moving = null;
    $('movebar').classList.add('hidden');
    toast(T('Saved'));
    if (o) mgFocus(o);
  }
  function mgUndo() {
    if (MG && MG.moving) mgMoveEnd();
    if (!pmUndo()) toast(T('Nothing to undo')); else toast(T('↩ Undone'));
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
      { label: T('☑ Manage') + ' – ' + T('Channels ›'), value: 'manage' }, { label: T('🗑 Delete'), value: 'delete' }] }).then(function (v) {
      if (v === 'move') startMove('cat', g);
      else if (v === 'rename') askText(T('Rename category'), g.name).then(function (n) { if (n) { g.name = n; afterEdit(g); } });
      else if (v === 'hide') { g.hidden = !g.hidden; afterEdit(g); }
      else if (v === 'lock') askPin().then(function (ok) { if (ok) { g.locked = !g.locked; afterEdit(g); } });
      else if (v === 'manage') openManage('chans', g);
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
  /** leaving the app: no video, no preview, no background checks (many IPTV accounts allow ONE connection) */
  function away() { return !!(S.hiddenApp || document.hidden); }
  function appHide() {
    S.hiddenApp = true;
    oneStop();
    try { if (S.full) exitFull(); } catch (e) { /* */ }
    try { Player.stop(); } catch (e) { /* */ }
    try { pvShow(false); } catch (e) { /* */ }
    try { saveData(true); } catch (e) { /* */ }
    return 'ok';
  }
  function exitApp() {
    appHide();
    try {
      if (window.tizen && tizen.application) { tizen.application.getCurrentApplication().exit(); return; }
      if (window.webOS) { window.close(); return; }                       // platformBack would only hide it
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
        if (S.cur && S.cur.v === 'gsearch' && GS && z !== 'info' && z !== 'eps' && z !== 'seasons') { closePlayer(); showScreen('search', false); renderKb(); renderSearch(); return; }
        if (z === 'info' || z === 'eps' || z === 'seasons') { Nav.focus(itemEl(S.selected) || $('items').querySelector('[data-f]')); return; }
        if (z === 'items') { focusCurCat(); return; }
        if (S.edit) { toggleEdit(); return; }
        closePlayer();
        showScreen('home', Nav.last['home:tiles']);
        return;
      case 'add': showScreen('playlists'); return;
      case 'manage': if (MG && MG.moving) { mgMoveEnd(); return; } mgClose(); return;
      case 'playlists': case 'settings': showScreen('home'); return;
      case 'guide': guideLeave(); if (S.screen === 'browse') focusCurCat(); return;
      case 'search': GS = null; showScreen('home'); return;
      default:
        confirmBox(T('Exit'), T('Close Thea?'), T('Exit')).then(function (ok) { if (ok) exitApp(); });
    }
  }

  // ───────────────────────── actions ─────────────────────────
  var DATA_ACTS = { section: 1, gsearch: 1, guide: 1, sports: 1, mylist: 1, cw: 1, reload: 1, cast: 1 };
  function act(a, el) {
    if (S.loadingData && (DATA_ACTS[a] || /^cw/.test(a))) {   // ⚡ the list is still being read – do it as soon as it is there
      toast(T('⏳ One moment – reading the playlist…'));
      S.dataP.then(function () { act(a, el); });
      return;
    }
    var arg = el.getAttribute('data-arg'), i = +el.getAttribute('data-i');
    switch (a) {
      case 'section': openSection(arg); break;
      case 'playlists': guardKids(function () { showScreen('playlists'); }); break;
      case 'settings': guardKids(function () { showScreen('settings'); }); break;
      case 'reload': guardKids(reloadActive); break;
      case 'profile': switchProfile(); break;
      case 'set-prof': askPin().then(function (ok) { if (ok) profileSettings(); }); break;
      case 'home': showScreen('home'); break;
      case 'back': back(); break;
      case 'pl': playlistMenu(arg); break;
      case 'pl-add': openAdd(); break;
      case 'add-type': setAddType(arg); break;
      case 'add-save': addSave(); break;
      case 'edit': guardKids(toggleEdit); break;
      case 'manage': guardKids(function () { openManage('cats', null, null, 'browse'); }); break;
      case 'mg-back': mgClose(); break;
      case 'mg-toggle': mgToggle(el); break;
      case 'mg-all': mgSetAll(true); break;
      case 'mg-none': mgSetAll(false); break;
      case 'mg-save': mgSave(); break;
      case 'mg-phone': if (MG && MG.dirty) mgApply(); pmOpen(); break;
      case 'mg-countries': if (MG && MG.dirty) mgApply(); countriesWizard(false); break;
      case 'mg-delete': mgDelete(); break;
      case 'mg-chans': mgChans(i); break;
      case 'mg-opt': mgOpt(i); break;
      case 'mg-undo': mgUndo(); break;
      case 'mg-more': onFocus(el); break;
      case 'set-lang': case 'set-player': settingAction(a); break;
      case 'cat': catActivate(i); break;
      case 'item': itemActivate(i); break;
      case 'unlock': unlock(); break;
      case 'more': onFocus(el); break;
      case 'i-play': playVod(S.selected, null, 'start'); break;
      case 'i-subs': onlineSubs(); break;
      case 'i-resume': playVod(S.selected, null, 'resume'); break;
      case 'i-fav': toggleFav(S.selected); break;
      case 'i-wl': wlToggle(S.selected); break;
      case 'i-trailer': playTrailer(S.trailer); break;
      case 'mylist': wlMenu(); break;
      case 'trailer-close': closeTrailer(); break;
      case 'sports': sportsMenu(); break;
      case 'set-teams': teamsMenu(); break;
      case 'set-xmltv': xmltvMenu(); break;
      case 'set-log': logMenu(); break;
      case 'set-news': whatsNew(null); break;
      case 'set-sync': break;
      case 'set-ui': settings().ui = classicUi() ? 'modern' : 'classic'; saveMeta(); applyUi(); renderSettings(); toast(classicUi() ? T('🪶 Classic look – light') : T('✨ 4.0 – new look')); break;
      case 'set-one': settings().oneDevice = settings().oneDevice === false; saveMeta(); renderSettings(); if (settings().oneDevice !== false) oneListen(); else oneStop(); break;
      case 'set-about': aboutBox(); break;
      case 'nav-more': navMore(); break;
      case 'hc': homeCard(arg, el); break;
      case 'hero': heroGo(arg); break;
      case 'set-tab': settingsTab(arg); break;
      case 'wz': wizard(arg); break;
      case 'who': closeModal(arg); break;
      case 'i-intro': cycleIntro(); break;
      case 'i-dl': dlDetail(); break;
      case 'downloads': dlMenu(); break;
      case 'filter': filterMenu(); break;
      case 'cw': cwPlay(arg); break;
      case 'cw-x': cwRemove(arg); break;
      case 'cw-edit': cwEdit(); break;
      case 'set-check': checkChannels(); break;
      case 'guide': openGuide(); break;
      case 'radar': openRadar(''); break;
      case 'gsearch': globalSearch(); break;
      case 'cast': castMenu(); break;
      case 'cast-pp': case 'cast-back': case 'cast-fwd': case 'cast-prev': case 'cast-next': case 'cast-vdn': case 'cast-vup': case 'cast-stop': castAct(a); break;
      case 'sr': searchOpen(arg, i); break;
      case 'sr-deep': searchDeep(); break;
      case 'kb': kbPress(arg); break;
      case 'kb-lay': SQ.lay = arg; renderKb(); Nav.reset($('sr-kb').querySelector('[data-arg="' + arg + '"]') || $('sr-kb').querySelector('[data-f]')); break;
      case 'set-theme': lookMenu('theme'); break;
      case 'set-accent': accentMenu(); break;
      case 'set-keys': keysMenu(); break;
      case 'set-rc': rcMenu(); break;
      case 'set-conn': settings().connCheck = settings().connCheck === 'off' ? 'on' : 'off'; saveMeta(); renderSettings(); break;
      case 'set-zima': zimaSetup(); break;
      case 'i-zima': zimaPrepare(); break;
      case 'set-sublangs': subLangsMenu(); break;
      case 'set-autosubs': settings().autoSubs = settings().autoSubs === 'off' ? 'on' : 'off'; saveMeta(); renderSettings();
        if (settings().autoSubs !== 'off' && settings().subLang === 'off') toast(T('Choose the subtitle language in «💬 Preferred subtitles»')); break;
      case 'set-text': lookMenu('text'); break;
      case 'set-remote': remoteSetup(); break;
      case 'set-remauto': settings().remoteAuto = !settings().remoteAuto; saveMeta(); renderSettings(); break;
      case 'set-saver': saverMenu(); break;
      case 'set-afr': afrMenu(); break;
      case 'set-pass': passMenu(); break;
      case 'season': renderEpisodes(i); break;
      case 'ep': S.epIdx = i; playVod(S.selected, S.seasons[S.season].episodes[i], 'ask'); break;
      case 'set-pin': case 'set-format': case 'set-reset': case 'set-code': case 'set-backup':
      case 'set-alang': case 'set-slang': case 'set-epg': case 'set-sleep': case 'set-buffer': case 'set-next': case 'set-preview': settingAction(a); break;
      case 'set-send': sendToDevice(); break;
      case 'rx-code': receiveWithCode(); break;
      case 'update': startUpdate(); break;
      case 'set-update': checkUpdate(true); break;
      case 'move-up': moveStep(-1); break;
      case 'move-down': moveStep(1); break;
      case 'move-done': endMove(); break;
      case 'm-btn': var b = M.btns[i]; closeModal(b && b.value === '__ok' ? $('m-input').value : (b ? b.value : null)); break;
      case 'm-item': var l = M.opts && M.opts.list && M.opts.list[i]; closeModal(l ? (l.value !== undefined ? l.value : i) : null); break;
    }
  }

  // ───────────────────────── keys ─────────────────────────
  function handleKey(k) {
    S.lastKeyAt = Date.now();
    if (saverOff()) return true;                    // the first key only wakes the screen
    if (!$('blackout').classList.contains('hidden')) { if (k !== 447 && k !== 448 && k !== 449) screenOff(false); return k !== 447 && k !== 448 && k !== 449; }   // 🌙 picture back (volume keys stay volume)
    if (keyAction(k)) return true;                  // 🎨 4.5 · colour buttons the user set
    if (S.trailerOn) { if (inArr(k, BACK_KEYS) || k === 13) closeTrailer(); return true; }   // 🎞 trailer on screen
    if (inArr(k, BACK_KEYS)) { back(); return true; }
    if (modalOpen()) {
      if (k >= 37 && k <= 40) Nav.move(['left', 'up', 'right', 'down'][k - 37]);
      else if (k === 13) activate(Nav.cur);
      else return false;
      return true;
    }
    if (S.full) return playerKey(k);
    if (S.screen === 'guide' && guideKey(k)) return true;
    if ((k === 458 || k === 172) && !S.full) { openGuide(); return true; }      // GUIDE key on remotes
    if (S.move) {
      if (k === 38) moveStep(-1); else if (k === 40) moveStep(1); else if (k === 13) endMove(); else return false;
      return true;
    }
    if (S.screen === 'manage' && MG && MG.moving) {
      if (k === 38) mgMoveStep(-1); else if (k === 40) mgMoveStep(1); else if (k === 13 || k === 37 || k === 39) mgMoveEnd(); else return false;
      return true;
    }
    if (S.screen === 'manage' && MG && MG.mode !== 'kids' && (k === 457 || k === 79) && Nav.cur && Nav.cur.getAttribute('data-i') != null) { mgOpt(+Nav.cur.getAttribute('data-i')); return true; }
    if (k >= 37 && k <= 40) { Nav.move(['left', 'up', 'right', 'down'][k - 37]); return true; }
    if (k === 13) { activate(Nav.cur); return true; }
    if (S.screen === 'home' && Nav.cur && Nav.cur.getAttribute('data-act') === 'cw' && (k === 403 || k === 82 || k === 457 || k === 79)) {
      var cpk = Nav.cur.getAttribute('data-arg');
      modal({ title: T('⏯ Continue watching'), text: cwList()[cwFind(cpk)] ? cwList()[cwFind(cpk)].name : '', buttons: [{ label: T('✕ Remove from the row'), value: 'x', primary: true }, { label: T('Cancel'), value: '' }] })
        .then(function (v) { if (v === 'x') cwRemove(cpk); });
      return true;
    }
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
        if (ae.id === 'sr-q' && (k === 13 || k === 65376)) { e.preventDefault(); ae.blur(); SQ.q = ae.value; searchShow(); searchRun(false); return; }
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
      // ⌨ 4.2 · PC keyboard: Ctrl+K / Ctrl+F / «/» = search everywhere (like IPTVnator's command palette)
      if (S.data && !modalOpen() && S.screen !== 'search' && (((e.ctrlKey || e.metaKey) && (k === 75 || k === 70)) || e.key === '/')) { e.preventDefault(); globalSearch(); return; }
      if (S.screen === 'search' && !modalOpen() && !isMobile()) {
        if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); kbPress(e.key.toUpperCase()); return; }
        if (k === 8) { e.preventDefault(); kbPress('⌫'); return; }
      }
      if (handleKey(k)) e.preventDefault();
    });
    $('sr-q').addEventListener('input', function () { SQ.q = this.value; clearTimeout(SQ.t); SQ.t = setTimeout(function () { searchRun(true); }, 350); });
    document.addEventListener('click', function (e) {
      var t = e.target;
      var gp = t.closest('#gd-rows .gp[data-r]');
      if (gp) { G.row = +gp.getAttribute('data-r'); var gc = GUIDE[gk(G.rows[G.row])], gj = +gp.getAttribute('data-j'); if (gc && gc.l[gj]) G.selT = gc.l[gj].st + 1; guideMark(); guideOpenProg(); return; }
      if (t.closest && t.closest('#blackout')) { screenOff(false); return; }
      var pa = t.closest('[data-pact]');
      if (pa) { playerAction(pa.getAttribute('data-pact')); return; }
      if (t.closest('#cb-prog')) { castSeekTap(e); return; }
      if (t.closest('#player')) { if (S.full) { if ($('osd').classList.contains('off')) showOsd(); else $('osd').classList.add('off'); } else goFull(); return; }
      if (t.id === 'modal' && !(M.opts && M.opts.noClose)) { closeModal(null); return; }
      var el = t.closest('[data-act], input[data-f]');
      if (!el) return;
      if (el.hasAttribute('data-f')) Nav.focus(el);
      activate(el);
    });
    document.addEventListener('contextmenu', function (e) {
      var cwEl = e.target.closest('[data-act="cw"]');
      if (cwEl) { e.preventDefault(); Nav.focus(cwEl); handleKey(403); return; }
      var el = e.target.closest('[data-act="item"]');
      if (!el) return;
      e.preventDefault();
      var c = S.list[+el.getAttribute('data-i')];
      if (c) { Nav.focus(el); if (S.edit) itemMenu(c); else itemOptions(c); }
    });
    document.addEventListener('mousemove', function () { if (S.full) showOsd(); saverPoke(); });
    ['touchstart', 'wheel', 'mousedown'].forEach(function (ev) { document.addEventListener(ev, saverPoke, true); });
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
      if (S.from && b.scrollTop < (S.spaceTop || 0) + 400) prependItems();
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
    onHide: appHide,
    onShow: function () { S.hiddenApp = false; setTimeout(oneListen, 500); return 'ok'; },
    onPhoneRestore: function (json) { restoreBackup(json); },
    onShare: function (json) { restoreBackup(json, true); },
    onNet: function (id, code, text) { var f = NET[id]; if (f) { delete NET[id]; f(code, text); } },
    onPreviewError: function () { $('preview').classList.add('pv-err'); $('pv-epg').textContent = T('⚠ This channel does not play right now'); },
    onPreviewPlaying: function () { $('preview').classList.remove('pv-err'); },
    onUpdateProgress: function (p) {
      if (p >= 100) toast(T('📦 Opening the installer – press Install'));
      else if (p >= 0) toast(T('⬇ Downloading the update… {0}%', p));
    },
    onUpdateError: function (msg) {
      if (msg === 'permission') modal({ title: T('⬆ One more step'), text: T('Allow «Thea» to install apps (switch it on), then press Back and choose Install again.') });
      else modal({ title: T('⬆ Update failed'), text: String(msg || '') });
    },
    onSleep: function () {
      if (CAST.state === 'connected' && CAST.title) { castSavePos(true); try { AndroidApp.castControl('stop', 0); } catch (e) { /* */ } }
      if (S.kidsTimer && !S.sleepAt) { S.nativeOn = false; kidsStopTrack(); if (!android) { try { Player.stop(); } catch (e) { /* */ } closePlayer(); } kidsGate(); return; }
      if (!S.sleepAt) return;
      S.sleepAt = 0; clearTimeout(sleepT);
      if (!android) { try { Player.stop(); } catch (e) { /* */ } closePlayer(); }
      modal({ title: T('🌙 Sleep timer'), text: T('Playback was stopped. Good night!') });
    },
    pmLocal: function (id, env) { pmLocal(id, env); },
    onPhonePlaylist: function (json) {
      var it; try { it = JSON.parse(json); } catch (e) { return; }
      if (it && it.source && (it.source.type === 'xtream' || it.source.type === 'm3u')) receivePlaylists([it]);
    },
    onCast: onCast,
    openFromHome: function (k) { openFromHome(k); },
    onXmltv: function (id, code, text) { var f = XNET[id]; delete XNET[id]; if (f) f(code, text); },
    onNativeResult: function (json) {
      var r; try { r = JSON.parse(json); } catch (e) { return; }
      S.nativeOn = false; S.lastKeyAt = Date.now(); kidsStopTrack();
      if (settings().inPlayer) { settings().inPlayer = 0; saveMeta(); }
      CONN.endAt = Date.now();
      if (r.pass === 'on' || r.pass === 'off') { settings().pass2 = r.pass; saveMeta(); }
      if (r.favs && r.favs.length) r.favs.forEach(function (k) { var e = S.by[k]; if (e) toggleFav(e.c); });   // ⭐ pressed in the player
      if (r.then) setTimeout(function () { runKeyAct(r.then); }, 300);                                      // 🎨 colour button: guide / radar / search … after the player   // 🔊 3.4: the Soundbar button in the player is kept
      if (UPD && Date.now() - (updAsked[UPD.tag] || 0) > 3600000) setTimeout(askUpdate, 1500);   // a new version came out while watching
      if (r.live) {
        var e = r.key && S.by[r.key], c = e ? e.c : S.zap[r.index + (S.zapOff || 0)];
        if (c) {
          if (S.lastLive && S.lastLive !== c) S.prevLive = S.lastLive;
          S.lastLive = c;
          S.playing = c; addRecent(c); markPlaying(); $('pv-title').textContent = (S.zap.indexOf(c) + 1) + '. ' + c.name; loadEpg(c);
        }
        S.kind = null;
        var el = itemEl(c); if (el) Nav.focus(el);
        S.pv = null;
        if (c && canPreview() && previewMode() !== 'off' && S.screen === 'browse' && S.section === 'live') {
          setTimeout(function () { if (S.screen === 'browse' && !S.pv) startPreview(c); }, 500);
        }
      } else {
        var p = S.data.positions;
        if (r.key && (r.ended || nearEnd(r.pos, r.dur))) markWatched(r.key);
        if (r.pos > 60000 && (r.dur <= 0 || r.pos < r.dur - 120000)) p[r.key] = r.pos; else delete p[r.key];
        cwPos(r.key, p[r.key] || 0, r.dur, nearEnd(r.pos, r.dur));
        if (S.screen === 'home') renderCW();
        if (S.seasons && S.seasons.length && S.screen === 'browse') renderEpisodes(S.season || 0);
        saveData();
        S.kind = 'vod-done'; closePlayer();
        if (S.epCtx && r.key && (r.ended || nearEnd(r.pos, r.dur))) offerNext();
      }
    },
    _key: handleKey, _state: S, _nav: Nav, _t: { checkReminders: checkReminders, epCheck: epCheck, buildLog: function () { return buildLog(); }, dlog: dlog, saveData: saveData, histText: histText, histShow: histShow, connGuard: connGuard, connReset: function () { CONN.at = 0; CONN.okUntil = 0; CONN.endAt = 0; }, connOwnReset: function () { CONN.ownAt = 0; }, pmOpen: function () { pmOpen(); }, PM: function () { return PM; }, countriesWizard: function (f) { return countriesWizard(f); }, resetOrganisation: function () { resetOrganisation(); }, openManage: function (m) { openManage(m || 'cats'); }, rcListen: function () { rcListen(); } }
  };








  // ═════════════════════════ 2.0 · menu (rail on TV, bar on phones) ═════════════════════════
  var NAV_SCREENS = { home: 1, browse: 1, guide: 1, search: 1, settings: 1, playlists: 1 };
  /** 🖥 look: «modern» (menu, big picture, rows) or «classic» (light, like 1.x – best for Fire TV sticks) */
  function isFireTv() {
    try { return !!(window.AndroidApp && AndroidApp.deviceInfo && /amazon|\bAFT/i.test(String(AndroidApp.deviceInfo()))); } catch (e) { return false; }
  }
  function classicUi() { return settings().ui === 'classic'; }      // 4.0: the new look for every TV, Fire TV and Android box too
  function applyUi() {
    var c = classicUi();
    document.body.classList.toggle('ui-classic', c);
    if (c) { document.body.classList.remove('nav-open'); $('s-browse').classList.remove('full-detail'); }
    navUpdate();
  }
  function navUpdate() {
    var show = !!NAV_SCREENS[S.screen] && !!(S.meta && S.meta.items && S.meta.items.length) && !classicUi();
    $('nav').classList.toggle('hidden', !show);
    document.body.classList.toggle('has-nav', show);
    if (!show) document.body.classList.remove('nav-open');
    var on = S.screen === 'browse' ? S.section : S.screen === 'search' ? 'search' : S.screen;
    [].forEach.call($('nav').querySelectorAll('.nv'), function (el) {
      var k = el.getAttribute('data-nav');
      el.classList.toggle('on', k === on || (k === 'more' && /guide|settings|playlists/.test(on)));
    });
  }
  function verNewer(a, b) {           // is version a newer than b? ('2.1' > '2.0', '2.10' > '2.9')
    var x = String(a).split('.'), y = String(b || '0').split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = +x[i] || 0, q = +y[i] || 0; if (p !== q) return p > q; }
    return false;
  }
  /** 📰 What's new: only what came since the version seen last time, or the whole history */
  function whatsNew(sinceVer) {
    var list = CHANGES.filter(function (c) { return !sinceVer || (c.v !== '1.x' && verNewer(c.v, sinceVer)); });
    if (!list.length) list = CHANGES.slice(0, 1);
    var html = '<div class="news">' + list.map(function (c) {
      return '<div class="nv-h">' + (c.v === '1.x' ? esc(T('Earlier versions')) : 'v' + esc(c.v)) + (c.d ? '<span>' + esc(c.d) + '</span>' : '') + '</div><ul>' +
        c.items.map(function (t) { return '<li>' + esc(T(t)) + '</li>'; }).join('') + '</ul>';
    }).join('') + '</div><div class="news-by">' + esc(T('Made by {0}', APP_AUTHOR)) + '</div>';
    return modal({ title: sinceVer ? T('🎉 Updated to v{0} – what\'s new', APP_VERSION) : T('📰 What\'s new'), html: html, wide: true,
      buttons: sinceVer ? [{ label: T('OK'), value: true, primary: true }, { label: T('📰 Earlier versions'), value: 'all' }] : [{ label: T('OK'), value: true, primary: true }] })
      .then(function (v) { if (v === 'all') whatsNew(null); });
  }
  function aboutBox() {
    modal({ title: 'ℹ️ ' + T('About'), wide: true,
      html: '<div class="about"><div class="ab-logo"><img src="icon.png" alt=""></div><div class="ab-n">Thea</div><div class="ab-v">IPTV Player · ' + esc(T('Version {0}', APP_VERSION)) + '</div>' +
        '<div class="ab-by">' + esc(T('Made by {0}', APP_AUTHOR)) + '</div><div class="ab-t">' + esc(T('Free – no MAC, no activation, no account.')) + '</div></div>',
      buttons: [{ label: T('📰 What\'s new'), value: 'news', primary: true }, { label: T('OK'), value: null }] })
      .then(function (v) { if (v === 'news') whatsNew(null); });
  }
  /** after an update: show once what changed (fresh installs just remember the version) */
  function newsAtStart() {
    var st = settings(), seen = st.seenVer;
    if (seen === APP_VERSION) return;
    if (!seen && !S.meta.items.length) { st.seenVer = APP_VERSION; saveMeta(); return; }
    var tries = 0;
    var go = function () {
      if ((modalOpen() || S.full || S.nativeOn || S.screen === 'welcome') && tries++ < 60) { setTimeout(go, 2000); return; }
      st.seenVer = APP_VERSION; saveMeta();
      whatsNew(seen || '2.0');
    };
    setTimeout(go, 2500);
  }
  function navMore() {
    modal({ title: T('More'), list: [
      { label: T('📅 TV guide'), value: 'guide' }, { label: T('⚽ My teams'), value: 'sports' }, { label: T('🔖 My list'), value: 'mylist' },
      { label: T('📋 Playlists'), value: 'playlists' }, { label: T('👤 Who is watching?'), value: 'profile' }, { label: T('🔄 Reload'), value: 'reload' },
      { label: T('⚙ Settings'), value: 'settings' }, { label: T('📰 What\'s new'), value: 'set-news' }, { label: 'ℹ️ ' + T('About'), value: 'set-about' }] })
      .then(function (v) { if (v) act(v, document.createElement('div')); });
  }
  /** movies / series: when the cursor is in the details they fill the screen (TV, tablets across) */
  function fullDetail(el) {
    var b = $('s-browse');
    if (classicUi()) { b.classList.remove('full-detail'); return; }
    var on = S.screen === 'browse' && S.section !== 'live' && !isMobile() && !S.edit && !!el && $('p-detail').contains(el) && !modalOpen();
    if (modalOpen()) return;
    b.classList.toggle('full-detail', on);
  }

  // ═════════════════════════ 2.0 · home: big picture on top + rows ═════════════════════════
  var HERO = null;
  function nowProg(c) {
    var nw = Date.now() / 1000, l = (GUIDE[gk(c)] && GUIDE[gk(c)].l) || xmltvList(c) || [], r = null;
    l.some(function (p) { if (p.st <= nw && p.en > nw) { r = p; return true; } return false; });
    if (!r && c.stream_id && EPG[c.stream_id] && EPG[c.stream_id].l[0]) { var e = EPG[c.stream_id].l[0]; r = { t: e.t, st: 0, en: e.end }; }
    return r;
  }
  function progPct(p) { var nw = Date.now() / 1000; return p && p.st && p.en > p.st ? Math.max(0, Math.min(100, Math.round(100 * (nw - p.st) / (p.en - p.st)))) : 0; }
  // ═════════ 4.0 · spotlight: the big panel on top shows what the cursor is on (light: no blur, one picture) ═════════
  var SPOT = { t: null, bdT: null, info: {}, cur: '' };
  function renderHero() {
    var h = null, nw = Date.now() / 1000;
    if (S.data && !S.loadingData) {
      var m = (SP.res || []).filter(function (x) { return x.st <= nw && x.en > nw; })[0];
      var cw = cwList().filter(function (x) { var e = S.by[x.key]; return !e || allowed(e); })[0];
      if (m) h = { k: '⚽ ' + T('LIVE now'), t: m.t, s: '📺 ' + m.chans[0].name, img: m.chans[0].logo, logo: true };
      else if (cw) {
        var pct = cw.dur > 0 ? Math.min(100, Math.round(100 * cw.pos / cw.dur)) : 0;
        h = { k: T('⏯ Continue watching'), t: cw.name, s: (cw.ep ? 'S' + cw.ep.season + ' · ' + cw.ep.label + ' · ' : '') + T('stopped at {0}', fmt(cw.pos)), img: cw.img, poster: true, pct: pct };
      } else {
        var nm = homeNew('movie')[0] || homeNew('series')[0];
        if (nm) h = spotVod(nm.c, nm.g);
        else {
          var f = S.data.favorites.map(function (k) { return S.by[k]; }).filter(function (e) { return e && e.g.section === 'live' && allowed(e); })[0];
          if (f) { var pr = nowProg(f.c); h = { k: '⭐ ' + T('Your channel'), t: f.c.name, s: pr ? T('Now: {0}', pr.t) : '', img: f.c.logo, logo: true }; }
        }
      }
    }
    HERO = h;
    SPOT.cur = '';
    spotShow(h);
  }
  function spotVod(c, g) {
    var meta = [], yr = String(c.name).match(/\b(19[3-9]\d|20[0-4]\d)\b/);
    if (c.rating && String(c.rating) !== '0') meta.push('★ ' + String(c.rating).slice(0, 3));
    if (yr) meta.push(yr[1]);
    if (g) meta.push(gname(g));
    return { k: (g && g.section === 'series' ? T('Series') : T('Movie')) + (isNew(c) ? '  ·  ' + T('NEW') : ''), t: c.name, s: meta.join('  ·  '), img: c.logo, poster: true, c: c };
  }
  function spotShow(h) {
    var box = $('home-hero');
    box.classList.toggle('hidden', !h);
    $('s-home').classList.toggle('with-spot', !!h && !classicUi());
    clearTimeout(SPOT.bdT);
    SPOT.showing = (h && h.c && h.c.key) || '';
    if (!h) { box.innerHTML = ''; return; }
    box.style.backgroundImage = 'none';
    box.classList.toggle('noimg', !h.img);
    box.innerHTML = (h.img ? '<img class="' + (h.logo ? 'hlogo' : 'hpost') + '" src="' + esc(h.img) + '" alt="" onerror="this.remove()">' : '') +
      '<div class="hb"><div class="hk">' + esc(h.k) + '</div><div class="ht">' + esc(h.t) + '</div>' + (h.s ? '<div class="hs">' + esc(h.s) + '</div>' : '') +
      '<div class="hp" id="spot-plot"></div>' + (h.pct ? '<div class="hbar"><i style="width:' + h.pct + '%"></i></div>' : '') + '</div>';
    // the story and the big picture of a film come a moment later, only when the cursor stays on it
    var c = h.c, src = source();
    if (!c || !src || src.type !== 'xtream' || !(c.stream_id || c.series_id)) return;
    var k = c.key;
    SPOT.bdT = setTimeout(function () {
      var have = SPOT.info[k];
      (have ? Promise.resolve(have) : (c.series_id ? Core.xtSeriesInfo(src, c.series_id).then(function (r) { return r.info || {}; }) : Core.xtVodInfo(src, c.stream_id)))
        .then(function (info) {
          info = info || {};
          SPOT.info[k] = info;
          if (HERO_KEY() !== k) return;
          var pl = $('spot-plot'); if (pl) pl.textContent = info.plot || info.description || '';
          var bd = info.backdrop_path, u = (Array.isArray(bd) ? bd[0] : bd) || '';
          if (u && /^https?:/i.test(u)) {
            var im = new Image();
            im.onload = function () { if (HERO_KEY() === k) { box.style.backgroundImage = 'url("' + u.replace(/"/g, '%22') + '")'; box.classList.add('bd'); } };
            im.src = u;
          }
        }, function () { /* no info: the name is enough */ });
    }, 700);
    function HERO_KEY() { return SPOT.showing; }
  }
  /** the card the cursor is on → the spotlight (a short wait, so fast scrolling stays fast) */
  function spotFor(el) {
    clearTimeout(SPOT.t);
    SPOT.t = setTimeout(function () {
      if (S.screen !== 'home' || Nav.cur !== el) return;
      var arg = el.getAttribute('data-arg') || '', act = el.getAttribute('data-act');
      if (arg === SPOT.cur) return;
      SPOT.cur = arg;
      var h = null;
      if (act === 'cw') {
        var x = cwList()[cwFind(arg)];
        if (x) { var pct = x.dur > 0 ? Math.min(100, Math.round(100 * x.pos / x.dur)) : 0;
          h = { k: T('⏯ Continue watching'), t: x.name, s: (x.ep ? 'S' + x.ep.season + ' · ' + x.ep.label + ' · ' : '') + T('stopped at {0}', fmt(x.pos)), img: x.img, poster: true, pct: pct }; }
      } else {
        var i = arg.indexOf(':'), kind = arg.slice(0, i), key = arg.slice(i + 1), e = S.by[key] || (FEED.by[key]);
        if (kind === 'vod' && e) h = spotVod(e.c, e.g);
        else if (kind === 'live' && e) { var p = nowProg(e.c); h = { k: '📺 ' + gname(e.g), t: e.c.name, s: p ? T('Now: {0}', p.t) : '', img: e.c.logo, logo: true }; }
        else if (kind === 'match') { var m = (SP.res || []).filter(function (x2) { return x2.en > Date.now() / 1000; })[+key]; if (m) h = { k: '⚽ ' + (m.st <= Date.now() / 1000 ? T('LIVE now') : dayLabel(m.st) + ' ' + fmtHM(m.st)), t: m.t, s: '📺 ' + m.chans[0].name, img: m.chans[0].logo, logo: true }; }
      }
      if (h) spotShow(h);
    }, 140);
  }
  // ═════════ 4.0 · «New» rows also for big Xtream lists: a few categories are fetched in the background ═════════
  var FEED = { by: {}, list: { movie: [], series: [] }, for: '', busy: false };
  function homeNew(sec) {
    var l = [], seen = {};
    if (!S.data) return l;
    S.data.groups.forEach(function (g) {
      if (g.section === sec && !g.hidden && kidsOK(g) && !(g.locked && !S.unlocked)) g.channels.forEach(function (c) { if (!c.hidden && c.added && !seen[c.key]) { seen[c.key] = 1; l.push({ c: c, g: g }); } });
    });
    FEED.list[sec].forEach(function (x) { if (!seen[x.c.key] && !x.g.hidden && kidsOK(x.g)) { seen[x.c.key] = 1; l.push(x); } });
    l.sort(function (a, b) { return (b.c.added || 0) - (a.c.added || 0); });
    return l.slice(0, 30);
  }
  function homeFeed() {
    var src = source();
    if (!src || src.type !== 'xtream' || !S.data || S.loadingData || FEED.busy || classicUi()) return;
    if (FEED.for === S.meta.active) return;
    FEED.for = S.meta.active; FEED.by = {}; FEED.list = { movie: [], series: [] };
    var adult = /adult|xxx|18\s*\+|\+\s*18|porn|erot/i, fresh = /new|νέ[εαο]|νεα|neu|nouv|novit|latest|recent|20(2[5-9])|cinema|σινεμά|κινηματογρ|box\s*office|top/i;
    var pick = function (sec, n) {
      var gs = S.data.groups.filter(function (g) { return g.section === sec && g.lazy && !g.hidden && kidsOK(g) && !g.locked && !adult.test(g.name); });
      gs.sort(function (a, b) { return (fresh.test(b.name) ? 1 : 0) - (fresh.test(a.name) ? 1 : 0); });   // «New releases», «2026», «Cinema» first
      return gs.slice(0, n);
    };
    var todo = pick('movie', 2).concat(pick('series', 1));
    if (!todo.length) return;
    FEED.busy = true;
    var next = function () {
      var g = todo.shift();
      if (!g || FEED.for !== S.meta.active) { FEED.busy = false; return; }
      (g.fetched ? Promise.resolve() : loadLazy(g)).then(function () {
        g.channels.forEach(function (c) { if (c.added) { FEED.by[c.key] = { c: c, g: g }; FEED.list[g.section].push({ c: c, g: g }); } });
        if (S.screen === 'home' && !S.playing) homeRefreshRows();
      }, function () { /* this category did not come: the next one */ }).then(function () { setTimeout(next, 400); });
    };
    setTimeout(next, 1500);
  }
  /** new cards in the rows without losing the place of the cursor */
  function homeRefreshRows() {
    var cur = Nav.cur, arg = cur && cur.getAttribute('data-arg'), zone = cur && cur.getAttribute('data-zone');
    var inRows = cur && $('home-rows').contains(cur);
    renderRows();
    if (!SPOT.cur) renderHero();
    if (inRows) { var back = $('home-rows').querySelector('[data-zone="' + zone + '"][data-arg="' + String(arg).replace(/"/g, '\\"') + '"]'); Nav.focus(back || $('home-rows').querySelector('[data-f]')); }
  }
  function heroGo(arg) {
    if (!arg) return;
    if (arg === 'match') { var nw = Date.now() / 1000, m = (SP.res || []).filter(function (x) { return x.st <= nw && x.en > nw; })[0]; if (m) { S.list = m.chans; playLive(m.chans[0]); } return; }
    homeCard(arg);
  }
  function hcImg(url, fb) { return url && /^https?:|^data:/i.test(url) ? '<img loading="lazy" decoding="async" src="' + esc(url) + '" alt="" onerror="this.remove()">' : fb; }
  function renderRows() {
    var box = $('home-rows'), html = [];
    if (!S.data || S.loadingData) { box.innerHTML = ''; return; }
    var row = function (title, cards) { if (!classicUi()) title = String(title).replace(/^[^0-9A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]+/, ''); if (cards.length) html.push('<div class="hrow-t">' + esc(title) + '</div><div class="hrow">' + cards.join('') + '</div>'); };
    var nw = Date.now() / 1000;
    // 🆕 4.0: new films / series first, big posters (also from the categories fetched in the background)
    ['movie', 'series'].forEach(function (sec) {
      row(sec === 'movie' ? T('🆕 New movies') : T('🆕 New series'), homeNew(sec).slice(0, 24).map(function (x) {
        var c = x.c;
        return '<div class="hc p" data-f data-zone="hr-' + sec + '" data-act="hc" data-arg="vod:' + esc(c.key) + '"><div class="hi">' + hcImg(c.logo, sec === 'movie' ? '🎬' : '📼') +
          (isNew(c) ? '<span class="nb">' + esc(T('NEW')) + '</span>' : '') + (c.rating ? '<span class="rb">★ ' + esc(String(c.rating).slice(0, 3)) + '</span>' : '') + '</div><div class="hn">' + esc(c.name) + '</div></div>';
      }));
    });
    // ⭐ favorite channels with what is on now
    row(T('⭐ Your channels'), S.data.favorites.map(function (k) { return S.by[k]; }).filter(function (e) { return e && e.g.section === 'live' && allowed(e); }).slice(0, 30).map(function (e) {
      var p = nowProg(e.c), pct = progPct(p);
      return '<div class="hc ch" data-f data-zone="hr-fav" data-act="hc" data-arg="live:' + esc(e.c.key) + '"><div class="hi">' + hcImg(e.c.logo, '📺') +
        (pct ? '<div class="hpb"><i style="width:' + pct + '%"></i></div>' : '') + '</div><div class="hn">' + esc(e.c.name) + '</div><div class="hs2">' + esc(p ? p.t : '') + '</div></div>';
    }));
    // ⚽ matches of my teams
    row(T('⚽ My teams'), (SP.res || []).filter(function (m) { return m.en > nw; }).slice(0, 12).map(function (m, i) {
      var live = m.st <= nw;
      return '<div class="hc w" data-f data-zone="hr-sp" data-act="hc" data-arg="match:' + i + '"><div class="hi">' + hcImg(m.chans[0].logo, '⚽') + (live ? '<span class="live">' + esc(T('LIVE')) + '</span>' : '') +
        '</div><div class="hn">' + esc(m.t) + '</div><div class="hs2">' + esc((live ? '🔴 ' : dayLabel(m.st) + ' ' + fmtHM(m.st) + ' · ') + m.chans[0].name) + '</div></div>';
    }));
    // 🔖 my list
    row(T('🔖 My list'), (S.data.wl || []).map(function (x) { return S.by[x.key]; }).filter(function (e) { return e && allowed(e); }).slice(0, 30).map(function (e) {
      var nn = S.data.epn && S.data.epn[e.c.key] && S.data.epn[e.c.key].nw;
      return '<div class="hc p" data-f data-zone="hr-wl" data-act="hc" data-arg="vod:' + esc(e.c.key) + '"><div class="hi">' + hcImg(e.c.logo, '🎬') + (nn ? '<span class="nb">🆕 ' + nn + '</span>' : '') +
        '</div><div class="hn">' + esc(e.c.name) + '</div></div>';
    }));
    // 📺 last watched channels
    row(T('🕘 Watched lately'), S.data.recent.map(function (k) { return S.by[k]; }).filter(function (e) { return e && e.g.section === 'live' && allowed(e) && S.data.favorites.indexOf(e.c.key) < 0; }).slice(0, 20).map(function (e) {
      var p = nowProg(e.c);
      return '<div class="hc ch" data-f data-zone="hr-rec" data-act="hc" data-arg="live:' + esc(e.c.key) + '"><div class="hi">' + hcImg(e.c.logo, '📺') + '</div><div class="hn">' + esc(e.c.name) + '</div><div class="hs2">' + esc(p ? p.t : '') + '</div></div>';
    }));
    box.innerHTML = html.join('');
  }
  function homeCard(arg) {
    if (!arg) return;
    var i = arg.indexOf(':'), kind = arg.slice(0, i), key = arg.slice(i + 1);
    if (kind === 'cw') { cwPlay(key); return; }
    if (kind === 'match') { var m = (SP.res || []).filter(function (x) { return x.en > Date.now() / 1000; })[+key]; if (!m) return;
      if (m.st <= Date.now() / 1000) { S.list = m.chans; playLive(m.chans[0]); } else sportsMenu(); return; }
    var e = S.by[key];
    if (!e && FEED.by[key]) { e = FEED.by[key]; S.by[key] = e; }          // 4.0: a film of the «New» row whose category is not in memory now
    if (!e || !allowed(e)) { toast(T('Not in this playlist any more')); return; }
    if (kind === 'live') {
      var favs = S.data.favorites.map(function (x) { return S.by[x]; }).filter(function (x) { return x && x.g.section === 'live' && allowed(x); }).map(function (x) { return x.c; });
      S.list = favs.indexOf(e.c) >= 0 ? favs : [e.c];
      playLive(e.c);
      return;
    }
    // a film / series: open its page
    openSection(e.g.section);
    S.cur = { v: 'gsearch', q: e.c.name, list: [e.c] };
    renderItems();
    setMPane('items');
    var el = $('items').querySelector('[data-act="item"][data-i="0"]');
    if (el) Nav.focus(el);
    S.wantDetail = true;
    showInfo(e.c); setMPane('detail');
    setTimeout(function () { var t = detailTarget() || $('i-fav'); if (t) Nav.focus(t); }, e.c.series_id && !e.c.url ? 900 : 50);
  }

  // ═════════════════════════ 2.0 · settings in sections ═════════════════════════
  function settingsTab(t, quiet) {
    S.setTab = t || 'gen';
    [].forEach.call($('s-settings').querySelectorAll('.srow[data-sec]'), function (r) { r.classList.toggle('tabhide', r.getAttribute('data-sec') !== S.setTab); });
    [].forEach.call($('set-tabs').children, function (b) { b.classList.toggle('on', b.getAttribute('data-arg') === S.setTab); });
    $('about').classList.toggle('hidden', S.setTab !== 'gen' && S.setTab !== 'adv');
    if (!quiet) $('s-settings').querySelector('.settings').scrollTop = 0;
  }

  // ═════════════════════════ 2.0 · first start ═════════════════════════
  var WZ = { step: 0 };
  function wizardStart() { WZ.step = 0; showScreen('welcome', false); wizardRender(); }
  function wizardRender() {
    var st = WZ.step, steps = 3, b = [];
    $('wz-dots').innerHTML = [0, 1, 2].map(function (i) { return '<i class="' + (i === st ? 'on' : '') + '"></i>'; }).join('');
    var opt = function (arg, ic, t, d, on) { return '<div class="wz-opt' + (on ? ' on' : '') + '" data-f data-zone="wz" data-act="wz" data-arg="' + arg + '"><div class="wi">' + ic + '</div><div class="wt">' + esc(t) + '</div>' + (d ? '<div class="wd">' + esc(d) + '</div>' : '') + '</div>'; };
    if (st === 0) {
      b.push('<h1 class="wz-brand"><img src="icon.png" alt=""> Thea</h1><div class="wz-tag">IPTV Player</div><div class="wz-by">' + esc(T('Made by {0}', APP_AUTHOR)) + '</div><div class="wz-s">' + esc(T('Welcome! Free – no MAC, no activation, no account. Choose your language:')) + '</div><div class="wz-grid">');
      b.push(opt('lang:el', '🇬🇷', 'Ελληνικά', '', I18N.lang() === 'el'), opt('lang:en', '🇬🇧', 'English', '', I18N.lang() === 'en'), opt('lang:de', '🇩🇪', 'Deutsch', '', I18N.lang() === 'de'));
      b.push('</div>');
    } else if (st === 1) {
      var th = settings().theme || 'dark', tx = settings().textSize || 'm';
      b.push('<h1>' + esc(T('🎨 How should it look?')) + '</h1><div class="wz-s">' + esc(T('You can change it later in ⚙ Settings → Look.')) + '</div><div class="wz-grid">');
      b.push(opt('theme:dark', '🌙', T('Dark'), T('the classic'), th === 'dark'), opt('theme:oled', '⚫', T('Black (OLED)'), T('for OLED TVs'), th === 'oled'), opt('theme:light', '☀️', T('Light'), T('for bright rooms'), th === 'light'));
      b.push('</div><div class="wz-s" style="margin:1.4rem 0 0.8rem">' + esc(T('Text size')) + '</div><div class="wz-grid">');
      b.push(opt('text:m', 'Aa', T('Normal'), '', tx === 'm'), opt('text:l', '<span style="font-size:1.3em">Aa</span>', T('Large'), '', tx === 'l'), opt('text:xl', '<span style="font-size:1.6em">Aa</span>', T('Very large'), T('for grandma and grandpa'), tx === 'xl'));
      b.push('</div>');
    } else {
      b.push('<h1>' + esc(T('📋 Add your playlist')) + '</h1><div class="wz-s">' + esc(T('The playlist (M3U or Xtream) comes from your IPTV provider. The easiest: send it from the phone.')) + '</div><div class="wz-grid">');
      b.push(opt('add:phone', '📱', T('From the phone'), T('scan a QR code – any network'), true), opt('add:remote', '⌨️', T('With the remote'), T('type the link or Xtream login'), false), opt('add:code', '📥', T('With a code'), T('somebody sent it to you'), false));
      b.push('</div>');
    }
    b.push('<div class="wz-nav">' + (st > 0 ? '<div class="btn" data-f data-zone="wzn" data-act="wz" data-arg="back">' + esc(T('← Back')) + '</div>' : '') +
      (st < steps - 1 ? '<div class="btn primary" data-f data-zone="wzn" data-act="wz" data-arg="next">' + esc(T('Next →')) + '</div>' : '<div class="btn" data-f data-zone="wzn" data-act="wz" data-arg="done">' + esc(T('Later')) + '</div>') + '</div>');
    $('wz-body').innerHTML = b.join('');
    Nav.reset($('wz-body').querySelector('.wz-opt.on') || $('wz-body').querySelector('[data-f]'));
  }
  function wizard(arg) {
    var a = String(arg || ''), v = a.split(':')[1];
    if (a === 'next') { WZ.step++; wizardRender(); return; }
    if (a === 'back') { WZ.step = Math.max(0, WZ.step - 1); wizardRender(); return; }
    if (a.indexOf('lang:') === 0) { settings().lang = v; I18N.set(v); I18N.apply(document); saveMeta(); WZ.step = 1; wizardRender(); return; }
    if (a.indexOf('theme:') === 0) { settings().theme = v; saveMeta(); applyLook(); wizardRender(); return; }
    if (a.indexOf('text:') === 0) { settings().textSize = v; saveMeta(); applyLook(); wizardRender(); return; }
    settings().onboarded = 1; saveMeta();
    if (a === 'add:remote') { act('pl-add', document.createElement('div')); return; }
    if (a === 'add:code') { showScreen('playlists'); act('rx-code', document.createElement('div')); return; }
    showScreen('playlists');                    // 📱 phone (QR) – and «Later»
  }

  // ═════════════════════════ 🎞 smooth picture · 🔊 Dolby (settings) ═════════════════════════
  function afrMenu() {
    modal({ title: T('🎞 Smooth picture (frame rate)'), text: T('The TV switches to the refresh rate of the video – football (25/50 fps) at 50 Hz, films at 24 Hz – so the picture does not stutter. When the channel starts the screen may go black for 1–2 seconds. On Fire TV also turn on: Settings → Display & Sounds → Display → Match original frame rate.'),
      list: [{ label: T('On'), value: 'on' }, { label: T('Off'), value: 'off' }] })
      .then(function (v) { if (!v) return; settings().afr2 = v; saveMeta(); renderSettings(); });
  }
  function passMenu() {
    modal({ title: T('🔊 Dolby to the soundbar (passthrough)'), text: T('The Dolby sound (AC3 / E-AC3) goes untouched to the TV / soundbar / receiver – real 5.1. «Auto» does it only when the TV says it can. If you hear no sound with a channel, choose «Off».'),
      list: [{ label: T('Auto'), value: 'auto' }, { label: T('On'), value: 'on' }, { label: T('Off'), value: 'off' }] })
      .then(function (v) { if (!v) return; settings().pass2 = v; saveMeta(); renderSettings(); });
  }

  // ═════════════════════════ 🏠 rows on the TV home screen (favorites + continue watching) ═════════════════════════
  var homeT = 0;
  function homeRowsSoon() {
    if (!(window.AndroidApp && AndroidApp.homeRows)) return;
    clearTimeout(homeT);
    homeT = setTimeout(homeRowsPush, 4000);
  }
  function homeRowsPush() {
    if (!S.data || S.loadingData || settings().homeRows === 'off') {
      if (settings().homeRows === 'off') try { AndroidApp.homeRows(JSON.stringify({ fav: [], cw: [] })); } catch (e) { /* */ }
      return;
    }
    var fav = [], now = Date.now() / 1000;
    S.data.favorites.forEach(function (k) {
      var e = S.by[k];
      if (!e || e.g.section !== 'live' || !allowed(e) || fav.length >= 25) return;
      var g = GUIDE[gk(e.c)], cur = '';
      (g && g.l || xmltvList(e.c) || []).some(function (p) { if (p.st <= now && p.en > now) { cur = p.t; return true; } return false; });
      fav.push({ key: e.c.key, name: e.c.name, logo: /^https?:/i.test(e.c.logo || '') ? e.c.logo : '', now: cur });
    });
    var cw = cwList().filter(function (x) { var e = S.by[x.key]; return !e || allowed(e); }).slice(0, 12).map(function (x) {
      return { key: 'cw:' + x.pk, name: x.name, sub: x.ep ? 'S' + x.ep.season + ' · ' + x.ep.label : '', img: /^https?:/i.test(x.img || '') ? x.img : '',
        pos: x.pos || 0, dur: x.dur || 0, series: !!x.ep, t: x.t || 0 };
    });
    try { AndroidApp.homeRows(JSON.stringify({ fav: fav, cw: cw, rowName: '⭐ ' + T('Favorites') + ' · Thea' })); } catch (e) { /* */ }
  }
  /** a card on the TV home screen was chosen */
  function openFromHome(k) {
    if (!k) return;
    (S.dataP || Promise.resolve()).then(function () {
      dlog('opened from the TV home screen: ' + k);
      if (k.indexOf('cw:') === 0) { cwPlay(k.slice(3)); return; }
      var e = S.by[k];
      if (!e || !allowed(e)) { toast(T('Not in this playlist any more')); return; }
      if (e.g.section === 'live') {
        var favs = S.data.favorites.map(function (x) { return S.by[x]; }).filter(function (x) { return x && x.g.section === 'live' && allowed(x); }).map(function (x) { return x.c; });
        S.list = favs.indexOf(e.c) >= 0 ? favs : [e.c];
        playLive(e.c);
      } else { S.seasons = []; S.season = 0; playVod(e.c, null, 'resume'); }
    });
  }

  // ═════════════════════════ 📅 XMLTV guide for M3U lists (url-tvg in the list, or a link you give) ═════════════════════════
  var XMLTV = { data: null, busy: false, info: null, plId: null, cache: {}, idx: {} }, XNET = {}, xSeq = 0;
  function xmltvUrlOf(it) { return it ? (it.epgUrl || (it.source && it.source.type === 'm3u' ? it.tvg || '' : '')) : ''; }
  var XQW = { hd: 1, fhd: 1, uhd: 1, sd: 1, '4k': 1, hevc: 1, h265: 1, raw: 1, backup: 1, hq: 1, lq: 1 };
  /** the same in XmltvLoader.java / run_pc.py: 'GR: ERT 1 HD' → 'ert1' */
  function epgNorm(n) {
    var t = String(n || '').replace(/^[A-Za-z]{2,3}\s*[:|]\s*/, '').toLowerCase().replace(/ς/g, 'σ');
    return t.split(/[^0-9a-zA-ZÀ-ɏͰ-ϿЀ-ӿ]+/).filter(function (w) { return w && !XQW[w]; }).join('');
  }
  function xmltvWanted() {
    var ids = {}, names = {};
    (S.data ? S.data.groups : []).forEach(function (g) {
      if (g.section !== 'live') return;
      g.channels.forEach(function (c) { if (c.tvg_id) ids[c.tvg_id] = 1; var k = epgNorm(c.tvg_name || c.name); if (k) names[k] = 1; k = epgNorm(c.name); if (k) names[k] = 1; });
    });
    return { ids: Object.keys(ids), names: Object.keys(names) };
  }
  /** programmes of a channel, oldest first, or null when the guide does not know it */
  function xmltvList(c) {
    var d = XMLTV.data;
    if (!d || !c) return null;
    if (XMLTV.cache.hasOwnProperty(c.key)) return XMLTV.cache[c.key];
    var id = c.tvg_id && d.ch[c.tvg_id] ? c.tvg_id : (d.map[epgNorm(c.tvg_name || c.name)] || d.map[epgNorm(c.name)]);
    var raw = id && d.ch[id], l = null;
    var sh = epgShiftOf();
    if (raw) l = raw.map(function (a) { return { st: a[0] + sh, en: a[1] + sh, t: a[2], d: a[3] || '', start: '', arch: false }; }).sort(function (a, b) { return a.st - b.st; });
    XMLTV.cache[c.key] = l;
    return l;
  }
  function xmltvSet(d, it) {
    XMLTV.data = d; XMLTV.cache = {};
    var n = 0; Object.keys(d.ch).forEach(function (k) { n += d.ch[k].length; });
    XMLTV.info = { url: cleanLog(d.url), channels: Object.keys(d.ch).length, programmes: n, inFile: d.chans, at: new Date(d.at).toTimeString().slice(0, 5) };
    Object.keys(GUIDE).forEach(function (k) { if (String(k).indexOf('x:') === 0) delete GUIDE[k]; });
    if (S.screen === 'browse' && S.section === 'live' && it === activeItem()) renderItems();
    if (S.screen === 'settings') renderSettings();
  }
  function xmltvInit() {
    var it = activeItem(), url = xmltvUrlOf(it);
    if (!it || XMLTV.plId !== it.id) { XMLTV.data = null; XMLTV.cache = {}; XMLTV.info = null; }
    XMLTV.plId = it && it.id;
    if (!url || !S.data) return;
    Core.store.get('epg_' + it.id).then(function (d) {
      if (it !== activeItem()) return;
      var maxEnd = 0;
      if (d && d.url === url) {
        Object.keys(d.ch).forEach(function (k) { var l = d.ch[k]; if (l.length) maxEnd = Math.max(maxEnd, l[l.length - 1][1]); });
        xmltvSet(d, it);
      }
      if (!d || d.url !== url || Date.now() - d.at > 12 * 3600 * 1000 || maxEnd < Date.now() / 1000 + 12 * 3600) xmltvFetch(it, url);
    });
  }
  function xmltvFetch(it, url) {
    if (XMLTV.busy) return;
    XMLTV.busy = true;
    var w = xmltvWanted(), from = Math.floor(Date.now() / 1000) - 3 * 3600, to = from + 4 * 86400, t0 = Date.now();
    dlog('XMLTV: download ' + cleanLog(url) + ' for ' + w.ids.length + ' ids / ' + w.names.length + ' names');
    var p;
    if (window.AndroidApp && AndroidApp.xmltv) {
      p = new Promise(function (res, rej) {
        var id = 'x' + (++xSeq);
        XNET[id] = function (code, text) { if (code === 200) { try { res(JSON.parse(text)); } catch (e) { rej(e); } } else rej(new Error(text || 'error')); };
        try { AndroidApp.xmltv(id, url, JSON.stringify(w.ids), JSON.stringify(w.names), from, to); } catch (e) { delete XNET[id]; rej(e); }
      });
    } else p = xmltvJs(url, w, from, to);
    p.then(function (r) {
      XMLTV.busy = false;
      var d = { url: url, at: Date.now(), ch: r.ch || {}, map: r.map || {}, chans: r.chans || 0 };
      dlog('XMLTV: ' + Object.keys(d.ch).length + ' of ' + d.chans + ' channels, ' + (r.n || 0) + ' programmes in ' + (Date.now() - t0) + ' ms');
      Core.store.set('epg_' + it.id, d);
      if (it === activeItem()) xmltvSet(d, it);
    }, function (e) {
      XMLTV.busy = false;
      XMLTV.info = { url: cleanLog(url), err: String(e && e.message || e).slice(0, 80) };
      dlog('XMLTV FAILED: ' + (e && e.stack || e));
      if (S.screen === 'settings') renderSettings();
    });
  }
  // Samsung / LG / browser: read the (maybe gzipped) file piece by piece here
  function xmlUnesc(t) {
    return String(t || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&#(\d+);/g, function (m, n) { return String.fromCharCode(+n); })
      .replace(/&#x([0-9a-f]+);/gi, function (m, n) { return String.fromCharCode(parseInt(n, 16)); })
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  }
  function xmltvTime(v) {
    var m = /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)\s*([+-])?(\d\d)?(\d\d)?/.exec(v || '');
    if (!m) return 0;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000;
    if (m[7]) t -= (m[7] === '+' ? 1 : -1) * ((+m[8]) * 3600 + (+m[9] || 0) * 60);
    return t;
  }
  function xmltvParser(w, from, to) {
    var ids = {}, names = {}, keep = {}, out = {}, map = {}, n = 0, chans = 0, buf = '';
    w.ids.forEach(function (x) { ids[x] = 1; }); w.names.forEach(function (x) { names[x] = 1; });
    var re = /<(channel|programme)\b([^>]*?)(\/>|>([\s\S]*?)<\/\1>)/g;
    var attr = function (a, k) { var m = new RegExp('\\b' + k + '="([^"]*)"').exec(a); return m ? xmlUnesc(m[1]) : ''; };
    var take = function (final) {
      re.lastIndex = 0;
      var m, last = 0;
      while ((m = re.exec(buf))) {
        last = re.lastIndex;
        if (m[1] === 'channel') {
          chans++;
          var id = attr(m[2], 'id'), body = m[4] || '', dm, dre = /<display-name[^>]*>([\s\S]*?)<\/display-name>/g;
          if (ids[id]) keep[id] = 1;
          while ((dm = dre.exec(body))) { var k = epgNorm(xmlUnesc(dm[1])); if (k && names[k]) { keep[id] = 1; if (!map[k]) map[k] = id; } }
        } else {
          var ch = attr(m[2], 'channel');
          if (!(keep[ch] || ids[ch]) || n >= 150000) continue;
          var st = xmltvTime(attr(m[2], 'start')), en = xmltvTime(attr(m[2], 'stop'));
          if (en <= from || st >= to) continue;
          var b = m[4] || '', tm = /<title[^>]*>([\s\S]*?)<\/title>/.exec(b), ds = /<desc[^>]*>([\s\S]*?)<\/desc>/.exec(b);
          (out[ch] || (out[ch] = [])).push([st, en, tm ? xmlUnesc(tm[1]).trim() : '', ds ? xmlUnesc(ds[1]).trim().slice(0, 200) : '']);
          n++;
        }
      }
      buf = buf.slice(last);
      if (!final && buf.length > 4000000) buf = buf.slice(-1000000);       // something broken – do not eat the memory
    };
    return {
      feed: function (t) { buf += t; if (buf.length > 200000) take(false); },
      end: function () { take(true); return { ch: out, map: map, n: n, chans: chans }; }
    };
  }
  function xmltvJs(url, w, from, to) {
    var px = xmltvParser(w, from, to);
    var gz = /\.gz(\?|$)/i.test(url);
    if (window.fetch && window.ReadableStream && window.TextDecoder) {
      return fetch(url).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var body = r.body;
        var ct = (r.headers.get('content-type') || '').toLowerCase();
        if ((gz || /gzip/.test(ct)) && typeof DecompressionStream === 'function' && !/gzip/i.test(r.headers.get('content-encoding') || '')) body = body.pipeThrough(new DecompressionStream('gzip'));
        else if (gz) throw new Error('this TV cannot unpack .gz guides');
        var rd = body.getReader(), dec = new TextDecoder('utf-8');
        var pump = function () {
          return rd.read().then(function (x) {
            if (x.done) { px.feed(dec.decode()); return px.end(); }
            px.feed(dec.decode(x.value, { stream: true }));
            return new Promise(function (ok) { setTimeout(ok, 0); }).then(pump);       // let the screen breathe
          });
        };
        return pump();
      });
    }
    return netText('GET', url, null, 120000).then(function (t) { px.feed(t); return px.end(); });
  }
  function xmltvMenu() {
    var it = activeItem();
    if (!it) return;
    var cur = it.epgUrl || '', auto = it.source.type === 'm3u' ? (it.tvg || '') : '';
    askText(T('📅 TV guide link (XMLTV, .xml or .xml.gz) – empty = the one in the playlist'), cur || '').then(function (v) {
      if (v == null) return;
      v = v.trim();
      if (v && !/^https?:\/\//i.test(v)) { toast(T('Enter a link starting with http:// or https://')); return; }
      it.epgUrl = v; saveMeta();
      XMLTV.data = null; XMLTV.cache = {}; XMLTV.info = null;
      Core.store.del && Core.store.del('epg_' + it.id);
      var u = xmltvUrlOf(it);
      if (u) { toast(T('📅 Downloading the TV guide…')); xmltvFetch(it, u); }
      else toast(auto ? T('📅 Using the guide of the playlist') : T('📅 No TV guide for this list'));
      renderSettings();
    });
  }

  // ═════════════════════════ ⚡ fresh playlist in the background (once a day, without the "Loading" window) ═════════════════════════
  var BG = { busy: false, pending: null, t: 0 };
  function bgRefresh() {
    var it = activeItem();
    if (!it || !S.data || BG.busy || BG.pending || S.loadingData) return;
    var last = it.updatedAt || Date.parse(String(it.updated || '').replace(' ', 'T')) || 0;
    if (Date.now() - last < 24 * 3600 * 1000) return;
    if (S.full || S.nativeOn || S.screen === 'manage' || S.edit) return;         // next try in 30 minutes
    BG.busy = true;
    var t0 = Date.now(), data = S.data;
    dlog('background refresh: start');
    Core.loadSource(it.source, function () { /* quiet */ }).then(function (res) {
      BG.busy = false;
      dlog('background refresh: ' + res.groups.length + ' categories in ' + (Date.now() - t0) + ' ms');
      if (S.data !== data || !res.groups.length) return;
      BG.pending = { res: res, item: it };
      bgApply();
    }, function (e) {
      BG.busy = false;
      it.updatedAt = Date.now() - 23 * 3600 * 1000;                                // try again in about an hour
      dlog('background refresh failed: ' + (e && e.message || e));
    });
  }
  /** the new list replaces the old one only on the home screen – nothing moves under your fingers */
  function bgApply() {
    clearTimeout(BG.t);
    var p = BG.pending;
    if (!p) return;
    if (p.item !== activeItem()) { BG.pending = null; return; }
    if (S.full || S.nativeOn || S.screen !== 'home' || modalOpen() || S.loadingData) { BG.t = setTimeout(bgApply, 15000); return; }
    BG.pending = null;
    var it = p.item, r = Core.mergeLibrary(S.data.groups, p.res.groups);
    S.data.groups = applyRemoved(r.groups);
    S.data.groups.forEach(function (g) { if (g.lazy && !g.channels.length) { g.fetched = false; g.loading = null; } });
    lazyLoaded = [];
    if (p.res.acc) it.acc = p.res.acc;
    if (p.res.account) it.info = p.res.msg;
    if (p.res.tvg != null && it.source.type === 'm3u') it.tvg = p.res.tvg;
    it.updated = now(); it.updatedAt = Date.now();
    rebuild(); saveAll(true); saveMeta();
    renderHome();
    dlog('background refresh: applied, new ' + r.added);
    setTimeout(xmltvInit, 2000);
    var dtx = histAdd(it, r.diff);
    if (dtx) toast(T('✔ Playlist updated · {0}', dtx));
  }
  // ═════════ 📜 4.3 · history of the playlist: what came and what went at each refresh ═════════
  // ═════════ 🔌 4.3 · connection limit: is the account already playing somewhere else? ═════════
  var CONN = { at: 0, acc: null, endAt: 0, ownAt: 0, okUntil: 0 };
  // 4.5.1 · the provider also counts THIS device (the live preview, the player, a channel closed a moment ago) – those are
  // ours, not another device's. Before, the preview alone made the warning come up on every channel.
  function connGuard() {
    var src = source(), now = Date.now();
    if (!src || settings().connCheck === 'off' || (src.type !== 'xtream' && !(src.location && /get\.php\?/i.test(src.location)))) return Promise.resolve(true);
    if (now - CONN.endAt < 90000 || now < (CONN.okUntil || 0)) return Promise.resolve(true);   // our own last connection / «play anyway» a moment ago
    var ours = (S.pv || S.nativeOn || (S.full && S.playing) || now - (CONN.ownAt || 0) < 90000) ? 1 : 0;
    var ask = now - CONN.at < 20000 && CONN.acc ? Promise.resolve(CONN.acc) : Core.xtAccount(src, 1800).then(function (a) { CONN.at = Date.now(); CONN.acc = a; return a; });
    return ask.then(function (a) {
      var max = parseInt(a.max, 10) || 0, act = parseInt(a.active, 10);
      if (!max || isNaN(act) || act - ours < max) return true;
      dlog('connections ' + act + '/' + max + ' (ours ' + ours + ') – asking');
      return modal({ title: T('⚠ The account is already playing'), text: T('Your provider allows {0} connection(s) and {1} are in use right now – probably on another device. The channel may not open until it stops there.', max, act - ours),
        buttons: [{ label: T('▶ Play anyway'), value: 'go', primary: true }, { label: T('Cancel'), value: '' }, { label: T('🔕 Do not check again'), value: 'off' }] })
        .then(function (v) {
          CONN.at = 0;
          if (v === 'off') { settings().connCheck = 'off'; saveMeta(); toast(T('🔌 Connection check off – turn it on again in ⚙ Settings → Player')); return true; }
          if (v === 'go') { CONN.okUntil = Date.now() + 30 * 60000; return true; }
          return false;
        });
    }, function () { return true; });                                        // slow / no answer: play as always
  }
  function histText(d) {
    if (!d) return '';
    var out = [], lab = { live: T('channels'), movie: T('movies'), series: T('series') };
    ['live', 'movie', 'series'].forEach(function (k) {
      if (d.add[k]) out.push('+' + d.add[k] + ' ' + lab[k]);
      if (d.del[k]) out.push('−' + d.del[k] + ' ' + lab[k]);
      if (d.catAdd[k]) out.push('+' + d.catAdd[k] + ' ' + T('categories ({0})', lab[k]));
      if (d.catDel[k]) out.push('−' + d.catDel[k] + ' ' + T('categories ({0})', lab[k]));
    });
    return out.join(', ');
  }
  function histAdd(it, d) {
    var t = histText(d);
    if (!it || !t) return t;
    var h = it.hist || (it.hist = []);
    h.unshift({ t: Date.now(), d: { add: d.add, del: d.del, catAdd: d.catAdd, catDel: d.catDel }, an: d.addNames.slice(0, 8), dn: d.delNames.slice(0, 8) });
    if (h.length > 30) h.length = 30;
    saveMeta();
    dlog('playlist changes: ' + t);
    return t;
  }
  function histShow(it) {
    var h = (it && it.hist) || [];
    var rows = h.map(function (e) {
      var d = new Date(e.t), when = d.toLocaleDateString(I18N.lang() === 'el' ? 'el-GR' : I18N.lang() === 'de' ? 'de-DE' : 'en-GB') + ' ' + fmtHM(e.t / 1000);
      return '<div class="hist-r"><b>' + esc(when) + '</b> · ' + esc(histText(e.d)) +
        (e.an && e.an.length ? '<div class="hist-n">➕ ' + esc(e.an.join(' · ')) + '</div>' : '') +
        (e.dn && e.dn.length ? '<div class="hist-n">➖ ' + esc(e.dn.join(' · ')) + '</div>' : '') + '</div>';
    }).join('');
    modal({ title: T('📜 Changes of «{0}»', it.name), html: rows || '<p>' + esc(T('No changes recorded yet – they appear after the next refresh.')) + '</p>', wide: true });
  }

  // ═════════════════════════ 🧾 send the log (for help) ═════════════════════════
  var LOG_PAGE = 'https://alextsapi.github.io/Free-IPTV/log.html';
  function platformName() {
    if (window.AndroidApp && AndroidApp.pc) return 'PC (Windows app)';
    if (window.AndroidApp) return 'Android';
    if (window.tizen) return 'Samsung Tizen';
    if (window.webOS || /Web0S|webOS/i.test(navigator.userAgent)) return 'LG webOS';
    return 'Browser';
  }
  /** passwords / usernames never leave the device */
  function cleanLog(t) {
    var secrets = [];
    (S.meta && S.meta.items || []).forEach(function (i) {
      var s = i.source || {};
      if (s.user) secrets.push(String(s.user)); if (s.pass) secrets.push(String(s.pass));
      var m = /[?&](?:username|user)=([^&]+).*?[?&](?:password|pass)=([^&]+)/i.exec(s.location || '');
      if (m) { secrets.push(decodeURIComponent(m[1])); secrets.push(decodeURIComponent(m[2])); }
    });
    t = String(t);
    secrets.filter(function (x) { return x && x.length >= 3; }).sort(function (a, b) { return b.length - a.length; }).forEach(function (x) {
      t = t.split(x).join('***');
      var e = encodeURIComponent(x); if (e !== x) t = t.split(e).join('***');
    });
    return t.replace(/((?:username|password|user|pass|token)=)[^&\s"']+/gi, '$1***')
      .replace(/\/(live|movie|series|timeshift)\/[^\/\s]+\/[^\/\s]+\//gi, '/$1/***/***/');
  }
  function buildLog() {
    var L = [], add = function (k, v) { try { L.push(k + ': ' + (typeof v === 'function' ? v() : v)); } catch (e) { L.push(k + ': ?'); } };
    L.push('===== Thea v' + APP_VERSION + ' – log =====');
    add('Time', new Date().toString());
    add('Platform', platformName());
    add('Device', function () { return window.AndroidApp && AndroidApp.deviceInfo ? AndroidApp.deviceInfo() : '-'; });
    add('Browser', navigator.userAgent);
    add('Screen', window.innerWidth + 'x' + window.innerHeight + ' @' + (window.devicePixelRatio || 1));
    add('Language', I18N.lang() + ' / ' + navigator.language);
    add('Online', navigator.onLine);
    L.push('');
    L.push('--- playlists ---');
    (S.meta && S.meta.items || []).forEach(function (i) {
      L.push((i.id === S.meta.active ? '▶ ' : '  ') + (i.name || '') + ' · ' + Core.describeSource(i.source));
    });
    if (S.data) {
      ['live', 'movie', 'series'].forEach(function (sec) {
        var gs = S.data.groups.filter(function (g) { return g.section === sec; }), n = 0, lz = 0;
        gs.forEach(function (g) { n += g.channels.length; if (g.lazy && !g.fetched) lz++; });
        L.push(sec + ': ' + gs.length + ' categories, ' + n + ' items' + (lz ? ', ' + lz + ' not loaded yet' : ''));
      });
      add('Favorites / recent / my list', S.data.favorites.length + ' / ' + S.data.recent.length + ' / ' + (S.data.wl || []).length);
    }
    add('Account', function () { var a = activeItem(); return JSON.stringify(a && a.acc || null); });
    L.push('');
    L.push('--- settings ---');
    add('Settings', function () {
      var o = {}, st = settings();
      Object.keys(st).forEach(function (k) {
        if (/rxCode|rxSince|pin|sportsSeen/i.test(k)) return;
        o[k] = k === 'reminders' ? (st[k] || []).length + ' reminders' : st[k];
      });
      return JSON.stringify(o);
    });
    L.push('');
    L.push('--- state ---');
    add('Screen', S.screen + ' · section ' + S.section + ' · player ' + (S.nativeOn ? 'native' : S.full ? 'web' : 'off'));
    add('Teams search', function () { return JSON.stringify({ teams: teams(), busy: SP.busy, channels: SP.total, done: SP.done, programmes: SP.progs, noGuide: SP.noEpg, found: (SP.res || []).length, err: SP.err, at: SP.t ? new Date(SP.t).toTimeString().slice(0, 8) : '' }); });
    add('Episodes check', function () { return JSON.stringify({ busy: EPC.busy, following: followed().length }); });
    add('Cast', function () { return JSON.stringify({ avail: CAST.avail, devices: CAST.devices.length, state: CAST.state, ps: CAST.ps, err: CAST.err, via: CAST.via }); });
    add('Guide (XMLTV)', function () { return JSON.stringify(XMLTV.info || null); });
    L.push('');
    L.push('--- app log (newest last) ---');
    L.push.apply(L, LOGB);
    var nat = '';
    try { nat = window.AndroidApp && AndroidApp.nativeLog ? AndroidApp.nativeLog() : ''; } catch (e) { nat = ''; }
    if (nat) { L.push(''); L.push('--- system log ---'); L.push(nat); }
    return cleanLog(L.join('\n'));
  }
  /** code given = somebody asked for it from far away (phone page with the TV code) */
  function sendLog(code, remote) {
    if (!cryptoOK()) return Promise.reject(new Error('crypto'));
    code = code || newCode();
    var text = buildLog();
    return codeParts(code, 'log').then(function (p) {
      return lockData(p.key, { type: 'log', text: text, v: APP_VERSION, at: Date.now() }).then(function (t) { return relayPost(p.topic, t); });
    }).then(function () {
      dlog('log sent' + (remote ? ' (asked from far away)' : ''));
      if (remote) toast(T('🧾 The log was sent'));
      return code;
    });
  }
  function logMenu() {
    modal({ title: T('🧾 Send the log (for help)'),
      text: T('The log has the technical details and the last errors of this device – without your passwords. It is sent encrypted; only who has the code can read it.'),
      list: [{ label: T('📤 Send – I get a code'), value: 'send' }, { label: T('📄 Show it here'), value: 'show' }, { label: T('Close'), value: '' }] })
      .then(function (v) {
        if (v === 'show') {
          modal({ title: T('🧾 Log'), html: '<pre class="logpre">' + esc(buildLog()) + '</pre>' });
          return;
        }
        if (v !== 'send') return;
        if (!cryptoOK()) { modal({ title: T('🧾 Send the log (for help)'), text: T('This device cannot encrypt – update the system web view, or use the same Wi-Fi.') }); return; }
        toast(T('📤 Sending…'));
        sendLog().then(function (code) {
          var link = LOG_PAGE + '#c=' + code.replace('-', ''), svg = '';
          try { var qr = qrcode(0, 'M'); qr.addData(link); qr.make(); svg = qr.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); } catch (e) { svg = ''; }
          modal({ title: T('🧾 Log sent'), html: '<div class="xcode">' + esc(code) + '</div>' + (svg ? '<div class="qrbox small">' + svg + '</div>' : '') +
            esc(T('On the phone: scan the QR, or open {0} and type the code. Then copy the text and send it. It works for 12 hours.', LOG_PAGE.replace('https://', ''))) });
        }, function (e) { modal({ title: T('📤 Not sent'), text: T('Could not reach the relay ({0}). Is there internet?', e && e.message || e) }); });
      });
  }

  // ═════════════════════════ 🎞 trailers (from the Xtream info – no key, no account) ═════════════════════════
  function trailerId(v) {
    v = String(v || '').trim();
    if (/^[\w-]{11}$/.test(v)) return v;
    var m = /(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/.exec(v);
    return m ? m[1] : '';
  }
  function playTrailer(id) {
    if (!id) return;
    var url = 'https://www.youtube.com/watch?v=' + id;
    stopPreview();
    var ok = false;
    try { if (window.AndroidApp && AndroidApp.openUrl) ok = AndroidApp.openUrl(url) !== false; } catch (e) { ok = false; }
    if (ok) return;
    // TVs without an app to open it: play it here
    var box = $('trailer');
    box.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0" allow="autoplay; encrypted-media; fullscreen"></iframe>' +
      '<div class="tr-x" data-act="trailer-close">✕ ' + esc(T('Close')) + '</div>';
    box.classList.remove('hidden');
    S.trailerOn = true;
  }
  function closeTrailer() {
    var box = $('trailer');
    box.innerHTML = ''; box.classList.add('hidden');
    S.trailerOn = false;
  }

  // ═════════════════════════ 🔖 my list ("want to watch") + 🆕 new episodes ═════════════════════════
  function wlFind(key) { var l = (S.data && S.data.wl) || []; for (var i = 0; i < l.length; i++) if (l[i].key === key) return i; return -1; }
  function updateWlBtn() { var c = S.selected; $('i-wl').textContent = c && wlFind(c.key) >= 0 ? T('✓ In my list') : T('🔖 Want to watch'); }
  function wlToggle(c) {
    if (!c || !S.data) return;
    if (!S.data.wl) S.data.wl = [];
    var i = wlFind(c.key);
    if (i >= 0) { S.data.wl.splice(i, 1); toast(T('Removed from my list')); }
    else {
      var series = !!(c.series_id && !c.url);
      S.data.wl.unshift({ key: c.key, name: c.name, img: c.logo || '', series_id: series ? c.series_id : null, t: Date.now() });
      rememberVod(c);
      if (series && S.selected === c && S.seasons && S.seasons.length) epBaseline(c.key, S.seasons);
      toast(series ? T('🔖 Added to my list – I will tell you when a new episode comes out') : T('🔖 Added to my list'));
    }
    saveData(); updateWlBtn(); renderMyListBtn();
  }
  function wlNewCount(sec) {
    var n = 0, ep = (S.data && S.data.epn) || {};
    followed().forEach(function (f) { var e = S.by[f.key]; if ((!sec || !e || e.g.section === sec) && ep[f.key] && ep[f.key].nw) n += ep[f.key].nw; });
    return n;
  }
  function renderMyListBtn() {
    var b = $('home-mylist'); if (!b) return;
    var n = wlNewCount(null), cnt = (S.data && S.data.wl) ? S.data.wl.length : 0;
    b.textContent = T('🔖 My list') + (cnt ? ' (' + cnt + ')' : '') + (n ? '  🆕 ' + n : '');
  }
  function wlMenu() {
    if (!S.data) return;
    var l = (S.data.wl || []).map(function (x) { return S.by[x.key]; }).filter(function (e) { return e && allowed(e); });
    var mv = l.filter(function (e) { return e.g.section === 'movie'; }).length, sr = l.filter(function (e) { return e.g.section === 'series'; }).length;
    if (!mv && !sr) { modal({ title: T('🔖 My list'), text: T('Empty. In a film or series press «🔖 Want to watch» – it waits for you here. For series you also get a message when a new episode comes out.') }); return; }
    var go = function (sec) { openWl(sec); var f = $('items').querySelector('[data-f]'); if (f) Nav.focus(f); };
    if (!mv || !sr) { go(mv ? 'movie' : 'series'); return; }
    var nn = wlNewCount('series');
    modal({ title: T('🔖 My list'), list: [{ label: T('🎬 Movies ({0})', mv), value: 'movie' }, { label: T('📺 Series ({0})', sr) + (nn ? '  🆕 ' + nn : ''), value: 'series' }] })
      .then(function (v) { if (v) go(v); });
  }
  function openWl(sec) {
    openSection(sec);
    clearTimeout(catT);                                  // the category under the cursor must not replace my list
    for (var i = 0; i < S.catList.length; i++) if (S.catList[i].v === 'wl') { selectCat(i); var ce = $('cats').children[i]; if (ce) Nav.focus(ce); clearTimeout(catT); break; }
    setMPane('items');
  }
  // the series you follow: in my list + the ones you are watching (continue watching)
  function followed() {
    var out = [], seen = {};
    if (!S.data) return out;
    (S.data.wl || []).concat(S.data.cw || []).forEach(function (x) {
      if (x.series_id && !seen[x.key]) { seen[x.key] = 1; out.push({ key: x.key, name: x.name, series_id: x.series_id }); }
    });
    return out.slice(0, 40);
  }
  function epStats(seasons) {
    var n = 0, last = null;
    (seasons || []).forEach(function (s) { s.episodes.forEach(function (e) { n++; if (!last || (e.added || 0) >= (last.e.added || 0)) last = { e: e, s: s.season }; }); });
    return { n: n, label: last ? 'S' + last.s + ' · ' + last.e.label : '' };
  }
  function epBaseline(key, seasons) {
    if (!S.data) return;
    if (!S.data.epn) S.data.epn = {};
    var st = epStats(seasons), b = S.data.epn[key];
    if (!st.n) return;
    if (!b) S.data.epn[key] = { n: st.n, nw: 0, t: Date.now() };
    else if (st.n > b.n) { b.n = st.n; b.t = Date.now(); }   // you are looking at them right now
    else return;
    saveData();
  }
  function epSeen(key) {
    var b = S.data && S.data.epn && S.data.epn[key];
    if (b && b.nw) { b.nw = 0; saveData(); renderMyListBtn(); }
  }
  var EPC = { busy: false, news: [] };
  function epCheck() {
    var src = source();
    if (EPC.busy || !src || src.type !== 'xtream' || !S.data) return;
    if (!S.data.epn) S.data.epn = {};
    var list = followed().filter(function (f) { var b = S.data.epn[f.key]; return !b || Date.now() - (b.c || 0) > 6 * 3600 * 1000; });
    if (!list.length) return;
    EPC.busy = true;
    var data = S.data, i = 0;
    var next = function () {
      if (S.data !== data || i >= list.length) { EPC.busy = false; saveData(); renderMyListBtn(); epTell(); return; }
      var f = list[i++];
      Core.xtSeriesInfo(src, f.series_id).then(function (r) {
        var st = epStats(r.seasons), b = data.epn[f.key];
        if (!st.n) return;
        if (!b) { data.epn[f.key] = { n: st.n, nw: 0, c: Date.now() }; return; }
        b.c = Date.now();
        if (st.n > b.n) { b.nw = (b.nw || 0) + (st.n - b.n); b.n = st.n; EPC.news.push({ key: f.key, name: f.name, label: st.label, n: b.nw }); }
      }, function () { /* try again next time */ }).then(function () { setTimeout(next, 1500); });
    };
    next();
  }
  var epT = 0;
  function epTell() {
    clearTimeout(epT);
    if (!EPC.news.length) return;
    var saver = $('saver') && !$('saver').classList.contains('hidden');
    if (modalOpen() || S.full || S.nativeOn || saver || S.screen === 'manage' || Date.now() - (S.lastKeyAt || 0) < 4000) { epT = setTimeout(epTell, 10000); return; }
    var l = EPC.news.splice(0);
    try { if (window.AndroidApp && AndroidApp.notify) AndroidApp.notify(T('🆕 New episode: {0}', l[0].name)); } catch (e) { /* */ }
    modal({ title: T('🆕 New episodes'), text: T('New in the series you follow:'),
      list: l.map(function (x) { return { label: '📺 ' + x.name + '  ·  ' + x.label + (x.n > 1 ? '  (+' + x.n + ')' : ''), value: x.key }; }).concat([{ label: T('Close'), value: '' }]) })
      .then(function (key) {
        var e = key && S.by[key];
        if (!e) return;
        epSeen(key);
        openWl('series');
        var idx = S.list.indexOf(e.c);
        if (idx < 0) { S.cur = { v: 'gsearch', q: e.c.name, list: [e.c] }; renderItems(); idx = 0; }
        var el = $('items').querySelector('[data-act="item"][data-i="' + idx + '"]');
        if (el) Nav.focus(el);
        itemActivate(idx);
      });
  }

  // ═════════════════════════ ⚽ my teams: find their matches in the TV guide, remind 10 minutes before ═════════════════════════
  var SP = { busy: false, t: 0, done: 0, total: 0, res: [], err: '' };
  function teams() { return (settings().teams || []).filter(function (t) { return t && String(t).trim(); }); }
  var GR_LAT = { 'α': 'a', 'β': 'v', 'γ': 'g', 'δ': 'd', 'ε': 'e', 'ζ': 'z', 'η': 'i', 'θ': 'th', 'ι': 'i', 'κ': 'k', 'λ': 'l', 'μ': 'm', 'ν': 'n', 'ξ': 'x', 'ο': 'o', 'π': 'p', 'ρ': 'r', 'σ': 's', 'ς': 's', 'τ': 't', 'υ': 'y', 'φ': 'f', 'χ': 'ch', 'ψ': 'ps', 'ω': 'o' };
  function spNorm(t) {
    t = String(t || '').toLowerCase();
    try { t = t.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) { /* */ }
    return t.replace(/ς/g, 'σ').replace(/[^a-z0-9α-ω]+/g, ' ').trim();
  }
  function greeklish(t) { return t.split('').map(function (ch) { return GR_LAT[ch] != null ? GR_LAT[ch] : ch; }).join(''); }
  // everything to the same Latin spelling: ΠΑΟΚ = PAOK, Ολυμπιακός = Olympiacos = Olympiakos
  function spCanon(t) { return greeklish(spNorm(t)).replace(/ou/g, 'u').replace(/oy/g, 'u').replace(/y/g, 'i').replace(/c/g, 'k').replace(/ph/g, 'f'); }
  function teamVariants(name) { var v = spCanon(name); return v ? [v] : []; }
  function teamIn(title, variants) {
    var t = ' ' + spCanon(title) + ' ';
    return variants.some(function (v) { return t.indexOf(' ' + v + ' ') >= 0; });
  }
  var SPORT_RE = /sport|αθλητ|spor|football|soccer|fussball|fußball|dazn|nova|cosmote|eurosport|espn|bein|arena|ert ?sport|ποδοσφ|super ?league|uefa|fifa|nba|euroleague|basket|μπασκ|liga|premier|bundesliga|calcio|match|sky/i;
  function sportsChannels() {
    var out = [], seen = {}, add = function (c, sport) { if (c && (c.stream_id || XMLTV.data) && !c.hidden && !seen[c.key] && out.length < (XMLTV.data ? 400 : 120)) { seen[c.key] = 1; out.push({ c: c, sport: !!sport }); } };
    if (!S.data) return Promise.resolve(out);
    var lazy = [];
    S.data.groups.forEach(function (g) {
      if (g.section !== 'live' || g.hidden || !kidsOK(g) || (g.locked && !S.unlocked)) return;
      var sportCat = SPORT_RE.test(gname(g));
      if (g.lazy && !g.fetched) { if (sportCat) lazy.push(g); return; }
      g.channels.forEach(function (c) { if (sportCat || SPORT_RE.test(c.name)) add(c, true); });
    });
    return lazy.slice(0, 8).reduce(function (p, g) {
      return p.then(function () { return loadLazy(g).then(function () { g.channels.forEach(function (c) { add(c, true); }); }, function () { /* */ }); });
    }, Promise.resolve()).then(function () {
      S.data.favorites.forEach(function (k) { var e = S.by[k]; if (e && e.g.section === 'live' && allowed(e)) add(e.c, SPORT_RE.test(e.c.name)); });
      return out;
    });
  }
  function sportsScan(manual) {
    var src = source(), tl = teams();
    if (SP.busy || !tl.length || !src || (src.type !== 'xtream' && !XMLTV.data)) return Promise.resolve();
    SP.busy = true; SP.done = 0; SP.err = ''; SP.progs = 0; SP.noEpg = 0;
    var vars = tl.map(function (t) { return { name: t, v: teamVariants(t) }; });
    var data = S.data, found = [], all = [];
    return sportsChannels().then(function (chs) {
      SP.total = chs.length;
      var i = 0, now = Date.now() / 1000;
      return new Promise(function (resolve) {
        var running = 0;
        var pump = function () {
          if (S.data !== data) { resolve(); return; }
          while (running < 3 && i < chs.length) {
            (function (x) {
              var c = x.c;
              running++;
              // the whole guide of the channel (days ahead); if the server does not give it, the short one
              (!c.stream_id ? Promise.resolve(xmltvList(c) || []) : Core.xtGuideAll(src, c.stream_id).then(null, function () { return []; })).then(function (l) {
                if (!c.stream_id) return l;
                if (l.length >= 8) return l;
                return Core.xtGuide(src, c.stream_id, 60).then(function (sh) {       // few → also the short guide, together
                  var have = {}; l.forEach(function (p) { have[p.st] = 1; });
                  return l.concat(sh.filter(function (p) { return !have[p.st]; })).sort(function (a, b) { return a.st - b.st; });
                }, function () { return l; });
              }).then(function (l) {
                l = l || [];
                if (!l.length) SP.noEpg++;
                l.forEach(function (pr) {
                  if (pr.en < now || pr.st > now + 5 * 86400) return;
                  SP.progs++;
                  if (x.sport && pr.st < now + 86400) all.push({ c: c, p: pr });
                  // the teams can be in the title or – on sports channels – only in the description
                  vars.forEach(function (tm) {
                    if (teamIn(pr.t, tm.v) || (x.sport && pr.d && teamIn(pr.d.slice(0, 300), tm.v))) found.push({ c: c, p: pr, team: tm.name });
                  });
                });
              }, function () { SP.noEpg++; }).then(function () { running--; SP.done++; if (i >= chs.length && !running) resolve(); else pump(); });
            })(chs[i++]);
          }
          if (!chs.length) resolve();
        };
        pump();
      });
    }).then(function () {
      // the same match on several channels → one line, favorites first
      var map = {}, favs = S.data ? S.data.favorites : [];
      found.forEach(function (x) {
        var k = spNorm(x.p.t + ' ' + (teamIn(x.p.t, teamVariants(x.team)) ? '' : x.p.d.slice(0, 60))) + '|' + Math.round(x.p.st / 600);
        var title = x.p.t;
        if (!teamIn(x.p.t, teamVariants(x.team)) && x.p.d) title = x.p.t + ' – ' + x.p.d.replace(/\s+/g, ' ').slice(0, 70);
        var m = map[k] || (map[k] = { t: title, st: x.p.st, en: x.p.en, team: x.team, chans: [], p: x.p });
        if (m.chans.indexOf(x.c) < 0) m.chans.push(x.c);
      });
      SP.res = Object.keys(map).map(function (k) { var m = map[k]; m.chans.sort(function (a, b) { return (favs.indexOf(b.key) >= 0) - (favs.indexOf(a.key) >= 0); }); return m; })
        .sort(function (a, b) { return a.st - b.st; });
      SP.all = all.sort(function (a, b) { return a.p.st - b.p.st; });
      SP.t = Date.now(); SP.busy = false;
      dlog('teams search: ' + SP.total + ' channels, ' + SP.progs + ' programmes, ' + SP.noEpg + ' without guide, ' + SP.res.length + ' matches');
      // 🔔 10 minutes before every match – once (if you delete a reminder it does not come back)
      var seen = settings().sportsSeen || (settings().sportsSeen = []), now = Date.now() / 1000, added = 0;
      SP.res.forEach(function (m) {
        var id = spNorm(m.t) + '|' + m.st;
        if (m.st < now + 120 || seen.indexOf(id) >= 0) return;
        seen.push(id);
        var c = m.chans[0];
        if (!hasReminder(c, m.p)) { (settings().reminders || (settings().reminders = [])).push({ key: c.key, ch: c.name, sid: c.stream_id, st: m.st, en: m.en, t: m.t, pre: 600 }); added++; }
      });
      if (seen.length > 300) seen.splice(0, seen.length - 300);
      saveMeta();
      if (added && !manual) toast(T('⚽ {0} new matches of your teams – I will remind you 10 minutes before', added));
      if (SP.after) { SP.after = false; if (!manual) sportsMenu(); }
    }, function (e) { SP.busy = false; SP.after = false; SP.err = String((e && e.message) || e); });
  }
  // 📋 everything on the sports channels in the next hours (also to see what the guide calls the matches)
  function sportsAll() {
    var now = Date.now() / 1000, seen = {}, l = (SP.all || []).filter(function (x) {
      var k = x.c.key + '|' + x.p.st;
      if (x.p.en < now || seen[k]) return false;
      seen[k] = 1; return true;
    }).slice(0, 80);
    if (!l.length) { modal({ title: T('📋 Sports – next 24 hours'), text: T('The sports channels of your list have no TV guide right now.') }); return; }
    modal({ title: T('📋 Sports – next 24 hours'), list: l.map(function (x, i) {
      return { label: (x.p.st <= now ? '🔴 ' + T('LIVE') : '🕑 ' + dayLabel(x.p.st) + ' ' + fmtHM(x.p.st)) + '  ·  ' + x.p.t + '  ·  📺 ' + x.c.name, value: 'a' + i };
    }) }).then(function (v) {
      var x = v && l[+v.slice(1)]; if (!x) return;
      if (x.p.st <= Date.now() / 1000) { S.list = [x.c]; playLive(x.c); return; }
      var has = hasReminder(x.c, x.p);
      modal({ title: x.p.t, text: dayLabel(x.p.st) + ' ' + fmtHM(x.p.st) + ' – ' + fmtHM(x.p.en) + '\n📺 ' + x.c.name + (x.p.d ? '\n\n' + x.p.d.slice(0, 300) : ''),
        buttons: [{ label: has ? T('🔕 Cancel reminder') : T('🔔 Remind me 10 minutes before'), value: 'rem', primary: true }, { label: T('📺 Go to the channel'), value: 'go' }] })
        .then(function (w) {
          if (w === 'rem') {
            if (has) delReminder(x.c, x.p);
            else { (settings().reminders || (settings().reminders = [])).push({ key: x.c.key, ch: x.c.name, sid: x.c.stream_id, st: x.p.st, en: x.p.en, t: x.p.t, pre: 600 }); saveMeta(); toast(T('🔔 I will remind you at {0}', fmtHM(x.p.st - 600))); }
          } else if (w === 'go') { S.list = [x.c]; playLive(x.c); }
        });
    });
  }
  function dayLabel(t) {
    var d = new Date(t * 1000), n = new Date(), tm = new Date(n.getTime() + 86400000);
    if (d.toDateString() === n.toDateString()) return T('Today');
    if (d.toDateString() === tm.toDateString()) return T('Tomorrow');
    return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1);
  }
  function sportsMenu() {
    var src = source();
    if (!src || (src.type !== 'xtream' && !XMLTV.data)) { modal({ title: T('⚽ My teams'), text: XMLTV.busy ? T('The TV guide is being downloaded – try again in a minute.') : T('This needs the TV guide: an Xtream login, or an M3U list with a guide link (XMLTV) – you can add one in ⚙ Settings.') }); return; }
    if (!teams().length) { teamsMenu(); return; }
    if (SP.busy) {
      SP.after = true;                                   // opens by itself when the search is ready
      modal({ title: T('⚽ My teams'), text: T('Searching the TV guide… {0} of {1} channels', SP.done, SP.total || '…') + '\n' + T('The list opens by itself when it is ready.') });
      return;
    }
    if (!SP.t || Date.now() - SP.t > 30 * 60 * 1000) {
      toast(T('⚽ Searching the TV guide…'));
      sportsScan(true).then(function () { if (S.screen !== 'guide') sportsMenu(); });
      return;
    }
    var now = Date.now() / 1000, l = SP.res.filter(function (m) { return m.en > now; }).slice(0, 40);
    var list = l.map(function (m, i) {
      var live = m.st <= now;
      var rem = m.chans.some(function (c) { return hasReminder(c, m.p); });
      return { label: (live ? '🔴 ' + T('LIVE') : '🕑 ' + dayLabel(m.st) + ' ' + fmtHM(m.st)) + (rem && !live ? ' 🔔' : '') + '  ·  ' + m.t +
        '  ·  📺 ' + m.chans[0].name + (m.chans.length > 1 ? ' +' + (m.chans.length - 1) : ''), value: 'm' + i };
    });
    list.push({ label: T('📋 Everything on the sports channels (24 h)'), value: 'all' });
    list.push({ label: T('🔄 Search again now'), value: 'again' });
    list.push({ label: T('⚙ Change my teams'), value: 'teams' });
    var info = T('Searched {0} channels · {1} programmes in the guide', SP.total, SP.progs) + (SP.noEpg ? ' · ' + T('{0} channels without guide', SP.noEpg) : '');
    modal({ title: T('⚽ {0}', teams().join(', ')),
      text: (l.length ? T('Matches found in the TV guide (next days). 🔔 = I remind you 10 minutes before.')
        : !SP.total ? T('I found no sports channels in your list (category or channel name with Sport, Αθλητικά, Nova, Cosmote, DAZN …). Add your sports channels to ⭐ Favorites – I search those too.')
        : T('No matches of your teams in the TV guide of the next days. Look at «📋 Everything on the sports channels» to see how the guide writes the matches – and tell me.')) + '\n' + info,
      list: list }).then(function (v) {
        if (!v) return;
        if (v === 'teams') { teamsMenu(); return; }
        if (v === 'all') { sportsAll(); return; }
        if (v === 'again') { SP.t = 0; sportsMenu(); return; }
        var m = l[+v.slice(1)]; if (!m) return;
        if (m.st <= Date.now() / 1000) { S.list = m.chans.length > 1 ? m.chans : [m.chans[0]]; playLive(m.chans[0]); return; }
        var c = m.chans[0], has = hasReminder(c, m.p);
        modal({ title: '⚽ ' + m.t, text: dayLabel(m.st) + ' ' + fmtHM(m.st) + ' – ' + fmtHM(m.en) + '\n' + m.chans.map(function (x) { return '📺 ' + x.name; }).join('\n'),
          buttons: [{ label: has ? T('🔕 Cancel reminder') : T('🔔 Remind me 10 minutes before'), value: 'rem', primary: true }, { label: T('📺 Go to the channel'), value: 'go' }] })
          .then(function (w) {
            if (w === 'rem') {
              if (has) delReminder(c, m.p);
              else { (settings().reminders || (settings().reminders = [])).push({ key: c.key, ch: c.name, sid: c.stream_id, st: m.st, en: m.en, t: m.t, pre: 600 }); saveMeta(); toast(T('🔔 I will remind you at {0}', fmtHM(m.st - 600))); }
            } else if (w === 'go') { S.list = m.chans; playLive(c); }
          });
      });
  }
  function teamsMenu() {
    askText(T('⚽ My teams – separate with commas (e.g. ΠΑΟΚ, Bayern)'), teams().join(', ')).then(function (v) {
      if (v == null) return;
      settings().teams = v.split(/[,;\n]+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 10);
      settings().sportsSeen = [];
      saveMeta(); SP.t = 0; SP.res = [];
      if (S.screen === 'settings') renderSettings();
      if (teams().length) { toast(T('⚽ Searching the TV guide…')); sportsScan(true).then(function () { sportsMenu(); }); }
    });
  }

  // ───────────────────────── 📺 Google Cast (phones / tablets → TV) ─────────────────────────
  // The TV (Chromecast, Google TV, LG, newer Samsung) plays the stream itself, the phone is the remote.
  // While connected, everything you start (channel, film, episode, catch-up …) goes to the TV.
  var CAST = { avail: false, devices: [], state: 'none', ps: '', pos: 0, dur: 0, pl: null, err: '', saveT: 0, lastKey: '', lastPos: 0, lastDur: 0 };
  function castOn() { return CAST.state === 'connected' || CAST.state === 'connecting'; }
  var HANDHELD = null;
  function handheld() {
    if (HANDHELD === null) { try { HANDHELD = !!(window.AndroidApp && AndroidApp.deviceKind && AndroidApp.deviceKind() === 'handheld'); } catch (e) { HANDHELD = false; } }
    return HANDHELD;
  }
  function castBtns() {
    var show = handheld() || (CAST.avail && (CAST.devices.length > 0 || CAST.state !== 'none'));
    ['home-cast', 'b-cast'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.classList.toggle('hidden', !show);
      b.classList.toggle('on', CAST.state === 'connected');
    });
  }
  function castMenu() {
    if (CAST.state === 'connected' || CAST.state === 'connecting') {
      modal({ title: '📺 ' + (CAST.device || T('TV')), text: CAST.title ? T('Now on the TV: {0}', CAST.title) : T('Connected. Choose a channel, film or episode – it plays on the TV.'),
        list: [{ label: T('⏹ Stop casting'), value: 'stop' }, { label: T('Close'), value: '' }] })
        .then(function (v) { if (v === 'stop') castDisconnect(); });
      return;
    }
    var list = CAST.devices.map(function (d) { return { label: '📺 ' + d.name + (d.desc ? '  · ' + d.desc : '') + '  (Google Cast)', value: d.id }; });
    list.push({ label: T('🪞 Mirror the whole screen (Smart View / Screen cast)'), value: '#mirror' });
    modal({ title: T('📺 Play on the TV'),
      text: CAST.devices.length ? T('Google Cast: the TV plays by itself – best picture, the phone is only the remote. Mirror: the TV shows exactly what is on this screen.')
        : T('No Google Cast TV found on this Wi-Fi. Use «Mirror» – it works with most Samsung, LG, Sony, Philips … TVs.'),
      list: list })
      .then(function (id) {
        if (!id) return;
        if (id === '#mirror') { castMirror(); return; }
        try { AndroidApp.castConnect(id); } catch (e) { return; }
        CAST.state = 'connecting'; CAST.err = ''; castBtns();
        toast(T('Connecting to the TV…'));
      });
  }
  // 🪞 the phone's own screen mirroring – the TV shows everything, also the built-in player with subtitles
  function castMirror() {
    var opened = '';
    try { opened = AndroidApp.openMirror ? AndroidApp.openMirror() : ''; } catch (e) { /* */ }
    var how = T('1. Swipe down twice from the top of the screen.') + '\n' +
      T('2. Tap «Smart View» (Samsung) or «Screen cast» / «Cast» / «Screen mirroring».') + '\n' +
      T('3. Choose your TV (on the TV allow it once, if asked).') + '\n' +
      T('4. Come back here and play – turn the tablet / phone sideways for full screen.');
    setTimeout(function () {
      modal({ title: T('🪞 Mirror the screen'),
        text: (opened ? T('The mirroring screen opened – choose your TV there. Then come back and play.') + '\n\n' + T('If it did not work:') + '\n' : '') + how + '\n\n' +
          T('TV not in the list? On the TV turn on «Screen mirroring» / «Screen Share» (LG) and keep both on the same Wi-Fi.') });
    }, opened ? 1200 : 0);
  }
  function castDisconnect() {
    castSavePos(true);
    try { AndroidApp.castDisconnect(); } catch (e) { /* */ }
  }
  // live streams: Google's player on the TV wants HLS (.m3u8) – most IPTV servers give the same channel that way too
  function castUrls(url, live) {
    var u = [];
    if (live) {
      if (/\.ts(\?|$)/i.test(url)) u.push(url.replace(/\.ts(\?|$)/i, '.m3u8$1'));
      else if (/\/\d+$/.test(url)) u.push(url + '.m3u8');
    }
    u.push(url);
    return u;
  }
  function castPlay(p) {
    var it = p && p.items && p.items[p.index || 0];
    if (!it || !it.url) return;
    castSavePos(true);
    CAST.pl = p; CAST.err = '';
    try {
      AndroidApp.castLoad(JSON.stringify({ urls: castUrls(it.url, !!p.live), title: it.title || '', key: it.key || '', live: !!p.live, startMs: p.startMs || 0 }));
    } catch (e) { toast(T('Could not send to the TV')); return; }
    toast(T('📺 Playing on {0}', CAST.device || T('the TV')));
    kidsStartTrack();
  }
  function castZap(d) {
    var p = CAST.pl; if (!p || !p.live || !p.items) return;
    var n = p.items.length, i = ((p.index || 0) + d + n) % n;
    var q = {}; Object.keys(p).forEach(function (k) { q[k] = p[k]; });
    q.index = i; q.startMs = 0;
    var e = S.by[p.items[i].key]; if (e) { S.lastLive = e.c; addRecent(e.c); }
    castPlay(q);
  }
  // remember where you stopped (films / episodes) – the same way as with the player on the phone
  function castSavePos(final) {
    var k = CAST.lastKey;
    if (!k || !S.data) return;
    var pos = CAST.lastPos, dur = CAST.lastDur, p = S.data.positions;
    if (pos <= 0 && !final) return;
    if (nearEnd(pos, dur)) markWatched(k);
    if (pos > 60000 && (dur <= 0 || pos < dur - 120000)) p[k] = pos; else if (pos > 0 || final) delete p[k];
    cwPos(k, p[k] || 0, dur, nearEnd(pos, dur));
    if (final) { CAST.lastKey = ''; CAST.lastPos = 0; if (S.screen === 'home') renderCW(); kidsStopTrack(); }
    saveData();
  }
  function castBar() {
    var on = CAST.state === 'connected' || CAST.state === 'connecting';
    $('cast-bar').classList.toggle('hidden', !on);
    document.body.classList.toggle('casting', on);
    if (!on) return;
    var live = !!CAST.live, vod = CAST.title && !live;
    $('cb-title').textContent = CAST.title || (CAST.state === 'connecting' ? T('Connecting to the TV…') : T('Choose what to watch'));
    var st = { playing: T('▶ playing'), paused: T('⏸ paused'), buffering: T('⏳ loading…'), loading: T('⏳ loading…'), ended: T('✓ finished'), idle: '' }[CAST.ps] || '';
    var sub = '📺 ' + (CAST.device || T('TV')) + (st ? ' · ' + st : '');
    if (vod && CAST.dur > 0) sub += ' · ' + fmt(CAST.pos) + ' / ' + fmt(CAST.dur);
    if (CAST.via === 'phone' && CAST.title) sub += ' · ' + T('via this phone – keep it on the Wi-Fi');
    if (CAST.vol != null) sub += ' · 🔊 ' + CAST.vol + '%';
    $('cb-sub').textContent = sub;
    $('cb-prog').classList.toggle('hidden', !(vod && CAST.dur > 0));
    $('cb-fill').style.width = (CAST.dur > 0 ? Math.min(100, 100 * CAST.pos / CAST.dur) : 0) + '%';
    var zap = live && CAST.pl && CAST.pl.items && CAST.pl.items.length > 1;
    $('cb-prev').classList.toggle('off', !zap); $('cb-next').classList.toggle('off', !zap);
    $('cb-back').classList.toggle('off', !vod); $('cb-fwd').classList.toggle('off', !vod);
  }
  function castAct(a) {
    var c = function (cmd, v) { try { AndroidApp.castControl(cmd, v || 0); } catch (e) { /* */ } };
    if (a === 'cast-pp') c('pp');
    else if (a === 'cast-back') c('seek', -10000);
    else if (a === 'cast-fwd') c('seek', 30000);
    else if (a === 'cast-prev') castZap(-1);
    else if (a === 'cast-next') castZap(1);
    else if (a === 'cast-vdn') c('vol', -5);
    else if (a === 'cast-vup') c('vol', 5);
    else if (a === 'cast-stop') {
      modal({ title: '📺 ' + (CAST.device || T('TV')), list: [{ label: T('⏹ Stop casting'), value: 'off' }, { label: T('⏸ Stop only this video'), value: 'stop' }, { label: T('Close'), value: '' }] })
        .then(function (v) { if (v === 'off') castDisconnect(); else if (v === 'stop') { castSavePos(true); c('stop'); } });
    }
  }
  function onCast(json) {
    var o; try { o = JSON.parse(json); } catch (e) { return; }
    var was = CAST.state;
    CAST.avail = !!o.avail; CAST.devices = o.devices || []; CAST.state = o.state || 'none';
    CAST.device = o.device || CAST.device; CAST.ps = o.ps || ''; CAST.vol = o.vol;
    CAST.title = o.state === 'connected' ? (o.title || '') : ''; CAST.live = !!o.live; CAST.via = o.via || '';
    CAST.pos = o.pos || 0; CAST.dur = o.dur > 0 ? o.dur : 0;
    if (o.key && !o.live) {
      if (o.key !== CAST.lastKey) { castSavePos(true); CAST.lastKey = o.key; }
      if (o.ps === 'playing' || o.ps === 'paused') { CAST.lastPos = CAST.pos; CAST.lastDur = CAST.dur; }
      if (o.ps === 'ended') { CAST.lastPos = CAST.lastDur; }
      if (Date.now() - CAST.saveT > 30000) { CAST.saveT = Date.now(); castSavePos(false); }
    }
    if (was === 'connected' && CAST.state === 'none') { castSavePos(true); CAST.pl = null; toast(T('📺 Casting stopped')); }
    if (was !== 'connected' && CAST.state === 'connected') toast(T('📺 Connected to {0}', CAST.device || T('the TV')));
    if (o.err && o.err !== CAST.err) {
      if (o.err === 'connect') modal({ title: T('📺 Play on the TV'), text: T('Could not connect to the TV. Check that it is on and on the same Wi-Fi.') });
      else if (o.err === 'play') modal({ title: T('📺 Play on the TV'), text: T('The TV cannot play this stream (Google\'s player on the TV does not support every IPTV format). Play it on the phone, or try another channel.') });
    }
    CAST.err = o.err || '';
    castBtns(); castBar();
  }
  function castSeekTap(e) {
    var r = $('cb-prog').getBoundingClientRect();
    if (!CAST.dur || !r.width) return;
    var f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    try { AndroidApp.castControl('seekTo', Math.round(f * CAST.dur)); } catch (x) { /* */ }
  }

  // ───────────────────────── start ─────────────────────────
  function start() {
    document.body.classList.add(Player.platform);
    if (Player.platform === 'android' || Player.platform === 'tizen' || Player.platform === 'webos') document.body.classList.add('tv-lite');
    if (handheld() || Player.platform === 'web' || Player.platform === 'pc') document.body.classList.add('touchy');
    Player.init($('player'), $('video'));
    $('app-ver').textContent = 'v' + APP_VERSION;
    $('app-ver').title = T('Made by {0}', APP_AUTHOR) + ' · ' + T('📰 What\'s new');
    Core.store.get('meta').then(function (m) {
      S.meta = m || { active: null, items: [], settings: {} };
      if (!S.meta.settings) S.meta.settings = {};
      Object.keys(DEFAULT_SETTINGS).forEach(function (k) { if (S.meta.settings[k] == null) S.meta.settings[k] = DEFAULT_SETTINGS[k]; });
      I18N.set(S.meta.settings.lang);
      if (S.meta.settings.player !== 'exo') S.meta.settings.player = 'vlc';   // older versions: 'builtin' / 'external'
      // ⚡ the big list is read in the background – the home screen shows at once (numbers from last time)
      if (S.meta.active) {
        var t0 = Date.now();
        S.loadingData = true;
        S.dataP = loadData(S.meta.active).then(function () {
          S.loadingData = false;
          dlog('list read from the device in ' + (Date.now() - t0) + ' ms');
          if (S.screen === 'home') renderHome();
          setTimeout(bgRefresh, 45000);
          homeRowsSoon();
          var hk = ''; try { hk = window.AndroidApp && AndroidApp.takeHomeOpen ? AndroidApp.takeHomeOpen() : ''; } catch (e) { hk = ''; }
          if (hk) setTimeout(function () { openFromHome(hk); }, 300);
        }, function (e) { S.loadingData = false; dlog('READ FAILED ' + (e && e.stack || e)); if (S.screen === 'home') renderHome(); });
      } else S.dataP = Promise.resolve();
      return null;
    }).then(function () {
      bindEvents();
      setInterval(tick, 500); tick();
      setInterval(saverTick, 5000);
      setInterval(function () { checkReminders(); kidsTick(); }, 15000);
      setTimeout(checkReminders, 4000);
      setTimeout(tvCodePoll, 8000);
      setTimeout(function () { syncStart(false); }, 6000);                                    // 🔗 the same on all my TVs
      (function first(n) {                                                                      // 📺 one device at a time
        if (source()) oneListen(); else if (n < 60) setTimeout(function () { first(n + 1); }, 10000);
      })(0);
      setInterval(function () { if (!away()) oneListen(); }, 120000);
      setTimeout(function () { if (dlAvail()) { dlRefresh(); dlWatch(); } }, 3000);                        // ⬇ downloads
      setTimeout(rcListen, 5000); setInterval(function () { if (!away()) rcListen(); }, 120000);       // 📱 phone remote (if paired)
      setTimeout(function () { sportsScan(false); }, 40000);
      setInterval(function () { if (!away() && Date.now() - SP.t > 2 * 3600 * 1000) sportsScan(false); }, 10 * 60 * 1000);   // ⚽ every 2 hours
      setTimeout(epCheck, 60000);
      setInterval(function () { if (!away()) epCheck(); }, 30 * 60 * 1000);                                               // 🆕 new episodes (every 6 h per series)
      setInterval(function () { if (!rxT && !S.full && !S.nativeOn && !away()) tvCodePoll(); }, 30000);   // lists sent from far away
      setInterval(function () { if (!away()) bgRefresh(); }, 30 * 60 * 1000);                                                    // ⚡ playlist fresh from the provider once a day
      var np = Player.nativePlay;                    // know when the native player is on top
      Player.nativePlay = function (p) {
        var self = this, args = arguments;
        if (p && p.items && p.items[0] && /^file:/.test(p.items[0].url || '')) { nativeGo.apply(self, args); return; }   // ⬇ a downloaded file needs no connection
        connGuard().then(function (go) { if (go) nativeGo.apply(self, args); });
      };
      var nativeGo = function (p) {
        oneTake('play');                             // 📺 one device at a time: the others stop
        settings().inPlayer = Date.now(); saveMeta();
        if (castOn()) { castPlay(p); return; }       // 📺 connected to a TV → it plays there
        S.nativeOn = true; saverOff(); kidsStartTrack();
        try { if (p && p.live && p.items) p.items.forEach(function (it) { var e = S.by[it.key]; if (e) it.alts = altsFor(e.c); }); } catch (e) { /* */ }
        // 2.0 · the channel list inside the player: logo, what is on now, and where to ask for it
        try {
          if (p && p.live && p.items) {
            var src0 = source(), b0 = src0 && src0.type === 'xtream' ? Core.xtBase(src0) : null;
            var e0 = p.items[p.index] && S.by[p.items[p.index].key];
            p.group = S.cur && S.cur.g ? gname(S.cur.g) : (S.cur && S.cur.v === 'fav' ? T('⭐ Favorites') : (e0 ? gname(e0.g) : ''));
            p.items.forEach(function (it) {
              var e = S.by[it.key]; if (!e) return;
              if (/^https?:/i.test(e.c.logo || '')) it.logo = e.c.logo;
              var pr = nowProg(e.c);
              if (pr) { it.now = pr.t; if (pr.st) { it.nst = pr.st; it.nen = pr.en; } }
              if (b0 && e.c.stream_id) it.epg = b0.base + '/player_api.php?username=' + b0.u + '&password=' + b0.p + '&action=get_short_epg&stream_id=' + e.c.stream_id + '&limit=2';
            });
            p.labels = { channels: T('Channels'), now: T('Now'), next: T('Next') };
          }
        } catch (e) { /* */ }
        return np.apply(Player, arguments);
      };
      castBtns();
      var pp = Player.play;
      Player.play = function () { kidsStartTrack(); return pp.apply(Player, arguments); };
      applyUi();                                                           // 🖥 modern or classic look
      (function () {                                                       // 🛟 the app closed inside the player last time
        var st = settings();
        if (!st.inPlayer) return;
        st.inPlayer = 0;
        var off = [];
        if ((st.pass2 || 'off') !== 'off') { st.pass2 = 'off'; off.push(T('🔊 Dolby to the soundbar (passthrough)')); }
        if ((st.afr2 || 'off') !== 'off') { st.afr2 = 'off'; off.push(T('🎞 Smooth picture (frame rate)')); }
        saveMeta();
        dlog('PLAYER closed unexpectedly last time' + (off.length ? ' – turned off: ' + off.join(', ') : ''));
        if (off.length) setTimeout(function () { toast(T('🛟 The player closed by itself last time – turned off: {0}', off.join(', ')), 8000); }, 2500);
      })();
      if (S.meta.items.length) { showScreen('home'); setTimeout(function () { refreshAccount(false); }, 3000); }
      else if (!settings().onboarded) wizardStart();                       // 2.0 · first start: language, look, playlist
      else { showScreen('playlists'); toast(T('Welcome! Add your first playlist.')); }
      if (S.meta.items.length && profiles().length > 1 && settings().askWho !== 'off') setTimeout(function () { whoIsWatching(true); }, 600);
      newsAtStart();
      setTimeout(function () { if (canUpdate()) checkUpdate(false); }, 8000);
      setInterval(function () { if (!away() && canUpdate()) checkUpdate(false); }, 5 * 60 * 1000);     // every 5 minutes – a new version shows up by itself
    })['catch'](function (e) { document.body.innerHTML = '<pre style="color:#fff;padding:2em">Start error: ' + esc(e && e.stack || e) + '</pre>'; });
  }
  start();
})();
