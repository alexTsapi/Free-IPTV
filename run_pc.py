#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Theatro – PC version (Python)

Runs the SAME app as the TVs (folder www/) in a desktop window, so every new
feature (manage categories, languages, favorites …) is automatically here too.
  • Window:   PySide6 (Qt WebEngine)
  • Playback: VLC (plays TS / HLS / MKV / MP4 – everything)
  • Phone:    scan the QR code on the Playlists screen and send a playlist from your phone (same Wi-Fi)

Requirements: VLC 64-bit installed  +  pip install PySide6 python-vlc
Start:        python run_pc.py        (or double-click start_pc.bat)
"""
import json
import os
import random
import re
import socket
import sys
import tempfile
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from PySide6.QtCore import QEvent, QFile, QIODevice, QObject, QPoint, Qt, QTimer, QUrl, Signal, Slot
from PySide6.QtGui import QAction, QCursor, QDesktopServices, QIcon, QKeySequence
from PySide6.QtWebChannel import QWebChannel
from PySide6.QtWebEngineCore import (QWebEnginePage, QWebEngineProfile, QWebEngineScript,
                                     QWebEngineSettings)
from PySide6.QtWebEngineWidgets import QWebEngineView
from PySide6.QtWidgets import (QApplication, QFileDialog, QFrame, QHBoxLayout, QLabel, QMainWindow, QMenu,
                               QMessageBox, QPushButton, QSlider, QVBoxLayout, QWidget)

# 💻 4.2 · the installed version (Windows installer) brings its own VLC in the folder «vlc» next to Theatro.exe
if getattr(sys, "frozen", False):
    _own_vlc = Path(sys.executable).resolve().parent / "vlc"
    if (_own_vlc / "libvlc.dll").exists():
        os.environ.setdefault("PYTHON_VLC_MODULE_PATH", str(_own_vlc))
        os.environ.setdefault("PYTHON_VLC_LIB_PATH", str(_own_vlc / "libvlc.dll"))
        os.environ.setdefault("VLC_PLUGIN_PATH", str(_own_vlc / "plugins"))
        try:
            os.add_dll_directory(str(_own_vlc))
        except Exception:
            pass
        os.environ["PATH"] = str(_own_vlc) + os.pathsep + os.environ.get("PATH", "")

try:
    import vlc
    VLC_ERROR = None
except Exception as exc:          # VLC not installed (or 32-bit VLC with 64-bit Python)
    vlc = None
    VLC_ERROR = str(exc)

APP_NAME = "Theatro"
BASE = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
WWW = BASE / "www"
DATA = Path.home() / ".freeiptv_pc"
USER_AGENT = "VLC/3.0.20 LibVLC/3.0.20"


# ════════════════════════════════════════════════════════════════════
#  Phone → PC over the local Wi-Fi (same page as on Android)
# ════════════════════════════════════════════════════════════════════
def local_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("192.168.0.1", 9))          # no packet is sent, only picks the LAN interface
        ip = s.getsockname()[0]
        s.close()
        return ip if not ip.startswith("127.") else None
    except OSError:
        return None


class PhoneServer(QObject):
    received = Signal(str, str)          # type ("playlist" / "restore"), json

    def __init__(self):
        super().__init__()
        self.key = "%04d" % random.SystemRandom().randint(0, 9999)
        self.port = None
        self.httpd = None
        self.backup_json = None          # set by the app while Settings → Backup is open
        # 📱 organise from the phone: long random part of the QR address + answers the app gives back
        self.pm_token = "%016x%016x" % (random.SystemRandom().getrandbits(64), random.SystemRandom().getrandbits(64))
        self.pm_wait = {}
        self.pm_seq = 0
        self.pm_lock = threading.Lock()

    def pm_reply(self, pid, text):
        w = self.pm_wait.get(pid)
        if w:
            w[1] = text or "{}"
            w[0].set()

    def start(self):
        server_self = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def _send(self, code, ctype, body):
                self.send_response(code)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "no-store")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
                self.send_header("Access-Control-Allow-Headers", "Content-Type")
                self.end_headers()
                self.wfile.write(body)

            def do_OPTIONS(self):
                self._send(204, "text/plain", b"")

            def _query(self, name):
                from urllib.parse import urlparse, parse_qs
                return (parse_qs(urlparse(self.path).query).get(name) or [""])[0]

            def do_GET(self):
                if self.path.startswith("/api/hello"):
                    import platform
                    return self._send(200, "application/json",
                                      json.dumps({"app": "FreeIPTV", "name": "PC " + (platform.node() or "")}).encode())
                if self.path == "/" or self.path.startswith("/?"):
                    self._send(200, "text/html; charset=utf-8", (WWW / "phone.html").read_bytes())
                elif self.path == "/manage" or self.path.startswith("/manage?"):
                    self._send(200, "text/html; charset=utf-8", (WWW / "manage.html").read_bytes())
                elif self.path == "/backup" or self.path.startswith("/backup?"):
                    self._send(200, "text/html; charset=utf-8", (WWW / "backup.html").read_bytes())
                elif self.path.startswith("/api/backup"):
                    if self._query("k") != server_self.key:
                        return self._send(403, "application/json",
                                          json.dumps({"error": "Wrong code – check the 4 digits on the TV."}).encode())
                    if not server_self.backup_json:
                        return self._send(404, "application/json",
                                          json.dumps({"error": "Open Settings → Backup on the TV first."}).encode())
                    body = server_self.backup_json.encode("utf-8")
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.send_header("Content-Disposition", 'attachment; filename="FreeIPTV-backup.json"')
                    self.send_header("Cache-Control", "no-store")
                    self.end_headers()
                    self.wfile.write(body)
                else:
                    self._send(404, "text/plain", b"Not found")

            def do_POST(self):
                n = min(int(self.headers.get("Content-Length") or 0), 40 * 1024 * 1024)
                if self.path.startswith("/api/pm"):
                    # 📱 organise from the phone: hand the message to the app and wait for its answer
                    body = self.rfile.read(n).decode("utf-8", "replace")
                    if self._query("t") != server_self.pm_token:
                        return self._send(403, "application/json", b'{"type":"denied"}')
                    with server_self.pm_lock:
                        server_self.pm_seq += 1
                        pid = "p%d" % server_self.pm_seq
                    w = [threading.Event(), None]
                    server_self.pm_wait[pid] = w
                    try:
                        server_self.received.emit("pm", json.dumps({"id": pid, "msg": body}))
                        if not w[0].wait(45):
                            return self._send(504, "application/json", b'{"type":"none"}')
                        return self._send(200, "application/json; charset=utf-8", w[1].encode("utf-8"))
                    finally:
                        server_self.pm_wait.pop(pid, None)
                if self.path.startswith("/api/share"):
                    # playlists from another device – the app asks before taking them
                    server_self.received.emit("share", self.rfile.read(n).decode("utf-8", "replace"))
                    return self._send(200, "application/json", b'{"ok":true}')
                kind = "playlist" if self.path.startswith("/api/push") else "restore" if self.path.startswith("/api/restore") else None
                if not kind:
                    return self._send(404, "text/plain", b"Not found")
                try:
                    data = json.loads(self.rfile.read(n).decode("utf-8"))
                except Exception:
                    return self._send(400, "application/json", b'{"error":"Invalid request"}')
                if str(data.get("k")) != server_self.key:
                    return self._send(403, "application/json",
                                      json.dumps({"error": "Wrong code – check the 4 digits on the TV."}).encode())
                data.pop("k", None)
                server_self.received.emit(kind, json.dumps(data))
                self._send(200, "application/json", b'{"ok":true}')

        for port in range(8099, 8110):
            try:
                self.httpd = ThreadingHTTPServer(("0.0.0.0", port), Handler)
                self.port = port
                break
            except OSError:
                continue
        if self.httpd:
            threading.Thread(target=self.httpd.serve_forever, daemon=True).start()

    def info(self):
        ip = local_ip()
        if not (ip and self.port):
            return ""
        return json.dumps({"url": "http://%s:%d" % (ip, self.port), "key": self.key, "pm": self.pm_token})

    def stop(self):
        if self.httpd:
            self.httpd.shutdown()


# ════════════════════════════════════════════════════════════════════
#  VLC player window with control bar (live: zapping, VOD: seek / resume)
# ════════════════════════════════════════════════════════════════════
LABELS = {
    "en": {"autoown": "The video already has subtitles in your language", "autosearch": "Looking for subtitles…", "autonone": "No subtitles found", "autosub": "Subtitles switched on automatically", "backup": "⚠ Channel not answering – trying a backup source", "info": "ℹ Signal", "multi": "▣ 2 channels", "pick2": "Second channel", "multihelp": "◀ ▶ picks the sound · ▲▼ changes channel · Esc closes the second", "sync": "⏱ Subtitle timing", "earlier": "Earlier", "later": "Later", "reset": "Reset", "fixed": "timing fixed automatically", "audio": "🎧 Audio", "subs": "💬 Subtitles", "off": "Off", "load": "📂 Load subtitle file…", "none": "No tracks",
           "err": "⚠ This stream could not be played\n(offline, or account limit reached)", "subfiles": "Subtitles",
           "prev": "Previous channel", "next": "Next channel", "pause": "Play / pause", "back": "Back 10 s",
           "fwd": "Forward 30 s", "full": "Fullscreen", "close": "Close (Esc)", "vol": "Volume",
           "last": "Previous channel (←)", "noprev": "No previous channel",
           "online": "🌐 Search subtitles on the internet", "searching": "🌐 Searching subtitles…", "notfound": "No subtitles found on the internet"},
    "el": {"autoown": "Το βίντεο έχει ήδη υπότιτλους στη γλώσσα σου", "autosearch": "Ψάχνω υπότιτλους…", "autonone": "Δεν βρέθηκαν υπότιτλοι", "autosub": "Υπότιτλοι μπήκαν αυτόματα", "backup": "⚠ Το κανάλι δεν απαντά – δοκιμάζω εφεδρική πηγή", "info": "ℹ Σήμα", "multi": "▣ 2 κανάλια", "pick2": "Δεύτερο κανάλι", "multihelp": "◀ ▶ αλλάζει ποιο ακούγεται · ▲▼ αλλάζει κανάλι · Esc κλείνει το δεύτερο", "sync": "⏱ Συγχρονισμός υποτίτλων", "earlier": "Νωρίτερα", "later": "Αργότερα", "reset": "Μηδενισμός", "fixed": "διορθώθηκε αυτόματα ο χρόνος", "audio": "🎧 Ήχος", "subs": "💬 Υπότιτλοι", "off": "Κλειστό", "load": "📂 Φόρτωση αρχείου υποτίτλων…", "none": "Δεν υπάρχουν",
           "err": "⚠ Αυτή η ροή δεν παίζει\n(εκτός λειτουργίας ή όριο συνδέσεων)", "subfiles": "Υπότιτλοι",
           "prev": "Προηγούμενο κανάλι", "next": "Επόμενο κανάλι", "pause": "Αναπαραγωγή / παύση", "back": "Πίσω 10″",
           "fwd": "Μπροστά 30″", "full": "Πλήρης οθόνη", "close": "Κλείσιμο (Esc)", "vol": "Ένταση",
           "last": "Προηγούμενο κανάλι (←)", "noprev": "Δεν υπάρχει προηγούμενο κανάλι",
           "online": "🌐 Αναζήτηση υποτίτλων στο internet", "searching": "🌐 Ψάχνω υπότιτλους…", "notfound": "Δεν βρέθηκαν υπότιτλοι στο internet"},
    "de": {"autoown": "Das Video hat schon Untertitel in deiner Sprache", "autosearch": "Suche Untertitel…", "autonone": "Keine Untertitel gefunden", "autosub": "Untertitel automatisch eingeschaltet", "backup": "⚠ Sender antwortet nicht – versuche Ersatzquelle", "info": "ℹ Signal", "multi": "▣ 2 Sender", "pick2": "Zweiter Sender", "multihelp": "◀ ▶ wählt den Ton · ▲▼ wechselt Sender · Esc schließt den zweiten", "sync": "⏱ Untertitel synchronisieren", "earlier": "Früher", "later": "Später", "reset": "Zurücksetzen", "fixed": "Timing automatisch korrigiert", "audio": "🎧 Ton", "subs": "💬 Untertitel", "off": "Aus", "load": "📂 Untertiteldatei laden…", "none": "Keine Spuren",
           "err": "⚠ Dieser Stream kann nicht abgespielt werden\n(offline oder Verbindungslimit erreicht)", "subfiles": "Untertitel",
           "prev": "Vorheriger Sender", "next": "Nächster Sender", "pause": "Abspielen / Pause", "back": "10 s zurück",
           "fwd": "30 s vor", "full": "Vollbild", "close": "Schließen (Esc)", "vol": "Lautstärke",
           "last": "Vorheriger Sender (←)", "noprev": "Kein vorheriger Sender",
           "online": "🌐 Untertitel im Internet suchen", "searching": "🌐 Suche Untertitel…", "notfound": "Keine Untertitel im Internet gefunden"},
}

BAR_STYLE = """
QWidget#bar { background: #14171f; }
QLabel { color: #e8e8e8; font-size: 15px; background: transparent; }
QLabel#title { font-size: 17px; font-weight: bold; }
QPushButton { background: #232835; color: #e8e8e8; border: 1px solid #333a49; border-radius: 7px;
              padding: 7px 12px; font-size: 15px; }
QPushButton:hover { background: #2f6fed; border-color: #2f6fed; }
QSlider::groove:horizontal { height: 6px; background: #3a3f4b; border-radius: 3px; }
QSlider::sub-page:horizontal { background: #2f6fed; border-radius: 3px; }
QSlider::handle:horizontal { width: 14px; margin: -5px 0; background: #ffffff; border-radius: 7px; }
QMenu { background: #1f232d; color: #e8e8e8; border: 1px solid #333a49; font-size: 15px; }
QMenu::item { padding: 7px 22px; }
QMenu::item:selected { background: #2f6fed; }
"""


LANG_CODES = {"el": "el,gre,ell,greek", "en": "en,eng,english", "de": "de,ger,deu,german", "fr": "fr,fre,fra,french",
              "it": "it,ita,italian", "es": "es,spa,spanish", "tr": "tr,tur,turkish"}


def fmt_ms(ms):
    s = max(0, int(ms or 0) // 1000)
    return "%d:%02d:%02d" % (s // 3600, s % 3600 // 60, s % 60) if s >= 3600 else "%d:%02d" % (s // 60, s % 60)


# ───────────── free subtitle search (no account / no key): GreekSubs.net, Subtitles.gr, Podnapisi.net ─────────────
def _sub_delays(new=None):
    """per film / episode subtitle shift, kept next to the program"""
    f = Path(tempfile.gettempdir()) / "freeiptv-subdelays.json"
    try:
        f = Path(os.environ.get("APPDATA") or Path.home()) / "FreeIPTV" / "subdelays.json"
    except Exception:
        pass
    if new is not None:
        try:
            f.parent.mkdir(parents=True, exist_ok=True)
            f.write_text(json.dumps(new))
        except Exception:
            pass
        return new
    try:
        return json.loads(f.read_text())
    except Exception:
        return {}


class SubSearch:
    UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
    GS = "https://greeksubs.net/"
    SG = "http://gr.greek-subtitles.com/"
    SG_DL = "http://www.greeksubtitles.info/getp.php?id="
    PN = "https://www.podnapisi.net/subtitles/"
    STOP = {"the", "a", "an", "and", "of"}

    @classmethod
    def _opener(cls):
        import http.cookiejar, urllib.request
        jar = http.cookiejar.CookieJar()
        return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar)), jar

    @classmethod
    def _get(cls, opener, url, data=None, referer=None, extra=None):
        import urllib.request
        parts = urllib.parse.urlsplit(url)
        url = urllib.parse.urlunsplit((parts.scheme, parts.netloc, urllib.parse.quote(urllib.parse.unquote(parts.path), safe="/%:"), parts.query, ""))
        req = urllib.request.Request(url, data=data, headers={"User-Agent": cls.UA, "Accept-Language": "el-GR,el;q=0.9,en;q=0.8"})
        if referer:
            req.add_header("Referer", referer)
        for k, v in (extra or {}).items():
            req.add_header(k, v)
        return opener.open(req, timeout=25).read()

    @staticmethod
    def _html(s):
        import html as _h
        return _h.unescape(s)

    @classmethod
    def words(cls, s):
        return [w for w in re.split(r"[\W_]+", s.lower()) if w and w not in cls.STOP]

    @classmethod
    def norm(cls, s):
        return "".join(cls.words(s))

    @classmethod
    def score(cls, want, got):
        a, b = cls.words(want), cls.words(got)
        if not a or not b:
            return 0
        if "".join(a) == "".join(b):
            return 100
        hit = sum(1 for w in a if w in b)
        extra = sum(1 for w in b if w not in a)
        return max(0, hit * 100 // len(a) - extra * 8)

    @staticmethod
    def ep_re(season, episode):
        return re.compile(r"(?i)(?<![0-9])(s0?%d[ ._-]*e?0?%d|0?%dx0?%d)(?![0-9])" % (season, episode, season, episode))

    @classmethod
    def has_title(cls, release, title):
        r = cls.words(release)
        return all(w in r for w in cls.words(title))

    @staticmethod
    def _sec(page):
        m = re.search(r'<input[^>]*id="secCode"[^>]*value="([^"]+)"', page) or re.search(r'<input[^>]*value="([^"]+)"[^>]*id="secCode"', page)
        return m.group(1) if m else ""

    @staticmethod
    def looks_html(b):
        h = b[:300].decode("latin-1", "replace").strip().lower()
        return h.startswith("<!doctype") or h.startswith("<html") or "<head" in h or "<body" in h

    # ── GreekSubs.net ──
    @classmethod
    def greeksubs(cls, title, year, season, episode):
        out = []
        op, jar = cls._opener()
        cls._get(op, cls.GS)
        best, best_sc = None, 0
        for kw in (title, re.sub(r"(?i)^(the|a|an)\s+", "", title)):
            page = cls._get(op, cls.GS + "search/" + urllib.parse.quote_plus(kw)).decode("utf-8", "replace")
            for link, inner in re.findall(r'<a[^>]*href="(' + re.escape(cls.GS) + r'view/[^"]+)"[^>]*>([\s\S]*?)</a>', page, re.I):
                if "season-pack" in link.lower() or ":season:" in link.lower():
                    continue
                m = re.search(r'movie-title-tooltip"[^>]*>\s*<div[^>]*>\s*([^<>]+?)\s*</div>', inner)
                name = m.group(1) if m else re.sub(r".*/subtitle-for-", "", link).replace("-", " ")
                sc = cls.score(title, re.sub(r"\s*\(.*?\)\s*", " ", cls._html(name)))
                if sc > best_sc:
                    best, best_sc = link, sc
            if best_sc >= 90:
                break
        if best_sc < 60:
            return out
        frames = [best]
        if season:
            show = cls._get(op, best).decode("utf-8", "replace")
            links = [urllib.parse.urljoin(cls.GS, h) for h in re.findall(r'href="([^"]+)"', show)]
            ep = re.compile(r"season-%d-episode-%d(?!\d)" % (season, episode), re.I)
            pack = re.compile(r"season-%d(?!\d).*?(complete[-_]pack|season[-_]pack)" % season, re.I)
            frames = [x for x in (next((l for l in links if "/view/" in l.lower() and ep.search(l)), None),
                                  next((l for l in links if "/view/" in l.lower() and pack.search(l)), None)) if x]
        sess = next((c.value for c in jar if c.name == "PHPSESSID"), "")
        for frame in frames:
            page = cls._get(op, frame, referer=frame).decode("utf-8", "replace")
            sec = cls._sec(page)
            tb = re.search(r"<tbody>([\s\S]*?)</tbody>", page, re.I)
            if not sec or not tb:
                continue
            ref = (re.search(r"/view/([^/]+)/", frame) or [None, ""])[1]
            for row in re.findall(r"<tr>([\s\S]*?)</tr>", tb.group(1), re.I):
                if 'alt="el"' not in row:
                    continue
                tok = re.search(r"downloadMe\('([\w-]+)'", row)
                d = re.search(r"</button></td>\s*<td><span[^>]*>([^<]+)</span></td>\s*<td>([^<]+)</td>", row, re.I)
                if tok and d:
                    out.append({"source": "GreekSubs", "lang": "el", "label": cls._html(d.group(2).strip()) + (" (pack)" if "pack" in frame.lower() else ""),
                                "dl": int(re.sub(r"\D", "", d.group(1)) or 0),
                                "frame": frame, "dll": cls.GS + "dll/" + tok.group(1) + "/0/" + sec, "sess": sess, "ref": ref})
        return out

    # ── Subtitles.gr ──
    @classmethod
    def subtitlesgr(cls, title, year, season, episode):
        out, seen = [], set()
        if season:
            qs = [title + " S%02dE%02d" % (season, episode), title + " %dx%02d" % (season, episode)]
        else:
            qs = ([title + " " + year] if year else []) + [title]
        ep = cls.ep_re(season, episode) if season else None
        anyep = re.compile(r"(?i)\bs\d{1,2}\s*e\d{1,2}\b|\b\d{1,2}x\d{2}\b")
        op, _ = cls._opener()
        for q in qs:
            try:
                page = cls._get(op, cls.SG + "search.php?name=" + urllib.parse.quote_plus(q)).decode("utf-8", "replace")
            except Exception:
                continue
            for row in re.findall(r"<tr[^>]*\son\w+=[^>]*>([\s\S]*?)</tr>", page, re.I):
                if "flags/el.gif" not in row:
                    continue
                a = re.search(r"""<a[^>]*href=['"]?([^'" >]+)['"]?[^>]*onclick=['"]?runme[^>]*>([\s\S]*?)</a>""", row, re.I) or \
                    re.search(r"""<a[^>]*onclick=['"]?runme[^>]*href=['"]?([^'" >]+)['"]?[^>]*>([\s\S]*?)</a>""", row, re.I)
                if not a:
                    continue
                ids = re.findall(r"/(\d+)/", a.group(1).rstrip("/") + "/")
                name = cls._html(" ".join(re.sub(r"<.+?>", " ", a.group(2)).split()))
                if not ids or ids[-1] in seen:
                    continue
                seen.add(ids[-1])
                if ep and not ep.search(name):
                    continue
                if not cls.has_title(name, title) or (not season and anyep.search(name)):
                    continue
                dl = re.search(r"""class=['"]?latest_downloads['"]?[^>]*>([\s\S]*?)</td>""", row, re.I)
                out.append({"source": "Subtitles.gr", "lang": "el", "label": name,
                            "dl": int(re.sub(r"\D", "", dl.group(1)) or 0) if dl else 0, "id": ids[-1]})
            if len(out) >= 25:
                break
        return out

    # ── Podnapisi ──
    @classmethod
    def podnapisi(cls, title, year, season, episode, langs):
        out, seen = [], set()
        tries = ([(title, year)] if year and not season else []) + [(title, "")]
        op, _ = cls._opener()
        for t, y in tries:
            for lang in [l.strip() for l in (langs or "el,en").split(",") if l.strip()]:
                params = {"sXML": 1, "sL": lang, "sK": t}
                if y:
                    params["sY"] = y
                if season:
                    params["sTS"], params["sTE"] = season, episode
                try:
                    xml = cls._get(op, cls.PN + "search/old?" + urllib.parse.urlencode(params)).decode("utf-8", "replace")
                except Exception:
                    continue
                for b in re.findall(r"<subtitle>(.*?)</subtitle>", xml, re.S):
                    f = lambda tag: cls._html((re.search("<%s>(.*?)</%s>" % (tag, tag), b, re.S) or [None, ""])[1].replace("<![CDATA[", "").replace("]]>", "")).strip()
                    pid = f("pid")
                    if pid and pid not in seen and len(out) < 40:
                        seen.add(pid)
                        out.append({"source": "Podnapisi", "lang": f("language") or lang, "label": (f("release").split() or [f("title")])[0],
                                    "dl": int(re.sub(r"\D", "", f("downloads")) or 0), "pid": pid})
            if out:
                break
        return out

    @classmethod
    def search(cls, title, year="", season=0, episode=0, langs="el,en"):
        res = {"gs": [], "sg": [], "pn": []}

        def run(key, fn, *a):
            try:
                res[key] = fn(*a)
            except Exception:
                pass
        jobs = [("pn", cls.podnapisi, title, year, season, episode, langs)]
        if "el" in (langs or "el"):
            jobs += [("gs", cls.greeksubs, title, year, season, episode), ("sg", cls.subtitlesgr, title, year, season, episode)]
        th = [threading.Thread(target=run, args=j, daemon=True) for j in jobs]
        for t in th:
            t.start()
        end = time.time() + 25                     # a slow site does not hold up the others
        for t in th:
            t.join(max(0.1, end - time.time()))
        return [x for k in ("gs", "sg", "pn") for x in sorted(res[k], key=lambda r: -r["dl"])]

    @classmethod
    def search_all(cls, titles, year="", season=0, episode=0, langs="el,en"):
        tries = []

        def add(t):
            t = (t or "").strip()
            if len(t) >= 3 and all(cls.norm(x) != cls.norm(t) for x in tries):
                tries.append(t)
        for t in titles:
            add(t)
        for t in list(tries):
            add(re.split(r"\s+[-:|]\s+|:|\s+\(", t)[0])
            add(re.sub(r"(?i)^(the|a|an)\s+", "", t))
        until = time.time() + 40                   # never longer than ~40 s in total
        for t in tries:
            if time.time() > until:
                break
            r = cls.search(t, year, season, episode, langs)
            if r:
                return r
        return []

    # ── download ──
    @classmethod
    def download(cls, r, season=0, episode=0):
        op, jar = cls._opener()
        if r["source"] == "GreekSubs":
            with cls.GS_LOCK:           # the download code is valid for one page view only: one at a time
                ck = {"Cookie": "PHPSESSID=" + r["sess"]} if r["sess"] else {}
                dll = r["dll"]
                try:          # the code changes on every page view – read the page again right before
                    sec = cls._sec(cls._get(op, r["frame"], referer=r["frame"], extra=ck).decode("utf-8", "replace"))
                    if sec:
                        dll = re.sub(r"/[^/]+$", "/" + sec, dll)
                except Exception:
                    pass
                data = cls._get(op, dll, referer=r["frame"], extra=ck)
                if cls.looks_html(data):
                    init = data.decode("utf-8", "replace")
                    uid = re.search(r'<input[^>]*name="uid"[^>]*value="([^"]*)"', init)
                    outn = re.search(r'<input[^>]*name="output"[^>]*value="([^"]*)"', init)
                    body = urllib.parse.urlencode({"langcode": "el", "uid": uid.group(1) if uid else r["ref"],
                                                   "output": (outn.group(1) if outn else r["label"] + ".srt").lower(), "dll": "1"}).encode()
                    ck["Origin"] = cls.GS.rstrip("/")
                    data = cls._get(op, dll, data=body, referer=dll, extra=ck)
        elif r["source"] == "Subtitles.gr":
            data = cls._get(op, cls.SG_DL + r["id"], referer=cls.SG)
        else:
            data = cls._get(op, cls.PN + r["pid"] + "/download")
        data = cls.unpack(data, season, episode)
        if not data or len(data) < 10 or cls.looks_html(data):
            raise Exception("no subtitle in file")
        return data

    SUBEXT = (".srt", ".sub", ".ass", ".ssa", ".vtt")

    @classmethod
    def _pick(cls, files, season, episode):
        """files: [(name, bytes)] → subtitle for this episode, else the first, else an inner archive"""
        want = cls.ep_re(season, episode) if season else None
        subs = [(n, b) for n, b in files if n.lower().endswith(cls.SUBEXT)]
        for n, b in subs:
            if want is None or want.search(n):
                return b
        if subs:
            return subs[0][1]
        inner = [b for n, b in files if n.lower().endswith((".zip", ".rar"))]
        return inner[0] if inner else None

    @classmethod
    def unpack(cls, data, season, episode, depth=0):
        if not data or depth > 3:
            return data
        if data[:2] == b"PK":
            import io, zipfile
            z = zipfile.ZipFile(io.BytesIO(data))
            files = [(n, z.read(n)) for n in z.namelist() if n.lower().endswith(cls.SUBEXT + (".zip", ".rar"))]
            return cls.unpack(cls._pick(files, season, episode), season, episode, depth + 1)
        if data[:4] == b"Rar!":
            return cls.unpack(cls._pick(cls._unrar(data), season, episode), season, episode, depth + 1)
        return data

    @staticmethod
    def _unrar(data):
        """RAR: Windows 10/11 has tar.exe (libarchive) that opens RAR; else the rarfile module if installed"""
        import shutil, subprocess
        tmp = Path(tempfile.mkdtemp(prefix="freeiptv-rar-"))
        try:
            arc = tmp / "subs.rar"
            arc.write_bytes(data)
            out = tmp / "x"
            out.mkdir()
            tar = shutil.which("tar")
            ok = False
            if tar:
                try:
                    subprocess.run([tar, "-xf", str(arc), "-C", str(out)], capture_output=True, timeout=30,
                                   creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                    ok = any(out.rglob("*"))
                except Exception:
                    ok = False
            if not ok:
                try:
                    import rarfile
                    rarfile.RarFile(str(arc)).extractall(str(out))
                except Exception:
                    return []
            return [(str(f.relative_to(out)), f.read_bytes()) for f in out.rglob("*") if f.is_file()]
        finally:
            shutil.rmtree(tmp, ignore_errors=True)

    # ── 💬 automatic subtitles: searched early and kept ready (all candidates downloaded at the same time) ──
    JOBS = {}
    GS_LOCK = threading.Lock()

    @classmethod
    def prefetch(cls, titles, year, season, episode, lang):
        k = "%s|%s|%s|%s" % ((titles[0] if titles else "").lower(), season, episode, lang)
        job = cls.JOBS.get(k)
        if job and time.time() - job["t"] < 3 * 3600:
            return job
        job = {"t": time.time(), "searched": False, "done": False, "texts": {}}
        cls.JOBS[k] = job

        def run():
            try:
                found = [r for r in cls.search_all(titles, year, season, episode, lang) if (r.get("lang") or "").lower() == lang]
            except Exception:
                found = []
            job["searched"] = True

            def dl(r):
                try:
                    data = cls.download(r, season, episode)
                    try:
                        txt = data.decode("utf-8")
                    except UnicodeDecodeError:
                        txt = data.decode("cp1253" if lang == "el" else "cp1252", "replace")
                    job["texts"][id(r)] = (r, txt)
                except Exception:
                    pass
            th = [threading.Thread(target=dl, args=(r,), daemon=True) for r in found[:6]]
            for t in th:
                t.start()
            for t in th:
                t.join(60)
            job["done"] = True
        threading.Thread(target=run, daemon=True).start()
        return job

    # ── which downloaded subtitle fits this video (ends just before the video's end credits, same 720p/1080p) ──
    @classmethod
    def last_cue(cls, srt):
        ms = [int(m.group(1)) * 3600000 + int(m.group(2)) * 60000 + int(m.group(3)) * 1000 + int(m.group(4)) for m in cls.TIME.finditer(srt)]
        return max(ms) if ms else 0

    @staticmethod
    def res_tag(label):
        m = re.search(r"(?i)(2160|1080|720|576|480)[pi]|\b(4k|uhd)\b", label or "")
        return "" if not m else (m.group(1) + "p" if m.group(1) else "2160p")

    @classmethod
    def fit_score(cls, srt, label, video_ms, video_res, downloads):
        last = cls.last_cue(srt)
        if last <= 0:
            return -1000
        score = 0
        if video_ms and video_ms > 60000:
            gap = video_ms - last
            if -15000 <= gap <= 12 * 60000:
                score += 100 - int(min(60, max(0, gap) / 10000))
            elif cls.fix_drift(srt, video_ms) != srt:
                score += 55
            else:
                score += 25 if gap > 0 else 5
        tag = cls.res_tag(label)
        if video_res and tag == video_res:
            score += 15
        elif tag and video_res:
            score -= 5
        import math
        return score + min(10, int(round(math.log10(max(1, downloads)) * 3)))

    # ── automatic timing fix (23.976 ↔ 25 fps drift) ──
    TIME = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,.](\d{3})")

    @classmethod
    def fix_drift(cls, srt, video_ms):
        if not video_ms or video_ms <= 60000:
            return srt
        ms = lambda m: int(m.group(1)) * 3600000 + int(m.group(2)) * 60000 + int(m.group(3)) * 1000 + int(m.group(4))
        last = max((ms(m) for m in cls.TIME.finditer(srt)), default=0)
        if last <= video_ms * 1.01:
            return srt
        for r in (23.976 / 24, 24 / 25, 23.976 / 25):          # smallest change first
            if video_ms * 0.85 <= last * r <= video_ms * 1.005:
                def sub(m):
                    t = round(ms(m) * r)
                    return "%02d:%02d:%02d,%03d" % (t // 3600000, t // 60000 % 60, t // 1000 % 60, t % 1000)
                return cls.TIME.sub(sub, srt)
        return srt


class PlayerWindow(QWidget):
    finished = Signal(str)
    _vlc_event = Signal(str)
    found_subs = Signal(object)
    sub_ready = Signal(str, str)

    def __init__(self, instance, payload):
        super().__init__()
        self.found_subs.connect(self._show_found_subs)
        self.sub_ready.connect(self._apply_found_sub)
        self.setWindowTitle(APP_NAME)
        self.setObjectName("player")
        self.setStyleSheet("QWidget#player { background:#000; }")
        self.setFocusPolicy(Qt.StrongFocus)
        self.L = LABELS.get(payload.get("lang"), LABELS["en"])
        self.payload_lang = payload.get("lang") or "en"
        self.inst = instance
        self.items = payload.get("items") or []
        self.index = max(0, min(int(payload.get("index") or 0), len(self.items) - 1))
        self.live = bool(payload.get("live"))
        self.start_ms = int(payload.get("startMs") or 0)
        self.prev_index = int(payload.get("prev", -1) if payload.get("prev") is not None else -1)
        self.audio_lang = payload.get("audioLang") or ""
        self.sub_lang = payload.get("subLang") or ""
        self.cache_ms = int(payload.get("cacheMs") or (3000 if self.live else 12000))
        self.intro_sec = int(payload.get("introSec") or 0)
        self.subs = [x for x in (payload.get("subs") or []) if isinstance(x, dict) and x.get("url")]
        self.subq = payload.get("subq") or None          # what to search online for this film / episode
        self.auto_sub_lang = payload.get("autoSubs") or ""   # 💬 find subtitles in the background
        self.ua = (payload.get("ua") or "").strip() or USER_AGENT   # 🕵 4.2 · the playlist's own User-Agent
        self.dubbed = bool(payload.get("dubbed"))            # 🗣 already spoken in the subtitle language
        self.ended_all = False
        self.auto_done = False
        self.sub_urls = [x.get("url") for x in self.subs]
        self.done = False
        self.bound = False
        self.seeking = False
        self.last_activity = time.time()
        self.last_cursor = None

        self.video = QFrame(self)
        self.video.setStyleSheet("background:#000;")
        self.video.setAttribute(Qt.WA_NativeWindow)
        self.video.setMouseTracking(True)
        self.video.installEventFilter(self)

        self.alt_pos = {}
        self.play_at = 0
        self.last_good = 0
        self.info_on = False
        self.mp2 = None
        self.video2 = None
        self.index2 = -1
        self.sound = 0
        self.vwrap = QWidget(self)
        self.vbox = QHBoxLayout(self.vwrap)
        self.vbox.setContentsMargins(0, 0, 0, 0)
        self.vbox.setSpacing(2)
        self.vbox.addWidget(self.video, 1)

        self.bar = self._build_bar()
        lay = QVBoxLayout(self)
        lay.setContentsMargins(0, 0, 0, 0)
        lay.setSpacing(0)
        lay.addWidget(self.vwrap, 1)
        lay.addWidget(self.bar)

        self.mp = self.inst.media_player_new()
        self.mp.video_set_mouse_input(False)
        self.mp.video_set_key_input(False)
        self.mp.audio_set_volume(self.vol.value())
        ev = self.mp.event_manager()
        ev.event_attach(vlc.EventType.MediaPlayerEncounteredError, lambda e: self._vlc_event.emit("error"))
        ev.event_attach(vlc.EventType.MediaPlayerEndReached, lambda e: self._vlc_event.emit("end"))
        self._vlc_event.connect(self._on_vlc_event)

        self.timer = QTimer(self)
        self.timer.timeout.connect(self._tick)
        self.timer.start(400)

    # ---------- control bar ----------
    def _btn(self, text, tip, fn):
        b = QPushButton(text)
        b.setToolTip(tip)
        b.setFocusPolicy(Qt.NoFocus)          # keyboard always stays on the player
        b.setCursor(Qt.PointingHandCursor)
        b.clicked.connect(fn)
        return b

    def _build_bar(self):
        bar = QWidget(self)
        bar.setObjectName("bar")
        bar.setStyleSheet(BAR_STYLE)
        v = QVBoxLayout(bar)
        v.setContentsMargins(18, 10, 18, 12)
        v.setSpacing(8)

        top = QHBoxLayout()
        self.lbl_title = QLabel()
        self.lbl_title.setObjectName("title")
        self.lbl_info = QLabel()
        top.addWidget(self.lbl_title, 1)
        top.addWidget(self.lbl_info)
        v.addLayout(top)

        self.seek_row = QWidget()
        sr = QHBoxLayout(self.seek_row)
        sr.setContentsMargins(0, 0, 0, 0)
        self.seek = QSlider(Qt.Horizontal)
        self.seek.setRange(0, 1000)
        self.seek.setFocusPolicy(Qt.NoFocus)
        self.seek.sliderPressed.connect(lambda: setattr(self, "seeking", True))
        self.seek.sliderReleased.connect(self._seek_release)
        self.lbl_time = QLabel("0:00 / 0:00")
        sr.addWidget(self.seek, 1)
        sr.addWidget(self.lbl_time)
        v.addWidget(self.seek_row)

        row = QHBoxLayout()
        row.setSpacing(6)
        self.b_prev = self._btn("⏮", self.L["prev"], lambda: self.play_index(self.index - 1))
        self.b_pause = self._btn("⏯", self.L["pause"], self.toggle_pause)
        self.b_next = self._btn("⏭", self.L["next"], lambda: self.play_index(self.index + 1))
        self.b_last = self._btn("⇄", self.L["last"], self.last_channel)
        self.b_back = self._btn("⏪ 10", self.L["back"], lambda: self.seek_by(-10))
        self.b_fwd = self._btn("30 ⏩", self.L["fwd"], lambda: self.seek_by(30))
        self.b_audio = self._btn(self.L["audio"], self.L["audio"], lambda: self.track_menu("audio", self.b_audio))
        self.b_subs = self._btn(self.L["subs"], self.L["subs"], lambda: self.track_menu("spu", self.b_subs))
        self.b_intro = self._btn("⏭ Intro", "Skip intro (+%d s)" % self.intro_sec, self.skip_intro)
        self.b_multi = self._btn(self.L["multi"], self.L["multi"], self.pick_second)
        self.b_info = self._btn(self.L["info"], self.L["info"] + " (I)", self.toggle_info)
        for b in (self.b_prev, self.b_pause, self.b_next, self.b_last, self.b_back, self.b_fwd, self.b_intro, self.b_audio, self.b_subs, self.b_multi, self.b_info):
            row.addWidget(b)
        row.addStretch(1)
        row.addWidget(QLabel("🔊"))
        self.vol = QSlider(Qt.Horizontal)
        self.vol.setRange(0, 150)
        self.vol.setValue(80)
        self.vol.setFixedWidth(140)
        self.vol.setFocusPolicy(Qt.NoFocus)
        self.vol.setToolTip(self.L["vol"])
        self.vol.valueChanged.connect(lambda val: self.mp.audio_set_volume(val))
        row.addWidget(self.vol)
        row.addWidget(self._btn("⛶", self.L["full"], self.toggle_full))
        row.addWidget(self._btn("✕", self.L["close"], self.close))
        v.addLayout(row)

        live = self.live
        for w in (self.b_prev, self.b_next, self.b_last):
            w.setVisible(live and len(self.items) > 1)
        for w in (self.b_back, self.b_fwd, self.seek_row):
            w.setVisible(not live)
        self.b_intro.setVisible(not live and self.intro_sec > 0)
        self.b_multi.setVisible(live and len(self.items) > 1)
        return bar

    # ---------- ℹ signal ----------
    def toggle_info(self):
        self.info_on = not self.info_on
        self.osd(self.signal_info() if self.info_on else "", 2000 if self.info_on else 1)

    def signal_info(self):
        parts = []
        try:
            w, h = self.mp.video_get_size(0)
            if w and h:
                q = "4K" if h >= 2000 or w >= 3800 else "Full HD" if h >= 1000 else "HD" if h >= 700 else "SD"
                fps = self.mp.get_fps()
                parts.append("%dx%d %s%s" % (w, h, q, ("  %.0f fps" % fps) if fps else ""))
            m = self.mp.get_media()
            st = vlc.MediaStats()
            if m is not None and m.get_stats(st):
                kbps = st.input_bitrate * 8000.0
                parts.append(("%.1f Mbit/s" % (kbps / 1000)) if kbps >= 1000 else ("%.0f kbit/s" % kbps))
                if st.lost_pictures:
                    parts.append("lost frames %d" % st.lost_pictures)
        except Exception:
            pass
        parts.append("OK" if self.mp.is_playing() else "buffering…")
        return "  ·  ".join(parts)

    # ---------- ▣ two channels ----------
    def pick_second(self):
        if self.mp2:
            return self.close_second()
        menu = QMenu(self)
        menu.setStyleSheet(BAR_STYLE)
        for i, it in enumerate(self.items[:400]):
            a = menu.addAction("%d. %s" % (i + 1, it.get("title", "")))
            a.triggered.connect(lambda _=False, i=i: self.open_second(i))
        menu.exec(self.mapToGlobal(QPoint(self.width() // 2 - 150, 60)))
        self.setFocus()

    def open_second(self, i):
        self.video2 = QFrame(self.vwrap)
        self.video2.setStyleSheet("background:#000;")
        self.video2.setAttribute(Qt.WA_NativeWindow)
        self.vbox.addWidget(self.video2, 1)
        self.mp2 = self.inst.media_player_new()
        self.mp2.video_set_mouse_input(False)
        self.mp2.video_set_key_input(False)
        wid = int(self.video2.winId())
        if sys.platform.startswith("win"):
            self.mp2.set_hwnd(wid)
        elif sys.platform == "darwin":
            self.mp2.set_nsobject(wid)
        else:
            self.mp2.set_xwindow(wid)
        self.index2 = i
        self.play_second()
        self.set_sound(0)
        self.osd(self.L["multihelp"], 5000)

    def play_second(self):
        self.index2 %= len(self.items)
        media = self.inst.media_new(self.items[self.index2]["url"])
        media.add_option(":http-user-agent=" + getattr(self, "ua", USER_AGENT))
        media.add_option(":http-reconnect")
        media.add_option(":network-caching=%d" % self.cache_ms)
        self.mp2.set_media(media)
        self.mp2.play()

    def set_sound(self, pane):
        self.sound = pane
        self.mp.audio_set_mute(pane != 0)
        if self.mp2:
            self.mp2.audio_set_mute(pane != 1)
            self.mp2.audio_set_volume(self.vol.value())
        idx = self.index if pane == 0 else self.index2
        self.osd("🔊 %d. %s" % (idx + 1, self.items[idx].get("title", "")), 2000)

    def close_second(self):
        if self.mp2:
            try:
                self.mp2.stop()
                self.mp2.release()
            except Exception:
                pass
        self.mp2 = None
        if self.video2:
            self.video2.setParent(None)
            self.video2.deleteLater()
        self.video2 = None
        self.mp.audio_set_mute(False)
        self.sound = 0

    def skip_intro(self):
        if self.intro_sec > 0:
            self.seek_by(self.intro_sec)
            self.osd("⏭ +%d s" % self.intro_sec, 1500)

    def show_bar(self):
        self.last_activity = time.time()
        if not self.bar.isVisible():
            self.bar.show()
            self.unsetCursor()
            self.video.unsetCursor()

    def _tick(self):
        cur = QCursor.pos()
        if self.last_cursor is not None and cur != self.last_cursor and self.isActiveWindow():
            self.show_bar()
        self.last_cursor = cur
        if not self.live and self.mp:
            t, d = self.mp.get_time(), self.mp.get_length()
            if d and d > 0 and not self.seeking:
                self.seek.setValue(int(1000 * max(0, t) / d))
            self.lbl_time.setText("%s / %s" % (fmt_ms(t), fmt_ms(d)))
        self.lbl_info.setText(time.strftime("%H:%M"))
        now = time.time()
        try:
            playing = self.mp.is_playing()
        except Exception:
            playing = True
        if playing:
            self.last_good = now
        if self.live and not playing and self.play_at and now - max(self.play_at, self.last_good) > 20 \
                and self.mp.get_state() != getattr(getattr(vlc, "State", None), "Paused", -1):
            self.play_at = now
            if not self.try_backup():
                self.osd(self.L["err"], 6000)
        if self.info_on and int(now * 2.5) % 3 == 0:
            self.osd(self.signal_info(), 2000)
        menu_open = QApplication.activePopupWidget() is not None
        if (self.isFullScreen() and self.bar.isVisible() and not menu_open and not self.seeking
                and time.time() - self.last_activity > 3):
            self.bar.hide()
            self.setCursor(Qt.BlankCursor)
            self.video.setCursor(Qt.BlankCursor)

    def _seek_release(self):
        self.seeking = False
        d = self.mp.get_length()
        if d and d > 0:
            self.mp.set_time(int(d * self.seek.value() / 1000))
        self.show_bar()

    def seek_by(self, sec):
        if not self.live:
            self.mp.set_time(max(0, self.mp.get_time() + sec * 1000))
            self.show_bar()

    def toggle_pause(self):
        self.mp.pause()
        self.show_bar()

    def toggle_full(self):
        self.showNormal() if self.isFullScreen() else self.showFullScreen()
        self.show_bar()

    def _tracks(self, kind):
        if kind == "audio":
            tracks, cur = self.mp.audio_get_track_description(), self.mp.audio_get_track()
        else:
            tracks, cur = self.mp.video_get_spu_description(), self.mp.video_get_spu()
        out = []
        for tid, name in (tracks or []):
            name = name.decode("utf-8", "replace") if isinstance(name, bytes) else str(name)
            if kind == "audio" and tid < 0:
                continue                      # "Disable" would just mute the sound
            if tid < 0 or name.lower() in ("disable", "deaktivieren"):
                name = self.L["off"]
            out.append((tid, name))
        return out, cur

    def track_menu(self, kind, button):
        self.show_bar()
        menu = QMenu(self)
        menu.setStyleSheet(BAR_STYLE)
        tracks, cur = self._tracks(kind)
        if kind == "spu" and not any(t[0] < 0 for t in tracks):
            tracks = [(-1, self.L["off"])] + tracks
        for tid, name in tracks:
            a = menu.addAction(name)
            a.setCheckable(True)
            a.setChecked(tid == cur)
            if kind == "audio":
                a.triggered.connect(lambda _=False, t=tid: (self.mp.audio_set_track(t), self.osd("🎧 " + dict(tracks).get(t, ""), 1500)))
            else:
                a.triggered.connect(lambda _=False, t=tid: (self.mp.video_set_spu(t), self.osd("💬 " + dict(tracks).get(t, ""), 1500)))
        if kind == "audio" and not tracks:
            menu.addAction(self.L["none"]).setEnabled(False)
        if kind == "spu":
            menu.addSeparator()
            if self.subq and not self.live:
                menu.addAction(self.L["online"]).triggered.connect(self.online_subtitles)
            sync = menu.addMenu("%s  (%+.1f s)" % (self.L["sync"], getattr(self, "sub_delay", 0) / 1000.0))
            sync.setStyleSheet(BAR_STYLE)
            for st in (-2000, -500, -100, 100, 500, 2000):
                lbl = ("⏪ %s  %.1f s" % (self.L["earlier"], st / 1000.0)) if st < 0 else ("⏩ %s  +%.1f s" % (self.L["later"], st / 1000.0))
                sync.addAction(lbl).triggered.connect(lambda _=False, st=st: self.shift_subs(st))
            sync.addAction("↺ " + self.L["reset"]).triggered.connect(lambda _=False: self.shift_subs(None))
            menu.addAction(self.L["load"]).triggered.connect(self.load_subtitle_file)
        menu.exec(button.mapToGlobal(button.rect().topLeft()) - QPoint(0, menu.sizeHint().height()))
        self.setFocus()

    # ---------- 💬 automatic subtitles (background) ----------
    def _has_own_sub(self, lang):
        names = {"el": ("greek", "ελλην", "gre", "ell"), "en": ("english", "eng"), "de": ("german", "deutsch", "ger", "deu"),
                 "fr": ("french", "fre", "fra"), "it": ("italian", "ita"), "es": ("spanish", "spa"), "tr": ("turkish", "tur")}.get(lang, (lang,))
        try:
            for tid, n in self.mp.video_get_spu_description() or []:
                if tid < 0:
                    continue
                n = (n.decode("utf-8", "replace") if isinstance(n, bytes) else str(n)).lower()
                if any(x in n for x in names):
                    return True
        except Exception:
            pass
        return False

    def _auto_subs(self):
        if self.done:
            return
        if self.dubbed:
            self.osd("🗣 " + {"el": "Μεταγλωττισμένο στη γλώσσα σου – δεν χρειάζονται υπότιτλοι", "de": "In deiner Sprache synchronisiert – keine Untertitel nötig"}.get(self.payload_lang, "Dubbed in your language – no subtitles needed"), 5000)
            return
        q, lang = self.subq or {}, self.auto_sub_lang
        key = self._cur_key()
        cached = Path(tempfile.gettempdir()) / ("freeiptv-auto-%x.srt" % (hash(key + lang) & 0xffffffff))
        if cached.exists() and cached.stat().st_size > 50 and key:
            QTimer.singleShot(1500, lambda: (not self._has_own_sub(lang)) and self.sub_ready.emit(str(cached), "💬 " + self.L.get("autosub", "")))
            return
        titles = [q.get("query", "")] + list(q.get("alts") or [])
        job = SubSearch.prefetch(titles, str(q.get("year") or ""), int(q.get("season") or 0), int(q.get("episode") or 0), lang)
        self.osd("💬 " + self.L.get("autosearch", "…"), 8000)

        def work():
            t0, seen, best, best_score, best_label = time.time(), set(), None, -10 ** 9, ""
            while not self.done and time.time() - t0 < 45:
                length = self.mp.get_length()
                if (not length or length <= 0) and time.time() - t0 < 12:
                    time.sleep(0.3)
                    continue
                try:
                    w, h = self.mp.video_get_size(0)
                except Exception:
                    h = 0
                res = "2160p" if h >= 1800 else "1080p" if h >= 900 else "720p" if h >= 650 else "576p" if h >= 500 else "480p" if h else ""
                for rid, (r, txt) in list(job["texts"].items()):
                    if rid in seen:
                        continue
                    seen.add(rid)
                    sc = SubSearch.fit_score(txt, r["label"], length, res, r["dl"])
                    if sc > best_score:
                        best, best_score, best_label = txt, sc, r["label"]
                if best is not None and (best_score >= 100 or job["done"]):
                    if self._has_own_sub(lang):
                        self.sub_ready.emit("", "💬 " + self.L.get("autoown", ""))
                    else:
                        cached.write_text(SubSearch.fix_drift(best, length), encoding="utf-8")
                        self.sub_ready.emit(str(cached), "💬 ✔ " + self.L.get("autosub", "auto") + "\n" + best_label)
                    return
                if job["done"] and not job["texts"]:
                    break
                time.sleep(0.25)
            time.sleep(max(0, 2 - (time.time() - t0)))   # after the title message, not under it
            if not self.done:
                self.sub_ready.emit("", "💬 %s  (%s)" % (self.L.get("autonone", ""), lang.upper()))
        threading.Thread(target=work, daemon=True).start()

    def _pause_for_subs(self):
        """the film / episode waits while subtitles are searched and chosen"""
        self.subs_paused = False
        try:
            if self.mp.is_playing():
                self.mp.set_pause(1)
                self.subs_paused = True
        except Exception:
            pass

    def _resume_after_subs(self):
        if getattr(self, "subs_paused", False) and not self.done:
            self.subs_paused = False
            try:
                self.mp.set_pause(0)
            except Exception:
                pass

    def online_subtitles(self):
        """GreekSubs, Subtitles.gr, Podnapisi: free, no key"""
        self._pause_for_subs()
        self.osd("⏸ " + self.L["searching"], 30000)
        q = self.subq

        def work():
            found = SubSearch.search_all([q.get("query", "")] + list(q.get("alts") or []), str(q.get("year") or ""),
                                         int(q.get("season") or 0), int(q.get("episode") or 0), q.get("langs") or "el,en")
            self.found_subs.emit(found)

        threading.Thread(target=work, daemon=True).start()

    def _show_found_subs(self, found):
        if not found:
            self.osd(self.L["notfound"], 3500)
            self._resume_after_subs()
            return
        self.osd("", 1)
        menu = QMenu(self)
        menu.setStyleSheet(BAR_STYLE)
        for s in found:
            a = menu.addAction("%s · %s · %s%s" % (s["lang"].upper(), s["source"], s["label"], ("   ⬇%d" % s["dl"]) if s["dl"] else ""))
            a.triggered.connect(lambda _=False, s=s: threading.Thread(target=self._load_found_sub, args=(s,), daemon=True).start())
        chosen = menu.exec(self.mapToGlobal(QPoint(self.width() // 2 - 200, self.height() // 4)))
        if chosen is None:                      # closed without choosing
            self._resume_after_subs()
        self.setFocus()

    def _apply_found_sub(self, path, msg):
        if path:
            try:
                self.mp.add_slave(vlc.MediaSlaveType.subtitle, Path(path).as_uri(), True)
                self.sub_delay = int(_sub_delays().get(self._cur_key(), 0))
                self.mp.video_set_spu_delay(self.sub_delay * 1000)
            except Exception:
                msg = "💬 ✖"
        self.osd(msg, 7000 if not path else 4000)
        self._resume_after_subs()

    def _cur_key(self):
        try:
            return self.items[self.index].get("key", "") or ""
        except Exception:
            return ""

    def shift_subs(self, step_ms):
        """subtitles too early / too late: shift them, remembered for this film / episode"""
        self.sub_delay = 0 if step_ms is None else getattr(self, "sub_delay", 0) + step_ms
        try:
            self.mp.video_set_spu_delay(self.sub_delay * 1000)
        except Exception:
            pass
        d = _sub_delays()
        d[self._cur_key()] = self.sub_delay
        _sub_delays(d)
        self.osd("⏱ %+.1f s" % (self.sub_delay / 1000.0), 1500)

    def _load_found_sub(self, r):
        q = self.subq or {}
        try:
            data = SubSearch.download(r, int(q.get("season") or 0), int(q.get("episode") or 0))
            try:
                txt = data.decode("utf-8")
            except UnicodeDecodeError:
                txt = data.decode("cp1253" if r["lang"] == "el" else "cp1252", "replace")
            fixed = SubSearch.fix_drift(txt, self.mp.get_length())
            f = Path(tempfile.gettempdir()) / ("freeiptv-sub-%d.srt" % (int(time.time() * 1000) % 100000))
            f.write_text(fixed, encoding="utf-8")
            self.sub_ready.emit(str(f), "💬 ✔ " + r["label"] + ("\n⏱ " + self.L["fixed"] if fixed != txt else ""))
        except Exception:
            self.sub_ready.emit("", "💬 ✖ " + r["source"])

    def load_subtitle_file(self):
        path, _ = QFileDialog.getOpenFileName(self, self.L["subfiles"], str(Path.home()),
                                              "Subtitles (*.srt *.ass *.ssa *.sub *.vtt);;*.*")
        if path:
            try:
                self.mp.add_slave(vlc.MediaSlaveType.subtitle, Path(path).as_uri(), True)
                self.osd("💬 " + Path(path).name, 2500)
            except Exception:
                pass
        self.setFocus()

    # ---------- playback ----------
    def _bind(self):
        wid = int(self.video.winId())
        if sys.platform.startswith("win"):
            self.mp.set_hwnd(wid)
        elif sys.platform == "darwin":
            self.mp.set_nsobject(wid)
        else:
            self.mp.set_xwindow(wid)
        self.bound = True

    def osd(self, text, ms=3500):
        try:
            self.mp.video_set_marquee_int(vlc.VideoMarqueeOption.Enable, 1)
            self.mp.video_set_marquee_int(vlc.VideoMarqueeOption.Size, 34)
            self.mp.video_set_marquee_int(vlc.VideoMarqueeOption.Position, 5)      # top-left
            self.mp.video_set_marquee_int(vlc.VideoMarqueeOption.Timeout, ms)
            self.mp.video_set_marquee_int(vlc.VideoMarqueeOption.marquee_X, 40)
            self.mp.video_set_marquee_int(vlc.VideoMarqueeOption.marquee_Y, 30)
            self.mp.video_set_marquee_string(vlc.VideoMarqueeOption.Text, text)
        except Exception:
            pass

    def title(self):
        it = self.items[self.index]
        return ("%d.  %s" % (self.index + 1, it.get("title", ""))) if self.live else it.get("title", "")

    def play_index(self, i, start_ms=0):
        old = getattr(self, "index", None)
        self.index = i % len(self.items)
        if self.live and getattr(self, "_started", False) and old is not None and old != self.index:
            self.prev_index = old
        self._started = True
        media = self.inst.media_new(self.items[self.index]["url"])
        media.add_option(":http-user-agent=" + self.ua)
        media.add_option(":http-reconnect")
        media.add_option(":network-caching=%d" % self.cache_ms)
        if self.audio_lang:
            media.add_option(":audio-language=" + LANG_CODES.get(self.audio_lang, self.audio_lang))
        if self.sub_lang == "off" and (self.live or not self.sub_urls):
            media.add_option(":no-spu")
        elif self.sub_lang:
            media.add_option(":sub-language=" + LANG_CODES.get(self.sub_lang, self.sub_lang))
        if start_ms:
            media.add_option(":start-time=%.1f" % (start_ms / 1000.0))
        self.mp.set_media(media)
        self.mp.play()
        self.play_at = time.time()
        self.last_good = 0
        if not self.live and self.auto_sub_lang and self.subq and not self.subs and not self.auto_done:
            self.auto_done = True
            QTimer.singleShot(300, self._auto_subs)            # starts together with the picture
        if not self.live:
            for sub in self.subs:           # subtitles found online (zip from Podnapisi → .srt)
                threading.Thread(target=self._load_online_sub, args=(sub,), daemon=True).start()
        self.lbl_title.setText(self.title())
        self.setWindowTitle("%s — %s" % (self.title(), APP_NAME))
        self.show_bar()
        QTimer.singleShot(700, lambda: self.osd(self.title()))

    def _load_online_sub(self, sub):
        import io, tempfile, urllib.request, zipfile
        try:
            req = urllib.request.Request(sub["url"], headers={"User-Agent": "Mozilla/5.0 FreeIPTVPlayer"})
            data = urllib.request.urlopen(req, timeout=20).read()
            if sub.get("zip"):
                with zipfile.ZipFile(io.BytesIO(data)) as z:
                    names = [n for n in z.namelist() if n.lower().endswith((".srt", ".sub", ".ass", ".ssa", ".txt"))]
                    data = z.read(names[0]) if names else b""
            try:
                data.decode("utf-8")
            except UnicodeDecodeError:          # old Greek / Western subtitle files
                data = data.decode("cp1253" if sub.get("lang") == "el" else "cp1252", "replace").encode("utf-8")
            if not data:
                return
            f = Path(tempfile.gettempdir()) / "freeiptv-online-sub.srt"
            f.write_bytes(data)
            self.mp.add_slave(vlc.MediaSlaveType.subtitle, f.as_uri(), True)
        except Exception:
            pass

    def last_channel(self):
        if not self.live or self.prev_index is None or not (0 <= self.prev_index < len(self.items)) or self.prev_index == self.index:
            self.osd(self.L["noprev"], 2000)
            return
        self.play_index(self.prev_index)

    def showEvent(self, e):
        super().showEvent(e)
        if not self.bound:
            self._bind()
            self.play_index(self.index, self.start_ms)
        self.setFocus()

    def try_backup(self):
        """the channel failed or hangs: play the same channel from another category / list"""
        if not self.live:
            return False
        it = self.items[self.index]
        alts = it.get("alts") or []
        p = self.alt_pos.get(self.index, 0)
        if p >= len(alts):
            return False
        self.alt_pos[self.index] = p + 1
        it["url"] = alts[p]
        self.osd("%s  (%d/%d)" % (self.L["backup"], p + 1, len(alts)), 4000)
        QTimer.singleShot(0, lambda: self.play_index(self.index))
        return True

    def _on_vlc_event(self, what):
        if what == "error":
            if self.try_backup():
                return
            self.osd(self.L["err"], 8000)
            self.show_bar()
        elif what == "end" and not self.live:
            self.ended_all = True
            QTimer.singleShot(0, self.close)
        elif what == "end" and self.live:
            self.try_backup()

    def cycle_track(self, kind):
        tracks, cur = self._tracks(kind)
        if not tracks:
            return self.osd(("🎧 " if kind == "audio" else "💬 ") + self.L["none"], 1500)
        ids = [t[0] for t in tracks]
        nxt = tracks[(ids.index(cur) + 1) % len(tracks)] if cur in ids else tracks[0]
        (self.mp.audio_set_track if kind == "audio" else self.mp.video_set_spu)(nxt[0])
        self.osd(("🎧 " if kind == "audio" else "💬 ") + nxt[1], 1500)

    # ---------- mouse / keys (same as the TV remote) ----------
    def eventFilter(self, obj, e):
        if obj is self.video:
            if e.type() == QEvent.MouseMove:
                self.show_bar()
            elif e.type() == QEvent.MouseButtonDblClick:
                self.toggle_full()
                return True
            elif e.type() == QEvent.MouseButtonPress:
                if self.bar.isVisible() and self.isFullScreen():
                    self.bar.hide()
                else:
                    self.show_bar()
        return super().eventFilter(obj, e)

    def keyPressEvent(self, e):
        k = e.key()
        self.show_bar()
        if k in (Qt.Key_Escape, Qt.Key_Backspace, Qt.Key_Back):
            if self.mp2:
                self.close_second()
            else:
                self.close()
        elif self.mp2 and k in (Qt.Key_Left, Qt.Key_Right):
            self.set_sound(0 if k == Qt.Key_Left else 1)
        elif self.mp2 and self.sound == 1 and k in (Qt.Key_Up, Qt.Key_Down, Qt.Key_PageUp, Qt.Key_PageDown):
            self.index2 += -1 if k in (Qt.Key_Up, Qt.Key_PageUp) else 1
            self.play_second()
            self.set_sound(1)
        elif k == Qt.Key_I:
            self.toggle_info()
        elif self.live and k in (Qt.Key_Up, Qt.Key_PageUp):
            self.play_index(self.index - 1)
        elif self.live and k in (Qt.Key_Down, Qt.Key_PageDown):
            self.play_index(self.index + 1)
        elif self.live and k == Qt.Key_Left:
            self.last_channel()
        elif not self.live and k == Qt.Key_Left:
            self.seek_by(-10)
        elif not self.live and k == Qt.Key_Right:
            self.seek_by(30)
        elif not self.live and k in (Qt.Key_Up, Qt.Key_Down):
            self.vol.setValue(self.vol.value() + (10 if k == Qt.Key_Up else -10))
            self.osd("🔊 %d" % self.vol.value(), 1500)
        elif k in (Qt.Key_Space, Qt.Key_Return, Qt.Key_Enter, Qt.Key_MediaPlay, Qt.Key_MediaPause, Qt.Key_MediaTogglePlayPause):
            if self.live and k in (Qt.Key_Return, Qt.Key_Enter):
                self.osd(self.title())
            else:
                self.toggle_pause()
        elif k == Qt.Key_G:
            self.cycle_track("audio")
        elif k in (Qt.Key_Y, Qt.Key_S):
            self.cycle_track("spu")
        elif k in (Qt.Key_F, Qt.Key_F11):
            self.toggle_full()
        elif Qt.Key_0 <= k <= Qt.Key_9 and self.live:
            self._num = getattr(self, "_num", "") + chr(k)
            self.osd(self._num, 1500)
            QTimer.singleShot(1500, self._jump)
        else:
            super().keyPressEvent(e)

    def _jump(self):
        n = getattr(self, "_num", "")
        self._num = ""
        if n.isdigit() and 1 <= int(n) <= len(self.items):
            self.play_index(int(n) - 1)

    def wheelEvent(self, e):
        self.vol.setValue(self.vol.value() + (5 if e.angleDelta().y() > 0 else -5))
        self.osd("🔊 %d" % self.vol.value(), 1200)
        self.show_bar()

    def closeEvent(self, e):
        if not self.done:
            self.done = True
            self.timer.stop()
            dur = self.mp.get_length()
            res = {"live": self.live, "index": self.index,
                   "key": self.items[self.index].get("key", "") if self.items else "",
                   "pos": dur if self.ended_all and dur and dur > 0 else max(0, self.mp.get_time()), "dur": dur if dur and dur > 0 else -1,
                   "ended": self.ended_all}
            self.close_second()
            self.mp.stop()
            self.mp.release()
            self.finished.emit(json.dumps(res))
        super().closeEvent(e)


# ════════════════════════════════════════════════════════════════════
#  Main window: hosts www/index.html and offers the same bridge as the Android app
# ════════════════════════════════════════════════════════════════════

# ───── 📅 XMLTV TV guide for M3U lists (url-tvg) – read piece by piece, keeps only the channels of the list ─────
XQ = {"hd", "fhd", "uhd", "sd", "4k", "hevc", "h265", "raw", "backup", "hq", "lq"}


def epg_norm(name):
    """the same in app.js / XmltvLoader.java: 'GR: ERT 1 HD' → 'ert1'"""
    t = re.sub(r"^[A-Za-z]{2,3}\s*[:|]\s*", "", str(name or "")).lower().replace("ς", "σ")
    words = [w for w in re.split(r"[^0-9a-zA-ZÀ-ɏͰ-ϿЀ-ӿ]+", t) if w and w not in XQ]
    return "".join(words)


def _xmltv_time(v):
    m = re.match(r"(\d{14})\s*([+-]\d{4})?", v or "")
    if not m:
        return 0
    import calendar
    st = time.strptime(m.group(1), "%Y%m%d%H%M%S")
    sec = calendar.timegm(st)
    if m.group(2):
        o = m.group(2)
        sec -= (1 if o[0] == "+" else -1) * (int(o[1:3]) * 3600 + int(o[3:5]) * 60)
    return sec


def xmltv_load(url, ids, names, frm, to):
    import gzip, io, urllib.request
    import xml.etree.ElementTree as ET
    req = urllib.request.Request(url, headers={"User-Agent": "VLC/3.0.20 LibVLC/3.0.20"})
    raw = urllib.request.build_opener(urllib.request.ProxyHandler({})).open(req, timeout=60)
    head = raw.read(2)
    stream = io.BytesIO(head + raw.read())
    if head == b"\x1f\x8b":
        stream = gzip.GzipFile(fileobj=stream)
    ids, names = set(ids), set(names)
    keep, mp, out, total, n = set(), {}, {}, 0, 0
    for ev, el in ET.iterparse(stream, events=("end",)):
        if el.tag == "channel":
            total += 1
            cid = el.get("id") or ""
            if cid in ids:
                keep.add(cid)
            for dn in el.findall("display-name"):
                k = epg_norm(dn.text)
                if k and k in names:
                    keep.add(cid)
                    mp.setdefault(k, cid)
            el.clear()
        elif el.tag == "programme":
            cid = el.get("channel") or ""
            if cid in keep or cid in ids:
                st, en = _xmltv_time(el.get("start")), _xmltv_time(el.get("stop"))
                if en > frm and st < to and n < 150000:
                    t = el.findtext("title") or ""
                    d = (el.findtext("desc") or "")[:200]
                    out.setdefault(cid, []).append([st, en, t, d])
                    n += 1
            el.clear()
    return {"ch": out, "map": mp, "n": n, "chans": total}


class Bridge(QObject):
    net_done = Signal(str)

    def __init__(self, win):
        super().__init__()
        self.win = win
        self.net_done.connect(self.win.js)

    @Slot(str)
    def prefetchSubs(self, js):
        """💬 start looking for subtitles while the user is still choosing"""
        try:
            q = json.loads(js)
            if q.get("query") and q.get("lang"):
                SubSearch.prefetch([q["query"]] + list(q.get("alts") or []), str(q.get("year") or ""),
                                   int(q.get("season") or 0), int(q.get("episode") or 0), q["lang"])
        except Exception:
            pass

    @Slot(str)
    def notify(self, text):
        """🔔 reminders: shown on top of the player too"""
        pw = getattr(self.win, "player_win", None)
        try:
            if pw is not None and pw.isVisible():
                pw.osd(text, 10000)
        except Exception:
            pass

    @Slot(str, str, int)
    def probe(self, rid, url, timeout):
        """does a stream answer? read a few bytes and close (channel check)"""
        def work():
            import urllib.request, urllib.error
            code, got = 0, 0
            try:
                op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                req = urllib.request.Request(url, headers={"User-Agent": "VLC/3.0.20 LibVLC/3.0.20"})
                with op.open(req, timeout=max(2, timeout / 1000.0)) as r:
                    code = r.status
                    got = len(r.read(2048))
            except urllib.error.HTTPError as e:
                code = e.code
            except Exception as e:
                reason = getattr(e, "reason", e)
                code = -2 if isinstance(reason, (socket.timeout, TimeoutError)) else -1
            self.net_done.emit("window.app && app.onNet(%s,%d,%s)" % (json.dumps(rid), code, json.dumps(str(got))))
        threading.Thread(target=work, daemon=True).start()

    @Slot(str, str, str, str, float, float)
    def xmltv(self, rid, url, ids, names, frm, to):
        """📅 TV guide (XMLTV) for M3U lists"""
        def work():
            try:
                res = xmltv_load(url, json.loads(ids or "[]"), json.loads(names or "[]"), frm, to)
                self.net_done.emit("window.app && app.onXmltv(%s,%d,%s)" % (json.dumps(rid), 200, json.dumps(json.dumps(res))))
            except Exception as e:
                self.net_done.emit("window.app && app.onXmltv(%s,%d,%s)" % (json.dumps(rid), -4, json.dumps(str(e))))
        threading.Thread(target=work, daemon=True).start()

    @Slot(str, str, str, str, int)
    def net(self, rid, method, url, body, timeout):
        """LAN requests to other devices of the app (find / send lists)"""
        def work():
            import urllib.request, urllib.error
            code, text = 0, ""
            try:
                op = urllib.request.build_opener(urllib.request.ProxyHandler({}))
                req = urllib.request.Request(url, data=body.encode("utf-8") if body and method != "GET" else None, method=method,
                                             headers={"Content-Type": "application/json; charset=utf-8"})
                with op.open(req, timeout=max(1.5, timeout / 1000.0)) as r:
                    code, text = r.status, r.read(32 * 1024 * 1024).decode("utf-8", "replace")
            except urllib.error.HTTPError as e:
                code, text = e.code, ""
            except ConnectionRefusedError:
                code, text = -1, "refused"
            except (socket.timeout, TimeoutError):
                code, text = -2, "timeout"
            except Exception as e:
                reason = getattr(e, "reason", e)
                code = -1 if isinstance(reason, ConnectionRefusedError) else -2 if isinstance(reason, (socket.timeout, TimeoutError)) else -4
                text = str(reason)
            self.net_done.emit("window.app && app.onNet(%s,%d,%s)" % (json.dumps(rid), code, json.dumps(text)))
        threading.Thread(target=work, daemon=True).start()

    @Slot(str)
    def play(self, payload):
        self.win.play(payload)

    @Slot()
    def exit(self):
        self.win.close()

    @Slot()
    def stopPlayer(self):
        self.win.preview_stop()
        if self.win.player_win is not None:
            self.win.player_win.close()

    @Slot(str, int, int, int, int)
    def preview(self, url, x, y, w, h):
        self.win.preview_start(url, x, y, w, h)

    @Slot()
    def previewStop(self):
        self.win.preview_stop()

    @Slot(bool)
    def previewShow(self, show):
        self.win.preview_show(show)

    @Slot(str)
    def setBackup(self, data):
        self.win.phone.backup_json = data

    @Slot(str, str)
    def pmReply(self, pid, text):
        self.win.phone.pm_reply(pid, text)

    @Slot(int)
    def sleepTimer(self, minutes):
        self.win.set_sleep(minutes)

    @Slot(str)
    def installUpdate(self, url):
        QDesktopServices.openUrl(QUrl(url))


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle(APP_NAME)
        icon = WWW / "icon.png"
        if icon.exists():
            self.setWindowIcon(QIcon(str(icon)))
        self.resize(1600, 900)
        self.vlc_inst = None
        self.player_win = None

        self.phone = PhoneServer()
        self.phone.start()
        self.phone.received.connect(lambda kind, j: self.js(
            ("window.app && app.pmLocal && app.pmLocal(%s, %s)" % (json.dumps(json.loads(j)["id"]), json.dumps(j))) if kind == "pm" else
            ("window.app && app.onPhoneRestore(%s)" if kind == "restore"
             else "window.app && app.onShare && app.onShare(%s)" if kind == "share"
             else "window.app && app.onPhonePlaylist(%s)") % json.dumps(j)))
        self.sleep_timer = QTimer(self)
        self.sleep_timer.setSingleShot(True)
        self.sleep_timer.timeout.connect(self._sleep_now)

        DATA.mkdir(parents=True, exist_ok=True)
        # persistent profile (playlists & settings are kept); parent = app so it outlives the page
        self.profile = QWebEngineProfile("FreeIPTV", QApplication.instance())
        self.profile.setPersistentStoragePath(str(DATA / "storage"))
        self.profile.setCachePath(str(DATA / "cache"))
        self.page = QWebEnginePage(self.profile, self)
        st = self.page.settings()
        st.setAttribute(QWebEngineSettings.LocalContentCanAccessRemoteUrls, True)
        st.setAttribute(QWebEngineSettings.LocalContentCanAccessFileUrls, True)
        st.setAttribute(QWebEngineSettings.PlaybackRequiresUserGesture, False)

        self.channel = QWebChannel(self.page)
        self.bridge = Bridge(self)
        self.channel.registerObject("pc", self.bridge)
        self.page.setWebChannel(self.channel)
        self.page.scripts().insert(self._bridge_script())

        self.view = QWebEngineView(self)
        self.view.setPage(self.page)
        self.setCentralWidget(self.view)
        self.view.load(QUrl.fromLocalFile(str(WWW / "index.html")))

        full = QAction(self)
        full.setShortcut(QKeySequence("F11"))
        full.triggered.connect(lambda: self.showNormal() if self.isFullScreen() else self.showFullScreen())
        self.addAction(full)

    def _bridge_script(self):
        f = QFile(":/qtwebchannel/qwebchannel.js")
        f.open(QIODevice.ReadOnly)
        qwc = bytes(f.readAll()).decode("utf-8")
        f.close()
        lan = json.dumps(self.phone.info())
        src = qwc + """
;(function () {
  window.AndroidApp = {
    pc: true,
    localServer: function () { return %s; },
    play: function (j) { if (window.__pc) window.__pc.play(j); },
    exit: function () { if (window.__pc) window.__pc.exit(); else window.close(); },
    stopPlayer: function () { if (window.__pc) window.__pc.stopPlayer(); },
    setBackup: function (j) { if (window.__pc) window.__pc.setBackup(j); },
    pmReply: function (i, t) { if (window.__pc) window.__pc.pmReply(String(i), String(t)); },
    preview: function (u, x, y, w, h) { if (window.__pc) window.__pc.preview(u, x | 0, y | 0, w | 0, h | 0); },
    previewStop: function () { if (window.__pc) window.__pc.previewStop(); },
    previewShow: function (s) { if (window.__pc) window.__pc.previewShow(!!s); },
    sleepTimer: function (m) { if (window.__pc) window.__pc.sleepTimer(m | 0); },
    installUpdate: function (u) { if (window.__pc) window.__pc.installUpdate(u); },
    openUrl: function (u) { if (!window.__pc) return false; window.__pc.installUpdate(String(u)); return true; },
    notify: function (t) { if (window.__pc) window.__pc.notify(String(t)); },
    prefetchSubs: function (j) { if (window.__pc) window.__pc.prefetchSubs(String(j)); },
    probe: function (id, u, t) { if (window.__pc) window.__pc.probe(id, u, t | 0); else setTimeout(function () { window.app && app.onNet(id, -4, '0'); }, 300); },
    xmltv: function (id, u, ids, names, f, t) { if (window.__pc) window.__pc.xmltv(id, u, ids, names, f, t); else setTimeout(function () { window.app && app.onXmltv(id, -4, 'not ready'); }, 300); },
    net: function (id, m, u, b, t) { if (window.__pc) window.__pc.net(id, m, u, b || '', t | 0); else setTimeout(function () { window.app && app.onNet(id, -4, 'not ready'); }, 300); },
    versionCode: function () { return 0; }
  };
  function connect() {
    if (window.qt && qt.webChannelTransport) new QWebChannel(qt.webChannelTransport, function (ch) { window.__pc = ch.objects.pc; });
    else setTimeout(connect, 50);
  }
  connect();
})();
""" % lan
        s = QWebEngineScript()
        s.setName("freeiptv-pc-bridge")
        s.setSourceCode(src)
        s.setInjectionPoint(QWebEngineScript.DocumentCreation)
        s.setWorldId(QWebEngineScript.MainWorld)
        s.setRunsOnSubFrames(False)
        return s

    def js(self, code):
        self.page.runJavaScript(code)

    def set_sleep(self, minutes):
        self.sleep_timer.stop()
        if minutes > 0:
            self.sleep_timer.start(minutes * 60000)

    def _sleep_now(self):
        if self.player_win is not None:
            self.player_win.close()
        self.js("window.app && app.onSleep && app.onSleep()")

    def play(self, payload):
        if vlc is None:
            QMessageBox.critical(self, APP_NAME, "VLC was not found.\n\nInstall VLC (64-bit) from videolan.org "
                                                 "and start the program again.\n\nDetails: %s" % VLC_ERROR)
            return
        try:
            data = json.loads(payload)
        except ValueError:
            return
        if not data.get("items"):
            return
        if self.vlc_inst is None:
            self.vlc_inst = vlc.Instance("--network-caching=2500", "--no-video-title-show", "--quiet")
        self.preview_stop()                     # one stream at a time
        if self.player_win is not None:
            self.player_win.close()
        self.player_win = PlayerWindow(self.vlc_inst, data)
        self.player_win.finished.connect(self._player_done)
        self.player_win.showFullScreen()

    # ---------- live preview: a small VLC picture on top of the preview box ----------
    def preview_start(self, url, x, y, w, h):
        if vlc is None:
            return
        if self.vlc_inst is None:
            self.vlc_inst = vlc.Instance("--network-caching=2500", "--no-video-title-show", "--quiet")
        if getattr(self, "pv_frame", None) is None:
            self.pv_frame = QFrame(self.view)
            self.pv_frame.setAttribute(Qt.WA_NativeWindow)
            self.pv_frame.setStyleSheet("background:#000;")
            self.pv_frame.setFocusPolicy(Qt.NoFocus)
            self.pv_mp = self.vlc_inst.media_player_new()
            wid = int(self.pv_frame.winId())
            if sys.platform.startswith("win"):
                self.pv_mp.set_hwnd(wid)
            elif sys.platform == "darwin":
                self.pv_mp.set_nsobject(wid)
            else:
                self.pv_mp.set_xwindow(wid)
            try:
                self.pv_mp.video_set_mouse_input(False)
                self.pv_mp.video_set_key_input(False)
            except Exception:
                pass
        z = self.view.zoomFactor() or 1.0
        self.pv_frame.setGeometry(int(x * z), int(y * z), max(2, int(w * z)), max(2, int(h * z)))
        self.pv_frame.show()
        self.pv_frame.raise_()
        m = self.vlc_inst.media_new(url)
        m.add_option(":http-user-agent=" + USER_AGENT)
        m.add_option(":network-caching=1500")
        self.pv_mp.set_media(m)
        self.pv_mp.play()
        self.pv_on = True
        self.view.setFocus()

    def preview_stop(self):
        self.pv_on = False
        if getattr(self, "pv_frame", None) is not None:
            self.pv_mp.stop()
            self.pv_frame.hide()

    def preview_show(self, show):
        if getattr(self, "pv_frame", None) is not None:
            self.pv_frame.setVisible(bool(show) and getattr(self, "pv_on", False))

    def _player_done(self, result):
        self.player_win = None
        self.js("window.app && app.onNativeResult(%s)" % json.dumps(result))
        self.activateWindow()
        self.view.setFocus()

    def closeEvent(self, e):
        self.preview_stop()
        if self.player_win is not None:
            self.player_win.close()
        self.phone.stop()
        super().closeEvent(e)


def main():
    os.environ.setdefault("QTWEBENGINE_CHROMIUM_FLAGS", "--autoplay-policy=no-user-gesture-required")
    app = QApplication(sys.argv)
    app.setApplicationName(APP_NAME)
    if not (WWW / "index.html").exists():
        QMessageBox.critical(None, APP_NAME, "The folder 'www' was not found next to run_pc.py.")
        return
    w = MainWindow()
    w.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
