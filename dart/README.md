# Darts mit Kamera

Live: https://fischeld.github.io/Diet-App/dart/ · Steeldart, 301/501/Training, 1 bis 4 Spieler. Die Handykamera erkennt die Würfe. Die Erkennung läuft auf dem Handy: keine KI, kein eigener Server. Bilder verlassen das Gerät nur in der Online-Party, direkt zum Mitspieler.

- `erkennung.js`: reine Bildverarbeitung, ohne DOM (läuft auch in Node).
  - `findeBoard`: sucht die roten Felder der Doppel- und Triple-Ringe (Ellipse per RANSAC), rechnet die Perspektive (Homographie) und rastet mit `verfeinere` auf die Feldgrenzen ein.
  - `findeDart`: vergleicht vorher/nachher, trennt Schatten ab, prüft Linien gegen ein 3D-Modell eines Darts (150 mm) und sucht das vordere Ende. Ergebnis in mm auf dem Board plus `linie` (für später: zwei Kameras, Schnittpunkt der Linien = Spitze).
  - `Ablauf`: still / Bewegung / neuer Dart / Darts gezogen / Kamera verrutscht.
- `app.js`: Kamera, Einrichten, Spielregeln, Korrektur. localStorage `darts.v1`.
- Ansager: `stimme.bin` enthält alle Ansagen als einzelne MP3 hintereinander, `stimme.json` Name → [Start, Länge] in Bytes. Englisch wie im Profi-Darts: `n57` ruhig, `e140` begeistert, dazu Sprüche. Was wann kommt, steht in `ansage`, `ansageDran` und `gewonnen`. ElevenLabs, eigene Stimme „DARTS Caller Tief“, Modell Eleven v4.
- Spielarten (`art`): Solo, Local Party (2 bis 4 Spieler an einem Board, nach 3 Darts und dem Rausziehen ist der Nächste dran), Online Party (zwei Handys, zwei Boards).
- Online-Party: `netz.js` (Verbindung) und der Abschnitt „Online-Party“ in `app.js`.
  - Code mit 8 Zeichen, Link `#party=CODE`. Daraus entstehen Thema und Schlüssel (PBKDF2, AES-GCM).
  - Drei kostenlose öffentliche MQTT-Broker gleichzeitig vermitteln (emqx, hivemq, mosquitto), danach direkte WebRTC-Verbindung für Video und Spielstand. Kein TURN-Server: lassen zwei Netze keine direkte Verbindung zu, laufen Spielstand und Fotos verschlüsselt über die Broker.
  - Ganzer Spielstand `{S, V}` mit Zähler `r`; der höhere gewinnt, `da` alle paar Sekunden gleicht ab. Ändern darf nur, wer dran ist (`darf`). `teile()` in `zeichne()` schickt jede Änderung.
  - Namen melden beide selbst, sie gehören nicht zum Zähler. `lage` (Board im Bild) wird mitgeschickt, damit der andere das Video aufs Board zuschneiden kann.
  - Neu laden: „Online Party fortsetzen“, bis 6 Stunden (`darts.party`).
  - Bei inkompatiblen Änderungen `VERSION` in `netz.js` erhöhen. Test: `party.js` mit `broker.js` (Projektdateien darts/simulator).
- Ablauf der Seiten: Spielart → Players/Game oder Lobby → Kamera (Play) → Spiel. „Ohne Kamera“ spielt mit Zahlenfeld.
- Namen: normale Textfelder (`namensfeld`) mit der Handy-Tastatur. Die Seiten mit Feldern (`.formular`) sind normale scrollende Seiten ohne `fest`, ohne Video und ohne `user-select:none`. Bleibt die Tastatur zu, zeigt `.tastInfo` einen Code (T Tipps, C Klicks, F Fokus, B Fokus verloren, A Feld aktiv, H sichtbare/ganze Höhe). T, F und A1 ohne Tastatur in der installierten App: vermutlich iOS-18-Fehler WebKit 279904, Handy neu starten oder Safari nehmen.
- Korrektur: Tipp auf einen Wurf oder die Scheibe. Oben die drei Darts, darunter die wahrscheinlichsten Nachbarfelder (`nachbarn`), dann Single/Double/Triple und die Zahl. ＋ trägt einen übersehenen Dart nach (das Kamerabild landet dann bei den Fehlerbildern).
- Auslöser: `Ablauf` vergleicht das mittlere Bild der letzten drei (`mitte`) mit dem Vergleichsbild, damit Hände und wandernde Schatten nicht stören. Weiche Schatten gleicht `unterschied` örtlich aus. Passt etwas Dartgroßes nach drei Versuchen nicht zum Modell, wird es mit `zwang` trotzdem eingetragen („stimmt das?“).
- Ansicht: `ordne` legt das laufende `<video>` über den Platz `#echt` (groß oder klein), `#spur` zeichnet die Treffer darüber. `#diag` zeigt, was die Erkennung gerade macht. `lebt` stößt eine eingefrorene Kamera neu an.
- Wackeln: `deckung` legt jedes Bild auf das erste Vergleichsbild (Verschieben, Drehen, Zoom), `unterschied` gleicht flackernde Lichtstreifen und dunkle Räume aus. Ohne das reicht 1 Pixel Wackeln, und kein Wurf wird erkannt. Immer mit `stress.js` prüfen (Projektdateien darts/simulator), auch mit schwarzen Pfeilen (`schwarz.js`, `ORD=fs1`).
- Kamera: 26 bis 54° schräg zum Board. Frontal ist die Spitze verdeckt, flacher werden die Felder zu schmal.
- „Fehlerbilder teilen“ auf der Startseite: korrigierte Würfe als Vorher/Nachher-Bild mit Koordinaten, zum Verbessern der Erkennung.

Genauigkeit in der 3D-Simulation (90 neue Würfe, 27 bis 50°): 91 % richtige Punkte, 97 % wenn der Dart mehr als 2 mm vom Draht weg ist, typischer Fehler 1,2 mm. Mit echten Darts noch nicht gemessen.

Bei jeder Änderung `CACHE` in `sw.js` hochzählen (`darts-vN`), dazu „Version N“ auf der Startseite.
