/* Free IPTV Player – playback adapters
   • android : native ExoPlayer screen through the AndroidApp bridge
   • tizen   : Samsung AVPlay (plays TS / HLS / MKV natively)
   • html5   : <video> (native HLS/TS when the TV supports it, otherwise hls.js / mpegts.js) – LG webOS, browsers */
var Player = (function () {
  'use strict';
  var ua = navigator.userAgent || '';
  // window.AndroidApp = native bridge (Android app, or the Python PC app which sets AndroidApp.pc = true)
  var platform = window.AndroidApp ? (window.AndroidApp.pc ? 'pc' : 'android')
    : (/Tizen/i.test(ua) ? 'tizen' : (/Web0S|webOS|NetCast/i.test(ua) || window.PalmSystem ? 'webos' : 'web'));
  var tzWeb = false;                                   // 🔊 5.7 · Samsung: the web player instead of AVPlay (Settings → Sound)
  try { tzWeb = localStorage.getItem('theatro_tzweb') === '1'; } catch (e) { /* */ }
  var mode = window.AndroidApp ? 'native' : (platform === 'tizen' && !tzWeb ? 'tizen' : 'html5');
  var handlers = {};
  var video = null, hls = null, mpg = null, avObj = null, layer = null;
  var tzState = 'idle', tzSubTimer = null;

  function fire(ev, data) { if (handlers[ev]) try { handlers[ev](data); } catch (e) { console.error(e); } }
  function on(ev, fn) { handlers[ev] = fn; }

  function init(layerEl, videoEl) {
    layer = layerEl; video = videoEl;
    if (mode === 'tizen') {
      if (!window.webapis || !webapis.avplay) { mode = 'html5'; }
      else {
        avObj = document.createElement('object');
        avObj.type = 'application/avplayer';
        avObj.id = 'avplayer';
        layer.insertBefore(avObj, layer.firstChild);
        video.style.display = 'none';
      }
    }
    if (mode === 'html5') {
      video.addEventListener('ended', function () { fire('ended'); });
      video.addEventListener('error', function () { if (video.getAttribute('src')) fire('error', 'media'); });
      video.addEventListener('playing', function () { fire('playing'); });
      video.addEventListener('waiting', function () { fire('buffering', true); });
      video.addEventListener('canplay', function () { fire('buffering', false); });
    }
  }

  // ───────────── HTML5 ─────────────
  function h5Cleanup() {
    if (hls) { try { hls.destroy(); } catch (e) { /* */ } hls = null; }
    if (mpg) { try { mpg.pause(); mpg.unload(); mpg.detachMediaElement(); mpg.destroy(); } catch (e) { /* */ } mpg = null; }
    if (video) { video.pause(); video.removeAttribute('src'); try { video.load(); } catch (e) { /* */ } }
  }

  // 5.0 · hls.js / mpegts.js (900 KB) are read only when a browser player really needs them – not at every start
  var libs = {};
  function needLib(name, cb) {
    if (window[name === 'hls' ? 'Hls' : 'mpegts']) { cb(); return; }
    var l = libs[name];
    if (!l) {
      l = libs[name] = { cbs: [] };
      var sc = document.createElement('script');
      sc.src = name === 'hls' ? 'lib/hls.min.js' : 'lib/mpegts.js';
      sc.onload = sc.onerror = function () { l.done = true; l.cbs.splice(0).forEach(function (f) { f(); }); };
      document.head.appendChild(sc);
    }
    if (l.done) cb(); else l.cbs.push(cb);
  }
  var playSeq = 0;
  function h5Play(url, o) {
    var low0 = url.toLowerCase().split('?')[0], seq = ++playSeq;
    var wantHls = (/\.m3u8$/.test(low0) || /output=m3u8|\/hls\//i.test(url)) && !video.canPlayType('application/vnd.apple.mpegurl') && !window.Hls;
    var wantTs = /\.ts$/.test(low0) && !video.canPlayType('video/mp2t') && !window.mpegts;
    if (wantHls || wantTs) { h5Cleanup(); needLib(wantHls ? 'hls' : 'ts', function () { if (seq === playSeq) h5Go(url, o); }); return; }
    h5Go(url, o);
  }
  function h5Go(url, o) {
    h5Cleanup();
    var low = url.toLowerCase().split('?')[0];
    var isHls = /\.m3u8$/.test(low) || /output=m3u8|\/hls\//i.test(url);
    var isTs = /\.ts$/.test(low);
    var nativeHls = !!video.canPlayType('application/vnd.apple.mpegurl');
    var nativeTs = !!video.canPlayType('video/mp2t');
    if (isHls && !nativeHls && window.Hls && Hls.isSupported()) {
      hls = new Hls({ maxBufferLength: 30, enableWorker: true });
      hls.on(Hls.Events.ERROR, function (e, d) {
        if (!d.fatal) return;
        if (d.type === Hls.ErrorTypes.NETWORK_ERROR) { fire('error', 'network'); }
        else if (d.type === Hls.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
        else fire('error', d.details);
      });
      hls.loadSource(url);
      hls.attachMedia(video);
    } else if (isTs && !nativeTs && window.mpegts && mpegts.isSupported()) {
      mpg = mpegts.createPlayer({ type: 'mpegts', isLive: !!o.live, url: url },
        { enableStashBuffer: !o.live, liveBufferLatencyChasing: !!o.live, lazyLoad: false });
      mpg.on(mpegts.Events.ERROR, function () { fire('error', 'network'); });
      mpg.attachMediaElement(video);
      mpg.load();
    } else {
      video.src = url;
    }
    if (o.startMs) {
      var seekOnce = function () { video.removeEventListener('loadedmetadata', seekOnce); try { video.currentTime = o.startMs / 1000; } catch (e) { /* */ } };
      video.addEventListener('loadedmetadata', seekOnce);
    }
    var p = video.play();
    if (p && p['catch']) p['catch'](function () { /* autoplay blocked, user can press play */ });
  }

  // ───────────── Samsung AVPlay ─────────────
  function tzClose() {
    try { webapis.avplay.stop(); } catch (e) { /* */ }
    try { webapis.avplay.close(); } catch (e) { /* */ }
    tzState = 'idle';
  }

  function tzPlay(url, o) {
    tzClose();
    try {
      webapis.avplay.open(url);
      setRect(currentRect);
      try { webapis.avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX'); } catch (e) { /* */ }
      try { webapis.avplay.setStreamingProperty('USER_AGENT', 'VLC/3.0.20 LibVLC/3.0.20'); } catch (e) { /* */ }
      webapis.avplay.setListener({
        onbufferingstart: function () { fire('buffering', true); },
        onbufferingcomplete: function () { fire('buffering', false); },
        onstreamcompleted: function () { fire('ended'); },
        onerror: function (err) { fire('error', err); },
        onsubtitlechange: function (dur, text) {
          fire('subtitle', text);
          clearTimeout(tzSubTimer);
          tzSubTimer = setTimeout(function () { fire('subtitle', ''); }, Math.max(1000, parseInt(dur, 10) || 3000));
        }
      });
      tzState = 'preparing';
      webapis.avplay.prepareAsync(function () {
        if (o.startMs) try { webapis.avplay.seekTo(o.startMs); } catch (e) { /* */ }
        webapis.avplay.play();
        tzState = 'playing';
        fire('playing');
      }, function (err) { fire('error', err); });
    } catch (e) { fire('error', e && e.message); }
  }

  // ───────────── public API ─────────────
  var currentRect = null; // null = fullscreen, else {left, top, width, height} in CSS px

  function setRect(r) {
    currentRect = r;
    if (mode === 'tizen' && avObj) {
      var s = 1920 / (window.innerWidth || 1920);
      try {
        if (r) webapis.avplay.setDisplayRect(Math.round(r.left * s), Math.round(r.top * s), Math.round(r.width * s), Math.round(r.height * s));
        else webapis.avplay.setDisplayRect(0, 0, 1920, 1080);
      } catch (e) { /* not opened yet */ }
    }
  }

  function play(url, o) {
    o = o || {};
    if (mode === 'tizen') tzPlay(url, o);
    else if (mode === 'html5') h5Play(url, o);
  }

  // subtitles for the browser player (WebVTT text)
  function addSubtitle(vtt, label) {
    if (mode !== 'html5' || !video) return false;
    [].slice.call(video.querySelectorAll('track')).forEach(function (t) { t.parentNode.removeChild(t); });
    var tr = document.createElement('track');
    tr.kind = 'subtitles'; tr.label = label || 'Subtitles'; tr.default = true;
    tr.src = URL.createObjectURL(new Blob([vtt], { type: 'text/vtt' }));
    video.appendChild(tr);
    setTimeout(function () { try { video.textTracks[video.textTracks.length - 1].mode = 'showing'; } catch (e) { /* */ } }, 300);
    return true;
  }

  function stop() {
    if (mode === 'tizen') tzClose();
    else if (mode === 'html5') { playSeq++; h5Cleanup(); }
  }

  function togglePause() {
    if (mode === 'tizen') {
      try {
        if (webapis.avplay.getState() === 'PLAYING') webapis.avplay.pause(); else webapis.avplay.play();
      } catch (e) { /* */ }
    } else if (video) { if (video.paused) { var pp = video.play(); if (pp && pp['catch']) pp['catch'](function () { /* no source / blocked */ }); } else video.pause(); }
  }

  function paused() {
    if (mode === 'tizen') { try { return webapis.avplay.getState() === 'PAUSED'; } catch (e) { return false; } }
    return video ? video.paused : false;
  }

  function time() {
    if (mode === 'tizen') { try { return webapis.avplay.getCurrentTime(); } catch (e) { return 0; } }
    return video ? Math.floor((video.currentTime || 0) * 1000) : 0;
  }

  function duration() {
    if (mode === 'tizen') { try { return webapis.avplay.getDuration(); } catch (e) { return 0; } }
    var d = video ? video.duration : 0;
    return isFinite(d) ? Math.floor(d * 1000) : 0;
  }

  function seek(ms) {
    ms = Math.max(0, ms);
    if (mode === 'tizen') { try { webapis.avplay.seekTo(ms); } catch (e) { /* */ } }
    else if (video) { try { video.currentTime = ms / 1000; } catch (e) { /* */ } }
  }

  function setVolume(v) { if (video) video.volume = Math.max(0, Math.min(1, v / 100)); }

  function tracks(kind) { // kind: 'audio' | 'text'
    var out = [];
    if (mode === 'tizen') {
      try {
        var all = webapis.avplay.getTotalTrackInfo(), cur = webapis.avplay.getCurrentStreamInfo();
        var curIdx = {};
        (cur || []).forEach(function (t) { curIdx[t.type] = t.index; });
        (all || []).forEach(function (t) {
          if ((kind === 'audio' && t.type === 'AUDIO') || (kind === 'text' && t.type === 'TEXT')) {
            var lang = '';
            try { var x = JSON.parse(t.extra_info); lang = x.language || x.track_lang || ''; } catch (e) { /* */ }
            out.push({ id: t.index, name: (lang || 'Track') + ' #' + t.index, active: curIdx[t.type] === t.index });
          }
        });
      } catch (e) { /* */ }
    } else if (hls) {
      if (kind === 'audio') hls.audioTracks.forEach(function (t, i) { out.push({ id: i, name: t.name || t.lang || ('Track ' + (i + 1)), active: i === hls.audioTrack }); });
      else hls.subtitleTracks.forEach(function (t, i) { out.push({ id: i, name: t.name || t.lang || ('Subtitle ' + (i + 1)), active: i === hls.subtitleTrack }); });
    } else if (video) {
      var list = kind === 'audio' ? video.audioTracks : video.textTracks;
      if (list) for (var i = 0; i < list.length; i++) {
        var t = list[i];
        out.push({ id: i, name: t.label || t.language || ('Track ' + (i + 1)), active: kind === 'audio' ? t.enabled : t.mode === 'showing' });
      }
    }
    if (kind === 'text' && out.length) out.unshift({ id: -1, name: 'Off', active: !out.some(function (t) { return t.active; }) });
    return out;
  }

  function selectTrack(kind, id) {
    if (mode === 'tizen') {
      try {
        if (kind === 'text' && id < 0) { webapis.avplay.setSilentSubtitle(true); return; }
        webapis.avplay.setSelectTrack(kind === 'audio' ? 'AUDIO' : 'TEXT', id);
        if (kind === 'text') webapis.avplay.setSilentSubtitle(false);
      } catch (e) { /* */ }
    } else if (hls) {
      if (kind === 'audio') hls.audioTrack = id; else hls.subtitleTrack = id;
    } else if (video) {
      var list = kind === 'audio' ? video.audioTracks : video.textTracks;
      if (!list) return;
      for (var i = 0; i < list.length; i++) {
        if (kind === 'audio') list[i].enabled = (i === id);
        else list[i].mode = (i === id) ? 'showing' : 'disabled';
      }
    }
  }

  function nativePlay(payload) {
    try { window.AndroidApp.play(JSON.stringify(payload)); } catch (e) { fire('error', e && e.message); }
  }

  return { platform: platform, mode: function () { return mode; }, init: init, on: on, play: play, stop: stop,
    togglePause: togglePause, paused: paused, time: time, duration: duration, seek: seek, setRect: setRect,
    setVolume: setVolume, tracks: tracks, selectTrack: selectTrack, nativePlay: nativePlay, addSubtitle: addSubtitle };
})();
