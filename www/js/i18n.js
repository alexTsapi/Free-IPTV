/* Free IPTV Player – translations (English / Ελληνικά / Deutsch).
   Keys are the English texts. {0}, {1} … are placeholders. Missing translation → English is shown. */
var I18N = (function () {
  'use strict';
  var D = { el: {}, de: {} };
  function add(en, el, de) { D.el[en] = el; D.de[en] = de; }

  // ── general ──
  add('Cancel', 'Άκυρο', 'Abbrechen');
  add('OK', 'OK', 'OK');
  add('Save', 'Αποθήκευση', 'Speichern');
  add('Discard', 'Απόρριψη', 'Verwerfen');
  add('Delete', 'Διαγραφή', 'Löschen');
  add('Exit', 'Έξοδος', 'Beenden');
  add('Saved', 'Αποθηκεύτηκε', 'Gespeichert');
  add('Loading…', 'Φόρτωση…', 'Wird geladen…');
  add('← Back', '← Πίσω', '← Zurück');
  add('Close Free IPTV Player?', 'Κλείσιμο του Free IPTV Player;', 'Free IPTV Player schließen?');
  add('Welcome! Add your first playlist.', 'Καλώς ήρθες! Πρόσθεσε την πρώτη σου λίστα.', 'Willkommen! Füge deine erste Playlist hinzu.');

  // ── home ──
  add('LIVE TV', 'ΖΩΝΤΑΝΗ TV', 'LIVE-TV');
  add('MOVIES', 'ΤΑΙΝΙΕΣ', 'FILME');
  add('SERIES', 'ΣΕΙΡΕΣ', 'SERIEN');
  add('Live TV', 'Ζωντανή TV', 'Live-TV');
  add('Movies', 'Ταινίες', 'Filme');
  add('Series', 'Σειρές', 'Serien');
  add('📋 Playlists', '📋 Λίστες', '📋 Playlists');
  add('⚙ Settings', '⚙ Ρυθμίσεις', '⚙ Einstellungen');
  add('🔄 Reload', '🔄 Ανανέωση', '🔄 Aktualisieren');
  add('{0} items', '{0} στοιχεία', '{0} Einträge');
  add('Playlist: {0}', 'Λίστα: {0}', 'Playlist: {0}');
  add('No playlist yet – open 📋 Playlists', 'Δεν υπάρχει λίστα ακόμα – άνοιξε 📋 Λίστες', 'Noch keine Playlist – öffne 📋 Playlists');
  add('Arrows / OK on the remote · Back to return · free – no MAC, no activation',
    'Βελάκια / OK στο τηλεκοντρόλ · Back για πίσω · δωρεάν – χωρίς MAC, χωρίς ενεργοποίηση',
    'Pfeiltasten / OK auf der Fernbedienung · Zurück zum Zurückgehen · kostenlos – ohne MAC, ohne Aktivierung');

  // ── playlists ──
  add('Playlists', 'Λίστες', 'Playlists');
  add('➕ Add playlist', '➕ Νέα λίστα', '➕ Playlist hinzufügen');
  add('No playlists yet. Press “Add playlist”.', 'Δεν υπάρχουν λίστες. Πάτα «Νέα λίστα».', 'Noch keine Playlists. Drücke „Playlist hinzufügen“.');
  add('Or add it here with the remote. Everything stays on this device – no MAC, no activation, no payment.',
    'Ή πρόσθεσέ τη εδώ με το τηλεκοντρόλ. Όλα μένουν σε αυτή τη συσκευή – χωρίς MAC, ενεργοποίηση ή πληρωμή.',
    'Oder hier mit der Fernbedienung hinzufügen. Alles bleibt auf diesem Gerät – ohne MAC, Aktivierung oder Zahlung.');
  add('✔ Use this playlist', '✔ Χρήση αυτής της λίστας', '✔ Diese Playlist verwenden');
  add('🔄 Reload from provider', '🔄 Ανανέωση από τον πάροχο', '🔄 Vom Anbieter neu laden');
  add('✎ Rename', '✎ Μετονομασία', '✎ Umbenennen');
  add('🗑 Delete', '🗑 Διαγραφή', '🗑 Löschen');
  add('Rename playlist', 'Μετονομασία λίστας', 'Playlist umbenennen');
  add('Delete playlist', 'Διαγραφή λίστας', 'Playlist löschen');
  add('Delete “{0}”?', 'Διαγραφή «{0}»;', '„{0}“ löschen?');
  add('updated {0}', 'ενημέρωση {0}', 'aktualisiert {0}');
  add('📱 Send a playlist from your phone', '📱 Στείλε λίστα από το κινητό σου', '📱 Playlist vom Handy senden');
  add('1. Connect the phone to the <b>same Wi-Fi</b> as the TV', '1. Σύνδεσε το κινητό στο <b>ίδιο Wi-Fi</b> με την TV', '1. Verbinde das Handy mit dem <b>gleichen WLAN</b> wie den Fernseher');
  add('2. Scan the QR code – or open', '2. Σκάναρε το QR – ή άνοιξε', '2. Scanne den QR-Code – oder öffne');
  add('3. Code:', '3. Κωδικός:', '3. Code:');
  add('→ fill in the link or Xtream login → <b>Send to TV</b>', '→ γράψε link ή Xtream → <b>Send to TV</b>', '→ Link oder Xtream-Login eingeben → <b>Send to TV</b>');
  add('Waiting… the TV loads it automatically.', 'Αναμονή… η TV τη φορτώνει αυτόματα.', 'Warte… der Fernseher lädt sie automatisch.');
  add('📱 Playlist received from your phone', '📱 Ήρθε λίστα από το κινητό σου', '📱 Playlist vom Handy empfangen');
  add('From phone', 'Από κινητό', 'Vom Handy');

  // ── add playlist ──
  add('Add playlist', 'Νέα λίστα', 'Playlist hinzufügen');
  add('Xtream account', 'Λογαριασμός Xtream', 'Xtream-Konto');
  add('M3U link', 'Link M3U', 'M3U-Link');
  add('Playlist name', 'Όνομα λίστας', 'Name der Playlist');
  add('e.g. Home TV', 'π.χ. TV σπιτιού', 'z. B. Wohnzimmer-TV');
  add('Server URL', 'Διεύθυνση server', 'Server-Adresse');
  add('Username', 'Όνομα χρήστη', 'Benutzername');
  add('Password', 'Κωδικός', 'Passwort');
  add('✔ Add & load', '✔ Προσθήκη & φόρτωση', '✔ Hinzufügen & laden');
  add('Enter a link starting with http:// or https://', 'Γράψε link που ξεκινά με http:// ή https://', 'Gib einen Link ein, der mit http:// oder https:// beginnt');
  add('Fill in server, username and password', 'Συμπλήρωσε server, όνομα χρήστη και κωδικό', 'Server, Benutzername und Passwort ausfüllen');
  add('My TV', 'Η TV μου', 'Mein TV');
  add('Loading playlist', 'Φόρτωση λίστας', 'Playlist wird geladen');
  add('Connecting to {0} …', 'Σύνδεση με {0} …', 'Verbinde mit {0} …');
  add('The playlist contains no channels.', 'Η λίστα δεν έχει κανάλια.', 'Die Playlist enthält keine Sender.');
  add('Could not load the playlist', 'Η λίστα δεν φορτώθηκε', 'Playlist konnte nicht geladen werden');
  add('new items: {0}', 'νέα: {0}', 'neu: {0}');

  // ── settings ──
  add('Settings', 'Ρυθμίσεις', 'Einstellungen');
  add('🌐 Language', '🌐 Γλώσσα', '🌐 Sprache');
  add('Language', 'Γλώσσα', 'Sprache');
  add('Auto (device language)', 'Αυτόματα (γλώσσα συσκευής)', 'Automatisch (Gerätesprache)');
  add('🔒 Change parental PIN', '🔒 Αλλαγή PIN γονικού ελέγχου', '🔒 Jugendschutz-PIN ändern');
  add('default 0000', 'αρχικό 0000', 'Standard 0000');
  add('📡 Live stream format', '📡 Μορφή ζωντανής ροής', '📡 Live-Stream-Format');
  add('📱 TV code (send playlists from phone)', '📱 Κωδικός TV (λίστες από κινητό)', '📱 TV-Code (Playlists vom Handy)');
  add('🧹 Delete all playlists and data', '🧹 Διαγραφή όλων των λιστών και δεδομένων', '🧹 Alle Playlists und Daten löschen');
  add('Auto ({0})', 'Αυτόματα ({0})', 'Automatisch ({0})');
  add('code {0} · {1}', 'κωδικός {0} · {1}', 'Code {0} · {1}');
  add('Android app only', 'μόνο στην εφαρμογή Android', 'nur in der Android-App');
  add('Free IPTV Player 1.0 · device: {0} · player: {1}', 'Free IPTV Player 1.0 · συσκευή: {0} · player: {1}', 'Free IPTV Player 1.0 · Gerät: {0} · Player: {1}');
  add('Free and open – no MAC address, no activation, no account. Your playlists stay on this device.',
    'Δωρεάν και ανοιχτό – χωρίς MAC, ενεργοποίηση ή λογαριασμό. Οι λίστες σου μένουν σε αυτή τη συσκευή.',
    'Kostenlos und offen – ohne MAC-Adresse, Aktivierung oder Konto. Deine Playlists bleiben auf diesem Gerät.');
  add('Live stream format', 'Μορφή ζωντανής ροής', 'Live-Stream-Format');
  add('Change it if live channels do not play.', 'Άλλαξέ το αν τα ζωντανά κανάλια δεν παίζουν.', 'Ändere es, wenn Live-Sender nicht abspielen.');
  add('Auto (recommended)', 'Αυτόματα (προτείνεται)', 'Automatisch (empfohlen)');
  add('Parental PIN', 'PIN γονικού ελέγχου', 'Jugendschutz-PIN');
  add('Wrong PIN', 'Λάθος PIN', 'Falsche PIN');
  add('New PIN (4+ digits)', 'Νέο PIN (4+ ψηφία)', 'Neue PIN (4+ Ziffern)');
  add('PIN too short', 'Το PIN είναι πολύ μικρό', 'PIN zu kurz');
  add('PIN changed', 'Το PIN άλλαξε', 'PIN geändert');
  add('Send from phone', 'Αποστολή από κινητό', 'Vom Handy senden');
  add('Sending a playlist from the phone works in the Android app (Android TV, boxes, phones): the phone must be on the same Wi-Fi.\n\nSamsung and LG TVs do not allow apps to receive data this way – type the playlist with the remote there.',
    'Η αποστολή λίστας από το κινητό δουλεύει στην εφαρμογή Android (Android TV, boxάκια, κινητά): το κινητό πρέπει να είναι στο ίδιο Wi-Fi.\n\nΟι Samsung και LG δεν επιτρέπουν κάτι τέτοιο – εκεί γράψε τη λίστα με το τηλεκοντρόλ.',
    'Das Senden vom Handy funktioniert in der Android-App (Android TV, Boxen, Handys): Das Handy muss im gleichen WLAN sein.\n\nSamsung- und LG-Fernseher erlauben das nicht – gib die Playlist dort mit der Fernbedienung ein.');
  add('Delete everything', 'Διαγραφή όλων', 'Alles löschen');
  add('Delete all playlists, favorites and settings on this device?', 'Διαγραφή όλων των λιστών, αγαπημένων και ρυθμίσεων σε αυτή τη συσκευή;', 'Alle Playlists, Favoriten und Einstellungen auf diesem Gerät löschen?');

  add('▶ Player', '▶ Player', '▶ Player');
  add('Built-in', 'Ενσωματωμένος', 'Integriert');
  add('Other app', 'Άλλη εφαρμογή', 'Andere App');
  add('Change it if channels do not play on this TV.', 'Άλλαξέ το αν τα κανάλια δεν παίζουν σε αυτή την TV.', 'Ändere es, wenn Sender auf diesem Fernseher nicht abspielen.');
  add('VLC – built in, plays everything (recommended)', 'VLC – ενσωματωμένος, παίζει τα πάντα (προτείνεται)', 'VLC – integriert, spielt alles ab (empfohlen)');
  add('ExoPlayer – built in, lighter', 'ExoPlayer – ενσωματωμένος, πιο ελαφρύς', 'ExoPlayer – integriert, leichter');

  // ── browse ──
  add('Add or load a playlist first', 'Πρόσθεσε ή φόρτωσε πρώτα μια λίστα', 'Füge zuerst eine Playlist hinzu');
  add('✏️ Edit', '✏️ Επεξεργασία', '✏️ Bearbeiten');
  add('✅ Done', '✅ Τέλος', '✅ Fertig');
  add('☑ Manage', '☑ Διαχείριση', '☑ Verwalten');
  add('🔍 Search', '🔍 Αναζήτηση', '🔍 Suchen');
  add('⭐ Favorites', '⭐ Αγαπημένα', '⭐ Favoriten');
  add('🕘 Recently watched', '🕘 Είδες πρόσφατα', '🕘 Zuletzt gesehen');
  add('📋 All', '📋 Όλα', '📋 Alle');
  add('＋ New category', '＋ Νέα κατηγορία', '＋ Neue Kategorie');
  add(' · hidden', ' · κρυφό', ' · ausgeblendet');
  add('Favorites', 'Αγαπημένα', 'Favoriten');
  add('Recently watched', 'Είδες πρόσφατα', 'Zuletzt gesehen');
  add('All', 'Όλα', 'Alle');
  add('Search: “{0}”', 'Αναζήτηση: «{0}»', 'Suche: „{0}“');
  add('🔒 Locked – press OK and enter the PIN', '🔒 Κλειδωμένο – πάτα OK και βάλε το PIN', '🔒 Gesperrt – OK drücken und PIN eingeben');
  add('No favorites yet – press RED (or long-press) on a channel to add it.', 'Δεν υπάρχουν αγαπημένα – πάτα το ΚΟΚΚΙΝΟ (ή κράτα πατημένο) σε ένα κανάλι.', 'Noch keine Favoriten – drücke ROT (oder lange drücken) auf einem Sender.');
  add('Nothing watched yet.', 'Δεν έχεις δει τίποτα ακόμα.', 'Noch nichts angesehen.');
  add('Empty', 'Κενό', 'Leer');
  add('▼ Show more ({0})', '▼ Περισσότερα ({0})', '▼ Mehr anzeigen ({0})');
  add('Select a channel', 'Διάλεξε κανάλι', 'Sender auswählen');
  add('OK = fullscreen · ▲▼ / CH± = change channel · RED = favorite', 'OK = πλήρης οθόνη · ▲▼ / CH± = αλλαγή καναλιού · ΚΟΚΚΙΝΟ = αγαπημένο', 'OK = Vollbild · ▲▼ / CH± = Sender wechseln · ROT = Favorit');
  add('▶ Play', '▶ Αναπαραγωγή', '▶ Abspielen');
  add('⏯ Resume', '⏯ Συνέχεια', '⏯ Fortsetzen');
  add('⏯ Resume {0}', '⏯ Συνέχεια {0}', '⏯ Fortsetzen {0}');
  add('⭐ Favorite', '⭐ Αγαπημένο', '⭐ Favorit');
  add('★ In favorites', '★ Στα αγαπημένα', '★ In Favoriten');
  add('☆ Remove from favorites', '☆ Αφαίρεση από αγαπημένα', '☆ Aus Favoriten entfernen');
  add('⭐ Add to favorites', '⭐ Προσθήκη στα αγαπημένα', '⭐ Zu Favoriten hinzufügen');
  add('Removed from favorites', 'Αφαιρέθηκε από τα αγαπημένα', 'Aus Favoriten entfernt');
  add('⭐ Added to favorites', '⭐ Προστέθηκε στα αγαπημένα', '⭐ Zu Favoriten hinzugefügt');
  add('Choose a title', 'Διάλεξε τίτλο', 'Titel auswählen');
  add('Loading info…', 'Φόρτωση πληροφοριών…', 'Infos werden geladen…');
  add('Could not load the episodes.', 'Δεν φορτώθηκαν τα επεισόδια.', 'Episoden konnten nicht geladen werden.');
  add('No info available.', 'Δεν υπάρχουν πληροφορίες.', 'Keine Infos verfügbar.');
  add('Director: {0}', 'Σκηνοθεσία: {0}', 'Regie: {0}');
  add('Cast: {0}', 'Ηθοποιοί: {0}', 'Besetzung: {0}');
  add('Season {0}', 'Σεζόν {0}', 'Staffel {0}');
  add('No episodes found.', 'Δεν βρέθηκαν επεισόδια.', 'Keine Episoden gefunden.');

  // ── player ──
  add('Continue watching?', 'Συνέχεια παρακολούθησης;', 'Weiterschauen?');
  add('You stopped at {0}.', 'Σταμάτησες στο {0}.', 'Du hast bei {0} aufgehört.');
  add('⏮ From start', '⏮ Από την αρχή', '⏮ Von Anfang an');
  add('NOW', 'ΤΩΡΑ', 'JETZT');
  add('NEXT', 'ΜΕΤΑ', 'DANACH');
  add('Channel {0}', 'Κανάλι {0}', 'Sender {0}');
  add('No such channel', 'Δεν υπάρχει τέτοιο κανάλι', 'Diesen Sender gibt es nicht');
  add('No other audio tracks', 'Δεν υπάρχουν άλλες γλώσσες ήχου', 'Keine weiteren Tonspuren');
  add('No subtitles', 'Δεν υπάρχουν υπότιτλοι', 'Keine Untertitel');
  add('Audio track', 'Γλώσσα ήχου', 'Tonspur');
  add('Subtitles', 'Υπότιτλοι', 'Untertitel');
  add('Off', 'Κλειστό', 'Aus');
  add('🎧 Audio', '🎧 Ήχος', '🎧 Ton');
  add('💬 Subtitles', '💬 Υπότιτλοι', '💬 Untertitel');
  add('⚠ This stream could not be played.\nIt may be offline, or your account limit is reached.',
    '⚠ Αυτή η ροή δεν παίζει.\nΜπορεί να είναι εκτός λειτουργίας ή να έφτασες το όριο συνδέσεων.',
    '⚠ Dieser Stream kann nicht abgespielt werden.\nEr ist evtl. offline oder dein Verbindungslimit ist erreicht.');
  add('Stream ended', 'Η ροή τελείωσε', 'Stream beendet');
  add('▲▼ channel · ◀▶ seek · OK pause/info · GREEN audio · YELLOW subtitles · RED favorite · BACK exit',
    '▲▼ κανάλι · ◀▶ μετακίνηση · OK παύση/πληροφορίες · ΠΡΑΣΙΝΟ ήχος · ΚΙΤΡΙΝΟ υπότιτλοι · ΚΟΚΚΙΝΟ αγαπημένο · BACK έξοδος',
    '▲▼ Sender · ◀▶ spulen · OK Pause/Info · GRÜN Ton · GELB Untertitel · ROT Favorit · ZURÜCK beenden');

  // ── edit ──
  add('Edit mode: press OK on a category or channel for options', 'Επεξεργασία: πάτα OK σε κατηγορία ή κανάλι για επιλογές', 'Bearbeiten: OK auf Kategorie oder Sender für Optionen');
  add('Changes saved', 'Οι αλλαγές αποθηκεύτηκαν', 'Änderungen gespeichert');
  add('↕ Move (▲▼)', '↕ Μετακίνηση (▲▼)', '↕ Verschieben (▲▼)');
  add('👁 Show', '👁 Εμφάνιση', '👁 Anzeigen');
  add('🙈 Hide', '🙈 Απόκρυψη', '🙈 Ausblenden');
  add('🔓 Unlock', '🔓 Ξεκλείδωμα', '🔓 Entsperren');
  add('🔒 Lock with PIN', '🔒 Κλείδωμα με PIN', '🔒 Mit PIN sperren');
  add('Rename category', 'Μετονομασία κατηγορίας', 'Kategorie umbenennen');
  add('Delete category', 'Διαγραφή κατηγορίας', 'Kategorie löschen');
  add('Delete “{0}” with {1} items?', 'Διαγραφή «{0}» με {1} στοιχεία;', '„{0}“ mit {1} Einträgen löschen?');
  add('Rename', 'Μετονομασία', 'Umbenennen');
  add('➜ Move to another category', '➜ Μεταφορά σε άλλη κατηγορία', '➜ In andere Kategorie verschieben');
  add('Create another category first', 'Φτιάξε πρώτα άλλη κατηγορία', 'Erstelle zuerst eine weitere Kategorie');
  add('Move “{0}” to', 'Μεταφορά «{0}» σε', '„{0}“ verschieben nach');
  add('New category name', 'Όνομα νέας κατηγορίας', 'Name der neuen Kategorie');
  add('↕ Moving “{0}” – ▲▼ then OK', '↕ Μετακίνηση «{0}» – ▲▼ και μετά OK', '↕ „{0}“ verschieben – ▲▼ dann OK');
  add('▲', '▲', '▲'); add('▼', '▼', '▼');

  // ── manage (checklist) ──
  add('Manage categories – {0}', 'Διαχείριση κατηγοριών – {0}', 'Kategorien verwalten – {0}');
  add('Manage channels – {0}', 'Διαχείριση καναλιών – {0}', 'Sender verwalten – {0}');
  add('Checked = shown. Uncheck what you don’t want, then press Save.', 'Τσεκαρισμένο = εμφανίζεται. Ξετσέκαρε ό,τι δεν θέλεις και πάτα Αποθήκευση.', 'Angehakt = sichtbar. Entferne den Haken bei allem, was du nicht willst, und drücke Speichern.');
  add('☑ Select all', '☑ Επιλογή όλων', '☑ Alle auswählen');
  add('☐ Select none', '☐ Καμία επιλογή', '☐ Keine auswählen');
  add('💾 Save', '💾 Αποθήκευση', '💾 Speichern');
  add('🗑 Delete unchecked', '🗑 Διαγραφή μη επιλεγμένων', '🗑 Nicht ausgewählte löschen');
  add('🔍 Filter, e.g. GR or DE', '🔍 Φίλτρο, π.χ. GR ή DE', '🔍 Filter, z. B. GR oder DE');
  add('Channels ›', 'Κανάλια ›', 'Sender ›');
  add('{0} of {1} selected', '{0} από {1} επιλεγμένα', '{0} von {1} ausgewählt');
  add('Save changes?', 'Αποθήκευση αλλαγών;', 'Änderungen speichern?');
  add('Saved: {0} shown, {1} hidden', 'Αποθηκεύτηκε: {0} εμφανίζονται, {1} κρυφά', 'Gespeichert: {0} sichtbar, {1} ausgeblendet');
  add('Delete {0} unchecked items permanently?\nHidden items can be shown again later – deleted ones cannot (they also stay deleted after a reload).',
    'Οριστική διαγραφή {0} μη επιλεγμένων;\nΤα κρυφά μπορείς να τα ξαναεμφανίσεις – τα διαγραμμένα όχι (μένουν διαγραμμένα και μετά από ανανέωση).',
    '{0} nicht ausgewählte endgültig löschen?\nAusgeblendete kann man später wieder anzeigen – gelöschte nicht (sie bleiben auch nach dem Aktualisieren gelöscht).');
  add('Deleted: {0}', 'Διαγράφηκαν: {0}', 'Gelöscht: {0}');
  add('Nothing selected to delete', 'Δεν υπάρχει κάτι για διαγραφή', 'Nichts zum Löschen ausgewählt');
  add('Your playlist has {0} live TV categories.\nDo you want to choose now which ones to keep?',
    'Η λίστα σου έχει {0} κατηγορίες ζωντανής TV.\nΘέλεις να διαλέξεις τώρα ποιες θα κρατήσεις;',
    'Deine Playlist hat {0} Live-TV-Kategorien.\nMöchtest du jetzt auswählen, welche du behältst?');
  add('Choose categories', 'Επιλογή κατηγοριών', 'Kategorien auswählen');
  add('Choose now', 'Επιλογή τώρα', 'Jetzt auswählen');
  add('Later', 'Αργότερα', 'Später');

  // ── core / network messages ──
  add('Cannot connect to the server (no internet, wrong address, or the request was blocked).',
    'Δεν γίνεται σύνδεση με τον server (χωρίς internet, λάθος διεύθυνση ή μπλοκαρίστηκε).',
    'Keine Verbindung zum Server (kein Internet, falsche Adresse oder blockiert).');
  add('Access denied (HTTP {0}).\nWrong username/password, expired subscription, too many devices, or the provider blocks this IP.',
    'Δεν επιτρέπεται η πρόσβαση (HTTP {0}).\nΛάθος όνομα/κωδικός, έληξε η συνδρομή, πολλές συσκευές ή ο πάροχος μπλοκάρει αυτή την IP.',
    'Zugriff verweigert (HTTP {0}).\nFalscher Benutzername/Passwort, Abo abgelaufen, zu viele Geräte oder der Anbieter blockiert diese IP.');
  add('Not found (HTTP 404) – check the server address / link.', 'Δεν βρέθηκε (HTTP 404) – έλεγξε τη διεύθυνση / το link.', 'Nicht gefunden (HTTP 404) – prüfe Server-Adresse / Link.');
  add('Server error (HTTP {0}) – provider problem, try again later.', 'Σφάλμα server (HTTP {0}) – πρόβλημα του παρόχου, δοκίμασε αργότερα.', 'Serverfehler (HTTP {0}) – Problem beim Anbieter, später erneut versuchen.');
  add('HTTP error {0}', 'Σφάλμα HTTP {0}', 'HTTP-Fehler {0}');
  add('The server returned an empty response (account expired or blocked?).', 'Ο server απάντησε κενό (έληξε ή μπλοκαρίστηκε ο λογαριασμός;).', 'Der Server hat leer geantwortet (Konto abgelaufen oder gesperrt?).');
  add('The server did not answer in time (timeout).', 'Ο server δεν απάντησε εγκαίρως (timeout).', 'Der Server hat nicht rechtzeitig geantwortet (Timeout).');
  add('The server did not return valid data:', 'Ο server δεν έστειλε σωστά δεδομένα:', 'Der Server hat keine gültigen Daten geliefert:');
  add('Downloading… {0} MB', 'Λήψη… {0} MB', 'Download… {0} MB');
  add('This is not an M3U playlist. The server answered:', 'Αυτό δεν είναι λίστα M3U. Ο server απάντησε:', 'Das ist keine M3U-Playlist. Der Server antwortete:');
  add('Logging in…', 'Σύνδεση…', 'Anmeldung…');
  add('Login failed – wrong username / password, or the account is not active.', 'Αποτυχία σύνδεσης – λάθος όνομα / κωδικός ή ο λογαριασμός δεν είναι ενεργός.', 'Anmeldung fehlgeschlagen – falscher Benutzername / Passwort oder Konto nicht aktiv.');
  add('Account status: {0} (expires: {1}).', 'Κατάσταση λογαριασμού: {0} (λήξη: {1}).', 'Kontostatus: {0} (läuft ab: {1}).');
  add('Account {0} · expires {1} · max connections {2}', 'Λογαριασμός {0} · λήξη {1} · συνδέσεις {2}', 'Konto {0} · läuft ab {1} · max. Verbindungen {2}');
  add('never', 'ποτέ', 'nie');
  add('Loading {0} categories…', 'Φόρτωση κατηγοριών: {0}…', 'Lade Kategorien: {0}…');
  add('Loading {0}…', 'Φόρτωση: {0}…', 'Lade {0}…');
  add('Xtream API failed, trying the M3U link…', 'Το Xtream API απέτυχε, δοκιμή με link M3U…', 'Xtream-API fehlgeschlagen, versuche M3U-Link…');
  add('Loading playlist…', 'Φόρτωση λίστας…', 'Playlist wird geladen…');
  add('Playlist loaded', 'Η λίστα φορτώθηκε', 'Playlist geladen');
  add('Loaded via M3U link', 'Φορτώθηκε μέσω link M3U', 'Über M3U-Link geladen');
  add('Uncategorized', 'Χωρίς κατηγορία', 'Ohne Kategorie');
  add('Account details are only available for Xtream playlists.', 'Τα στοιχεία λογαριασμού υπάρχουν μόνο για λίστες Xtream.', 'Kontodaten gibt es nur für Xtream-Playlists.');
  add('Connections: {0} in use of {1}', 'Συνδέσεις: {0} σε χρήση από {1}', 'Verbindungen: {0} von {1} belegt');
  add('Expires: {0}', 'Λήξη: {0}', 'Läuft ab: {0}');
  add('Hidden – show it again with ✏️ Edit', 'Κρύφτηκε – το εμφανίζεις ξανά από ✏️ Επεξεργασία', 'Ausgeblendet – über ✏️ Bearbeiten wieder einblenden');
  add('Home screen', 'Αρχική οθόνη', 'Startbildschirm');
  add('Last live channel', 'Τελευταίο κανάλι', 'Letzter Sender');
  add('Move down', 'Κάτω', 'Nach unten');
  add('Move up', 'Πάνω', 'Nach oben');
  add('Sorted A–Z', 'Ταξινομήθηκε Α–Ω', 'A–Z sortiert');
  add('Status: {0}', 'Κατάσταση: {0}', 'Status: {0}');
  add('Subscription expired', 'Η συνδρομή έληξε', 'Abo abgelaufen');
  add('Trial account', 'Δοκιμαστικός λογαριασμός', 'Testkonto');
  add('Unlimited', 'Χωρίς λήξη', 'Unbegrenzt');
  add('year', 'χρόνος', 'Jahr'); add('years', 'χρόνια', 'Jahre');
  add('month', 'μήνας', 'Monat'); add('months', 'μήνες', 'Monate');
  add('day', 'μέρα', 'Tag'); add('days', 'μέρες', 'Tage');
  add('hour', 'ώρα', 'Stunde'); add('hours', 'ώρες', 'Stunden');
  add('not available', 'μη διαθέσιμο', 'nicht verfügbar');
  add('{0} left', 'Απομένουν {0}', 'Noch {0}');
  add('▶ On start', '▶ Κατά την εκκίνηση', '▶ Beim Start');
  add('👤 Account', '👤 Λογαριασμός', '👤 Konto');
  add('🔄 Refresh', '🔄 Ανανέωση', '🔄 Aktualisieren');
  add('🔒 {0} adult categories were locked with the PIN', '🔒 Κλειδώθηκαν με PIN {0} κατηγορίες για ενήλικες', '🔒 {0} Erwachsenen-Kategorien mit PIN gesperrt');
  add('🔤 Sort all categories A–Z', '🔤 Ταξινόμηση όλων των κατηγοριών Α–Ω', '🔤 Alle Kategorien A–Z sortieren');
  add('🔤 Sort channels A–Z', '🔤 Ταξινόμηση καναλιών Α–Ω', '🔤 Sender A–Z sortieren');

  // ───────────────────────── engine ─────────────────────────
  var NAMES = { en: 'English', el: 'Ελληνικά', de: 'Deutsch' };
  var lang = 'en';

  function detect() {
    var l = String(navigator.language || navigator.userLanguage || 'en').slice(0, 2).toLowerCase();
    return NAMES[l] ? l : 'en';
  }

  function T(s) {
    var out = (lang !== 'en' && D[lang] && D[lang][s]) || s;
    for (var i = 1; i < arguments.length; i++) out = out.split('{' + (i - 1) + '}').join(arguments[i]);
    return out;
  }

  // <x data-i18n>English</x>, <x data-i18n-html>English with <b>html</b></x>, <input data-i18n-ph="English">
  function apply(root) {
    root = root || document;
    [].forEach.call(root.querySelectorAll('[data-i18n]'), function (el) {
      if (el.__src == null) el.__src = el.textContent.trim();
      el.textContent = T(el.__src);
    });
    [].forEach.call(root.querySelectorAll('[data-i18n-html]'), function (el) {
      if (el.__src == null) el.__src = el.innerHTML.trim();
      el.innerHTML = T(el.__src);
    });
    [].forEach.call(root.querySelectorAll('[data-i18n-ph]'), function (el) {
      el.setAttribute('placeholder', T(el.getAttribute('data-i18n-ph')));
    });
  }

  function set(l) {
    lang = (l && l !== 'auto' && NAMES[l]) ? l : detect();
    document.documentElement.lang = lang;
    apply();
  }

  return { T: T, set: set, apply: apply, lang: function () { return lang; }, names: NAMES };
})();
var T = I18N.T;
