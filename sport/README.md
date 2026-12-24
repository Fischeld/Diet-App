# Gabi & Franz

Geführtes 20-Minuten-Training mit sehr einfacher Bedienung. Statische PWA ohne Build-Schritt, läuft offline.

- **Training:** Person wählen, START. 16 Übungen zu je 35 s ansehen und ausruhen + 40 s bewegen. Eine 3D-Figur macht alles live vor, die Gerätestimme sagt an.
- **Abwechslung:** `plan(wer, nr)` in `uebungen.js` dreht jeden Platz im Training durch gleichwertige Übungen, sortiert nach Ort (Stuhl, Küchenzeile, Wand).
- **Regeln für neue Übungen:** Rücken gerade, kein Beugen oder Verdrehen der Wirbelsäule, kein Springen, nichts am Boden, keine Gewichte, im Stehen immer ein fester Halt, nie pressen. Neue Übung = Eintrag in `UEBUNGEN` + Haltung in `POSEN` (`figur.js`) + Platz in `PLAETZE`. Die Pläne der beiden sind absichtlich verschieden.
- **Fortschritt:** Woche, bewegte Bereiche, Zigaretten im Vergleich zum eigenen Standard (nur Tage mit Eintrag, der laufende Tag zählt nicht zum Schnitt).
- **Daten:** localStorage `sport-data` / `sport-cfg`. Optional `sport.json` in einem privaten Repo (Fine-grained Token, nur dieses Repo, Contents: Read and write). Zuschauer-Handy zeigt nur an. **Keine persönlichen Gesundheitsangaben in dieses öffentliche Repo schreiben.**
- `three.min.js`: three.js 0.188 (MIT), mit esbuild auf die benutzten Klassen gekürzt.
- Bei jeder Änderung `CACHE` in `sw.js` erhöhen.
