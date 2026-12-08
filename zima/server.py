"""Thea · AI subtitles on ZimaOS.

Listens to the sound of a film / episode, writes down what is said (Whisper, on the NVIDIA card
when there is one) and translates it into Greek (NLLB) – everything at home, no account, no key.
The Thea app asks for a film and gets the subtitles bit by bit while it plays.

API (JSON, CORS open – only for the home network):
  GET  /api/ping                     → {ok, version, device, busy}
  POST /api/job  {url, title, from, keep}  → {id, state}   (from = second where the viewer is; keep = «prepare for later»)
  POST /api/check {url}              → {id, n, state}: subtitles there already?
  POST /api/stop/<id>                → the film was closed: stop (not for «later» jobs)
  GET  /api/subs/<id>?since=N        → {state, lang, dur, covered, n, cues:[[start, end, text]]}
  GET  /api/subs/<id>.srt            → the whole subtitle file
  GET  /api/jobs                     → what the Zima is doing
  GET  /                             → small status page
"""
import hashlib
import json
import os
import re
import subprocess
import threading
import time
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

import numpy as np

VERSION = "1.3"
FMT = 2             # subtitle style; files made with an older one are made again
PORT = int(os.environ.get("THEA_PORT", "8765"))
DATA = os.environ.get("THEA_DATA", "/data")
SUBS = os.path.join(DATA, "subs")
FAKE = os.environ.get("THEA_FAKE", "0") == "1"           # tests without the AI models
WANT_GPU = os.environ.get("THEA_GPU", "0") == "1"
WHISPER = os.environ.get("THEA_WHISPER", "large-v3-turbo")
NLLB = os.environ.get("THEA_TRANSLATE", "facebook/nllb-200-distilled-1.3B")   # the better translator (68 GB RAM: no problem)
TARGET = os.environ.get("THEA_TARGET", "el")
SR = 16000
WIN = 45            # seconds of sound heard at once
TAIL = 4            # the last seconds of a window wait for the next one (a sentence may go on)
os.makedirs(SUBS, exist_ok=True)

NLLB_CODES = {
    "en": "eng_Latn", "el": "ell_Grek", "de": "deu_Latn", "fr": "fra_Latn", "it": "ita_Latn", "es": "spa_Latn",
    "pt": "por_Latn", "tr": "tur_Latn", "ru": "rus_Cyrl", "uk": "ukr_Cyrl", "pl": "pol_Latn", "ro": "ron_Latn",
    "bg": "bul_Cyrl", "sr": "srp_Cyrl", "hr": "hrv_Latn", "bs": "bos_Latn", "sq": "als_Latn", "mk": "mkd_Cyrl",
    "nl": "nld_Latn", "sv": "swe_Latn", "da": "dan_Latn", "no": "nob_Latn", "nn": "nno_Latn", "fi": "fin_Latn",
    "cs": "ces_Latn", "sk": "slk_Latn", "sl": "slv_Latn", "hu": "hun_Latn", "ar": "arb_Arab", "he": "heb_Hebr",
    "fa": "pes_Arab", "hi": "hin_Deva", "ur": "urd_Arab", "bn": "ben_Beng", "ja": "jpn_Jpan", "ko": "kor_Hang",
    "zh": "zho_Hans", "th": "tha_Thai", "vi": "vie_Latn", "id": "ind_Latn", "ms": "zsm_Latn", "tl": "tgl_Latn",
    "ka": "kat_Geor", "hy": "hye_Armn", "az": "azj_Latn", "kk": "kaz_Cyrl", "lt": "lit_Latn", "lv": "lvs_Latn",
    "et": "est_Latn", "ca": "cat_Latn", "gl": "glg_Latn", "eu": "eus_Latn", "cy": "cym_Latn", "ga": "gle_Latn",
    "is": "isl_Latn", "af": "afr_Latn", "sw": "swh_Latn", "ta": "tam_Taml", "te": "tel_Telu", "pa": "pan_Guru",
}
JUNK = re.compile(r"(subtitles? by|thanks? for watching|thank you for watching|amara\.org|subscribe|"
                  r"υπότιτλοι|untertitel (im auftrag|von)|sous-titres|www\.|\.com\b)", re.I)


def log(t):
    print(time.strftime("%H:%M:%S ") + t, flush=True)


