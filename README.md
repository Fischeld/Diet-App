# Diät

Web-App: https://fischeld.github.io/Diet-App/

Kalorien tracken mit Lebensmittel-Datenbank, Barcode-Scanner und Sport-Gegenrechnung. Statische PWA ohne Build-Schritt, Daten nur lokal (localStorage `diaet.v1`).

## iPhone
Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“ → Hinzufügen. Beim ersten Scan Kamera erlauben.

## Funktionen
- **Heute:** Ring mit übrigen kcal (grün = gegessen, orange = Sport-Bonus), Makros, großer Knopf „＋ Essen eintragen“, Schnellknöpfe kcal / Scannen / Sport, Wasser in Litern (±0,25 l), Mahlzeiten und Sport.
- **Eintragen:** Suche (Basis-Liste + Open-Food-Facts-Produkte AT/DE, Tags HOFER/BILLA/AT), Zuletzt, Favoriten, online suchen, selbst anlegen. „kcal“ trägt nur eine Zahl ein (+50/+100/+200/+300/+500).
- **Barcode:** Kamera im Browser (`BarcodeDetector`, sonst ZXing `zxing.min.js`). Reihenfolge: eigene Produkte → `db/b/<letzte 2 Ziffern>.txt` → Open-Food-Facts-API online → selbst anlegen.
- **Sport (orange, getrennt vom Essen):** Tennis Einzel/Doppel, Volleyball, Beachvolleyball und alle Workouts der Fitness-App (live aus `fischeld.github.io/fitness/plan.json`, Rückfall `workouts.js`). kcal = (MET × Intensität − 1) × kg × Stunden. Standard: 75 % davon dürfen gegessen werden.
- **Woche:** Balken pro Tag (antippen öffnet den Tag), Ø kcal, Tage im Ziel, Gewicht mit Verlauf.
- **Rang (Ranked):** Jeder Tag mit ≥ 2 Einträgen ist ein Match. Sieg = 80–105 % des Ziels: +20 RP, +5 je Bonus (3 Mahlzeiten, Eiweiß, Wasser, Sport), ab 3 Siegen in Folge +5. Niederlage −10 (über 115 %: −20), max. +5 Bonus. Ränge Eisen → Bronze → Silber → Gold → Platin → Diamant → Meister (je III/II/I, 100 RP), dann Champion. Erreichte Ränge bleiben (Rang-Schutz). Gewertet werden abgeschlossene Tage, heute läuft live. Aufstieg mit Animation (`data.seen.rank`).
- **Profil:** Mifflin-St-Jeor × Alltag (ohne Sport) ± Tempo; Eiweiß g/kg, Fett 28 %, Rest Kohlenhydrate; Wasser-Ziel in Litern. Sichern/Laden als JSON.
- **Bekannt:** In der Home-Bildschirm-Version kann iOS die Tastatur verweigern (WebKit-Bug 279904), in Safari geht es; Abhilfe: iPhone neu starten oder Web-App neu hinzufügen.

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

## Battle: Schlaf vs. Rauchen (`battle/`)

Eigene kleine App im Unterordner: Elias (Schlaf) gegen Paul (Zigaretten), Tag/Woche/Monat/Jahr. Tabs: Heute, Battles (Verlauf), Rang (Rang nach Tagessiegen, 16 Medaillen).
Live: https://fischeld.github.io/Diet-App/battle/ · eigener Service Worker (`battle/sw.js`, Cache `battle-vN` hochzählen).

- Rechnung (seit 2026-12-19, fairer für Paul): Schlaf ideal 7:15–8:00 h, jede Stunde Abweichung (drüber oder drunter) −15 %; Zigaretten steigend: 1. −5 %, jede weitere 0,5 % mehr (5 Zig. = −30 %); Snus-Zähler, 1 Snus = 0,65 Zigaretten. Elias trägt Einschlaf- und Aufwachzeit ein; Einschlafen nach Mitternacht −2 %/Std. (max. −10 %).
- Sync: Datei `battle.json` in einem privaten Repo (z.B. `Fischeld/battle-data`) über die GitHub-API, Fine-grained-Token mit „Contents: Read and write“ nur für dieses Repo. Jeder schreibt nur seine eigenen Werte. Einladungslink (`#join=…`) in den Einstellungen.

## Darts mit Kamera (`dart/`)

Eigene App im Unterordner, siehe `dart/README.md`. Live: https://fischeld.github.io/Diet-App/dart/ · Cache `darts-vN`.
