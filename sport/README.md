# Gabi & Franz

Geführtes 20-Minuten-Training mit sehr einfacher Bedienung. Statische PWA ohne Build-Schritt, läuft offline.

- **Training:** Beim ersten Öffnen einmal Gabi oder Franz wählen (ändern in den Einstellungen, nur Zuschauer wechseln frei), dann START. 16 × 50 s bewegen, 20 s Pause (36 s bei Ortswechsel und zum Ausziehen des Ringbands), genau 20 Minuten. Ein 3D-Strichmännchen macht alles live vor.
- **Abwechslung:** `plan(wer, nr)` in `uebungen.js` dreht jeden Platz im Training durch gleichwertige Übungen, sortiert nach Ort (Stuhl, Küchenzeile, Wand).
- **Aussehen:** dunkel, sportlich, möglichst wenig Text. Auf dem Schirm steht `kurz`, die ganzen Sätze aus `schritte` stehen unter „Alle Übungen“.
- **Stimme:** ElevenLabs „Mary K. – Clear & Captivating“ (Eleven v4, Stabilität 75 %), Schnipsel in `stimme.mp3`, Positionen in `stimme.json` (Schlüssel = Übung). Keine Gerätestimme.
- **Regeln für neue Übungen:** Rücken gerade, kein Beugen oder Verdrehen der Wirbelsäule, kein Springen, nichts am Boden, keine Gewichte (nur leichtes Theraband im Sitzen, nie um die Finger; Ringband um die Beine nur bei `marschRing`, `knieRing` und `ferseRing`, nur für Gabi, nie im Stehen), im Stehen immer ein fester Halt, nie pressen. Neue Übung = Eintrag in `UEBUNGEN` + Haltung in `POSEN` (`figur.js`) + Platz in `PLAETZE`. Die Pläne der beiden sind absichtlich verschieden.
- **Fortschritt:** Woche, bewegte Bereiche, Zigaretten im Vergleich zum eigenen Standard (nur Tage mit Eintrag, der laufende Tag zählt nicht zum Schnitt).
- **Daten:** localStorage `sport-data` / `sport-cfg`. Optional `sport.json` in einem privaten Repo (Fine-grained Token, nur dieses Repo, Contents: Read and write). Zuschauer-Handy zeigt nur an. **Keine persönlichen Gesundheitsangaben in dieses öffentliche Repo schreiben.**
- `three.min.js`: three.js 0.188 (MIT), mit esbuild auf die benutzten Klassen gekürzt.
- Bei jeder Änderung `CACHE` in `sw.js` erhöhen.
