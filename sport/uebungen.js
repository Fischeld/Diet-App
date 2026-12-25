// Übungen und Trainingspläne. Regeln für alles hier: Rücken gerade, kein Beugen oder Verdrehen der Wirbelsäule,
// kein Springen, kein Liegen am Boden, keine Gewichte, immer ein fester Halt, ruhig weiteratmen.
// kurz = im Training, schritte = in „Alle Übungen“.
// kamera: [Winkel°, Höhe°, Mitte y, sichtbare Höhe m]. phasen: k = Zielhaltung, d = Sekunden, t = Ansage.
const LR = (hin, halt, zur, h, z) => [1, -1].flatMap(s => [{ t: hin, k: 1, von: 0, d: h, s }, ...(z ? [{ t: halt, k: 1, d: z, s }] : []), { t: zur, k: 0, von: 1, d: h + .5, s }, { t: 'Kurz stehen', k: 0, d: .7, s }]);
const SEITEN = (hin, zur) => [1, -1].flatMap(s => [...[1, 2, 3].flatMap(() => [{ t: hin, k: 1, von: 0, d: 2.5, s }, { t: 'Kurz halten', k: 1, d: 1, s }, { t: zur, k: 0, von: 1, d: 3, s }]), { t: 'Hände tauschen', k: 0, d: 3, s: -s, sVon: s }]);
export const ORTE = { stuhl: ['🪑', 'Fester Stuhl'], theke: ['🍳', 'Küchenzeile'], wand: ['🧱', 'Freie Wand'] };

