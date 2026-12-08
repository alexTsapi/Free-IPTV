"""Thea · AI subtitles on ZimaOS – the starter.

Runs inside the plain python:3.11-slim container (see docker-compose.yml):
fetches the newest server.py from GitHub, installs the programs once into /data/venv
(kept on the Zima disk, so a restart is quick) and starts the server.
"""
import os
import subprocess
import sys
import urllib.request

RAW = os.environ.get("THEA_RAW", "https://raw.githubusercontent.com/alexTsapi/Free-IPTV/main/zima/")
DATA = "/data"
APP = os.path.join(DATA, "app")
VENV = os.path.join(DATA, "venv")
GPU = os.environ.get("THEA_GPU", "0") == "1"
STAMP = "pk5-gpu" if GPU else "pk5-cpu"          # change → packages are installed again

PACKAGES = ["faster-whisper>=1.1", "transformers>=4.44,<5", "sentencepiece", "imageio-ffmpeg", "numpy", "speechbrain==1.0.3"]
GPU_PACKAGES = ["nvidia-cublas-cu12", "nvidia-cudnn-cu12==9.*"]


def log(t):
    print("[thea-start] " + t, flush=True)


def fetch(name):
    dst = os.path.join(APP, name)
    try:
        urllib.request.urlretrieve(RAW + name, dst + ".new")
        os.replace(dst + ".new", dst)
        log("downloaded the newest " + name)
    except Exception as e:  # no internet: the saved copy is used
        log("could not download %s (%s) – using the saved copy" % (name, e))
    if not os.path.exists(dst):
        sys.exit("no %s – the Zima needs internet the first time" % name)
    return dst


def main():
    os.makedirs(APP, exist_ok=True)
    server = fetch("server.py")
    py = os.path.join(VENV, "bin", "python")
    mark = os.path.join(VENV, ".thea-" + STAMP)
    if not os.path.exists(mark):
        log("first start: installing the speech + translation programs (a few GB, 5-15 minutes)…")
        if not os.path.exists(py):
            subprocess.check_call([sys.executable, "-m", "venv", VENV])
        pip = [py, "-m", "pip", "install", "--no-cache-dir", "--upgrade"]
        subprocess.check_call(pip + ["pip"])
        subprocess.check_call(pip + ["torch==2.6.0", "torchaudio==2.6.0", "--index-url", "https://download.pytorch.org/whl/cpu"])
        subprocess.check_call(pip + PACKAGES + (GPU_PACKAGES if GPU else []))
        for f in os.listdir(VENV):
            if f.startswith(".thea-"):
                os.remove(os.path.join(VENV, f))
        open(mark, "w").close()
        log("installed")
    env = dict(os.environ)
    env["HF_HOME"] = os.path.join(DATA, "models")
    if GPU:  # the NVIDIA libraries come from pip, not from the system (nvidia/cublas/lib, nvidia/cudnn/lib …)
        import glob
        libs = sorted(glob.glob(os.path.join(VENV, "lib", "python3*", "site-packages", "nvidia", "*", "lib")))
        if libs:
            env["LD_LIBRARY_PATH"] = ":".join(libs + [env.get("LD_LIBRARY_PATH", "")]).rstrip(":")
            log("NVIDIA libraries: " + ", ".join(os.path.basename(os.path.dirname(x)) for x in libs))
        else:
            log("NVIDIA libraries not found – the processor will be used")
    log("starting the server on port " + env.get("THEA_PORT", "8765"))
    os.execve(py, [py, "-u", server], env)


if __name__ == "__main__":
    main()
