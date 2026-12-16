# Diät

Web-App: https://fischeld.github.io/Diet-App/

Kalorien tracken mit Lebensmittel-Datenbank, Barcode-Scanner und Sport-Gegenrechnung. Statische PWA ohne Build-Schritt, Daten nur lokal (localStorage `diaet.v1`).

## iPhone
Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“ → Hinzufügen. Beim ersten Scan Kamera erlauben.

## Funktionen
- **Heute:** Ring mit übrigen kcal (grün = gegessen, orange = Sport-Bonus), Makros, 4 Mahlzeiten, Wasser, Tages-Quests, Level.
- **Eintragen (＋):** Suche (Basis-Liste + Open-Food-Facts-Produkte AT/DE, Tags HOFER/BILLA/AT), Zuletzt, Favoriten, eigene Lebensmittel, „Nur kcal“, online bei Open Food Facts suchen.
- **Barcode:** Kamera im Browser (`BarcodeDetector`, sonst ZXing `zxing.min.js`). Reihenfolge: eigene Produkte → `db/b/<letzte 2 Ziffern>.txt` → Open-Food-Facts-API online → selbst anlegen.
- **Sport (orange, getrennt vom Essen):** Tennis Einzel/Doppel, Volleyball, Beachvolleyball und alle Workouts der Fitness-App (live aus `fischeld.github.io/fitness/plan.json`, Rückfall `workouts.js`). kcal = (MET × Intensität − 1) × kg × Stunden, also nur der Mehrverbrauch. Standard: 75 % davon dürfen gegessen werden (Ziele → Feinheiten). Teilen beide Apps den Speicher (z. B. in Safari), schlägt „Heute“ die heutigen Fitness-Workouts zum Übernehmen vor.
- **Woche:** Balken pro Tag, Ø kcal, Tage im Ziel, geschätztes Defizit.
- **Stats:** XP aus Tages-Quests (3 Mahlzeiten 30, Kalorienziel 60, Eiweiß 30, Wasser 20, Sport 25), +3 pro Eintrag (max. 8/Tag), +2 pro Scan, +10 pro Wiegen. Level-Kurve 220 · (L−1)^1,45, 12 Titel, 16 Erfolge, Serie (Tage mit ≥ 2 Einträgen, 1 Joker pro 7 Tage), Gewichtsverlauf.
- **Ziele:** Mifflin-St-Jeor × Alltag (ohne Sport) ± Tempo; Eiweiß g/kg, Fett 28 %, Rest Kohlenhydrate. Export/Import als JSON.

## Lebensmittel-Datenbank
Quelle: Open Food Facts (ODbL), CSV-Export aus dem offiziellen S3-Bucket `openfoodfacts-ds`. Gefiltert auf Österreich, Deutschland, österreichische Barcodes (90/91) und Händler Billa/Hofer/Spar/Penny; nur mit kcal-Angabe.
- `db/b/NN.txt`: alle ~274 000 Produkte, aufgeteilt nach den letzten 2 Ziffern des Barcodes (`code|name|marke|kcal|eiweiß|kh|fett|portion_g|flags`, Flags H=Hofer/Aldi Süd, B=Billa, A=Österreich).
- `db/suche.txt`: ~63 000 Produkte für die Namenssuche (AT, Händler, oft gescannt).
- `basis.js`: ~200 Grund-Lebensmittel und österreichische Gerichte mit Portionsgrößen.
Neu erzeugen:
```
curl -s https://openfoodfacts-ds.s3.eu-west-3.amazonaws.com/en.openfoodfacts.org.products.csv.gz | gunzip | python3 tools/offfilter.py /tmp/atde.jsonl
python3 tools/builddb.py /tmp/atde.jsonl db
```

## Deploy
Push auf `main` → GitHub Pages. In `sw.js` die Cache-Version (`diaet-vNN`) bei jeder Änderung hochzählen.
