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
  add('✔ Subtitles chosen – starting', '✔ Οι υπότιτλοι επιλέχθηκαν – ξεκινάει', '✔ Untertitel gewählt – startet');
  add('This TV cannot open the subtitles file.', 'Αυτή η τηλεόραση δεν μπορεί να ανοίξει το αρχείο υποτίτλων.', 'Dieser Fernseher kann die Untertiteldatei nicht öffnen.');
  add('⚠ This channel does not play right now', '⚠ Το κανάλι δεν παίζει αυτή τη στιγμή', '⚠ Dieser Sender spielt gerade nicht');
  add('📺 Live TV preview on the right', '📺 Προεπισκόπηση Live TV δεξιά', '📺 Live-TV-Vorschau rechts');
  add('When I stop on a channel (1 s)', 'Όταν σταματάω σε κανάλι (1″)', 'Wenn ich auf einem Sender stehen bleibe (1 s)');
  add('When I press OK (OK again = full screen)', 'Όταν πατάω OK (ξανά OK = πλήρης οθόνη)', 'Wenn ich OK drücke (nochmal OK = Vollbild)');
  add('Off – OK opens full screen', 'Κλειστή – το OK ανοίγει πλήρη οθόνη', 'Aus – OK öffnet Vollbild');
  add('On stop', 'Όταν σταματάω', 'Beim Stehenbleiben');
  add('On OK', 'Με OK', 'Mit OK');
  add('📤 Send my lists to another TV / phone', '📤 Αποστολή των λιστών μου σε άλλη TV / κινητό', '📤 Meine Listen an anderen TV / Handy senden');
  add('📤 Send my lists', '📤 Αποστολή των λιστών μου', '📤 Meine Listen senden');
  add('📤 Send my lists to…', '📤 Αποστολή των λιστών μου σε…', '📤 Meine Listen senden an…');
  add('This works in the Android app and the PC app, with both devices on the same Wi-Fi.', 'Δουλεύει στην εφαρμογή Android και υπολογιστή, με τις δύο συσκευές στο ίδιο Wi-Fi.', 'Funktioniert in der Android- und PC-App, beide Geräte im gleichen WLAN.');
  add('Searching the Wi-Fi for TVs and phones with the app open…', 'Ψάχνω στο Wi-Fi για τηλεοράσεις και κινητά με ανοιχτή την εφαρμογή…', 'Suche im WLAN nach Fernsehern und Handys mit geöffneter App…');
  add('{0} found', 'βρέθηκαν {0}', '{0} gefunden');
  add('✍ Type the address shown on the other device', '✍ Γράψε τη διεύθυνση που δείχνει η άλλη συσκευή', '✍ Adresse vom anderen Gerät eintippen');
  add('The app must be open on the other device.', 'Η εφαρμογή πρέπει να είναι ανοιχτή στην άλλη συσκευή.', 'Die App muss auf dem anderen Gerät geöffnet sein.');
  add('No device found. Open the app on the other device (same Wi-Fi) and try again.', 'Δεν βρέθηκε συσκευή. Άνοιξε την εφαρμογή στην άλλη συσκευή (ίδιο Wi-Fi) και δοκίμασε ξανά.', 'Kein Gerät gefunden. Öffne die App auf dem anderen Gerät (gleiches WLAN) und versuche es erneut.');
  add('Address on the other device (Playlists screen), e.g. 192.168.1.20:8099', 'Διεύθυνση της άλλης συσκευής (οθόνη Λίστες), π.χ. 192.168.1.20:8099', 'Adresse des anderen Geräts (Bildschirm Playlists), z. B. 192.168.1.20:8099');
  add('📤 Sending…', '📤 Αποστολή…', '📤 Wird gesendet…');
  add('✔ Sent', '✔ Στάλθηκε', '✔ Gesendet');
  add('Now press «Accept» on the other device.', 'Τώρα πάτα «Αποδοχή» στην άλλη συσκευή.', 'Drücke jetzt «Annehmen» auf dem anderen Gerät.');
  add('📤 Not sent', '📤 Δεν στάλθηκε', '📤 Nicht gesendet');
  add('the app is not open there, or a firewall blocks it', 'η εφαρμογή δεν είναι ανοιχτή εκεί ή την μπλοκάρει firewall', 'die App ist dort nicht offen oder eine Firewall blockiert sie');
  add('no answer – check the address and that both are on the same Wi-Fi', 'καμία απάντηση – έλεγξε τη διεύθυνση και ότι είναι και οι δύο στο ίδιο Wi-Fi', 'keine Antwort – Adresse prüfen und ob beide im gleichen WLAN sind');
  add('this address cannot be reached from here', 'αυτή η διεύθυνση δεν είναι προσβάσιμη από εδώ', 'diese Adresse ist von hier nicht erreichbar');
  add('the other device has an old version – update it first', 'η άλλη συσκευή έχει παλιά έκδοση – ενημέρωσέ την πρώτα', 'das andere Gerät hat eine alte Version – zuerst aktualisieren');
  add('no answer', 'καμία απάντηση', 'keine Antwort');
  add('Start the film or episode, open the bar, press «💬 Subtitles» and choose «🌐 Search subtitles on the internet». Each film and episode gets its own.', 'Βάλε να παίξει η ταινία ή το επεισόδιο, άνοιξε τη μπάρα, πάτα «💬 Υπότιτλοι» και διάλεξε «🌐 Αναζήτηση υποτίτλων στο internet». Κάθε ταινία και επεισόδιο έχει τους δικούς του.', 'Film oder Folge starten, Leiste öffnen, «💬 Untertitel» drücken und «🌐 Untertitel im Internet suchen» wählen. Jeder Film und jede Folge bekommt eigene.');
  add('NEW', 'ΝΕΟ', 'NEU');
  add('As in the list', 'Όπως στη λίστα', 'Wie in der Liste');
  add('A – Z', 'Α – Ω', 'A – Z');
  add('Z – A', 'Ω – Α', 'Z – A');
  add('🆕 Newest added', '🆕 Πιο πρόσφατα προστέθηκαν', '🆕 Zuletzt hinzugefügt');
  add('Year (newest)', 'Χρονιά (νεότερα)', 'Jahr (neueste)');
  add('Rating (best)', 'Βαθμολογία (καλύτερα)', 'Bewertung (beste)');
  add('Sort / filter', 'Ταξινόμηση / φίλτρα', 'Sortieren / Filter');
  add('⇅ Sort / filter', '⇅ Ταξινόμηση / φίλτρα', '⇅ Sortieren / Filter');
  add('⇅ Sort: {0}', '⇅ Ταξινόμηση: {0}', '⇅ Sortierung: {0}');
  add('★ Rating: {0}', '★ Βαθμολογία: {0}', '★ Bewertung: {0}');
  add('📅 Year: {0}', '📅 Χρονιά: {0}', '📅 Jahr: {0}');
  add('from {0}', 'από {0}', 'ab {0}');
  add('🎭 Genre: {0}', '🎭 Είδος: {0}', '🎭 Genre: {0}');
  add('↺ Show everything (reset)', '↺ Δείξε τα όλα (μηδενισμός)', '↺ Alles zeigen (zurücksetzen)');
  add('Kept for all categories of {0}.', 'Ισχύει για όλες τις κατηγορίες στις {0}.', 'Gilt für alle Kategorien unter {0}.');
  add('⏯ Continue watching', '⏯ Συνέχισε να βλέπεις', '⏯ Weiterschauen');
  add('✕ Remove from the row', '✕ Αφαίρεση από τη σειρά', '✕ Aus der Reihe entfernen');
  add('⏭ Intro: {0} s', '⏭ Εισαγωγή: {0} δευτ.', '⏭ Intro: {0} s');
  add('⏭ Intro: off', '⏭ Εισαγωγή: όχι', '⏭ Intro: aus');
  add('In the player, «⏭ Intro» jumps {0} s forward', 'Στον player, το «⏭ Intro» πηγαίνει {0} δευτ. μπροστά', 'Im Player springt «⏭ Intro» {0} s vor');
  add('No «⏭ Intro» button for this series', 'Χωρίς κουμπί «⏭ Intro» για αυτή τη σειρά', 'Kein «⏭ Intro»-Knopf für diese Serie');
  add('🌙 Screen saver', '🌙 Προφύλαξη οθόνης', '🌙 Bildschirmschoner');
  add('🌙 Screen saver (clock)', '🌙 Προφύλαξη οθόνης (ρολόι)', '🌙 Bildschirmschoner (Uhr)');
  add('After some minutes without pressing a key, the menu goes dark and shows a clock – protects OLED TVs. Never during playback.', 'Αν περάσουν λίγα λεπτά χωρίς να πατηθεί κουμπί, το μενού σκοτεινιάζει και δείχνει ρολόι – προστατεύει τις OLED. Ποτέ την ώρα που παίζει κάτι.', 'Nach einigen Minuten ohne Tastendruck wird das Menü dunkel und zeigt eine Uhr – schützt OLED-Fernseher. Nie während der Wiedergabe.');
  add('After {0} minutes', 'Μετά από {0} λεπτά', 'Nach {0} Minuten');
  add('⛔ Your IPTV subscription has ended', '⛔ Η συνδρομή IPTV έληξε', '⛔ Dein IPTV-Abo ist abgelaufen');
  add('⚠ Your IPTV subscription ends soon', '⚠ Η συνδρομή IPTV λήγει σύντομα', '⚠ Dein IPTV-Abo läuft bald ab');
  add('It ended on {0}. Channels and films will stop working.', 'Έληξε στις {0}. Κανάλια και ταινίες θα σταματήσουν να παίζουν.', 'Es ist am {0} abgelaufen. Sender und Filme funktionieren nicht mehr.');
  add('1 day left – it ends on {0}.', 'Μένει 1 μέρα – λήγει στις {0}.', 'Noch 1 Tag – endet am {0}.');
  add('{0} days left – it ends on {1}.', 'Μένουν {0} μέρες – λήγει στις {1}.', 'Noch {0} Tage – endet am {1}.');
  add('Connections: {0}', 'Συνδέσεις: {0}', 'Verbindungen: {0}');
  add('Renew it with your IPTV provider so nothing stops. This app is free and does not sell subscriptions.', 'Ανανέωσέ την στον πάροχό σου για να μη σταματήσει τίποτα. Η εφαρμογή είναι δωρεάν και δεν πουλάει συνδρομές.', 'Verlängere es bei deinem IPTV-Anbieter, damit nichts stoppt. Diese App ist kostenlos und verkauft keine Abos.');
  add('🩺 Check live channels', '🩺 Έλεγχος καναλιών', '🩺 Sender prüfen');
  add('🩺 Check live channels (find dead ones)', '🩺 Έλεγχος καναλιών (βρες τα νεκρά)', '🩺 Sender prüfen (tote finden)');
  add('This works in the Android app and on the PC.', 'Αυτό δουλεύει στην εφαρμογή Android και στον υπολογιστή.', 'Das funktioniert in der Android-App und am PC.');
  add('Checking… {0} of {1}', 'Έλεγχος… {0} από {1}', 'Prüfe… {0} von {1}');
  add('⏹ Stop', '⏹ Διακοπή', '⏹ Stopp');
  add('⭐ My favorites ({0})', '⭐ Τα αγαπημένα μου ({0})', '⭐ Meine Favoriten ({0})');
  add('📺 All live channels ({0}) – slow', '📺 Όλα τα κανάλια ({0}) – αργό', '📺 Alle Sender ({0}) – langsam');
  add('Opens every channel for a moment to see if it answers. It runs in the background – you can keep using the app. Do not watch TV meanwhile (your account may allow only 1 connection).', 'Ανοίγει κάθε κανάλι για μια στιγμή να δει αν απαντάει. Τρέχει στο παρασκήνιο – μπορείς να συνεχίσεις να χρησιμοποιείς την εφαρμογή. Μη βλέπεις τηλεόραση στο μεταξύ (ο λογαριασμός μπορεί να επιτρέπει μόνο 1 σύνδεση).', 'Öffnet jeden Sender kurz, um zu sehen, ob er antwortet. Läuft im Hintergrund – du kannst die App weiter benutzen. Schau währenddessen nicht fern (dein Konto erlaubt evtl. nur 1 Verbindung).');
  add('All {0} checked channels answer. 👍', 'Και τα {0} κανάλια που ελέγχθηκαν απαντάνε. 👍', 'Alle {0} geprüften Sender antworten. 👍');
  add('🩺 {0} of {1} channels do not answer', '🩺 {0} από {1} κανάλια δεν απαντάνε', '🩺 {0} von {1} Sendern antworten nicht');
  add('Hide them? You can show them again from ☑ Manage. (Some channels only broadcast at certain hours.)', 'Να κρυφτούν; Μπορείς να τα ξαναεμφανίσεις από το ☑ Διαχείριση. (Κάποια κανάλια εκπέμπουν μόνο συγκεκριμένες ώρες.)', 'Ausblenden? Du kannst sie unter ☑ Verwalten wieder einblenden. (Manche Sender senden nur zu bestimmten Zeiten.)');
  add('🙈 Hide {0}', '🙈 Απόκρυψη {0}', '🙈 {0} ausblenden');
  add('Keep', 'Κράτα τα', 'Behalten');
  add('{0} channels hidden', '{0} κανάλια κρύφτηκαν', '{0} Sender ausgeblendet');
  add('1. Scan the QR code with the phone – <b>any network</b>: home Wi-Fi, 4G, another house', '1. Σκάναρε το QR με το κινητό – <b>από οποιοδήποτε δίκτυο</b>: Wi-Fi σπιτιού, 4G, άλλο σπίτι', '1. Scanne den QR-Code mit dem Handy – <b>jedes Netz</b>: WLAN, 4G, ein anderes Haus');
  add('2. Fill in the link or Xtream login (or choose a backup file) → <b>Send to TV</b>', '2. Συμπλήρωσε το link ή τα στοιχεία Xtream (ή διάλεξε αρχείο backup) → <b>Αποστολή στην TV</b>', '2. Link oder Xtream-Login eingeben (oder Backup-Datei wählen) → <b>An den Fernseher senden</b>');
  add('Locked (encrypted) on the phone – only this TV can open it. No account.', 'Κλειδώνεται (κρυπτογραφείται) στο κινητό – μόνο αυτή η TV μπορεί να το ανοίξει. Χωρίς λογαριασμό.', 'Wird auf dem Handy verschlüsselt – nur dieser Fernseher kann es öffnen. Kein Konto.');
  add('Same Wi-Fi, without internet:', 'Στο ίδιο Wi-Fi, χωρίς internet:', 'Gleiches WLAN, ohne Internet:');
  add('code', 'κωδικός', 'Code');
  add('📥 Receive with a code', '📥 Λήψη με κωδικό', '📥 Mit Code empfangen');
  add('🌍 Other network / other house – with a code', '🌍 Άλλο δίκτυο / άλλο σπίτι – με κωδικό', '🌍 Anderes Netz / anderes Haus – mit Code');
  add('🌍 Send with a code', '🌍 Αποστολή με κωδικό', '🌍 Mit Code senden');
  add('🌍 Code for the other device', '🌍 Κωδικός για την άλλη συσκευή', '🌍 Code für das andere Gerät');
  add('On the other device (any network, any house): 📋 Playlists → 📥 Receive with a code → type this code. It works for 3 hours.', 'Στην άλλη συσκευή (οποιοδήποτε δίκτυο, οποιοδήποτε σπίτι): 📋 Λίστες → 📥 Λήψη με κωδικό → γράψε αυτόν τον κωδικό. Ισχύει για 3 ώρες.', 'Auf dem anderen Gerät (jedes Netz, jedes Haus): 📋 Playlists → 📥 Mit Code empfangen → diesen Code eingeben. Gilt 3 Stunden.');
  add('This device cannot encrypt – update the system web view, or use the same Wi-Fi.', 'Αυτή η συσκευή δεν μπορεί να κρυπτογραφήσει – ενημέρωσε το System WebView ή χρησιμοποίησε το ίδιο Wi-Fi.', 'Dieses Gerät kann nicht verschlüsseln – System-WebView aktualisieren oder gleiches WLAN nutzen.');
  add('Could not reach the relay ({0}). Is there internet?', 'Δεν βρέθηκε ο ταχυδρόμος ({0}). Υπάρχει internet;', 'Relay nicht erreichbar ({0}). Gibt es Internet?');
  add('Code from the other device (10 letters / numbers)', 'Κωδικός από την άλλη συσκευή (10 γράμματα / αριθμοί)', 'Code vom anderen Gerät (10 Buchstaben / Zahlen)');
  add('the code has 10 characters', 'ο κωδικός έχει 10 χαρακτήρες', 'der Code hat 10 Zeichen');
  add('nothing found – check the code (it works for 3 hours)', 'δεν βρέθηκε τίποτα – έλεγξε τον κωδικό (ισχύει 3 ώρες)', 'nichts gefunden – Code prüfen (gilt 3 Stunden)');
  add('Not received: {0}', 'Δεν παραλήφθηκε: {0}', 'Nicht empfangen: {0}');
  add('🌍 Far away (e.g. another country)? On the phone open', '🌍 Είσαι μακριά (π.χ. σε άλλη χώρα); Στο κινητό άνοιξε', '🌍 Weit weg (z. B. anderes Land)? Öffne am Handy');
  add('and type this TV\'s code:', 'και γράψε τον κωδικό αυτής της TV:', 'und gib den Code dieses Fernsehers ein:');
  add('📅 TV guide', '📅 Οδηγός προγράμματος', '📅 TV-Programm');
  add('📅 Guide', '📅 Πρόγραμμα', '📅 Programm');
  add('🔍 New search', '🔍 Νέα αναζήτηση', '🔍 Neue Suche');
  add('The TV guide needs an Xtream login (server, username, password).', 'Ο οδηγός προγράμματος χρειάζεται λίστα Xtream (server, όνομα χρήστη, κωδικός).', 'Das TV-Programm braucht ein Xtream-Login (Server, Benutzer, Passwort).');
  add('No channels', 'Δεν υπάρχουν κανάλια', 'Keine Sender');
  add('No programme info', 'Χωρίς πληροφορίες προγράμματος', 'Keine Programminfos');
  add('{0} of {1} channels', '{0} από {1} κανάλια', '{0} von {1} Sendern');
  add('▶ Watch now', '▶ Δες τώρα', '▶ Jetzt ansehen');
  add('⏪ Watch (catch-up)', '⏪ Δες το (catch-up)', '⏪ Ansehen (Catch-up)');
  add('🔕 Cancel reminder', '🔕 Ακύρωση υπενθύμισης', '🔕 Erinnerung löschen');
  add('🔔 Remind me', '🔔 Θύμισέ μου', '🔔 Erinnere mich');
  add('📺 Go to the channel', '📺 Πήγαινε στο κανάλι', '📺 Zum Sender');
  add('▲▼ channels · ◀▶ programmes · OK = watch / remind me · CH± = page', '▲▼ κανάλια · ◀▶ εκπομπές · OK = δες / θύμισέ μου · CH± = σελίδα', '▲▼ Sender · ◀▶ Sendungen · OK = ansehen / erinnern · CH± = Seite');
  add('🔔 I will remind you at {0}', '🔔 Θα σου το θυμίσω στις {0}', '🔔 Ich erinnere dich um {0}');
  add('🔕 Reminder cancelled', '🔕 Η υπενθύμιση ακυρώθηκε', '🔕 Erinnerung gelöscht');
  add('🔔 Starts now: {0} on {1}', '🔔 Ξεκινάει τώρα: {0} στο {1}', '🔔 Beginnt jetzt: {0} auf {1}');
  add('🔔 Reminder', '🔔 Υπενθύμιση', '🔔 Erinnerung');
  add('Close', 'Κλείσιμο', 'Schließen');
  add('Channel not found in this playlist', 'Το κανάλι δεν βρέθηκε σε αυτή τη λίστα', 'Sender in dieser Playlist nicht gefunden');
  add('⚠ Channel not answering – trying a backup source', '⚠ Το κανάλι δεν απαντά – δοκιμάζω εφεδρική πηγή', '⚠ Sender antwortet nicht – versuche Ersatzquelle');
  add('🌑 Dark (default)', '🌑 Σκούρο (προεπιλογή)', '🌑 Dunkel (Standard)');
  add('⚫ OLED black', '⚫ Μαύρο OLED', '⚫ OLED-Schwarz');
  add('☀ Light', '☀ Ανοιχτό', '☀ Hell');
  add('Small', 'Μικρά', 'Klein');
  add('Extra large', 'Πολύ μεγάλα', 'Sehr groß');
  add('🎨 Theme', '🎨 Θέμα εμφάνισης', '🎨 Design');
  add('🔠 Text size', '🔠 Μέγεθος γραμμάτων', '🔠 Schriftgröße');
  add('🌙 Bedtime', '🌙 Ώρα ύπνου', '🌙 Schlafenszeit');
  add('⏰ Time is up for today', '⏰ Τελείωσε ο χρόνος για σήμερα', '⏰ Die Zeit für heute ist um');
  add('Television is off until {0}. Good night!', 'Η τηλεόραση είναι κλειστή μέχρι τις {0}. Καληνύχτα!', 'Fernsehen ist aus bis {0}. Gute Nacht!');
  add('Today’s {0} minutes are used up. See you tomorrow!', 'Τα {0} λεπτά της ημέρας τελείωσαν. Τα λέμε αύριο!', 'Die {0} Minuten von heute sind aufgebraucht. Bis morgen!');
  add('🔓 Parent: +1 hour (PIN)', '🔓 Γονέας: +1 ώρα (PIN)', '🔓 Eltern: +1 Stunde (PIN)');
  add('🔓 Unlocked for 1 hour', '🔓 Ξεκλείδωσε για 1 ώρα', '🔓 Für 1 Stunde freigeschaltet');
  add('⏱ Watching time – {0}', '⏱ Χρόνος τηλεόρασης – {0}', '⏱ Fernsehzeit – {0}');
  add('Daily limit: {0}', 'Όριο ημέρας: {0}', 'Tageslimit: {0}');
  add('🌙 Bedtime: {0}', '🌙 Ώρα ύπνου: {0}', '🌙 Schlafenszeit: {0}');
  add('Watched today: {0} min', 'Είδε σήμερα: {0} λεπτά', 'Heute geschaut: {0} Min.');
  add('Daily limit', 'Όριο ημέρας', 'Tageslimit');
  add('{0} min', '{0} λεπτά', '{0} Min.');
  add('Reset', 'Μηδενίστηκε', 'Zurückgesetzt');
  add('⏱ Daily limit and bedtime', '⏱ Όριο ημέρας και ώρα ύπνου', '⏱ Tageslimit und Schlafenszeit');
  add('🛟 Set up a TV far away', '🛟 Ρύθμιση TV από μακριά', '🛟 Fernseher aus der Ferne einrichten');
  add('🛟 Set up a TV far away (parents, friends)', '🛟 Ρύθμισε TV από μακριά (γονείς, φίλοι)', '🛟 Fernseher aus der Ferne einrichten (Eltern, Freunde)');
  add('🛟 Set up a TV far away (its code, with settings)', '🛟 Ρύθμιση TV από μακριά (με τον κωδικό της, μαζί με ρυθμίσεις)', '🛟 Fernseher aus der Ferne einrichten (sein Code, mit Einstellungen)');
  add('🛟 Remote help on this TV', '🛟 Βοήθεια από μακριά σε αυτή την TV', '🛟 Fernhilfe auf diesem Fernseher');
  add('Accept automatically', 'Αποδοχή αυτόματα', 'Automatisch annehmen');
  add('Ask first', 'Ρώτα πρώτα', 'Zuerst fragen');
  add('Code of the other TV (8 characters, shown on it under 📋 Playlists)', 'Κωδικός της άλλης TV (8 χαρακτήρες – φαίνεται σε αυτήν στο 📋 Λίστες)', 'Code des anderen Fernsehers (8 Zeichen, steht dort unter 📋 Playlists)');
  add('the code has 8 characters', 'ο κωδικός έχει 8 χαρακτήρες', 'der Code hat 8 Zeichen');
  add('remote help', 'βοήθεια από μακριά', 'Fernhilfe');
  add('✔ Sent. Waiting for the other TV…', '✔ Στάλθηκε. Περιμένω την άλλη TV…', '✔ Gesendet. Warte auf den anderen Fernseher…');
  add('✔ The other TV received everything: playlists, favorites, order and settings.', '✔ Η άλλη TV τα πήρε όλα: λίστες, αγαπημένα, σειρά και ρυθμίσεις.', '✔ Der andere Fernseher hat alles erhalten: Playlists, Favoriten, Reihenfolge und Einstellungen.');
  add('✔ Sent. The other TV loads it as soon as the app is open there (valid 12 hours).', '✔ Στάλθηκε. Η άλλη TV θα τα φορτώσει μόλις ανοίξει η εφαρμογή εκεί (ισχύει 12 ώρες).', '✔ Gesendet. Der andere Fernseher lädt es, sobald die App dort offen ist (gilt 12 Stunden).');
  add('🛟 Your family set up this TV remotely', '🛟 Η οικογένειά σου ρύθμισε αυτή την TV από μακριά', '🛟 Deine Familie hat diesen Fernseher aus der Ferne eingerichtet');
  add('🔍 Search channels, programmes, movies, series', '🔍 Αναζήτηση σε κανάλια, εκπομπές, ταινίες, σειρές', '🔍 Sender, Sendungen, Filme, Serien suchen');
  add('🔍 “{0}”', '🔍 «{0}»', '🔍 „{0}“');
  add('📺 Channels ({0})', '📺 Κανάλια ({0})', '📺 Sender ({0})');
  add('📅 On TV ({0})', '📅 Στην TV ({0})', '📅 Im TV ({0})');
  add('🎬 Movies ({0})', '🎬 Ταινίες ({0})', '🎬 Filme ({0})');
  add('📼 Series ({0})', '📼 Σειρές ({0})', '📼 Serien ({0})');
  add('🔎 Search all movies & series of the provider ({0} categories – takes a while)', '🔎 Ψάξε σε όλες τις ταινίες & σειρές του παρόχου ({0} κατηγορίες – θέλει λίγο χρόνο)', '🔎 Alle Filme & Serien des Anbieters durchsuchen ({0} Kategorien – dauert etwas)');
  add('Searching… {0}', 'Ψάχνω… {0}', 'Suche… {0}');
  add('Nothing found.', 'Δεν βρέθηκε τίποτα.', 'Nichts gefunden.');
  add('💬 Automatic subtitles (found in the background, fitting the video)', '💬 Αυτόματοι υπότιτλοι (βρίσκονται στο παρασκήνιο, ταιριαστοί με το βίντεο)', '💬 Automatische Untertitel (im Hintergrund, passend zum Video)');
  add('Choose the subtitle language in «💬 Preferred subtitles»', 'Διάλεξε γλώσσα υποτίτλων στο «💬 Προτιμώμενοι υπότιτλοι»', 'Wähle die Untertitelsprache unter «💬 Bevorzugte Untertitel»');
  add('This device: {0}', 'Αυτή η συσκευή: {0}', 'Dieses Gerät: {0}');
  add('Tip: on the other device open «Playlists» – its address is shown there. On a PC allow the app in the Windows firewall.', 'Συμβουλή: στην άλλη συσκευή άνοιξε «Λίστες» – εκεί φαίνεται η διεύθυνσή της. Σε υπολογιστή επίτρεψε την εφαρμογή στο Windows Firewall.', 'Tipp: auf dem anderen Gerät «Playlists» öffnen – dort steht seine Adresse. Am PC die App in der Windows-Firewall erlauben.');
  add('At {0} answers something else, not the app.', 'Στο {0} απαντάει κάτι άλλο, όχι η εφαρμογή.', 'Unter {0} antwortet etwas anderes, nicht die App.');
  add('The other device did not answer ({0}). Is the app open there and on the same Wi-Fi?', 'Η άλλη συσκευή δεν απάντησε ({0}). Είναι ανοιχτή η εφαρμογή εκεί και στο ίδιο Wi-Fi;', 'Das andere Gerät hat nicht geantwortet ({0}). Ist die App dort offen und im gleichen WLAN?');
  add('📥 Lists from {0}', '📥 Λίστες από {0}', '📥 Listen von {0}');
  add('another device', 'άλλη συσκευή', 'einem anderen Gerät');
  add('{0} playlist(s) with their categories, order and favorites. Accept? Playlists with the same login are replaced, the others stay.', '{0} λίστα/ες με τις κατηγορίες, τη σειρά και τα αγαπημένα τους. Αποδοχή; Οι λίστες με τα ίδια στοιχεία αντικαθίστανται, οι υπόλοιπες μένουν.', '{0} Playlist(s) mit Kategorien, Reihenfolge und Favoriten. Annehmen? Playlists mit denselben Zugangsdaten werden ersetzt, die anderen bleiben.');
  add('Accept', 'Αποδοχή', 'Annehmen');
  add('✔ Lists received – loading the channels…', '✔ Οι λίστες ήρθαν – φορτώνω τα κανάλια…', '✔ Listen empfangen – Sender werden geladen…');
  add('💬 Subtitles online', '💬 Υπότιτλοι από internet', '💬 Untertitel online');
  add('💬 Subtitles – {0}', '💬 Υπότιτλοι – {0}', '💬 Untertitel – {0}');
  add('An OpenSubtitles API key is needed once (free). Settings → 🌐 Online subtitles.', 'Χρειάζεται μία φορά ένα κλειδί (API key) του OpenSubtitles (δωρεάν). Ρυθμίσεις → 🌐 Υπότιτλοι από internet.', 'Einmalig wird ein OpenSubtitles-API-Schlüssel benötigt (kostenlos). Einstellungen → 🌐 Online-Untertitel.');
  add('Searching subtitles for «{0}»…', 'Ψάχνω υπότιτλους για «{0}»…', 'Suche Untertitel für «{0}»…');
  add('No subtitles found for «{0}».', 'Δεν βρέθηκαν υπότιτλοι για «{0}».', 'Keine Untertitel für «{0}» gefunden.');
  add('⬇ Downloading subtitles…', '⬇ Κατεβαίνουν οι υπότιτλοι…', '⬇ Untertitel werden geladen…');
  add('✔ Subtitles ready ({0} downloads left today)', '✔ Οι υπότιτλοι είναι έτοιμοι (απομένουν {0} κατεβάσματα σήμερα)', '✔ Untertitel bereit (heute noch {0} Downloads)');
  add('Could not download: {0}', 'Δεν κατέβηκε: {0}', 'Download nicht möglich: {0}');
  add('Could not search: {0}', 'Δεν έγινε αναζήτηση: {0}', 'Suche nicht möglich: {0}');
  add('Without an account OpenSubtitles allows 5 downloads per day. With a free account (Settings → 🌐 Online subtitles) 20.', 'Χωρίς λογαριασμό το OpenSubtitles επιτρέπει 5 κατεβάσματα τη μέρα. Με δωρεάν λογαριασμό (Ρυθμίσεις → 🌐) 20.', 'Ohne Konto erlaubt OpenSubtitles 5 Downloads pro Tag, mit kostenlosem Konto (Einstellungen → 🌐) 20.');
  add('🌐 Online subtitles (OpenSubtitles)', '🌐 Υπότιτλοι από internet (OpenSubtitles)', '🌐 Online-Untertitel (OpenSubtitles)');
  add('Subtitles are searched on OpenSubtitles.com. The app needs a free API key (opensubtitles.com → API consumers). An account is optional: without it 5 downloads per day, with it 20.', 'Οι υπότιτλοι αναζητούνται στο OpenSubtitles.com. Η εφαρμογή χρειάζεται ένα δωρεάν API key (opensubtitles.com → API consumers). Ο λογαριασμός είναι προαιρετικός: χωρίς αυτόν 5 κατεβάσματα τη μέρα, με αυτόν 20.', 'Untertitel werden auf OpenSubtitles.com gesucht. Die App braucht einen kostenlosen API-Schlüssel (opensubtitles.com → API consumers). Ein Konto ist optional: ohne 5 Downloads pro Tag, mit 20.');
  add('🔑 API key', '🔑 API key', '🔑 API-Schlüssel');
  add('not set', 'δεν έχει μπει', 'nicht gesetzt');
  add('👤 Account (optional)', '👤 Λογαριασμός (προαιρετικά)', '👤 Konto (optional)');
  add('none', 'κανένας', 'keins');
  add('Languages', 'Γλώσσες', 'Sprachen');
  add('from «Preferred subtitles»', 'από «Προτιμώμενοι υπότιτλοι»', 'aus «Bevorzugte Untertitel»');
  add('OpenSubtitles API key', 'API key του OpenSubtitles', 'OpenSubtitles-API-Schlüssel');
  add('OpenSubtitles username (empty = none)', 'Όνομα χρήστη OpenSubtitles (κενό = κανένα)', 'OpenSubtitles-Benutzername (leer = keiner)');
  add('OpenSubtitles password', 'Κωδικός OpenSubtitles', 'OpenSubtitles-Passwort');
  add('Ready', 'Έτοιμο', 'Bereit');
  add('API key needed', 'Χρειάζεται API key', 'API-Schlüssel nötig');
  add('No connection', 'Χωρίς σύνδεση', 'Keine Verbindung');
  add('⏭ Next episode automatically', '⏭ Επόμενο επεισόδιο αυτόματα', '⏭ Nächste Folge automatisch');
  add('⏭ Next episode', '⏭ Επόμενο επεισόδιο', '⏭ Nächste Folge');
  add('Next episode starts in {0} s', 'Το επόμενο επεισόδιο ξεκινά σε {0}″', 'Nächste Folge startet in {0} s');
  add('▶ Play now', '▶ Τώρα', '▶ Jetzt abspielen');
  add('⬆ New version {0} – install', '⬆ Νέα έκδοση {0} – εγκατάσταση', '⬆ Neue Version {0} – installieren');
  add('⏳ Buffer (against stuttering)', '⏳ Buffer (για να μην κολλάει)', '⏳ Puffer (gegen Ruckeln)');
  add('Normal – live 3 s, films 12 s', 'Κανονικό – live 3″, ταινίες 12″', 'Normal – Live 3 s, Filme 12 s');
  add('Large – live 6 s, films 25 s', 'Μεγάλο – live 6″, ταινίες 25″', 'Groß – Live 6 s, Filme 25 s');
  add('Maximum – live 10 s, films 45 s', 'Μέγιστο – live 10″, ταινίες 45″', 'Maximal – Live 10 s, Filme 45 s');
  add('More buffer = fewer stops, but the start takes a few seconds longer.', 'Περισσότερο buffer = λιγότερα κολλήματα, αλλά αργεί λίγα δευτερόλεπτα παραπάνω να ξεκινήσει.', 'Mehr Puffer = weniger Ruckler, aber der Start dauert ein paar Sekunden länger.');
  add('Normal', 'Κανονικό', 'Normal');
  add('Large', 'Μεγάλο', 'Groß');
  add('Maximum', 'Μέγιστο', 'Maximal');
  add('1. Phone on the same Wi-Fi', '1. Κινητό στο ίδιο Wi-Fi', '1. Handy im gleichen WLAN');
  add('3. On the phone: ⬇ Save backup, or ⬆ Restore a saved backup', '3. Στο κινητό: ⬇ Αποθήκευση αντιγράφου, ή ⬆ Επαναφορά αποθηκευμένου', '3. Am Handy: ⬇ Sicherung speichern oder ⬆ gespeicherte Sicherung zurückspielen');
  add('A kids profile only sees the categories you allow. Leaving it needs the PIN.', 'Το παιδικό προφίλ βλέπει μόνο τις κατηγορίες που επιτρέπεις. Για να βγεις από αυτό χρειάζεται το PIN.', 'Ein Kinderprofil sieht nur die Kategorien, die du erlaubst. Zum Verlassen braucht es die PIN.');
  add('Allow «Free IPTV Player» to install apps (switch it on), then press Back and choose Install again.', 'Επίτρεψε στο «Free IPTV Player» να εγκαθιστά εφαρμογές (άναψέ το), μετά πάτα Πίσω και ξαναδιάλεξε Εγκατάσταση.', 'Erlaube «Free IPTV Player», Apps zu installieren (einschalten), dann Zurück drücken und erneut Installieren wählen.');
  add('Automatic', 'Αυτόματα', 'Automatisch');
  add('Automatic (as the stream sends it)', 'Αυτόματα (όπως το στέλνει η ροή)', 'Automatisch (wie vom Stream gesendet)');
  add('Backup from {0} with {1} playlist(s). Playlists with the same login are replaced, the others stay.', 'Αντίγραφο από {0} με {1} λίστα/ες. Οι λίστες με τα ίδια στοιχεία σύνδεσης αντικαθίστανται, οι υπόλοιπες μένουν.', 'Sicherung vom {0} mit {1} Playlist(s). Playlists mit denselben Zugangsdaten werden ersetzt, die anderen bleiben.');
  add('Backup works in the Android app and the PC app (the phone connects to it over Wi-Fi). Connect this device to Wi-Fi and try again.', 'Το αντίγραφο δουλεύει στην εφαρμογή Android και στην εφαρμογή υπολογιστή (το κινητό συνδέεται μέσω Wi-Fi). Σύνδεσε τη συσκευή στο Wi-Fi και δοκίμασε ξανά.', 'Die Sicherung funktioniert in der Android- und der PC-App (das Handy verbindet sich per WLAN). Verbinde das Gerät mit dem WLAN und versuche es erneut.');
  add('Checking…', 'Έλεγχος…', 'Wird geprüft…');
  add('Could not check: {0}', 'Δεν έγινε έλεγχος: {0}', 'Prüfung nicht möglich: {0}');
  add('Download the new files from GitHub and replace the program folder.', 'Κατέβασε τα νέα αρχεία από το GitHub και αντικατέστησε τον φάκελο του προγράμματος.', 'Lade die neuen Dateien von GitHub und ersetze den Programmordner.');
  add('Error: {0}', 'Σφάλμα: {0}', 'Fehler: {0}');
  add('Kids', 'Παιδί', 'Kind');
  add('Main', 'Κύριο', 'Haupt');
  add('Name of the kids profile', 'Όνομα παιδικού προφίλ', 'Name des Kinderprofils');
  add('No past shows are available for this channel.', 'Δεν υπάρχουν παλιές εκπομπές για αυτό το κανάλι.', 'Für diesen Sender gibt es keine vergangenen Sendungen.');
  add('No previous channel', 'Δεν υπάρχει προηγούμενο κανάλι', 'Kein vorheriger Sender');
  add('On', 'Ναι', 'Ein');
  add('Playback was stopped. Good night!', 'Η αναπαραγωγή σταμάτησε. Καληνύχτα!', 'Die Wiedergabe wurde beendet. Gute Nacht!');
  add('Restore', 'Επαναφορά', 'Wiederherstellen');
  add('Saved: playlists, settings, favorites, order, hidden and locked categories/channels. ({0} KB)', 'Αποθηκεύονται: λίστες, ρυθμίσεις, αγαπημένα, σειρά, κρυμμένες και κλειδωμένες κατηγορίες/κανάλια. ({0} KB)', 'Gespeichert: Playlists, Einstellungen, Favoriten, Reihenfolge, ausgeblendete und gesperrte Kategorien/Sender. ({0} KB)');
  add('Saved: {0} categories allowed', 'Αποθηκεύτηκε: επιτρέπονται {0} κατηγορίες', 'Gespeichert: {0} Kategorien erlaubt');
  add('Skip this version', 'Παράλειψη αυτής της έκδοσης', 'Diese Version überspringen');
  add('Stop after {0} minutes', 'Σταμάτημα μετά από {0} λεπτά', 'Nach {0} Minuten stoppen');
  add('This is not a Free IPTV Player backup file.', 'Αυτό δεν είναι αρχείο αντιγράφου του Free IPTV Player.', 'Das ist keine Sicherungsdatei von Free IPTV Player.');
  add('Today', 'Σήμερα', 'Heute');
  add('Updates are installed from the app on Android devices.', 'Οι αναβαθμίσεις εγκαθίστανται από την εφαρμογή στις συσκευές Android.', 'Updates werden auf Android-Geräten aus der App installiert.');
  add('Used by the built-in VLC player when the channel or film has this language.', 'Ισχύει για τον ενσωματωμένο VLC όταν το κανάλι ή η ταινία έχει αυτή τη γλώσσα.', 'Gilt für den eingebauten VLC-Player, wenn Sender oder Film diese Sprache haben.');
  add('Yesterday', 'Χθες', 'Gestern');
  add('You have v{0}. Install the new version now? Your playlists and settings stay.', 'Έχεις την v{0}. Εγκατάσταση της νέας έκδοσης τώρα; Οι λίστες και οι ρυθμίσεις σου μένουν.', 'Du hast v{0}. Neue Version jetzt installieren? Playlists und Einstellungen bleiben.');
  add('min', 'λεπτά', 'Min.');
  add('{0} categories allowed', '{0} κατηγορίες επιτρέπονται', '{0} Kategorien erlaubt');
  add('{0} profiles', '{0} προφίλ', '{0} Profile');
  add('{0}: allowed categories – {1}', '{0}: επιτρεπτές κατηγορίες – {1}', '{0}: erlaubte Kategorien – {1}');
  add('⇄ Previous channel: {0}', '⇄ Προηγούμενο κανάλι: {0}', '⇄ Vorheriger Sender: {0}');
  add('⏪ Catch-up', '⏪ Catch-up', '⏪ Catch-up');
  add('⏪ Catch-up – past shows ({0} days)', '⏪ Catch-up – εκπομπές που πέρασαν ({0} μέρες)', '⏪ Catch-up – vergangene Sendungen ({0} Tage)');
  add('✏️ Rename', '✏️ Μετονομασία', '✏️ Umbenennen');
  add('✔ Backup restored – loading the channels…', '✔ Το αντίγραφο επανήλθε – φορτώνω τα κανάλια…', '✔ Sicherung wiederhergestellt – Sender werden geladen…');
  add('✔ You have the newest version (v{0})', '✔ Έχεις την πιο νέα έκδοση (v{0})', '✔ Du hast die neueste Version (v{0})');
  add('➕ New kids profile', '➕ Νέο παιδικό προφίλ', '➕ Neues Kinderprofil');
  add('⬆ Check for a new version', '⬆ Έλεγχος για νέα έκδοση', '⬆ Nach neuer Version suchen');
  add('⬆ New version {0}', '⬆ Νέα έκδοση {0}', '⬆ Neue Version {0}');
  add('⬆ One more step', '⬆ Ένα βήμα ακόμα', '⬆ Noch ein Schritt');
  add('⬆ Update failed', '⬆ Η αναβάθμιση απέτυχε', '⬆ Update fehlgeschlagen');
  add('⬇ Downloading the update…', '⬇ Κατεβαίνει η αναβάθμιση…', '⬇ Update wird geladen…');
  add('⬇ Downloading the update… {0}%', '⬇ Κατεβαίνει η αναβάθμιση… {0}%', '⬇ Update wird geladen… {0}%');
  add('⬇ Install', '⬇ Εγκατάσταση', '⬇ Installieren');
  add('🌙 Playback stops in {0} minutes', '🌙 Η αναπαραγωγή σταματά σε {0} λεπτά', '🌙 Wiedergabe stoppt in {0} Minuten');
  add('🌙 Sleep timer', '🌙 Χρονοδιακόπτης ύπνου', '🌙 Schlaf-Timer');
  add('🌙 Sleep timer off', '🌙 Χρονοδιακόπτης ύπνου κλειστός', '🌙 Schlaf-Timer aus');

  // ── 🎞 trailers · 🔖 my list · ⚽ my teams ──
  add('🎞 Trailer', '🎞 Τρέιλερ', '🎞 Trailer');
  add('🔖 Want to watch', '🔖 Θέλω να το δω', '🔖 Will ich sehen');
  add('✓ In my list', '✓ Στη λίστα μου', '✓ In meiner Liste');
  add('🔖 My list', '🔖 Η λίστα μου', '🔖 Meine Liste');
  add('Removed from my list', 'Βγήκε από τη λίστα μου', 'Aus meiner Liste entfernt');
  add('🔖 Added to my list', '🔖 Μπήκε στη λίστα μου', '🔖 In meine Liste gelegt');
  add('🔖 Added to my list – I will tell you when a new episode comes out', '🔖 Μπήκε στη λίστα μου – θα σου πω όταν βγει νέο επεισόδιο', '🔖 In meine Liste gelegt – ich sage dir, wenn eine neue Folge kommt');
  add('Empty. In a film or series press «🔖 Want to watch» – it waits for you here. For series you also get a message when a new episode comes out.', 'Άδεια. Σε μια ταινία ή σειρά πάτα «🔖 Θέλω να το δω» – θα σε περιμένει εδώ. Για τις σειρές θα σου έρχεται και μήνυμα όταν βγαίνει νέο επεισόδιο.', 'Leer. Bei einem Film oder einer Serie «🔖 Will ich sehen» drücken – er wartet hier auf dich. Bei Serien bekommst du auch eine Nachricht, wenn eine neue Folge kommt.');
  add('📺 Series ({0})', '📺 Σειρές ({0})', '📺 Serien ({0})');
  add('🆕 New episode: {0}', '🆕 Νέο επεισόδιο: {0}', '🆕 Neue Folge: {0}');
  add('🆕 New episodes', '🆕 Νέα επεισόδια', '🆕 Neue Folgen');
  add('New in the series you follow:', 'Νέα στις σειρές που παρακολουθείς:', 'Neu in deinen Serien:');
  add('⚽ My teams', '⚽ Οι ομάδες μου', '⚽ Meine Teams');
  add('⚽ My teams (match reminders)', '⚽ Οι ομάδες μου (ειδοποίηση για αγώνες)', '⚽ Meine Teams (Spiel-Erinnerung)');
  add('⚽ {0}', '⚽ {0}', '⚽ {0}');
  add('⚽ At {0}: {1} on {2}', '⚽ Στις {0}: {1} στο {2}', '⚽ Um {0}: {1} auf {2}');
  add('⚽ {0} new matches of your teams – I will remind you 10 minutes before', '⚽ {0} νέοι αγώνες των ομάδων σου – θα σε ειδοποιήσω 10 λεπτά πριν', '⚽ {0} neue Spiele deiner Teams – ich erinnere dich 10 Minuten vorher');
  add('This needs an Xtream login (server, username, password) – it searches the TV guide.', 'Χρειάζεται λίστα Xtream (server, όνομα χρήστη, κωδικός) – ψάχνει στον Οδηγό προγράμματος.', 'Braucht einen Xtream-Zugang (Server, Benutzer, Passwort) – es sucht im TV-Guide.');
  add('Searching the TV guide… {0} of {1} channels', 'Ψάχνω στον Οδηγό… {0} από {1} κανάλια', 'Suche im TV-Guide… {0} von {1} Sendern');
  add('⚽ Searching the TV guide…', '⚽ Ψάχνω στον Οδηγό…', '⚽ Suche im TV-Guide…');
  add('LIVE', 'ΖΩΝΤΑΝΑ', 'LIVE');
  add('Tomorrow', 'Αύριο', 'Morgen');
  add('⚙ Change my teams', '⚙ Αλλαγή ομάδων', '⚙ Teams ändern');
  add('Matches found in the TV guide (next 4 days). 🔔 = I remind you 10 minutes before.', 'Αγώνες που βρήκα στον Οδηγό (επόμενες 4 μέρες). 🔔 = θα σε ειδοποιήσω 10 λεπτά πριν.', 'Gefundene Spiele im TV-Guide (nächste 4 Tage). 🔔 = Erinnerung 10 Minuten vorher.');
  add('No matches of your teams in the TV guide of the next days. The guide often shows only 1–2 days ahead – I look again every 2 hours.', 'Δεν βρήκα αγώνες των ομάδων σου στον Οδηγό των επόμενων ημερών. Ο Οδηγός συνήθως δείχνει μόνο 1–2 μέρες μπροστά – ξαναψάχνω κάθε 2 ώρες.', 'Keine Spiele deiner Teams im TV-Guide der nächsten Tage. Der Guide zeigt oft nur 1–2 Tage voraus – ich suche alle 2 Stunden neu.');
  add('🔔 Remind me 10 minutes before', '🔔 Ειδοποίησέ με 10 λεπτά πριν', '🔔 10 Minuten vorher erinnern');
  add('⚽ My teams – separate with commas (e.g. ΠΑΟΚ, Bayern)', '⚽ Οι ομάδες μου – χώρισέ τες με κόμμα (π.χ. ΠΑΟΚ, Bayern)', '⚽ Meine Teams – mit Komma trennen (z. B. PAOK, Bayern)');
  add('The list opens by itself when it is ready.', 'Η λίστα θα ανοίξει μόνη της μόλις τελειώσει.', 'Die Liste öffnet sich von selbst, wenn sie fertig ist.');
  add('📋 Everything on the sports channels (24 h)', '📋 Όλα όσα παίζουν τα αθλητικά κανάλια (24 ώρες)', '📋 Alles auf den Sportsendern (24 Std.)');
  add('🔄 Search again now', '🔄 Ψάξε ξανά τώρα', '🔄 Jetzt neu suchen');
  add('Searched {0} channels · {1} programmes in the guide', 'Έψαξα {0} κανάλια · {1} εκπομπές στον Οδηγό', '{0} Sender durchsucht · {1} Sendungen im Guide');
  add('{0} channels without guide', '{0} κανάλια χωρίς Οδηγό', '{0} Sender ohne Guide');
  add('Matches found in the TV guide (next days). 🔔 = I remind you 10 minutes before.', 'Αγώνες που βρήκα στον Οδηγό (επόμενες μέρες). 🔔 = θα σε ειδοποιήσω 10 λεπτά πριν.', 'Gefundene Spiele im TV-Guide (nächste Tage). 🔔 = Erinnerung 10 Minuten vorher.');
  add('I found no sports channels in your list (category or channel name with Sport, Αθλητικά, Nova, Cosmote, DAZN …). Add your sports channels to ⭐ Favorites – I search those too.', 'Δεν βρήκα αθλητικά κανάλια στη λίστα σου (κατηγορία ή όνομα με Sport, Αθλητικά, Nova, Cosmote, DAZN …). Βάλε τα αθλητικά κανάλια στα ⭐ Αγαπημένα – ψάχνω κι εκεί.', 'Keine Sportsender in deiner Liste gefunden (Kategorie oder Name mit Sport, Nova, Cosmote, DAZN …). Lege deine Sportsender in ⭐ Favoriten – die durchsuche ich auch.');
  add('No matches of your teams in the TV guide of the next days. Look at «📋 Everything on the sports channels» to see how the guide writes the matches – and tell me.', 'Δεν βρήκα αγώνες των ομάδων σου στον Οδηγό των επόμενων ημερών. Δες το «📋 Όλα όσα παίζουν τα αθλητικά κανάλια» για να δεις πώς γράφει ο Οδηγός τους αγώνες – και πες μου.', 'Keine Spiele deiner Teams im TV-Guide der nächsten Tage. Schau in «📋 Alles auf den Sportsendern», wie der Guide die Spiele nennt – und sag es mir.');
  add('📋 Sports – next 24 hours', '📋 Αθλητικά – επόμενες 24 ώρες', '📋 Sport – nächste 24 Stunden');
  add('The sports channels of your list have no TV guide right now.', 'Τα αθλητικά κανάλια της λίστας σου δεν έχουν Οδηγό αυτή τη στιγμή.', 'Die Sportsender deiner Liste haben gerade keinen TV-Guide.');
  // ── 🧾 log ──
  add('🧾 Send the log (for help)', '🧾 Αποστολή log (για βοήθεια)', '🧾 Log senden (für Hilfe)');
  add('🧾 The log was sent', '🧾 Το log στάλθηκε', '🧾 Das Log wurde gesendet');
  add('The log has the technical details and the last errors of this device – without your passwords. It is sent encrypted; only who has the code can read it.', 'Το log έχει τα τεχνικά στοιχεία και τα τελευταία λάθη αυτής της συσκευής – χωρίς τους κωδικούς σου. Στέλνεται κρυπτογραφημένο· το διαβάζει μόνο όποιος έχει τον κωδικό.', 'Das Log enthält die technischen Daten und letzten Fehler dieses Geräts – ohne deine Passwörter. Es wird verschlüsselt gesendet; nur wer den Code hat, kann es lesen.');
  add('📤 Send – I get a code', '📤 Αποστολή – παίρνω κωδικό', '📤 Senden – ich bekomme einen Code');
  add('📄 Show it here', '📄 Δείξ\' το εδώ', '📄 Hier anzeigen');
  add('🧾 Log', '🧾 Log', '🧾 Log');
  add('🧾 Log sent', '🧾 Το log στάλθηκε', '🧾 Log gesendet');
  add('On the phone: scan the QR, or open {0} and type the code. Then copy the text and send it. It works for 12 hours.', 'Στο κινητό: σκάναρε το QR ή άνοιξε το {0} και γράψε τον κωδικό. Μετά αντέγραψε το κείμενο και στείλ\' το. Ισχύει για 12 ώρες.', 'Am Handy: QR scannen oder {0} öffnen und den Code eingeben. Dann den Text kopieren und schicken. Gilt 12 Stunden.');
  // ── ⚡ fast start · 📅 XMLTV ──
  add('The TV guide is being downloaded – try again in a minute.', 'Ο Οδηγός κατεβαίνει – δοκίμασε ξανά σε ένα λεπτό.', 'Der TV-Guide wird geladen – in einer Minute nochmal versuchen.');
  add('The TV guide needs an Xtream login, or an M3U list with a guide link (XMLTV) – you can add one in ⚙ Settings.', 'Ο Οδηγός θέλει λίστα Xtream ή λίστα M3U με σύνδεσμο Οδηγού (XMLTV) – μπορείς να βάλεις έναν στις ⚙ Ρυθμίσεις.', 'Der TV-Guide braucht einen Xtream-Zugang oder eine M3U-Liste mit Guide-Link (XMLTV) – einen kannst du in ⚙ Einstellungen eintragen.');
  add('This needs the TV guide: an Xtream login, or an M3U list with a guide link (XMLTV) – you can add one in ⚙ Settings.', 'Χρειάζεται Οδηγό προγράμματος: λίστα Xtream ή λίστα M3U με σύνδεσμο Οδηγού (XMLTV) – μπορείς να βάλεις έναν στις ⚙ Ρυθμίσεις.', 'Dafür braucht es den TV-Guide: Xtream-Zugang oder M3U-Liste mit Guide-Link (XMLTV) – einen kannst du in ⚙ Einstellungen eintragen.');
  add('from the Xtream account', 'από τον λογαριασμό Xtream', 'vom Xtream-Zugang');
  add('downloading…', 'κατεβαίνει…', 'wird geladen…');
  add('{0} channels', '{0} κανάλια', '{0} Sender');
  add('📅 TV guide link (XMLTV, .xml or .xml.gz) – empty = the one in the playlist', '📅 Σύνδεσμος Οδηγού (XMLTV, .xml ή .xml.gz) – κενό = αυτός της λίστας', '📅 Guide-Link (XMLTV, .xml oder .xml.gz) – leer = der aus der Liste');
  add('📅 Downloading the TV guide…', '📅 Κατεβάζω τον Οδηγό…', '📅 Lade den TV-Guide…');
  add('📅 Using the guide of the playlist', '📅 Χρησιμοποιώ τον Οδηγό της λίστας', '📅 Nehme den Guide aus der Liste');
  add('📅 No TV guide for this list', '📅 Χωρίς Οδηγό για αυτή τη λίστα', '📅 Kein TV-Guide für diese Liste');
  add('📅 TV guide link (XMLTV) for M3U', '📅 Οδηγός (XMLTV) για λίστες M3U', '📅 TV-Guide (XMLTV) für M3U');
  add('⏳ One moment – reading the playlist…', '⏳ Μια στιγμή – διαβάζω τη λίστα…', '⏳ Einen Moment – lese die Liste…');
  add('✔ Playlist updated · new: {0}', '✔ Η λίστα ενημερώθηκε · νέα: {0}', '✔ Liste aktualisiert · neu: {0}');
  add('Reading the playlist…', 'Διαβάζω τη λίστα…', 'Lese die Liste…');
  // ── 🎞 frame rate · 🔊 Dolby · 🏠 home rows ──
  add('🎞 Smooth picture (frame rate)', '🎞 Ομαλή εικόνα (συχνότητα οθόνης)', '🎞 Flüssiges Bild (Bildfrequenz)');
  add('🔊 Dolby to the soundbar (passthrough)', '🔊 Dolby στο soundbar (passthrough)', '🔊 Dolby an die Soundbar (Passthrough)');
  add('The TV switches to the refresh rate of the video – football (25/50 fps) at 50 Hz, films at 24 Hz – so the picture does not stutter. When the channel starts the screen may go black for 1–2 seconds. On Fire TV also turn on: Settings → Display & Sounds → Display → Match original frame rate.', 'Η τηλεόραση γυρίζει στη συχνότητα του βίντεο – ποδόσφαιρο (25/50 fps) στα 50 Hz, ταινίες στα 24 Hz – για να μην «κόβει» η εικόνα. Όταν ξεκινάει το κανάλι, η οθόνη μπορεί να μαυρίσει για 1–2 δευτερόλεπτα. Στο Fire TV άνοιξε επίσης: Ρυθμίσεις → Οθόνη και ήχος → Οθόνη → Αντιστοίχιση αρχικού ρυθμού καρέ.', 'Der Fernseher schaltet auf die Bildfrequenz des Videos – Fußball (25/50 fps) auf 50 Hz, Filme auf 24 Hz – damit das Bild nicht ruckelt. Beim Start kann der Bildschirm 1–2 Sekunden schwarz werden. Am Fire TV zusätzlich einschalten: Einstellungen → Display & Töne → Display → Original-Bildrate anpassen.');
  add('The Dolby sound (AC3 / E-AC3) goes untouched to the TV / soundbar / receiver – real 5.1. «Auto» does it only when the TV says it can. If you hear no sound with a channel, choose «Off».', 'Ο ήχος Dolby (AC3 / E-AC3) πηγαίνει ατόφιος στην τηλεόραση / soundbar / ενισχυτή – αληθινό 5.1. Το «Αυτόματο» το κάνει μόνο όταν η τηλεόραση λέει ότι μπορεί. Αν σε κάποιο κανάλι δεν ακούγεται ήχος, διάλεξε «Κλειστό».', 'Der Dolby-Ton (AC3 / E-AC3) geht unverändert an Fernseher / Soundbar / Receiver – echtes 5.1. «Auto» macht es nur, wenn der Fernseher es meldet. Hörst du bei einem Sender keinen Ton, wähle «Aus».');
  add('Auto', 'Αυτόματο', 'Auto');
  add('✔ your TV / soundbar takes Dolby', '✔ η τηλεόραση / το soundbar παίρνει Dolby', '✔ Fernseher / Soundbar kann Dolby');
  add('TV does not report Dolby → normal sound', 'η τηλεόραση δεν δηλώνει Dolby → κανονικός ήχος', 'Fernseher meldet kein Dolby → normaler Ton');
  add('Not in this playlist any more', 'Δεν υπάρχει πια σε αυτή τη λίστα', 'Nicht mehr in dieser Liste');
  // ── ⏭ next season · 🗣 dubbed ──
  add('🗣 Dubbed', '🗣 Μεταγλωττισμένο', '🗣 Synchronisiert');
  add('⏭ Next season', '⏭ Επόμενη σεζόν', '⏭ Nächste Staffel');
  add('🎉 Season {0} is over – season {1} starts in {2} s', '🎉 Τέλος η σεζόν {0} – η σεζόν {1} ξεκινάει σε {2} δευτ.', '🎉 Staffel {0} ist zu Ende – Staffel {1} startet in {2} s');
  // ── 📺 Google Cast ──
  add('TV', 'Τηλεόραση', 'Fernseher');
  add('the TV', 'την τηλεόραση', 'dem Fernseher');
  add('Now on the TV: {0}', 'Τώρα στην τηλεόραση: {0}', 'Jetzt am Fernseher: {0}');
  add('Connected. Choose a channel, film or episode – it plays on the TV.', 'Συνδέθηκε. Διάλεξε κανάλι, ταινία ή επεισόδιο – θα παίξει στην τηλεόραση.', 'Verbunden. Wähle Sender, Film oder Folge – es läuft am Fernseher.');
  add('⏹ Stop casting', '⏹ Τέλος αποστολής στην τηλεόραση', '⏹ Übertragung beenden');
  add('⏸ Stop only this video', '⏸ Σταμάτα μόνο αυτό το βίντεο', '⏸ Nur dieses Video stoppen');
  add('📺 Play on the TV', '📺 Παίξε στην τηλεόραση', '📺 Am Fernseher abspielen');
  add('No TV found. The phone and the TV must be on the same Wi-Fi, and the TV must support Google Cast (Chromecast, Google TV, LG, Samsung 2023+).', 'Δεν βρέθηκε τηλεόραση. Το κινητό και η τηλεόραση πρέπει να είναι στο ίδιο Wi-Fi και η τηλεόραση να έχει Google Cast (Chromecast, Google TV, LG, Samsung 2023+).', 'Kein Fernseher gefunden. Handy und Fernseher müssen im gleichen WLAN sein und der Fernseher muss Google Cast können (Chromecast, Google TV, LG, Samsung ab 2023).');
  add('Choose the TV. Then everything you start plays there – the phone is the remote.', 'Διάλεξε τηλεόραση. Μετά ό,τι ξεκινάς παίζει εκεί – το κινητό γίνεται τηλεχειριστήριο.', 'Wähle den Fernseher. Dann läuft alles, was du startest, dort – das Handy ist die Fernbedienung.');
  add('Connecting to the TV…', 'Σύνδεση με την τηλεόραση…', 'Verbinde mit dem Fernseher…');
  add('Could not send to the TV', 'Δεν στάλθηκε στην τηλεόραση', 'Konnte nicht an den Fernseher senden');
  add('📺 Playing on {0}', '📺 Παίζει στο {0}', '📺 Läuft auf {0}');
  add('Choose what to watch', 'Διάλεξε τι θα δεις', 'Wähle, was du sehen willst');
  add('▶ playing', '▶ παίζει', '▶ läuft');
  add('⏸ paused', '⏸ σε παύση', '⏸ pausiert');
  add('⏳ loading…', '⏳ φορτώνει…', '⏳ lädt…');
  add('✓ finished', '✓ τελείωσε', '✓ zu Ende');
  add('via this phone – keep it on the Wi-Fi', 'μέσω του κινητού – κράτα το στο Wi-Fi', 'über dieses Handy – im WLAN lassen');
  add('📺 Casting stopped', '📺 Η αποστολή στην τηλεόραση σταμάτησε', '📺 Übertragung beendet');
  add('🪞 Mirror the whole screen (Smart View / Screen cast)', '🪞 Καθρέφτισμα όλης της οθόνης (Smart View / Μετάδοση οθόνης)', '🪞 Ganzen Bildschirm spiegeln (Smart View / Bildschirm übertragen)');
  add('Google Cast: the TV plays by itself – best picture, the phone is only the remote. Mirror: the TV shows exactly what is on this screen.', 'Google Cast: η τηλεόραση παίζει μόνη της – καλύτερη εικόνα, το κινητό είναι μόνο τηλεχειριστήριο. Καθρέφτισμα: η τηλεόραση δείχνει ακριβώς ό,τι έχει αυτή η οθόνη.', 'Google Cast: der Fernseher spielt selbst – bestes Bild, das Handy ist nur Fernbedienung. Spiegeln: der Fernseher zeigt genau diesen Bildschirm.');
  add('No Google Cast TV found on this Wi-Fi. Use «Mirror» – it works with most Samsung, LG, Sony, Philips … TVs.', 'Δεν βρέθηκε τηλεόραση με Google Cast σε αυτό το Wi-Fi. Πάτα «Καθρέφτισμα» – δουλεύει στις περισσότερες Samsung, LG, Sony, Philips …', 'Kein Google-Cast-Fernseher in diesem WLAN. Nimm «Spiegeln» – geht mit den meisten Samsung-, LG-, Sony-, Philips-… Fernsehern.');
  add('1. Swipe down twice from the top of the screen.', '1. Σύρε δύο φορές από πάνω προς τα κάτω την οθόνη.', '1. Zweimal vom oberen Bildschirmrand nach unten wischen.');
  add('2. Tap «Smart View» (Samsung) or «Screen cast» / «Cast» / «Screen mirroring».', '2. Πάτα «Smart View» (Samsung) ή «Μετάδοση οθόνης» / «Cast» / «Κατοπτρισμός οθόνης».', '2. «Smart View» (Samsung) oder «Bildschirm übertragen» / «Cast» / «Bildschirmspiegelung» antippen.');
  add('3. Choose your TV (on the TV allow it once, if asked).', '3. Διάλεξε την τηλεόρασή σου (αν ρωτήσει η τηλεόραση, πάτα «Αποδοχή»).', '3. Deinen Fernseher wählen (am Fernseher einmal erlauben, falls gefragt).');
  add('4. Come back here and play – turn the tablet / phone sideways for full screen.', '4. Γύρνα εδώ και βάλε να παίξει – γύρνα το τάμπλετ / κινητό οριζόντια για πλήρη οθόνη.', '4. Zurück hierher und abspielen – Tablet / Handy quer halten für Vollbild.');
  add('🪞 Mirror the screen', '🪞 Καθρέφτισμα οθόνης', '🪞 Bildschirm spiegeln');
  add('The mirroring screen opened – choose your TV there. Then come back and play.', 'Άνοιξε η οθόνη για καθρέφτισμα – διάλεξε εκεί την τηλεόρασή σου. Μετά γύρνα εδώ και βάλε να παίξει.', 'Die Spiegeln-Ansicht ist offen – dort den Fernseher wählen. Dann zurück und abspielen.');
  add('If it did not work:', 'Αν δεν έγινε:', 'Falls es nicht geklappt hat:');
  add('TV not in the list? On the TV turn on «Screen mirroring» / «Screen Share» (LG) and keep both on the same Wi-Fi.', 'Δεν εμφανίζεται η τηλεόραση; Άνοιξε στην τηλεόραση το «Screen Mirroring» / «Screen Share» (LG) και κράτα τα δύο στο ίδιο Wi-Fi.', 'Fernseher nicht in der Liste? Am Fernseher «Screen Mirroring» / «Screen Share» (LG) einschalten, beide im gleichen WLAN.');
  add('📺 Connected to {0}', '📺 Συνδέθηκε με {0}', '📺 Verbunden mit {0}');
  add('Could not connect to the TV. Check that it is on and on the same Wi-Fi.', 'Δεν έγινε σύνδεση με την τηλεόραση. Δες ότι είναι ανοιχτή και στο ίδιο Wi-Fi.', 'Keine Verbindung zum Fernseher. Ist er an und im gleichen WLAN?');
  add("The TV cannot play this stream (Google's player on the TV does not support every IPTV format). Play it on the phone, or try another channel.", 'Η τηλεόραση δεν μπορεί να παίξει αυτό το stream (ο player της Google στην τηλεόραση δεν παίζει όλες τις μορφές IPTV). Δες το στο κινητό ή δοκίμασε άλλο κανάλι.', 'Der Fernseher kann diesen Stream nicht abspielen (Googles Player am Fernseher kann nicht jedes IPTV-Format). Am Handy abspielen oder anderen Sender versuchen.');
  add('🎧 Preferred audio language', '🎧 Προτιμώμενη γλώσσα ήχου', '🎧 Bevorzugte Tonsprache');
  add('🎬 Allowed movie categories', '🎬 Επιτρεπτές κατηγορίες ταινιών', '🎬 Erlaubte Film-Kategorien');
  add('👤 Profiles', '👤 Προφίλ', '👤 Profile');
  add('👤 Profiles (e.g. a kids profile)', '👤 Προφίλ (π.χ. παιδικό προφίλ)', '👤 Profile (z. B. Kinderprofil)');
  add('👤 Who is watching?', '👤 Ποιος βλέπει;', '👤 Wer schaut?');
  add('💬 Preferred subtitles', '💬 Προτιμώμενοι υπότιτλοι', '💬 Bevorzugte Untertitel');
  add('💾 Backup / restore', '💾 Αντίγραφο ασφαλείας / επαναφορά', '💾 Sicherung / Wiederherstellung');
  add('💾 Backup / restore with your phone', '💾 Αντίγραφο ασφαλείας / επαναφορά με το κινητό', '💾 Sicherung / Wiederherstellung mit dem Handy');
  add('📦 Opening the installer – press Install', '📦 Ανοίγει η εγκατάσταση – πάτα Εγκατάσταση', '📦 Installer wird geöffnet – Installieren drücken');
  add('📱 Restore backup?', '📱 Επαναφορά αντιγράφου;', '📱 Sicherung wiederherstellen?');
  add('📺 Allowed Live TV categories', '📺 Επιτρεπτές κατηγορίες Ζωντανής TV', '📺 Erlaubte Live-TV-Kategorien');
  add('📺 Now / next under channels', '📺 Τώρα / μετά κάτω από τα κανάλια', '📺 Jetzt / danach unter den Sendern');
  add('📼 Allowed series categories', '📼 Επιτρεπτές κατηγορίες σειρών', '📼 Erlaubte Serien-Kategorien');
  add('🗑 Delete profile', '🗑 Διαγραφή προφίλ', '🗑 Profil löschen');
  add('{0} days left · expires {1}', 'Απομένουν {0} μέρες · λήγει {1}', 'Noch {0} Tage · läuft ab {1}');
  add('1 day left · expires {0}', 'Απομένει 1 μέρα · λήγει {0}', 'Noch 1 Tag · läuft ab {0}');
  add('Expires today', 'Λήγει σήμερα', 'Läuft heute ab');
  add('Expired {0}', 'Έληξε {0}', 'Abgelaufen {0}');
  add('No expiry', 'Χωρίς λήξη', 'Unbegrenzt');
  add('{0} categories', '{0} κατηγορίες', '{0} Kategorien');
  add('Could not load: {0}', 'Δεν φόρτωσε: {0}', 'Konnte nicht laden: {0}');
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
