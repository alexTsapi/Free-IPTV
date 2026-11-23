# Free IPTV Player

Δωρεάν IPTV player για **Android (κινητά, tablet, Android TV, boxάκια)**, **Samsung (Tizen)** και **LG (webOS)**.
Δεν έχει MAC, QR, ενεργοποίηση ή συνδρομή. Ο χρήστης βάζει τη λίστα του (M3U ή Xtream) κατευθείαν στη συσκευή.

## Δομή

| Φάκελος | Τι περιέχει |
|---|---|
| `www/` | Η εφαρμογή (HTML/JS/CSS). Ο ίδιος κώδικας τρέχει σε όλες τις πλατφόρμες |
| `android/` | Project Android: WebView για το μενού και ExoPlayer για το βίντεο |
| `tizen/` | `config.xml` και εικονίδιο για Samsung |
| `webos/` | `appinfo.json` και εικονίδια για LG |
| `.github/workflows/build.yml` | Χτίζει αυτόματα APK, .ipk και project Tizen στο GitHub |

## 1) Android (κινητά, Android TV, boxάκια)

Το APK χτίζεται αυτόματα και δωρεάν στο GitHub:
1. Ανέβασε όλον τον φάκελο σε ένα repository στο GitHub.
2. Άνοιξε την καρτέλα **Actions** → **Build Free IPTV Player**. Αν δεν τρέχει μόνο του, πάτα **Run workflow**.
3. Όταν τελειώσει (περίπου 5 λεπτά), κατέβασε το **FreeIPTV-Player-Android** από τα *Artifacts*. Μέσα είναι το `FreeIPTV-Player.apk`.

Εγκατάσταση:
- **Κινητό:** άνοιξε το APK και επίτρεψε την «εγκατάσταση από άγνωστες πηγές».
- **Android TV / box:** με την εφαρμογή *Downloader* (Google Play), με USB stick ή με *Send Files to TV*.

Εναλλακτικά: άνοιξε τον φάκελο `android/` στο Android Studio, αντέγραψε το `www/` στο `android/app/src/main/assets/www` και πάτα Build → Build APK.

## 2) LG webOS

Το `com.freeiptv.player_1.0.0_all.ipk` είναι έτοιμο.
1. Στην τηλεόραση LG εγκατέστησε την εφαρμογή **Developer Mode** από το LG Content Store και συνδέσου με (δωρεάν) λογαριασμό LG Developer.
2. Ενεργοποίησε το *Dev Mode Status* και το *Key Server*. Η τηλεόραση θα κάνει επανεκκίνηση.
3. Στον υπολογιστή: `npm install -g @webos-tools/cli`
4. `ares-setup-device` → πρόσθεσε την τηλεόραση (IP της TV, port 9922, user `prisoner`)
5. `ares-novacom --device tv --getkey` (με το passphrase που δείχνει η εφαρμογή Developer Mode)
6. `ares-install --device tv com.freeiptv.player_1.0.0_all.ipk`

⚠ Η λειτουργία Developer Mode της LG λήγει μετά από 50 ώρες, αν δεν την ανανεώσεις με το κουμπί *Extend* στην εφαρμογή. Για μόνιμη εγκατάσταση σε όλους, η εφαρμογή πρέπει να μπει στο LG Content Store (δωρεάν δημοσίευση, με έλεγχο από την LG).

## 3) Samsung Tizen

Η Samsung δέχεται μόνο πακέτα υπογεγραμμένα με το δικό σου πιστοποιητικό, οπότε το .wgt το φτιάχνεις στον υπολογιστή σου:
1. Εγκατέστησε το **Tizen Studio** και, μέσα από τον *Package Manager*, τα **TV Extensions** και το **Samsung Certificate Extension**.
2. *Tools → Certificate Manager* → νέο πιστοποιητικό **Samsung**, τύπος **TV** (θέλει δωρεάν λογαριασμό Samsung).
3. Στην τηλεόραση: *Apps* → πάτα **1 2 3 4 5** στο τηλεκοντρόλ → *Developer mode ON* → γράψε την IP του υπολογιστή σου → επανεκκίνηση της TV.
4. Tizen Studio: *File → Import → Tizen → Tizen Project*, ή φτιάξε νέο *Basic Web project (TV)* και βάλε μέσα τα αρχεία από το `www/` και το `tizen/`.
5. *Device Manager* → σύνδεση στην TV με την IP της → δεξί κλικ στο project → **Run As → Tizen Web Application**.

Από τη γραμμή εντολών:
```
tizen package -t wgt -s ΤΟ_PROFILE_ΣΟΥ -- FreeIPTV
sdb connect IP_TV
tizen install -n FreeIPTV/FreeIPTV.wgt -t ΟΝΟΜΑ_TV
```
Για να εμφανίζεται σε όλους στο Samsung Apps χρειάζεται δημοσίευση στο Samsung Seller Office (δωρεάν, με έλεγχο από τη Samsung).

## Χρήση με τηλεκοντρόλ

| Πλήκτρο | Τι κάνει |
|---|---|
| Βελάκια / OK | Μετακίνηση / επιλογή |
| BACK | Πίσω |
| OK σε κανάλι που ήδη παίζει | Πλήρης οθόνη |
| ▲▼ ή CH± | Αλλαγή καναλιού |
| Αριθμοί | Πας κατευθείαν σε κανάλι με τον αριθμό του |
| ◀▶ σε ταινία | Πίσω 10″ / μπροστά 30″ |
| 🔴 RED | Προσθήκη / αφαίρεση από τα αγαπημένα |
| 🟢 GREEN / 🟡 YELLOW | Γλώσσα ήχου / υπότιτλοι |
| INFO | Επιλογές καναλιού |

Επεξεργασία: πάτα **✏️ Edit**, μετά **OK** σε μια κατηγορία ή σε ένα κανάλι. Από εκεί μπορείς να το μετακινήσεις (▲▼ και OK), να το μετονομάσεις, να το κρύψεις, να το κλειδώσεις με PIN, να το μεταφέρεις ή να το διαγράψεις.
Το PIN γονικού ελέγχου είναι αρχικά **0000** και το αλλάζεις από τα Settings.