# ─────────────── the two AI programs ───────────────
class Brains:
    def __init__(self):
        self.whisper = None
        self.device = "fake" if FAKE else "loading"
        self.tok = None
        self.nllb = None
        self.ecapa = None         # voice fingerprints: who is speaking (speechbrain ECAPA, public, no account)
        self.lock = threading.Lock()

    def load(self):
        if FAKE:
            return
        from faster_whisper import WhisperModel
        tries = ([("cuda", "int8"), ("cuda", "float32")] if WANT_GPU else []) + [("cpu", "int8")]
        for dev, ct in tries:
            try:
                log("loading Whisper %s on %s (%s)…" % (WHISPER, dev, ct))
                m = WhisperModel(WHISPER, device=dev, compute_type=ct, download_root=os.path.join(DATA, "models", "whisper"))
                list(m.transcribe(np.zeros(SR, dtype=np.float32), language="en")[0])   # really works?
                self.whisper, self.device = m, ("gpu" if dev == "cuda" else "cpu")
                break
            except Exception as e:
                log("  not possible: %s" % e)
        if not self.whisper:
            raise RuntimeError("Whisper could not start")
        import torch
        from transformers import AutoModelForSeq2SeqLM, AutoTokenizer
        torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
        log("loading the translator %s…" % NLLB)
        self.tok = AutoTokenizer.from_pretrained(NLLB)
        self.nllb = AutoModelForSeq2SeqLM.from_pretrained(NLLB).eval()
        try:
            log("loading the voice recogniser (who is speaking)…")
            from speechbrain.inference.speaker import EncoderClassifier
            self.ecapa = EncoderClassifier.from_hparams(source="speechbrain/spkrec-ecapa-voxceleb",
                                                        savedir=os.path.join(DATA, "models", "ecapa"), run_opts={"device": "cpu"})
        except Exception as e:
            self.ecapa = None
            log("  voice recogniser not possible (%s) – speakers are guessed from the pauses" % e)
        log("ready · speech on %s · voices %s" % (self.device.upper(), "✔" if self.ecapa else "✕"))

    def hear(self, audio, lang):
        """→ (sentences [(start, end, text)], language, probability)
        Whisper's own pieces often hold two people talking; here every sentence becomes its own line."""
        if FAKE:
            time.sleep(float(os.environ.get("THEA_FAKE_SLOW", "0")))
            n = len(audio) / SR
            segs = [(t, min(t + 2.5, n), "Line at %d seconds." % t) for t in range(0, int(n) - 1, 5)
                    if np.abs(audio[int(t * SR):int((t + 2.5) * SR)]).mean() > 0.001]
            return segs, lang or "en", 0.99
        segs, info = self.whisper.transcribe(audio, language=lang or None, vad_filter=True, beam_size=5, word_timestamps=True,
                                             condition_on_previous_text=False, temperature=[0.0, 0.2, 0.4])
        words = []
        for s in segs:
            t = s.text.strip()
            if not t or (s.no_speech_prob > 0.6 and s.avg_logprob < -0.8) or JUNK.search(t):
                continue
            if s.words:
                words += [(w.start, w.end, w.word) for w in s.words if w.word.strip()]
            else:
                words.append((s.start, s.end, " " + t))
        return sentences(words), info.language, info.language_probability

    def voices(self, audio, sents, prev):
        """for each sentence: is it a different person than the sentence before? (prev = fingerprint carried over)"""
        if FAKE:
            return [i % 2 == 1 for i in range(len(sents))], prev
        if not self.ecapa or not sents:
            return [False] * len(sents), prev
        import torch
        out = []
        for s, e, _ in sents:
            a = audio[int(max(0, s) * SR):int(e * SR)]
            if len(a) < SR * 0.6:                 # too short to tell («Yes.») → decided by the pause rule
                out.append(None)
                continue
            with torch.inference_mode():
                v = self.ecapa.encode_batch(torch.from_numpy(np.ascontiguousarray(a))[None]).squeeze().numpy()
            v = v / (np.linalg.norm(v) + 1e-9)
            out.append(bool(prev is not None and float(np.dot(v, prev)) < VOICE_SAME))
            prev = v
        return out, prev

    def translate(self, texts, src):
        if not texts or src == TARGET:
            return list(texts)
        if FAKE:
            return ["[ΕΛ] " + t for t in texts]
        import torch
        with self.lock:
            self.tok.src_lang = NLLB_CODES.get(src, "eng_Latn")
            out = []
            for i in range(0, len(texts), 16):
                b = texts[i:i + 16]
                enc = self.tok(b, return_tensors="pt", padding=True, truncation=True, max_length=200)
                with torch.inference_mode():
                    gen = self.nllb.generate(**enc, forced_bos_token_id=self.tok.convert_tokens_to_ids(NLLB_CODES[TARGET]),
                                             max_new_tokens=160, num_beams=3)
                out += self.tok.batch_decode(gen, skip_special_tokens=True)
            return out


