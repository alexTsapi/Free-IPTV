<div align="center">

<img src="www/icon.png" width="110" alt="Theatro logo">

# Theatro TV – IPTV Player

**A free, open-source IPTV player for TVs, boxes, phones and computers.**
Bring your own Xtream Codes login or M3U playlist – no MAC address, no activation, no account, no ads.

[![Latest release](https://img.shields.io/github/v/release/alexTsapi/Free-IPTV?label=release&color=2f6fed)](https://github.com/alexTsapi/Free-IPTV/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/alexTsapi/Free-IPTV/total?color=2f6fed)](https://github.com/alexTsapi/Free-IPTV/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/alexTsapi/Free-IPTV/build.yml?branch=main&label=build)](https://github.com/alexTsapi/Free-IPTV/actions)
![Platforms](https://img.shields.io/badge/platforms-Android%20%7C%20Fire%20TV%20%7C%20Samsung%20%7C%20LG%20%7C%20Windows%20%7C%20Linux-555)
![Languages](https://img.shields.io/badge/UI-English%20%7C%20Ελληνικά%20%7C%20Deutsch-555)

[**Download**](#-download) · [New in 5.3](#-new-in-53) · [Screenshots](#-screenshots) · [Features](#-features) · [Quick start](#-quick-start) · [Build from source](#-build-from-source) · [Ελληνικά](#-ελληνικά) · [Deutsch](#-deutsch)

</div>

> [!IMPORTANT]
> **Theatro does not provide any channels, movies, series or playlists.** It only plays the playlist you add from your own provider.
> Use it only with content you are legally allowed to watch.

<div align="center">

<img src="docs/screenshots/demo.gif" width="860" alt="Theatro on a TV: home screen, live TV with preview, TV guide and series">

**📺 Fire TV / Android TV:** install the free *Downloader* app and enter the code&nbsp;**`1634421`**

</div>

---

## 🆕 New in 5.3

- 🎭 **New name and icon** – *Thea* is now **Theatro**, after the ancient Greek theatre, the place you watch from
- ⏻ **Exit** at the bottom of the side menu – one OK closes Theatro completely, so your provider sees no second open connection
- 💾 A film goes on **where you stopped**, even when the TV was switched off in the middle
- ▶ Smaller, lighter player bar on Android TV / Fire TV – the picture stays visible
- 🧹 **Tidy category names** – «GR |», «FHD», «VIP», ★ disappear from the screen; two categories with the same name keep what tells them apart («General · FHD»)
- 🪶 Fire TV and smaller boxes start with the light look by themselves, phones, tablets and strong boxes with the modern one

---

## 📸 Screenshots

| Home | Live TV with preview |
|---|---|
| <img src="docs/screenshots/home.jpg" alt="Home screen with spotlight and new movies"> | <img src="docs/screenshots/live.jpg" alt="Live TV: categories, channels with now/next and live preview"> |
| **TV guide** | **Movies – poster grid** |
| <img src="docs/screenshots/guide.jpg" alt="TV guide grid with live preview"> | <img src="docs/screenshots/movies.jpg" alt="Movies as a big poster grid with the category picker"> |
| **Series – seasons and episodes** | **One search for everything** |
| <img src="docs/screenshots/series.jpg" alt="Series page with seasons and episodes"> | <img src="docs/screenshots/search.jpg" alt="Search with the remote keyboard"> |

<p align="center">
<img src="docs/screenshots/phone-home.jpg" width="260" alt="Theatro on a phone – home">
&nbsp;&nbsp;
<img src="docs/screenshots/phone-series.jpg" width="260" alt="Theatro on a phone – series">
</p>

<sub>The channels, films, posters and programmes in these pictures are made up for the demo – Theatro comes with no content.</sub>

---

## ✨ Features

### 📺 Live TV
- Categories, channel numbers, favourites ⭐ and recently watched, fast zapping (▲▼ / CH±, number keys, ⇄ previous channel)
- Live preview next to the channel list before going full screen
- **TV guide grid** (channels × hours) with now / next on every channel, 🔔 reminders and ⏪ **catch-up / timeshift** when the provider offers it
- **Backup sources** – if a channel fails, Theatro switches by itself to the same channel in another category (HD → SD …)
- 🕒 **TV guide time shift** per playlist, for guides sent in the wrong time zone
- 🔌 **Connection check** – tells you when your account is already playing on another device, instead of a black screen
- 🔁 Tries the other stream format (`.ts` ↔ `.m3u8`) by itself and remembers what worked
- ▣ Two channels side by side, ℹ signal info (resolution, fps, bitrate, dropped frames), 🌙 **sound only** for music channels and radio

### 🎬 Movies & series
- Posters, plot, rating, trailer, seasons and episodes
- ⏯ **Continue watching** – also when the TV was switched off mid-film – auto-play next episode, ⏭ skip intro
- 🆕 **New movies / new series** rows with big posters on the home screen, ⇅ sort and filter (A–Z, newest, year, rating, genre)
- ⬇ **Downloads** (Android) – save a film, an episode or a whole season on the device and watch it without internet

### 💬 Subtitles – free, no API key
- Searched inside the player on **OpenSubtitles, Podnapisi, YIFY, GreekSubs and Subtitles.gr** at the same time
- You choose the languages (Settings → Subtitles) – only those are searched, the first one is preferred
- Live progress: which site was asked and what it found (✔ / ✕ / ⚠ no answer)
- Automatic subtitles in the background, automatic timing fix and a ⏱ sync button

### 🔍 Finding things
- **One search for everything** – channels, TV programmes, movies and series of *all* categories at once
- On-screen keyboard made for the remote, results while you type, accent-insensitive (`ταινια` finds `Ταινία`)
- PC: <kbd>Ctrl</kbd>+<kbd>K</kbd>, <kbd>Ctrl</kbd>+<kbd>F</kbd> or <kbd>/</kbd> opens the search

### 🗂 Organising
- Show / hide, move, rename and PIN-lock categories and channels – on the TV with the remote (⋯ on a row: ▲▼ move, to the top / bottom / a position, ↩ undo)
- 📱 **Organise from your phone** – scan a QR code and drag categories into order, swipe to hide, «📌 move» several at once to the place you tap, rename, lock and delete (also the channels inside), with ↩ undo; the TV changes at once
- 🧹 **Tidy category names** – «GR |», «FHD», «VIP», ★ are hidden on the screen, plus your own words (the provider's list does not change)
- 🌍 **Countries** – keep only «GR |», «DE |» … with one choice; ♻ reset everything back to the provider's list
- 🩺 Channel check that finds channels which no longer answer
- 👤 Profiles, including a 👶 kids profile with allowed categories, daily time limit and bedtime
- Themes (dark, OLED black, light), 🎨 **your own main colour**, text size, sleep timer
- 🎨 Choose what the **red, green, yellow and blue** buttons of the remote do
- 📜 Playlist history – what the provider added or removed at each refresh (+12 movies, −3 channels …)
- ⏳ Days left on your subscription, with a warning before it ends
- 🕵 Custom User-Agent per playlist for providers that require one

### 📱 Your phone as the remote
- Scan a QR code once (⚙ Settings → General) and the phone becomes a remote: arrows, OK, channels, volume, colour buttons and numbers – or the 🖐 **touchpad** (swipe = arrows, tap = OK)
- **Search with the phone keyboard** – the results open on the TV
- Works from any network, encrypted on the phone; add the page to the home screen and it keeps working

### 📱 Adding playlists the easy way
- **From your phone:** scan the QR code on the TV and type the login on the phone – works on any network
- **From another country:** every TV has a short code. Open [alextsapi.github.io/Free-IPTV/send.html](https://alextsapi.github.io/Free-IPTV/send.html), enter the code, send – ideal for setting up a relative's TV
- **Device to device:** copy all lists, favourites and settings to another TV
- End-to-end encrypted (AES-GCM) on the phone – the relay only ever sees scrambled text

### ⚙ Under the hood
- **VLC** player built in (plays TS, HLS, MKV, MP4, AC3/E-AC3 …) with optional Dolby passthrough to a soundbar, or the lighter ExoPlayer
- Two looks: the 🪶 **light** one starts by itself on Fire TV and smaller boxes, the ✨ **modern** one (poster grid, big channel cards) on phones, tablets and strong boxes – switch any time in Settings → Look
- ⏻ **Exit** in the side menu closes the app completely – playback stops and the provider no longer counts a connection
- In-app updates on Android – the new version installs over the old one, your lists stay
- Nothing is collected – your playlists stay on your device

---

## 📥 Download

All files are on the [**latest release**](https://github.com/alexTsapi/Free-IPTV/releases/latest) page.

| Platform | File | How to install |
|---|---|---|
| Android TV, Google TV, Android boxes (Xiaomi, Nvidia Shield …) | `FreeIPTV-Player-arm64.apk` or `-arm32.apk` | Open the file, allow *install unknown apps* |
| Amazon Fire TV / Fire TV Stick | `FreeIPTV-Player-arm32.apk` | **Downloader** app → code **`1634421`** (see below) |
| Phones & tablets (Android) | `FreeIPTV-Player.apk` | Open the file, allow *install unknown apps* |
| Windows 10 / 11 (64-bit) | `Theatro-Setup.exe` | Double-click and follow the steps – VLC is included |
| Linux – Ubuntu, Debian, Mint | `theatro_<version>_amd64.deb` | `sudo apt install ./theatro_<version>_amd64.deb` |
| Linux – other distributions | `theatro_<version>_linux_x64.tar.gz` | Unpack, install VLC, run `theatro/theatro` |
| Samsung TV (Tizen) | `FreeIPTV-Player-Samsung.wgt` | Developer mode – see below |
| LG TV (webOS) | `FreeIPTV-Player-LG.ipk` | Developer mode – see below |

> Not sure which APK? `FreeIPTV-Player.apk` works on every Android device; the `-arm32` / `-arm64` files are just smaller.

<details>
<summary><b>Fire TV / Android TV with the Downloader app</b></summary>

1. Install the free **Downloader** app from the store.
2. Fire TV: *Settings → My Fire TV → Developer options → Install unknown apps → Downloader → On*.
3. In Downloader enter the code **`1634421`** – or the full link:
   ```
   https://github.com/alexTsapi/Free-IPTV/releases/latest/download/FreeIPTV-Player-arm32.apk
   ```
4. Press *Install*. Later updates are offered inside the app.
</details>

<details>
<summary><b>Samsung (Tizen) and LG (webOS)</b></summary>

These TVs only install apps from their stores or in developer mode.

- **Samsung:** turn on developer mode on the TV (*Apps* → press **1 2 3 4 5** → enter your PC's IP), then install the `.wgt` with a Tizen installer on the PC (e.g. *Jellyfin2Samsung → custom .wgt*), which signs it for your TV.
- **LG:** install the **Developer Mode** app on the TV, then on the PC:
  `npm install -g @webos-tools/cli` → `ares-setup-device` (TV IP, port 9922, user `prisoner`) → `ares-novacom --device tv --getkey` → `ares-install --device tv FreeIPTV-Player-LG.ipk`.
  LG developer mode expires after 50 h unless you press *Extend*.
</details>

---

## 🚀 Quick start

1. Open Theatro → **📋 Playlists → ➕ Add playlist**.
2. Enter your **Xtream Codes** server, user name and password – or an **M3U link** – with the remote, or scan the QR code and type it on your phone.
3. Choose **📺 Live TV**, **🎬 Movies** or **📼 Series**.

| Remote | Keyboard (PC) | Action |
|---|---|---|
| Arrows / OK | Arrows / <kbd>Enter</kbd> | Move / select |
| BACK | <kbd>Esc</kbd> | Back |
| ▲▼ or CH± | ▲▼ / <kbd>PgUp</kbd> <kbd>PgDn</kbd> | Change channel |
| ◀▶ in a film | ◀▶ | −10 s / +30 s |
| Number keys | Number keys | Go to channel number |
| 🔴 RED / long OK | — | Add / remove favourite |
| 🟢 GREEN / 🟡 YELLOW | <kbd>G</kbd> / <kbd>Y</kbd> | Audio language / subtitles |
| — | <kbd>Ctrl</kbd>+<kbd>K</kbd> or <kbd>/</kbd> | Search |
| — | <kbd>F11</kbd> | Full screen |

The parental PIN is **0000** at the start – change it in ⚙ Settings.

---

## 🛠 Build from source

One code base: the interface in `www/` is the same on every platform, each platform only adds a thin shell and a native player.

| Folder / file | What it is |
|---|---|
| `www/` | The app (HTML / JS / CSS). Translations in `www/js/i18n.js` |
| `android/` | Android shell: WebView, VLC + ExoPlayer players, subtitle search, in-app updates |
| `run_pc.py` | Windows / Linux app (PySide6 Qt WebEngine + python-vlc) |
| `installer/` | Windows installer (Inno Setup 6) – built automatically by GitHub Actions |
| `build_linux.sh` | Linux `.deb` and `.tar.gz` |
| `tizen/`, `webos/` | Samsung and LG packaging |
| `docs/send.html` | The phone page (GitHub Pages) for sending playlists |
| `.github/workflows/build.yml` | Builds every platform on each push and publishes a GitHub Release |

**Android** – open `android/` in Android Studio, copy `www/` to `android/app/src/main/assets/www`, then *Build → Build APK*. The APK is signed with a fixed key so updates install over the old version.

**Windows** – the installer `Theatro-Setup.exe` is built by GitHub Actions (PyInstaller + VLC + Inno Setup 6, see the `windows` job).
To run from source: install Python 3 (64-bit) and VLC 64-bit, then `pip install -r requirements_pc.txt` and `python run_pc.py`.

**Linux** – `./build_linux.sh` → `dist/theatro_<version>_amd64.deb` (needs Python 3 and `dpkg-deb`).

**Releases** – push to `main`; GitHub Actions builds the APKs, the Windows installer, the Linux packages, the LG and Samsung packages and publishes them.

---

## 🤝 Contributing

Bug reports, translations and pull requests are welcome – please open an [issue](https://github.com/alexTsapi/Free-IPTV/issues) first for larger changes.
New interface text goes through `T('…')` in English, with the Greek and German lines added in `www/js/i18n.js`.

## ⚖️ Disclaimer

Theatro is a media player. It does not host, provide, sell or link to any streams, playlists or copyrighted content, and it is not affiliated with any IPTV provider or TV channel.
Subtitles are fetched from public subtitle sites on the user's request. All trademarks belong to their owners.

Made by **Alexandros Tsapournias**.

---

## 🇬🇷 Ελληνικά

**Δωρεάν IPTV player για Android TV, Fire TV, Android boxes, κινητά, tablet, Samsung, LG, Windows και Linux.**
Χωρίς MAC, χωρίς ενεργοποίηση, χωρίς λογαριασμό. Βάζεις τη δική σου λίστα (Xtream ή M3U) και βλέπεις.
Η εφαρμογή **δεν περιέχει κανάλια ή ταινίες** – παίζει μόνο τη λίστα του δικού σου παρόχου.

- **Λήψη:** από τα [Releases](https://github.com/alexTsapi/Free-IPTV/releases/latest) – APK για Android / Fire TV, `Theatro-Setup.exe` για Windows, `.deb` για Linux.
- **Fire TV:** εφαρμογή *Downloader* → κωδικός **`1634421`**.
- **Νέα στην 5.3:** 🎭 νέο όνομα και εικονίδιο (Theatro, από το αρχαίο θέατρο), ⏻ κουμπί Έξοδος στο αριστερό μενού (κλείνει τελείως την εφαρμογή – ο πάροχος δεν βλέπει δεύτερη σύνδεση), 💾 η ταινία συνεχίζει από εκεί που σταμάτησες ακόμα κι αν έκλεισε η TV, ▶ πιο μικρή μπάρα στον player, 🧹 καθαρά ονόματα κατηγοριών, 🪶 ελαφριά εμφάνιση μόνη της στο Fire TV.
- **Υπότιτλοι:** ψάχνει μαζί σε OpenSubtitles, Podnapisi, YIFY, GreekSubs και Subtitles.gr, στις γλώσσες που διαλέγεις στις Ρυθμίσεις.
- **Λίστα από το κινητό:** σκάναρε το QR στην οθόνη 📋 Λίστες ή άνοιξε το [send.html](https://alextsapi.github.io/Free-IPTV/send.html) και γράψε τον κωδικό της τηλεόρασης.
- Το αρχικό PIN είναι **0000**.

## 🇩🇪 Deutsch

**Kostenloser IPTV-Player für Android TV, Fire TV, Android-Boxen, Handys, Tablets, Samsung, LG, Windows und Linux.**
Keine MAC-Adresse, keine Aktivierung, kein Konto. Du fügst deine eigene Playlist hinzu (Xtream oder M3U).
Die App enthält **keine Sender oder Filme** – sie spielt nur die Playlist deines eigenen Anbieters.

- **Download:** in den [Releases](https://github.com/alexTsapi/Free-IPTV/releases/latest) – APK für Android / Fire TV, `Theatro-Setup.exe` für Windows, `.deb` für Linux.
- **Fire TV:** App *Downloader* → Code **`1634421`**.
- **Neu in 5.3:** 🎭 neuer Name und neues Symbol (Theatro, nach dem antiken Theater), ⏻ Beenden im Seitenmenü (schließt die App ganz – der Anbieter sieht keine zweite Verbindung), 💾 ein Film geht dort weiter, wo du aufgehört hast, auch wenn der Fernseher aus war, ▶ kleinere Player-Leiste, 🧹 saubere Kategorienamen, 🪶 leichter Look von selbst auf Fire TV.
- **Untertitel:** gleichzeitig auf OpenSubtitles, Podnapisi, YIFY, GreekSubs und Subtitles.gr, in den Sprachen aus den Einstellungen.
- **Playlist vom Handy:** QR-Code auf dem Bildschirm 📋 Playlists scannen oder [send.html](https://alextsapi.github.io/Free-IPTV/send.html) öffnen und den Code des Fernsehers eingeben.
- Start-PIN: **0000**.