export const UEBUNGEN = {
  marschSitz: { name: 'Im Sitzen marschieren', ort: 'stuhl', pose: 'marschSitz', bereiche: ['beine', 'kreis'], muskel: ['schenkel'], einseitig: true, kamera: [58, 8, .72, 1.65], pfeil: { an: 'knie#', weg: [.1, .2] },
    kurz: ['Aufrecht sitzen', 'Am Sitz festhalten', 'Knie abwechselnd hoch'],
    schritte: ['Setz dich aufrecht auf den Stuhl.', 'Halte dich links und rechts am Sitz fest.', 'Heb ein Knie ein kleines Stück. Dann das andere.'], achte: 'Rücken bleibt gerade', nicht: 'Nicht nach hinten lehnen',
    phasen: [1, -1].flatMap(s => [{ t: s > 0 ? 'Linkes Knie hoch' : 'Rechtes Knie hoch', k: 1, von: 0, d: 1.4, s }, { t: 'Langsam runter', k: 0, von: 1, d: 1.6, s }]) },
  marschRing: { name: 'Marschieren + Ringband', ring: 'Bis knapp über die Knie ziehen', ort: 'stuhl', pose: 'marschRing', bereiche: ['beine', 'kreis', 'knochen'], muskel: ['schenkel'], einseitig: true, kamera: [40, 14, .64, 1.7], pfeil: { an: 'knie#', weg: [.1, .2] },
    kurz: ['Band über den Knien', 'Am Sitz festhalten', 'Knie abwechselnd hoch'],
    schritte: ['Setz dich aufrecht hin. Das Ringband liegt locker knapp über den Knien.', 'Halte dich links und rechts am Sitz fest.', 'Heb ein Knie ein kleines Stück. Dann das andere.', 'Zieh das Band im Sitzen wieder aus.'], achte: 'Rücken bleibt gerade', nicht: 'Nie mit Band aufstehen',
    phasen: [1, -1].flatMap(s => [{ t: s > 0 ? 'Linkes Knie hoch' : 'Rechtes Knie hoch', k: 1, von: 0, d: 1.6, s }, { t: 'Langsam runter', k: 0, von: 1, d: 2, s }]) },
  knieRing: { name: 'Knie strecken + Ringband', ring: 'Bis knapp über die Knöchel ziehen', ort: 'stuhl', pose: 'knieRing', bereiche: ['beine', 'knochen'], muskel: ['schenkel'], einseitig: true, kamera: [48, 12, .64, 1.6, .15], pfeil: { an: 'fuss#', weg: [.02, .2] },
    kurz: ['Band an den Knöcheln', 'Ein Fuß bleibt unten', 'Anderer Fuß vor'],
    schritte: ['Setz dich aufrecht hin. Das Ringband liegt über den Socken, knapp über den Knöcheln.', 'Halte dich am Sitz fest. Ein Fuß bleibt fest am Boden.', 'Schieb den anderen Fuß ein Stück nach vorne hoch. Langsam zurück.', 'Zieh das Band im Sitzen wieder aus.'], achte: 'Rücken bleibt gerade', nicht: 'Nie mit Band aufstehen',
    phasen: LR('Fuß nach vorne', 'Kurz halten', 'Langsam zurück', 2, .8).map(p => p.t === 'Kurz stehen' ? { ...p, t: 'Kurz ausruhen' } : p) },
  ferseRing: { name: 'Ferse zurück + Ringband', ring: 'Bis knapp über die Knöchel ziehen', ort: 'stuhl', pose: 'ferseRing', bereiche: ['beine', 'kreis'], muskel: ['schenkel'], einseitig: true, kamera: [62, 10, .64, 1.6, .1], pfeil: { an: 'fuss#', weg: [.02, .2] },
    kurz: ['Band an den Knöcheln', 'Ein Fuß bleibt unten', 'Andere Ferse zurück'],
    schritte: ['Setz dich aufrecht hin. Das Ringband liegt über den Socken, knapp über den Knöcheln.', 'Halte dich am Sitz fest. Ein Fuß bleibt fest am Boden.', 'Zieh die andere Ferse langsam unter den Stuhl. Langsam zurück.', 'Zieh das Band im Sitzen wieder aus.'], achte: 'Rücken bleibt gerade', nicht: 'Nie mit Band aufstehen',
    phasen: LR('Ferse nach hinten', 'Kurz halten', 'Langsam zurück', 2, .8).map(p => p.t === 'Kurz stehen' ? { ...p, t: 'Kurz ausruhen' } : p) },
  fusswippe: { name: 'Fußwippe', ort: 'stuhl', pose: 'fusswippe', bereiche: ['kreis'], muskel: ['wade'], kamera: [62, 7, .66, 1.6], pfeil: null,
    kurz: ['Aufrecht sitzen', 'Fersen hoch', 'Dann Zehen hoch'],
    schritte: ['Setz dich aufrecht hin. Beide Füße am Boden.', 'Heb beide Fersen. Die Zehen bleiben unten.', 'Dann Fersen runter und die Zehen heben.'], achte: 'Langsam und gleichmäßig', nicht: 'Beine nicht überkreuzen',
    phasen: [{ t: 'Fersen hoch', k: 1, d: 2, pfeil: { an: 'ferseL', weg: [.17, .02] } }, { t: 'Halten', k: 1, d: 1 }, { t: 'Zehen hoch', k: -1, d: 2.4, pfeil: { an: 'zeheL', weg: [-.02, .17] } }, { t: 'Halten', k: -1, d: 1 }] },
  boxen: { name: 'Boxen im Sitzen', ort: 'stuhl', pose: 'boxen', bereiche: ['arme', 'kreis'], muskel: ['arme'], einseitig: true, kamera: [48, 9, .7, 1.68, .15], pfeil: { an: 'hand#', weg: [.02, .17] },
    kurz: ['Aufrecht sitzen', 'Fäuste vor die Brust', 'Abwechselnd nach vorne'],
    schritte: ['Setz dich aufrecht hin. Beide Füße fest am Boden.', 'Halte die Fäuste vor die Brust.', 'Box abwechselnd gerade nach vorne, im eigenen Tempo.'], achte: 'Ruhig weiteratmen', nicht: 'Oberkörper nicht mitdrehen',
    phasen: [1, -1].flatMap(s => [{ t: s > 0 ? 'Links' : 'Rechts', k: 1, von: 0, d: .8, s }, { t: s > 0 ? 'Links' : 'Rechts', k: 0, von: 1, d: .8, s }]) },
  aufstehen: { name: 'Aufstehen und hinsetzen', ort: 'stuhl', pose: 'aufstehen', bereiche: ['beine', 'knochen', 'gleich'], muskel: ['schenkel'], kamera: [68, 7, .86, 1.95, .12], pfeil: { an: 'hip', weg: [-.38, .12] },
    kurz: ['Lehne an die Wand', 'Hände auf die Schenkel', 'Langsam auf und ab'],
    schritte: ['Stell den Stuhl mit der Lehne an die Wand. Rutsch nach vorne.', 'Stütz die Hände auf die Oberschenkel. Rücken gerade.', 'Steh langsam auf. Setz dich langsam wieder hin.'], achte: 'Beim Aufstehen ausatmen', nicht: 'Nicht auf den Stuhl plumpsen',
    phasen: [{ t: 'Langsam aufstehen', k: 1, d: 3 }, { t: 'Gerade stehen', k: 1, d: 1 }, { t: 'Langsam hinsetzen', k: 0, d: 3 }, { t: 'Kurz sitzen', k: 0, d: 1 }] },
  schulterblatt: { name: 'Schulterblätter zusammen', ort: 'stuhl', pose: 'schulterblatt', bereiche: ['ruecken'], muskel: ['ruecken'], kamera: [142, 12, .84, 1.45], pfeil: { an: 'ellbogenL', weg: [.12, .12] },
    kurz: ['Aufrecht sitzen', 'Ellbogen nach hinten', 'Kurz halten'],
    schritte: ['Setz dich aufrecht hin. Ellbogen angewinkelt.', 'Zieh die Ellbogen sanft nach hinten.', 'Halte kurz. Dann wieder locker lassen.'], achte: 'Brust auf, Schultern tief', nicht: 'Kein Hohlkreuz machen',
    phasen: [{ t: 'Ellbogen zurück', k: 1, d: 2 }, { t: 'Halten + atmen', k: 1, d: 4 }, { t: 'Locker lassen', k: 0, d: 2 }, { t: 'Kurz sitzen', k: 0, d: .8 }] },
  fersen: { name: 'Fersen heben', ort: 'theke', pose: 'fersen', bereiche: ['beine', 'kreis', 'knochen'], muskel: ['wade'], kamera: [118, 7, .84, 1.95], pfeil: { an: 'ferseL', weg: [.17, .02] },
    kurz: ['Mit beiden Händen festhalten', 'Fersen hoch', 'Langsam runter'],
    schritte: ['Stell dich vor die Küchenzeile.', 'Halte dich mit beiden Händen fest.', 'Heb beide Fersen. Langsam wieder senken.'], achte: 'Hände bleiben am Halt', nicht: 'Nicht wippen',
    phasen: [{ t: 'Fersen hoch', k: 1, d: 2 }, { t: 'Oben halten', k: 1, d: 2 }, { t: 'Langsam runter', k: 0, d: 2.5 }, { t: 'Kurz stehen', k: 0, d: .6 }] },
  wand: { name: 'Von der Wand abdrücken', ort: 'wand', pose: 'wand', bereiche: ['arme', 'knochen'], muskel: ['arme'], kamera: [104, 6, .86, 1.95, .28], pfeil: { an: 'schulterL', weg: [.3, .05] },
    kurz: ['Eine Armlänge Abstand', 'Hände flach an die Wand', 'Arme beugen und strecken'],
    schritte: ['Stell dich eine Armlänge vor die Wand.', 'Hände in Brusthöhe flach an die Wand.', 'Beug die Arme langsam. Drück dich sanft zurück.'], achte: 'Körper bleibt gerade', nicht: 'Nicht die Luft anhalten',
    phasen: [{ t: 'Langsam zur Wand', k: 1, d: 3 }, { t: 'Wegdrücken', k: 0, d: 2.5 }, { t: 'Kurz stehen', k: 0, d: .8 }] },
  beinSeite: { name: 'Bein zur Seite', ort: 'theke', pose: 'beinSeite', bereiche: ['beine', 'gleich', 'knochen'], muskel: ['schenkel'], einseitig: true, kamera: [168, 7, .84, 1.95], pfeil: { an: 'fuss#', weg: [0, .2] },
    kurz: ['Mit beiden Händen festhalten', 'Bein zur Seite', 'Dann das andere'],
    schritte: ['Stell dich vor die Küchenzeile. Beide Hände halten fest.', 'Heb ein Bein ein kleines Stück zur Seite.', 'Langsam zurück. Dann das andere Bein.'], achte: 'Oberkörper bleibt aufrecht', nicht: 'Nicht zur Seite kippen',
    phasen: LR('Bein zur Seite', 'Kurz halten', 'Langsam zurück', 2, 1) },
  beinHinten: { name: 'Bein nach hinten', ort: 'theke', pose: 'beinHinten', bereiche: ['beine', 'ruecken', 'gleich'], muskel: ['schenkel'], einseitig: true, kamera: [108, 7, .84, 1.95], pfeil: { an: 'fuss#', weg: [0, .22] },
    kurz: ['Mit beiden Händen festhalten', 'Bein nach hinten', 'Dann das andere'],
    schritte: ['Stell dich vor die Küchenzeile. Beide Hände halten fest.', 'Schieb ein Bein ein kleines Stück nach hinten.', 'Langsam zurück. Dann das andere Bein.'], achte: 'Rücken bleibt aufrecht', nicht: 'Nicht nach vorne beugen',
    phasen: LR('Bein nach hinten', 'Kurz halten', 'Langsam zurück', 2, 1) },
  kniestrecken: { name: 'Knie strecken', ort: 'stuhl', pose: 'kniestrecken', bereiche: ['beine'], muskel: ['schenkel'], einseitig: true, kamera: [62, 7, .7, 1.65, .15], pfeil: { an: 'fuss#', weg: [.02, .2] },
    kurz: ['Am Sitz festhalten', 'Bein nach vorne strecken', 'Dann das andere'],
    schritte: ['Setz dich aufrecht hin. Halte dich am Sitz fest.', 'Streck ein Bein langsam nach vorne.', 'Langsam absenken. Dann das andere Bein.'], achte: 'Rücken bleibt gerade', nicht: 'Nicht nach hinten lehnen',
    phasen: LR('Bein strecken', 'Kurz halten', 'Langsam senken', 2, 1).map(p => p.t === 'Kurz stehen' ? { ...p, t: 'Kurz ausruhen' } : p) },
  sicherStehen: { name: 'Sicher stehen', ort: 'theke', pose: 'sicherStehen', bereiche: ['gleich'], muskel: ['wade'], kamera: [-38, 9, .84, 1.95], pfeil: null,
    kurz: ['Mit einer Hand festhalten', 'Einen Fuß vor den anderen', 'Ruhig stehen'],
    schritte: ['Stell dich seitlich an die Küchenzeile. Eine Hand hält fest.', 'Stell einen Fuß ein Stück vor den anderen.', 'Ruhig stehen bleiben. Dann Füße tauschen.'], achte: 'Hand bleibt am Halt', nicht: 'Nicht die Augen schließen',
    phasen: [{ t: 'Ruhig stehen', k: 1, von: 1, d: 22 }, { t: 'Füße tauschen', k: -1, d: 3 }, { t: 'Ruhig stehen', k: -1, d: 22 }, { t: 'Füße tauschen', k: 1, d: 3 }] },
  gehen: { name: 'Gehen am Platz', ort: 'theke', pose: 'gehen', bereiche: ['kreis', 'beine', 'gleich'], muskel: ['schenkel'], einseitig: true, kamera: [-52, 8, .84, 1.95], pfeil: { an: 'knie#', weg: [.02, .2] },
    kurz: ['Mit einer Hand festhalten', 'Füße abwechselnd heben'],
    schritte: ['Stell dich seitlich an die Küchenzeile.', 'Eine Hand hält immer fest.', 'Heb die Füße abwechselnd ein kleines Stück.'], achte: 'Leise und ruhig auftreten', nicht: 'Nicht stampfen',
    phasen: [1, -1].flatMap(s => [{ t: 'Ruhig gehen', k: 1, von: 0, d: 1.1, s }, { t: 'Ruhig gehen', k: 0, von: 1, d: 1.1, s }]) },
  gewicht: { name: 'Gewicht verlagern', ort: 'theke', pose: 'gewicht', bereiche: ['gleich', 'beine'], muskel: ['schenkel'], kamera: [172, 7, .84, 1.95], pfeil: { an: 'hip', weg: [0, .1] },
    kurz: ['Mit beiden Händen festhalten', 'Breit stehen', 'Von Bein zu Bein schieben'],
    schritte: ['Stell dich breitbeinig vor die Küchenzeile.', 'Halte dich mit beiden Händen fest.', 'Schieb dein Gewicht langsam von Bein zu Bein.'], achte: 'Beide Füße bleiben am Boden', nicht: 'Nicht verdrehen',
    phasen: [{ t: 'Langsam nach links', k: 1, d: 2.5 }, { t: 'Kurz bleiben', k: 1, d: 1.2 }, { t: 'Langsam nach rechts', k: -1, d: 2.5 }, { t: 'Kurz bleiben', k: -1, d: 1.2 }] },
  miniKnie: { name: 'Kleine Kniebeuge', ort: 'theke', pose: 'miniKnie', bereiche: ['beine'], muskel: ['schenkel'], kamera: [112, 7, .84, 1.95], pfeil: { an: 'hip', weg: [-.26, .05] },
    kurz: ['Mit beiden Händen festhalten', 'Ein bisschen in die Knie', 'Langsam hoch'],
    schritte: ['Stell dich vor die Küchenzeile. Beide Hände halten fest.', 'Geh nur eine Handbreit in die Knie.', 'Drück dich langsam wieder hoch.'], achte: 'Rücken bleibt gerade', nicht: 'Nicht tief gehen',
    phasen: [{ t: 'Ein bisschen runter', k: 1, d: 2.5 }, { t: 'Langsam hoch', k: 0, d: 2.5 }, { t: 'Gerade stehen', k: 0, d: 1 }] },
  bauchWand: { name: 'Bauch sanft anspannen', ort: 'wand', pose: 'bauchWand', bereiche: ['ruecken'], muskel: ['bauch'], halte: true, kamera: [48, 7, .86, 1.95], pfeil: null,
    kurz: ['Rücken an die Wand', 'Hände auf den Bauch', 'Bauch leicht anspannen'],
    schritte: ['Lehn dich mit dem Rücken an die Wand.', 'Leg die Hände auf den Bauch.', 'Spann den Bauch leicht an. Dann wieder locker.'], achte: 'Dabei ruhig weiteratmen', nicht: 'Nicht die Luft anhalten',
    phasen: [{ t: 'Bauch leicht anspannen', k: 1, d: 1.5 }, { t: 'Halten + atmen', k: 1, d: 4 }, { t: 'Locker lassen', k: 0, d: 1.5 }, { t: 'Ausruhen', k: 0, d: 1.5 }] },
  seitSchritt: { name: 'Schritt zur Seite', ort: 'theke', pose: 'seitSchritt', bereiche: ['beine', 'gleich', 'kreis'], muskel: ['schenkel'], einseitig: true, kamera: [172, 7, .84, 1.95], pfeil: { an: 'fuss#', weg: [0, .2] },
    kurz: ['Mit beiden Händen festhalten', 'Kleiner Schritt zur Seite', 'Und zurück'],
    schritte: ['Stell dich vor die Küchenzeile. Beide Hände halten fest.', 'Mach einen kleinen Schritt zur Seite.', 'Langsam zurück. Dann zur anderen Seite.'], achte: 'Kleine, leise Schritte', nicht: 'Die Füße nicht überkreuzen',
    phasen: [1, -1].flatMap(s => [{ t: s > 0 ? 'Schritt nach links' : 'Schritt nach rechts', k: 1, von: 0, d: 2, s }, { t: 'Langsam zurück', k: 0, von: 1, d: 2, s }, { t: 'Kurz stehen', k: 0, d: 1, s }]) },
  ferseTippen: { name: 'Ferse nach vorne tippen', ort: 'theke', pose: 'ferseTippen', bereiche: ['kreis', 'gleich', 'beine'], muskel: ['wade'], einseitig: true, kamera: [-52, 8, .84, 1.95], pfeil: { an: 'fuss#', weg: [0, .22] },
    kurz: ['Mit einer Hand festhalten', 'Ferse vorne antippen', 'Dann die andere'],
    schritte: ['Stell dich seitlich an die Küchenzeile. Eine Hand hält fest.', 'Tipp eine Ferse vorne auf den Boden.', 'Zurück. Dann die andere Ferse.'], achte: 'Hand bleibt am Halt', nicht: 'Nicht stampfen',
    phasen: [1, -1].flatMap(s => [{ t: 'Ferse nach vorne', k: 1, von: 0, d: 1.7, s }, { t: 'Zurück', k: 0, von: 1, d: 1.7, s }, { t: 'Kurz stehen', k: 0, d: .6, s }]) },
  ferseHeben: { name: 'Ferse nach hinten heben', ort: 'theke', pose: 'ferseHeben', bereiche: ['beine', 'gleich'], muskel: ['schenkel'], einseitig: true, kamera: [112, 7, .84, 1.95], pfeil: { an: 'fuss#', weg: [.14, .12] },
    kurz: ['Mit beiden Händen festhalten', 'Ferse nach hinten hoch', 'Dann die andere'],
    schritte: ['Stell dich vor die Küchenzeile. Beide Hände halten fest.', 'Heb eine Ferse langsam nach hinten hoch.', 'Langsam senken. Dann das andere Bein.'], achte: 'Die Knie bleiben nebeneinander', nicht: 'Kein Hohlkreuz machen',
    phasen: LR('Ferse hoch', 'Kurz halten', 'Langsam senken', 2, 1) },
  poSpannen: { name: 'Po anspannen', ort: 'theke', pose: 'poSpannen', bereiche: ['beine', 'ruecken'], muskel: ['po', 'schenkel'], halte: true, kamera: [148, 8, .84, 1.95], pfeil: null,
    kurz: ['Mit beiden Händen festhalten', 'Po leicht anspannen', 'Locker lassen'],
    schritte: ['Stell dich gerade vor die Küchenzeile.', 'Halte dich mit beiden Händen fest.', 'Spann den Po leicht an. Dann wieder locker.'], achte: 'Dabei ruhig weiteratmen', nicht: 'Nicht die Luft anhalten',
    phasen: [{ t: 'Po leicht anspannen', k: 1, d: 1.5 }, { t: 'Halten + atmen', k: 1, d: 4 }, { t: 'Locker lassen', k: 0, d: 1.5 }, { t: 'Ausruhen', k: 0, d: 1.5 }] },
  haendeDruck: { name: 'Hände zusammendrücken', ort: 'stuhl', pose: 'haendeDruck', bereiche: ['arme'], muskel: ['arme'], halte: true, kamera: [36, 9, .82, 1.45], pfeil: null,
    kurz: ['Aufrecht sitzen', 'Handflächen aneinander', 'Sanft drücken'],
    schritte: ['Setz dich aufrecht hin.', 'Leg die Handflächen vor der Brust aneinander.', 'Drück sanft zusammen. Dann wieder locker.'], achte: 'Dabei ruhig weiteratmen', nicht: 'Nicht die Luft anhalten',
    phasen: [{ t: 'Sanft drücken', k: 1, d: 1.5 }, { t: 'Halten + atmen', k: 1, d: 4 }, { t: 'Locker lassen', k: 0, d: 1.5 }, { t: 'Ausruhen', k: 0, d: 1.5 }] },
  hampel: { name: 'Hampelmann im Sitzen', ort: 'stuhl', pose: 'hampel', bereiche: ['arme', 'ruecken', 'beine', 'kreis'], muskel: ['arme', 'schenkel'], kamera: [28, 9, .66, 1.68, .15], pfeil: { an: 'handL', weg: [.02, .17] },
    kurz: ['Aufrecht sitzen', 'Arme und Füße auseinander', 'Und wieder zusammen'],
    schritte: ['Setz dich aufrecht hin. Die Arme hängen neben dem Stuhl.', 'Heb die Arme zur Seite und tipp die Füße nach außen.', 'Alles wieder zusammen, im eigenen Tempo.'], achte: 'Arme nur bis Schulterhöhe', nicht: 'Nicht hüpfen',
    phasen: [{ t: 'Auseinander', k: 1, d: 1.3 }, { t: 'Zusammen', k: 0, d: 1.3 }] },
  bandZiehen: { name: 'Band auseinanderziehen', band: true, ort: 'stuhl', pose: 'bandZiehen', bereiche: ['ruecken', 'arme', 'knochen'], muskel: ['ruecken', 'arme'], kamera: [38, 12, .78, 1.45], pfeil: { an: 'handL', weg: [.02, .17] },
    kurz: ['Band vor der Brust halten', 'Langsam auseinander', 'Langsam zurück'],
    schritte: ['Setz dich aufrecht hin. Halte das Band vor der Brust.', 'Zieh die Hände langsam auseinander.', 'Langsam zurück. Das Band bleibt immer leicht gespannt.'], achte: 'Schultern bleiben tief', nicht: 'Nicht zurückschnellen lassen',
    phasen: [{ t: 'Auseinander', k: 1, d: 2.5 }, { t: 'Kurz halten', k: 1, d: 1 }, { t: 'Langsam zurück', k: 0, d: 3 }, { t: 'Locker', k: 0, d: 1 }] },
  bandAussen: { name: 'Hände nach außen ziehen', band: true, ort: 'stuhl', pose: 'bandAussen', bereiche: ['ruecken', 'arme'], muskel: ['arme'], kamera: [34, 16, .76, 1.45], pfeil: { an: 'handL', weg: [.02, .17] },
    kurz: ['Ellbogen an den Körper', 'Hände nach außen', 'Langsam zurück'],
    schritte: ['Setz dich aufrecht hin. Ellbogen angewinkelt am Körper.', 'Zieh die Hände langsam nach außen.', 'Langsam zurück. Die Ellbogen bleiben am Körper.'], achte: 'Ellbogen bleiben am Körper', nicht: 'Nicht zurückschnellen lassen',
    phasen: [{ t: 'Nach außen', k: 1, d: 2.5 }, { t: 'Kurz halten', k: 1, d: 1 }, { t: 'Langsam zurück', k: 0, d: 3 }, { t: 'Locker', k: 0, d: 1 }] },
  bandHoch: { name: 'Band schräg hochziehen', band: true, ort: 'stuhl', pose: 'bandHoch', bereiche: ['arme', 'ruecken'], muskel: ['arme'], einseitig: true, kamera: [30, 10, .8, 1.5], pfeil: { an: 'hand#', weg: [.0, .19] },
    kurz: ['Eine Hand bleibt am Bauch', 'Andere Hand schräg hoch', 'Dann Hände tauschen'],
    schritte: ['Setz dich aufrecht hin. Eine Hand hält das Band am Bauch.', 'Zieh mit der anderen Hand schräg hoch, nur bis Schulterhöhe.', 'Langsam zurück. Dann die Hände tauschen.'], achte: 'Oberkörper bleibt ruhig', nicht: 'Nicht mitdrehen',
    phasen: SEITEN('Schräg hoch', 'Langsam zurück') },
  bandRunter: { name: 'Band nach unten ziehen', band: true, ort: 'stuhl', pose: 'bandRunter', bereiche: ['arme', 'ruecken'], muskel: ['arme'], einseitig: true, kamera: [30, 10, .8, 1.5], pfeil: { an: 'hand#', weg: [.0, .19] },
    kurz: ['Eine Hand bleibt oben', 'Andere Hand nach unten', 'Dann Hände tauschen'],
    schritte: ['Setz dich aufrecht hin. Eine Hand hält das Band vor der Brust.', 'Zieh mit der anderen Hand langsam nach unten zur Hüfte.', 'Langsam zurück. Dann die Hände tauschen.'], achte: 'Oberkörper bleibt ruhig', nicht: 'Nicht nach vorne beugen',
    phasen: SEITEN('Nach unten', 'Langsam zurück') },
  bandArme: { name: 'Arme beugen mit Band', band: true, ort: 'stuhl', pose: 'bandArme', bereiche: ['arme', 'knochen'], muskel: ['arme'], kamera: [48, 9, .76, 1.5], pfeil: { an: 'handL', weg: [.17, .06] },
    kurz: ['Auf das Band setzen', 'Hände hoch zur Schulter', 'Langsam runter'],
    schritte: ['Leg das Band quer über den Stuhl und setz dich darauf.', 'Zieh beide Hände langsam hoch zur Schulter.', 'Langsam wieder senken.'], achte: 'Ellbogen bleiben am Körper', nicht: 'Nicht zurücklehnen',
    phasen: [{ t: 'Langsam hoch', k: 1, d: 2.5 }, { t: 'Kurz halten', k: 1, d: 1 }, { t: 'Langsam runter', k: 0, d: 3 }, { t: 'Locker', k: 0, d: 1 }] },
  bandVorne: { name: 'Arme heben mit Band', band: true, ort: 'stuhl', pose: 'bandVorne', bereiche: ['arme', 'ruecken'], muskel: ['arme'], einseitig: true, kamera: [58, 8, .7, 1.66, .15], pfeil: { an: 'hand#', weg: [-.02, .2] },
    kurz: ['Auf das Band setzen', 'Einen Arm nach vorne hoch', 'Dann den anderen'],
    schritte: ['Leg das Band quer über den Stuhl und setz dich darauf.', 'Heb einen Arm langsam nach vorne, nur bis Schulterhöhe.', 'Langsam senken. Dann der andere Arm.'], achte: 'Rücken bleibt gerade', nicht: 'Nicht zurücklehnen',
    phasen: LR('Arm langsam hoch', 'Kurz halten', 'Langsam senken', 2.3, .8).map(p => p.t === 'Kurz stehen' ? { ...p, t: 'Kurz ausruhen' } : p) },
  atmen: { name: 'Ruhig atmen', ort: 'stuhl', pose: 'atmen', bereiche: ['atem'], muskel: ['bauch'], halte: true, kamera: [40, 8, .74, 1.6], pfeil: null,
    kurz: ['Bequem sitzen', 'Hände auf den Bauch', 'Ein und lange aus'],
    schritte: ['Setz dich aufrecht und bequem hin.', 'Leg die Hände auf den Bauch.', 'Atme ruhig ein und lange aus.'], achte: 'Ganz ohne Anstrengung', nicht: 'Nicht die Luft anhalten',
    phasen: [{ t: 'Einatmen', k: 1, d: 4 }, { t: 'Langsam ausatmen', k: 0, d: 6 }] }
};

