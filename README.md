# <img src="www/icon.png" width="56" align="center"> Thea – IPTV Player

*Made by Alexandros Tsapournias*

**A free IPTV player for Android TV, Fire TV, Android boxes, phones, tablets, Samsung & LG TVs and Windows PCs.**
No MAC address, no activation, no account, no payment – you add your own playlist (M3U link or Xtream login) and watch.

🇬🇷 [Ελληνικά](#-ελληνικά) · 🇩🇪 [Deutsch](#-deutsch)

> ⚠️ **This app contains no channels, films or series.** It only plays the playlist you add from your own IPTV provider.
> You are responsible for using content you have the right to watch.

---

## ✨ Features

**Watching**
- 📺 **Live TV** with categories, channel numbers, favorites ⭐, recently watched and fast zapping (▲▼ / CH±, number keys, ⇄ previous channel)
- 🖼 **Live preview** on the right before going full screen
- 📅 **TV guide grid** (channels × hours, like a cable box) – ▶ watch, ⏪ catch-up or 🔔 **remind me** before a programme starts
- 📅 **Now / next** under every channel, ⏪ **catch-up** (TV archive) when the provider offers it
- 🔁 **Backup sources**: if a channel fails or freezes, the player switches by itself to the same channel from another category (HD → SD …)
- ▣ **Two channels at once** (side by side) and ℹ **signal info** (resolution, fps, bitrate, lost frames)
- 🎬 **Movies & series** with posters, plot, rating, seasons and episodes
- ⏯ **Continue watching** row on the home screen – one OK resumes where you stopped
- ⏭ **Auto-play next episode** and **Skip intro** button (seconds set per series)
- 🆕 **NEW** badges on titles the provider added since your last visit
- ⇅ **Sort & filter** movies / series by A–Z, newest, year, rating, genre
- 💬 **Subtitles from the internet** inside the player, per film / episode – free sources (GreekSubs, Subtitles.gr, Podnapisi), **no API key, no account**; automatic timing fix and a ⏱ sync button
- 🎧 Preferred audio and subtitle language, adjustable buffer against stuttering
- Built-in players: **VLC** (plays almost everything) or **ExoPlayer** (lighter)

**Finding things**
- 🔍 **One search for everything**: channels, programmes on TV, movies and series at once

**Organising**
- ☑ **Manage** categories and channels: show / hide with one button, move, rename, lock with PIN
- 🩺 **Check channels**: finds channels that no longer answer and offers to hide them
- 👤 **Profiles**, including a 👶 **kids profile** with only the allowed categories, a **daily time limit** and **bedtime**
- 🎨 **Themes** (dark, OLED black, light) and **text size** (small → extra large)
- ⏳ **Days left** on your IPTV subscription in the corner, and a warning 7 days before it ends
- 🌙 Sleep timer and an OLED-friendly **screen saver** (clock)

**Adding playlists the easy way**
- 📱 **From your phone**: scan the QR code on the TV, type the link / login on the phone – works on **any network** (Wi-Fi, 4G, another house)
- 🌍 **From another country**: every TV has its own short code (e.g. `Q9BQ-8DUT`). Open
  **[alextsapi.github.io/Free-IPTV/send.html](https://alextsapi.github.io/Free-IPTV/send.html)** on any phone, type the TV's code, send – done. Perfect for setting up your parents' TV from far away.
- 🛟 **Remote help**: set up a whole TV far away (playlists, favorites, order, settings) with its code – it can even accept by itself
- 📤 **Device to device**: send all your lists, categories and favorites to another TV – on the same Wi-Fi, or anywhere with a 10-character transfer code
- 💾 Backup & restore through your phone

**Everything else**
- ⬆ **Automatic updates** on Android: the app tells you when a new version is out and installs it over the old one – your lists stay
- 🌐 English, Ελληνικά, Deutsch (follows the device language)
- 📐 Works on every screen size – phone, tablet, 720p, Full HD, 4K
- 🔒 Your playlists stay on your device. Nothing is collected, there is no server of ours.

---

## 📥 Install

### Android TV, Fire TV Stick, Android boxes, phones, tablets
1. Download **`FreeIPTV-Player.apk`** from the [latest release](https://github.com/alexTsapi/Free-IPTV/releases/latest).
2. **Phone / tablet:** open the file and allow “install unknown apps”.
3. **Fire TV / Android TV:** install the free **Downloader** app, allow it to install apps
   (Fire TV: *Settings → My Fire TV → Developer options → Install unknown apps*), then enter:
   ```
   https://github.com/alexTsapi/Free-IPTV/releases/latest/download/FreeIPTV-Player.apk
   ```
4. Later updates are offered inside the app – no need to uninstall.

### Windows PC
1. Install **Python 3** and **VLC (64-bit)**.
2. Download this repository (*Code → Download ZIP*) and unzip it.
3. Double-click **`start_pc.bat`** (the first time it installs PySide6 and python-vlc by itself), or run `python run_pc.py`.

Keys: arrows, Enter = OK, Esc = back, F11 = full screen. In the player: ▲▼ / PgUp-PgDn = channel, ◀▶ = seek, Space = pause, G = audio, Y = subtitles, mouse wheel = volume.

### LG (webOS) and Samsung (Tizen)
These TVs only install apps from their stores or in developer mode:
- **LG:** the `.ipk` is built by GitHub Actions (*Actions → artifacts*). On the TV install the LG **Developer Mode** app, then on the PC:
  `npm install -g @webos-tools/cli` → `ares-setup-device` (TV IP, port 9922, user `prisoner`) → `ares-novacom --device tv --getkey` → `ares-install --device tv com.freeiptv.player_*.ipk`.
  Developer mode expires after 50 h unless you press *Extend* in the Developer Mode app.
- **Samsung:** install **Tizen Studio** (+ TV Extensions and Samsung Certificate Extension), create a Samsung TV certificate,
  turn on developer mode on the TV (*Apps* → press **1 2 3 4 5** → enter the PC's IP), then build a web project from `www/` + `tizen/` and *Run As → Tizen Web Application*.

On these TVs the system does not allow receiving lists over the local Wi-Fi and the channel check; adding lists with the remote or with the QR / TV code through the internet should work.

---

## 🚀 First steps
1. Open the app → **📋 Playlists**.
2. Either type your playlist with the remote (**➕ Add playlist**), or scan the **QR code** with your phone and fill in the form there.
3. Choose **📺 Live TV**, **🎬 Movies** or **📼 Series**.

| Remote key | Action |
|---|---|
| Arrows / OK | Move / select |
| BACK | Back |
| OK on the playing channel | Full screen |
| ▲▼ or CH± | Change channel |
| Number keys | Go to channel number |
| ◀▶ in a film | −10 s / +30 s |
| 🔴 RED (or long press) | Add / remove favorite |
| 🟢 GREEN / 🟡 YELLOW | Audio language / subtitles |

The parental PIN is **0000** at the start – change it in ⚙ Settings.

---

## 🔐 How sending from far away works (privacy)
The phone page locks (encrypts, AES-GCM) your playlist **on the phone** with a key that comes only from the TV's QR code or code.
The locked text is passed through [ntfy.sh](https://ntfy.sh), a free open-source relay that needs no account, and the TV unlocks it.
The relay only ever sees scrambled text. On the same Wi-Fi you can also send directly, without the internet.

---

## 🛠 For developers

| Folder | Content |
|---|---|
| `www/` | The app itself (HTML / JS / CSS) – the same code runs on every platform. Translations: `www/js/i18n.js` |
| `android/` | Android project: WebView menu, VLC + ExoPlayer, local server for the phone, in-app updates |
| `run_pc.py` | Windows / PC app (PySide6 + python-vlc) |
| `docs/send.html` | The phone page (GitHub Pages) for sending lists from anywhere |
| `tizen/`, `webos/` | Samsung and LG packaging |
| `.github/workflows/build.yml` | Builds the APK (and the LG package) on every push and publishes a GitHub Release |

The APK is signed with a fixed key (`android/app/freeiptv.keystore`) so updates install over the old version.
To build it yourself: open `android/` in Android Studio, copy `www/` to `android/app/src/main/assets/www`, then *Build → Build APK*.

The phone page needs **GitHub Pages**: *Settings → Pages → Deploy from a branch → `main` / `/docs`*.

Contributions, translations and bug reports are welcome – open an issue.

---

## 🇬🇷 Ελληνικά

**Δωρεάν IPTV player για Android TV, Fire TV, boxάκια, κινητά, tablet, Samsung, LG και Windows.** Χωρίς MAC, χωρίς ενεργοποίηση, χωρίς λογαριασμό, χωρίς πληρωμή. Βάζεις τη δική σου λίστα (link M3U ή στοιχεία Xtream) και βλέπεις.
> Η εφαρμογή **δεν περιέχει κανάλια ή ταινίες**. Παίζει μόνο τη λίστα του δικού σου παρόχου.

**Τι κάνει:**
- **Ζωντανή TV:** προεπισκόπηση, πρόγραμμα, catch-up.
- **Ταινίες και σειρές:** «⏯ Συνέχισε να βλέπεις», αυτόματο επόμενο επεισόδιο, «⏭ Skip intro», σήμα **ΝΕΟ**, ταξινόμηση και φίλτρα.
- **Υπότιτλοι από το internet** μέσα στον player, χωρίς λογαριασμό, με αυτόματο συγχρονισμό.
- **Οργάνωση:** απόκρυψη και μετακίνηση καναλιών, έλεγχος για νεκρά κανάλια, προφίλ και παιδικό προφίλ.
- **Συνδρομή:** μέρες που μένουν και ειδοποίηση πριν λήξει.
- **Οθόνη:** χρονοδιακόπτης ύπνου και προφύλαξη οθόνης.
- **Ενημερώσεις:** εγκαθίστανται από μέσα από την εφαρμογή, χωρίς απεγκατάσταση.

**Εγκατάσταση:**
- **Android:** κατέβασε το `FreeIPTV-Player.apk` από τα [Releases](https://github.com/alexTsapi/Free-IPTV/releases/latest).
- **Fire TV:** με την εφαρμογή *Downloader* και το link `https://github.com/alexTsapi/Free-IPTV/releases/latest/download/FreeIPTV-Player.apk`.
- **PC:** Python 3 + VLC, μετά διπλό κλικ στο `start_pc.bat`.

**Λίστα από το κινητό:**
- **Μπροστά στην τηλεόραση:** σκάναρε το QR στην οθόνη 📋 Λίστες, από οποιοδήποτε δίκτυο.
- **Από άλλη χώρα:** άνοιξε το [alextsapi.github.io/Free-IPTV/send.html](https://alextsapi.github.io/Free-IPTV/send.html) και γράψε τον κωδικό της τηλεόρασης.

Όλα κρυπτογραφούνται στο κινητό. Το αρχικό PIN είναι **0000**.

---

## 🇩🇪 Deutsch

**Kostenloser IPTV-Player für Android TV, Fire TV, Android-Boxen, Handys, Tablets, Samsung, LG und Windows.** Keine MAC-Adresse, keine Aktivierung, kein Konto, keine Zahlung. Du fügst deine eigene Playlist hinzu (M3U-Link oder Xtream-Login).
> Die App enthält **keine Sender oder Filme**. Sie spielt nur die Playlist deines eigenen Anbieters.

**Funktionen:**
- **Live-TV:** Vorschau, EPG, Catch-up.
- **Filme und Serien:** „⏯ Weiterschauen“, nächste Folge automatisch, „⏭ Intro überspringen“, **NEU**-Markierung, Sortieren und Filter.
- **Untertitel aus dem Internet** im Player, ohne Konto, mit automatischer Synchronisierung.
- **Organisieren:** Sender ausblenden und verschieben, tote Sender finden, Profile inkl. Kinderprofil.
- **Abo:** Resttage und Warnung vor Ablauf.
- **Bildschirm:** Sleep-Timer und Bildschirmschoner.
- **Updates:** direkt in der App, ohne Deinstallation.

**Installation:**
- **Android:** `FreeIPTV-Player.apk` aus den [Releases](https://github.com/alexTsapi/Free-IPTV/releases/latest).
- **Fire TV:** mit der App *Downloader* und `https://github.com/alexTsapi/Free-IPTV/releases/latest/download/FreeIPTV-Player.apk`.
- **PC:** Python 3 + VLC, dann `start_pc.bat`.

**Playlist vom Handy:**
- **Vor dem Fernseher:** QR-Code auf dem Bildschirm 📋 Playlists scannen, aus jedem Netz.
- **Aus einem anderen Land:** [alextsapi.github.io/Free-IPTV/send.html](https://alextsapi.github.io/Free-IPTV/send.html) öffnen und den Code des Fernsehers eingeben.

Alles wird auf dem Handy verschlüsselt. Start-PIN: **0000**.