BR = Brains()


# ─────────────── one film / episode ───────────────
def wrap(t, w=42):
    """two lines at most, cut near the middle"""
    if len(t) <= w:
        return t
    mid = len(t) // 2
    cut = min((i for i, c in enumerate(t) if c == " "), key=lambda i: abs(i - mid), default=-1)
    return t if cut < 0 else t[:cut] + "\n" + t[cut + 1:]


def pieces(s, e, text, maxc=84):
    """a long sentence becomes several subtitles, each shown for its share of the time"""
    words, parts, cur = text.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > maxc:
            parts.append(cur)
            cur = w
        else:
            cur = (cur + " " + w).strip()
    if cur:
        parts.append(cur)
    if len(parts) <= 1:
        return [(s, e, wrap(text))]
    total, t0, out = sum(len(p) for p in parts), s, []
    for p in parts:
        t1 = t0 + (e - s) * len(p) / total
        out.append((round(t0, 2), round(t1, 2), wrap(p)))
        t0 = t1
    return out


VOICE_SAME = float(os.environ.get("THEA_VOICE", "0.55"))   # similarity under this = another person


def sentences(words):
    """words [(start, end, text)] → sentences: cut at . ? ! … or at a pause, never longer than two lines"""
    out, cur = [], []

    def flush():
        if cur:
            t = re.sub(r"\s+", " ", "".join(w[2] for w in cur)).strip()
            if t:
                out.append((round(cur[0][0], 2), round(cur[-1][1], 2), t))
        cur.clear()

    for i, w in enumerate(words):
        if cur and (w[0] - cur[-1][1] > 0.8):        # a clear pause → a new line
            flush()
        cur.append(w)
        txt = "".join(x[2] for x in cur).strip()
        end = re.search(r"[.?!…;。？！][\"'»”)]*$", w[2].strip())
        nxt_gap = (words[i + 1][0] - w[1]) if i + 1 < len(words) else 9
        if (end and (len(txt) > 12 or nxt_gap > 0.25)) or len(txt) > 90:
            flush()
    flush()
    return out


def build_cues(items):
    """items [(start, end, greek, new_speaker)] → subtitles like a professional file:
    every person their own line; a quick exchange shown together with «-» dashes"""
    cues, i = [], 0
    while i < len(items):
        s, e, g, _ = items[i]
        nxt = items[i + 1] if i + 1 < len(items) else None
        if nxt and nxt[3] and (e - s) < 1.6 and nxt[0] - e < 0.6 and len(g) + len(nxt[2]) < 80:
            cues.append([s, max(nxt[1], s + 1.8), "- " + g + "\n- " + nxt[2]])       # «- Yes?» «- No.»
            i += 2
            continue
        if nxt and not nxt[3] and nxt[0] - e < 0.4 and len(g) + len(nxt[2]) < 78 and nxt[1] - s < 6:
            cues.append([s, nxt[1], wrap(g + " " + nxt[2])])                         # same person, short bits together
            i += 2
            continue
        cues += [list(x) for x in pieces(s, e, g)]
        i += 1
    for k, c in enumerate(cues):                     # at least ~1.2 s on screen, never over the next line
        lim = cues[k + 1][0] - 0.05 if k + 1 < len(cues) else c[1] + 2
        c[1] = round(max(c[1], min(c[0] + 1.2 + 0.04 * len(c[2]), lim)), 2)
    return cues


