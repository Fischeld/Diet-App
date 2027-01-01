# Darts mit Kamera

Live: https://fischeld.github.io/Diet-App/dart/ · Steeldart, 301/501/Training, 1 bis 4 Spieler. Die Handykamera erkennt die Würfe. Alles läuft auf dem Handy: keine KI, kein Server, keine Bilder verlassen das Gerät.

- `erkennung.js`: reine Bildverarbeitung, ohne DOM (läuft auch in Node).
  - `findeBoard`: sucht die roten Felder der Doppel- und Triple-Ringe (Ellipse per RANSAC), rechnet die Perspektive (Homographie) und rastet mit `verfeinere` auf die Feldgrenzen ein.
  - `findeDart`: vergleicht vorher/nachher, trennt Schatten ab, prüft Linien gegen ein 3D-Modell eines Darts (150 mm) und sucht das vordere Ende. Ergebnis in mm auf dem Board plus `linie` (für später: zwei Kameras, Schnittpunkt der Linien = Spitze).
  - `Ablauf`: still / Bewegung / neuer Dart / Darts gezogen / Kamera verrutscht.
- `app.js`: Kamera, Einrichten, Spielregeln, Korrektur. localStorage `darts.v1`.
- Ansager: `stimme.bin` enthält alle Ansagen als einzelne MP3 hintereinander, `stimme.json` Name → [Start, Länge] in Bytes. Englisch wie im Profi-Darts: `n57` ruhig, `e140` begeistert, dazu Sprüche. Was wann kommt, steht in `ansage`, `ansageDran` und `gewonnen`. ElevenLabs, eigene Stimme „DARTS Caller Tief“, Modell Eleven v4.
- Ablauf der Seiten: Start Game → Players/Game → Kamera (Play) → Spiel. „Ohne Kamera“ spielt mit Zahlenfeld.
- Namen: normale Textfelder (`namensfeld`) mit der Handy-Tastatur. Die Seiten mit Feldern (`.formular`) sind normale scrollende Seiten ohne `fest`, ohne Video und ohne `user-select:none`. Bleibt die Tastatur zu, zeigt `.tastInfo` einen Code (T Tipps, C Klicks, F Fokus, B Fokus verloren, A Feld aktiv, H sichtbare/ganze Höhe).
- Korrektur: Tipp auf einen Wurf oder die Scheibe. Oben die drei Darts, darunter die wahrscheinlichsten Nachbarfelder (`nachbarn`), dann Single/Double/Triple und die Zahl. ＋ trägt einen übersehenen Dart nach (das Kamerabild landet dann bei den Fehlerbildern).
- Wackeln: `deckung` legt jedes Bild auf das erste Vergleichsbild (Verschieben, Drehen, Zoom), `unterschied` gleicht flackernde Lichtstreifen und dunkle Räume aus. Ohne das reicht 1 Pixel Wackeln, und kein Wurf wird erkannt. Immer mit `stress.js` prüfen (Projektdateien darts/simulator).
- Kamera: 26 bis 54° schräg zum Board. Frontal ist die Spitze verdeckt, flacher werden die Felder zu schmal.
- „Fehlerbilder teilen“ auf der Startseite: korrigierte Würfe als Vorher/Nachher-Bild mit Koordinaten, zum Verbessern der Erkennung.

Genauigkeit in der 3D-Simulation (90 neue Würfe, 27 bis 50°): 91 % richtige Punkte, 97 % wenn der Dart mehr als 2 mm vom Draht weg ist, typischer Fehler 1,2 mm. Mit echten Darts noch nicht gemessen.

Bei jeder Änderung `CACHE` in `sw.js` hochzählen (`darts-vN`), dazu „Version N“ auf der Startseite.