// 16 × 50 s bewegen, dazwischen 20 s Pause, bei einem Ortswechsel 36 s (niemand soll sich beeilen müssen) = genau 20 Minuten
// Nach dem Ringband sind es ebenfalls 36 s zum Ausziehen, dafür ist diese Übung um 16 s kürzer.
export const WOCHENZIEL = 3, aktiv = id => UEBUNGEN[id].ring ? 34 : 50, ringAb = (liste, i) => !!(i && UEBUNGEN[liste[i - 1]].ring);
export const ruheVor = (liste, i) => i && !ringAb(liste, i) && UEBUNGEN[liste[i]].ort === UEBUNGEN[liste[i - 1]].ort ? 20 : 36;
// Jeder Platz im Training hat eine Auswahl gleichwertiger Übungen. Von Training zu Training wird weitergedreht.
// Bandübungen kommen immer direkt nach dem Wechsel zum Stuhl, da ist die Pause lang genug, um das Band zu holen.
// Das Ringband kommt nur ganz am Anfang, da kann man es vor dem Start in Ruhe anziehen.
// Die Plätze sind nach Ort sortiert, damit niemand hin- und herlaufen muss.
const PLAETZE = {
  g: [['marschSitz', 'marschRing', 'knieRing', 'ferseRing'], ['boxen', 'hampel', 'fusswippe'], ['hampel', 'fusswippe', 'boxen'], ['aufstehen'], ['schulterblatt', 'kniestrecken', 'haendeDruck'],
    ['fersen'], ['beinSeite', 'beinHinten', 'ferseHeben'], ['beinHinten', 'ferseHeben', 'beinSeite'], ['gewicht', 'seitSchritt', 'poSpannen', 'ferseTippen'],
    ['wand'], ['bauchWand', 'wand'],
    ['miniKnie', 'sicherStehen', 'gehen'],
    ['bandVorne', 'bandZiehen', 'bandAussen', 'bandHoch', 'bandArme', 'bandRunter'], ['bandZiehen', 'bandArme', 'bandRunter', 'bandVorne', 'bandAussen', 'bandHoch'], ['aufstehen'], ['atmen']],
  f: [['gehen', 'seitSchritt', 'ferseTippen'], ['gewicht', 'seitSchritt', 'ferseTippen'], ['fersen'], ['miniKnie'], ['beinSeite', 'ferseHeben', 'poSpannen'],
    ['wand'], ['bauchWand'],
    ['ferseTippen', 'gehen', 'seitSchritt'], ['fersen', 'gehen'], ['miniKnie', 'poSpannen'], ['ferseHeben', 'seitSchritt', 'beinSeite'],
    ['wand', 'bauchWand'],
    ['bandZiehen', 'bandAussen', 'bandHoch', 'bandArme', 'bandRunter'], ['bandAussen', 'bandRunter', 'bandArme', 'bandZiehen', 'bandHoch'], ['boxen', 'schulterblatt', 'hampel', 'fusswippe', 'haendeDruck'], ['atmen']]
};
export function plan(wer, nr) { // nr = Anzahl bisheriger Trainings
  const raus = [];
  PLAETZE[wer].forEach((p, platz) => {
    const dreh = p.map((_, i) => p[(nr + i + Math.floor(nr / 3) * (platz % 4)) % p.length]);
    raus.push(dreh.find(x => !raus.includes(x)) || dreh.find(x => x !== raus.at(-1)) || dreh[0]);
  });
  return raus;
}
export const ALLE = Object.fromEntries(Object.entries(PLAETZE).map(([w, p]) => [w, [...new Set(p.flat())]]));
export const BEREICHE = { // atem wird mitgeschrieben, aber nicht als Ring gezeigt
  beine: ['🦵', 'Beine'], ruecken: ['🧍', 'Rücken'], arme: ['💪', 'Arme'],
  knochen: ['🦴', 'Knochen'], gleich: ['⚖️', 'Balance'], kreis: ['❤️', 'Blutfluss']
};