class Job:
    def __init__(self, jid, url="", title=""):
        self.id, self.url, self.title = jid, url, title
        self.cues = []            # [start, end, greek text]
        self.covered = []         # [[from, to]] seconds already heard
        self.state = "queued"     # queued · running · done · error
        self.lang, self.lang_p = "", 0.0
        self.dur = 0.0
        self.err = ""
        self.jump = None          # the viewer is somewhere not done yet → go there first
        self.keep = False         # «prepare for later» → goes on even when nobody watches
        self.halt = False         # the film was closed → stop listening
        self.voice = None         # fingerprint of the last voice heard
        self.want = 0.0
        self.touched = time.time()
        self.lock = threading.Lock()

    # coverage
    def add_cover(self, a, b):
        with self.lock:
            iv = sorted(self.covered + [[a, b]])
            out = []
            for x in iv:
                if out and x[0] <= out[-1][1] + 1:
                    out[-1][1] = max(out[-1][1], x[1])
                else:
                    out.append(list(x))
            self.covered = out

    def is_covered(self, t):
        return any(a <= t <= b for a, b in self.covered)

    def gap_from(self, t):
        moved = True
        while moved:
            moved = False
            for a, b in self.covered:
                if a <= t < b - 0.5:
                    t, moved = b, True
        return None if self.dur and t >= self.dur - 2 else t

    def next_gap(self, after=0.0):
        """first second not heard yet (from `after`, then from the start)"""
        g = self.gap_from(after)
        if g is None and after > 0:
            g = self.gap_from(0.0)
        return g

    def heard(self):
        return sum(b - a for a, b in self.covered)

    def file(self):
        return os.path.join(SUBS, self.id + ".json")

    def save(self):
        d = {"id": self.id, "title": self.title, "cues": self.cues, "covered": self.covered, "state": self.state,
             "lang": self.lang, "dur": self.dur, "version": VERSION, "fmt": FMT}
        tmp = self.file() + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(d, f, ensure_ascii=False)
        os.replace(tmp, self.file())

    @staticmethod
    def load(jid):
        try:
            with open(os.path.join(SUBS, jid + ".json"), encoding="utf-8") as f:
                d = json.load(f)
        except Exception:
            return None
        if d.get("fmt", 1) < FMT:            # made the old way (people mixed in one line) → made again
            return None
        j = Job(jid, "", d.get("title", ""))
        j.cues, j.covered, j.lang, j.dur = d.get("cues", []), d.get("covered", []), d.get("lang", ""), d.get("dur", 0)
        j.state = "done" if d.get("state") == "done" else "paused"
        return j

    def srt(self):
        def ts(x):
            ms = int(round(x * 1000))
            return "%02d:%02d:%02d,%03d" % (ms // 3600000, ms // 60000 % 60, ms // 1000 % 60, ms % 1000)
        cs = sorted(self.cues, key=lambda c: c[0])
        return "\n".join("%d\n%s --> %s\n%s\n" % (i + 1, ts(c[0]), ts(c[1]), c[2]) for i, c in enumerate(cs))

    def info(self, since=0):
        with self.lock:
            return {"id": self.id, "state": self.state, "lang": self.lang, "dur": self.dur, "err": self.err,
                    "covered": self.covered, "n": len(self.cues), "cues": self.cues[since:], "title": self.title}


JOBS = {}
QUEUE = []
QLOCK = threading.Condition()


def job_id(url):
    return hashlib.sha1(url.encode("utf-8")).hexdigest()[:16]


def ffmpeg():
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return "ffmpeg"


def hear_from(job, start):
    """sound of the film from `start` on → subtitles, window by window. Returns where to go next (or None)."""
    cmd = [ffmpeg(), "-nostdin", "-hide_banner", "-loglevel", "info", "-reconnect", "1",
           "-reconnect_delay_max", "5", "-ss", str(int(start)), "-i", job.url, "-vn", "-sn", "-dn",
           "-ac", "1", "-ar", str(SR), "-f", "s16le", "pipe:1"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

    def errs():                                   # the length of the film is in ffmpeg's report
        for line in p.stderr:
            m = re.search(rb"Duration: (\d+):(\d+):(\d+)\.(\d+)", line)
            if m and not job.dur:
                h, mi, s, f = (int(x) for x in m.groups())
                job.dur = h * 3600 + mi * 60 + s + f / 100.0
    threading.Thread(target=errs, daemon=True).start()

    buf = np.zeros(0, dtype=np.float32)
    off = float(start)          # second of buf[0]
    eof = False
    try:
        while True:
            need = WIN * SR - len(buf)
            while need > 0 and not eof:
                raw = p.stdout.read(min(need, SR * 5) * 2)
                if not raw:
                    eof = True
                    break
                buf = np.concatenate([buf, np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0])
                need = WIN * SR - len(buf)
            if len(buf) < SR // 2:
                if off > start:
                    job.add_cover(start, off)
                return None if eof else off
            n = len(buf) / SR
            segs, lang, prob = BR.hear(buf, job.lang if job.lang_p >= 0.7 else None)
            if lang and prob > job.lang_p:
                job.lang, job.lang_p = lang, prob
            if eof:
                keep, cut = segs, n
            else:
                keep = [x for x in segs if x[1] <= n - TAIL]
                cut = segs[len(keep)][0] if len(segs) > len(keep) else n - TAIL   # next window starts at the unfinished sentence
                if keep:
                    cut = max(cut, keep[-1][1])
                if cut < 5:                  # one long sentence over the whole window: take it as it is
                    keep, cut = segs, n
            greek = BR.translate([x[2] for x in keep], job.lang or "en")
            spk, job.voice = BR.voices(buf, keep, job.voice)
            items, last_end = [], (job.cues[-1][1] - off) if job.cues else -9
            for (s, e, _), g, ch in zip(keep, greek, spk):
                g = g.strip()
                if not g or (items and g == items[-1][2]):
                    continue                         # empty, or the same line twice = Whisper dreaming
                if ch is None:                       # too short to know the voice: a quick answer after a pause = someone else
                    ch = (s - (items[-1][1] if items else last_end)) > 0.3 and len(g) < 25
                items.append((s, e, g, ch))
            new = []
            with job.lock:
                for a, b, t in build_cues(items):
                    if not any(x <= off + a < y - 0.5 for x, y in job.covered):   # heard already (an earlier jump)
                        new.append([round(off + a, 2), round(off + b, 2), t])
                job.cues += new
            job.add_cover(off, off + cut)
            job.save()
            log("%s · %s · %d:%02d · +%d lines" % (job.id[:6], job.lang, int(off + cut) // 60, int(off + cut) % 60, len(new)))
            consumed = int(cut * SR)
            buf = buf[consumed:]
            off += consumed / SR
            if eof and len(buf) < SR:
                return None
            if job.halt:
                return None
            if job.dur and off > job.dur + 5:
                return None
            if job.is_covered(off + 1):
                return job.gap_from(off)      # reached a part heard before → the next hole
            j = job.jump
            if j is not None:
                job.jump = None
                if not job.is_covered(j):
                    return j          # the viewer jumped ahead / back: follow
    finally:
        try:
            p.kill()
        except Exception:
            pass


def work(job):
    job.state = "running"
    pos = job.next_gap(job.want)
    fails = 0
    while pos is not None:
        before = job.heard()
        try:
            nxt = hear_from(job, pos)
        except Exception as e:
            log("error: %s" % e)
            traceback.print_exc()
            fails += 1
            if fails >= 3:
                job.state, job.err = "error", str(e)[:200]
                job.save()
                return
            time.sleep(3)
            continue
        if job.halt:                          # closed by the viewer: what is done stays, the rest another time
            job.halt = False
            job.state = "paused"
            job.save()
            log("%s paused (film closed) · %d lines" % (job.id[:6], len(job.cues)))
            return
        if nxt is None:                       # the film ended
            if not job.dur and job.covered:
                job.dur = max(b for a, b in job.covered)
            pos = job.next_gap(0)
        else:
            pos = nxt
        if job.heard() <= before + 1:
            fails += 1
            if fails >= 3:
                break
        else:
            fails = 0
    if job.heard() < 1 and not job.cues:          # nothing could be heard at all (link dead, server refused)
        job.state, job.err = "error", "could not open the video"
        log("%s could not open the video" % job.id[:6])
        return
    job.state = "done"
    job.save()
    log("%s finished · %d lines" % (job.id[:6], len(job.cues)))


def worker():
    try:
        BR.load()
    except Exception as e:
        BR.device = "error: %s" % e
        log(BR.device)
        return
    while True:
        with QLOCK:
            while not QUEUE:
                QLOCK.wait()
            job = QUEUE.pop(0)
        if job.state == "done":
            continue
        work(job)


def stop(jid):
    """the viewer closed the film: stop, unless it was asked for «later»"""
    with QLOCK:
        j = JOBS.get(jid)
        if not j or j.keep or j.state == "done":
            return j
        if j in QUEUE:
            QUEUE.remove(j)
            j.state = "paused"
        elif j.state == "running":
            j.halt = True
        return j


def submit(url, title, frm, keep=False):
    jid = job_id(url)
    with QLOCK:
        j = JOBS.get(jid) or Job.load(jid) or Job(jid, url, title)
        JOBS[jid] = j
        j.url, j.touched = url, time.time()
        if title:
            j.title = title
        j.want = max(0.0, frm - 5)
        j.halt = False
        if keep:
            j.keep = True
        if j.state == "running":
            if not j.is_covered(j.want):
                j.jump = j.want
        elif j.state != "done":
            if j in QUEUE:
                QUEUE.remove(j)
            j.state = "queued"
            QUEUE.insert(0, j)          # the film someone watches now goes first
            QLOCK.notify()
        return j


def find(jid):
    j = JOBS.get(jid)
    if not j:
        j = Job.load(jid)
        if j:
            JOBS[jid] = j
    return j


PAGE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width">
<title>Thea · AI υπότιτλοι</title><style>body{font:16px system-ui;background:#11151c;color:#e6e9ef;margin:2rem}
td{padding:.3rem .8rem}h1{font-size:1.4rem}.s{color:#8d97ab}</style><h1>👁 Thea · AI υπότιτλοι</h1>
<p id=d class=s></p><table id=t></table><script>
function f(){fetch('/api/jobs').then(r=>r.json()).then(j=>{d.textContent='Έκδοση '+j.version+' · '+(j.device=='gpu'?'κάρτα γραφικών ✔':j.device=='cpu'?'επεξεργαστής':j.device);
t.innerHTML=j.jobs.map(x=>'<tr><td>'+(x.title||x.id)+'</td><td>'+x.lang+'</td><td>'+x.state+'</td><td>'+x.n+' γραμμές</td><td>'+Math.round(x.done/60)+' / '+Math.round(x.dur/60)+' λεπτά</td></tr>').join('')})}
f();setInterval(f,3000)</script>"""


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):        # quiet: the URLs hold the IPTV password
        pass

    def send(self, code, body, ctype="application/json; charset=utf-8"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False)
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send(204, b"")

    def do_GET(self):
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path in ("/", "/index.html"):
            return self.send(200, PAGE, "text/html; charset=utf-8")
        if u.path == "/api/ping":
            return self.send(200, {"ok": True, "name": "thea-subs", "version": VERSION, "device": BR.device,
                                   "busy": sum(1 for j in JOBS.values() if j.state in ("queued", "running"))})
        if u.path == "/api/jobs":
            js = sorted(JOBS.values(), key=lambda j: -j.touched)[:30]
            return self.send(200, {"version": VERSION, "device": BR.device, "jobs": [
                {"id": j.id, "title": j.title, "lang": j.lang, "state": j.state, "n": len(j.cues), "dur": j.dur,
                 "done": j.heard()} for j in js]})
        m = re.match(r"^/api/subs/([0-9a-f]{16})(\.srt)?$", u.path)
        if m:
            j = find(m.group(1))
            if not j:
                return self.send(404, {"error": "unknown"})
            if m.group(2):
                return self.send(200, j.srt(), "application/x-subrip; charset=utf-8")
            try:
                since = max(0, int(q.get("since", ["0"])[0]))
            except ValueError:
                since = 0
            return self.send(200, j.info(since))
        self.send(404, {"error": "not found"})

    def do_POST(self):
        u = urlparse(self.path)
        if u.path == "/api/check":        # does the Zima have subtitles for this film already? (→ switched on by themselves)
            try:
                n = int(self.headers.get("Content-Length", "0"))
                url = str(json.loads(self.rfile.read(min(n, 100000)) or b"{}").get("url", ""))
            except Exception:
                url = ""
            j = find(job_id(url)) if url else None
            return self.send(200, {"id": j.id, "n": len(j.cues), "state": j.state} if j else {"n": 0})
        m = re.match(r"^/api/stop/([0-9a-f]{16})$", u.path)
        if m:
            j = stop(m.group(1))
            return self.send(200, {"id": m.group(1), "state": j.state if j else "unknown"})
        if u.path != "/api/job":
            return self.send(404, {"error": "not found"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            d = json.loads(self.rfile.read(min(n, 100000)) or b"{}")
            url = str(d.get("url", ""))
            if not re.match(r"^https?://", url):
                return self.send(400, {"error": "url"})
            j = submit(url, str(d.get("title", ""))[:150], float(d.get("from", 0) or 0), bool(d.get("keep")))
            return self.send(200, {"id": j.id, "state": j.state, "device": BR.device})
        except Exception as e:
            return self.send(400, {"error": str(e)[:200]})


if __name__ == "__main__":
    threading.Thread(target=worker, daemon=True).start()
    log("Thea AI subtitles %s · port %d" % (VERSION, PORT))
    ThreadingHTTPServer(("0.0.0.0", PORT), H).serve_forever()
