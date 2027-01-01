'use strict';
const $ = id => document.getElementById(id), E = window.Erkennung;
const warte = ms => new Promise(r => setTimeout(r, ms));
const sicher = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- Gespeichertes ---------- */
const KEY = 'darts.v1';
let einst = { modus: 501, doppel: true, namen: [''], stimme: false };
try { Object.assign(einst, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* kaputt: Standard */ }
const merken = () => { try { localStorage.setItem(KEY, JSON.stringify(einst)); } catch (e) { /* voll/privat */ } };

function zeige(id) {
  for (const s of ['start', 'einrichten', 'spiel', 'sieg']) $(s).hidden = s !== id;
  $('korrektur').hidden = true;
}

/* ---------- Startseite ---------- */
function startseite() {
  const wahl = (box, liste, wert, setze) => {
    box.innerHTML = '';
    for (const [w, t] of liste) {
      const b = document.createElement('button'); b.className = 'wahl'; b.textContent = t; b.setAttribute('aria-pressed', w === wert);
      b.onclick = () => { setze(w); merken(); startseite(); }; box.append(b);
    }
  };
  wahl($('modus'), [[301, '301'], [501, '501'], [0, 'Training']], einst.modus, w => einst.modus = w);
  wahl($('ausgang'), [[true, 'Doppel raus'], [false, 'Einfach raus']], einst.doppel, w => einst.doppel = w);
  $('ausgang').hidden = !einst.modus;
  const box = $('spieler'); box.innerHTML = '';
  einst.namen.forEach((n, i) => {
    const z = document.createElement('div'); z.className = 'sp';
    const e = document.createElement('input'); e.value = n; e.placeholder = 'Spieler ' + (i + 1); e.maxLength = 14; e.autocomplete = 'off'; e.setAttribute('aria-label', 'Name Spieler ' + (i + 1));
    e.oninput = () => { einst.namen[i] = e.value; merken(); }; z.append(e);
    if (einst.namen.length > 1) { const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Spieler entfernen'); x.onclick = () => { einst.namen.splice(i, 1); merken(); startseite(); }; z.append(x); }
    box.append(z);
  });
  if (einst.namen.length < 4) { const b = document.createElement('button'); b.className = 'dazu'; b.textContent = '＋ Mitspieler'; b.onclick = () => { einst.namen.push(''); merken(); startseite(); }; box.append(b); }
  $('stimme').checked = einst.stimme;
  $('teilen').hidden = !fehlerbilder.length;
  $('teilen').textContent = `${fehlerbilder.length} Fehlerbild${fehlerbilder.length === 1 ? '' : 'er'} teilen`;
  zeige('start');
}
$('stimme').onchange = e => { einst.stimme = e.target.checked; merken(); if (einst.stimme) sprich('Darts'); };

/* ---------- Kamera ---------- */
const video = $('video');
let strom = null, wach = null;
async function kameraAn() {
  if (strom && strom.getVideoTracks()[0].readyState === 'live') return true;
  if (!navigator.mediaDevices) { alert('Dieser Browser gibt die Kamera nicht frei. Öffne die Seite in Safari oder Chrome.'); return false; }
  try {
    strom = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } } });
  } catch (e) {
    alert(e.name === 'NotAllowedError' ? 'Die Kamera ist gesperrt. Erlaube sie in den Einstellungen für diese Seite und tippe dann noch einmal.' : 'Die Kamera lässt sich nicht öffnen. Schließe andere Apps, die sie benutzen, und tippe noch einmal.');
    return false;
  }
  video.srcObject = strom; await video.play().catch(() => {});
  for (let i = 0; i < 60 && !video.videoWidth; i++) await warte(50);
  return !!video.videoWidth;
}
function kameraAus() { if (strom) strom.getTracks().forEach(t => t.stop()); strom = null; video.srcObject = null; }
async function wachBleiben() { try { wach = await navigator.wakeLock.request('screen'); } catch (e) { /* nicht unterstützt */ } }
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || $('start').hidden === false) return;
  wachBleiben(); await kameraAn();
});
const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
function bild(a, w, h) {                       // a: Ausschnitt im Video, w×h: Zielgröße
  if (!video.videoWidth) return null;
  a = a || { x: 0, y: 0, w: video.videoWidth, h: video.videoHeight }; w = w || a.w; h = h || a.h;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  cx.drawImage(video, a.x, a.y, a.w, a.h, 0, 0, w, h);
  return cx.getImageData(0, 0, w, h);
}

/* ---------- Board einrichten ---------- */
let lage = null;                               // { H, W, Hh } Board(mm) -> Video(px)
let eLauf = 0, hand = null, zug = -1, eFertig = null;
async function einrichten() {
  if (!await kameraAn()) return false;
  wachBleiben();
  zeige('einrichten'); lage = null; handModus(false);
  const nr = ++eLauf; let leer = 0;
  eText('Board suchen …');
  (async () => {
    while (nr === eLauf) {
      if (!hand) {
        const b = bild(), f = b && E.findeBoard(b);
        if (nr !== eLauf) return;
        if (!hand) {
          if (f) { lage = { H: f.H, W: b.width, Hh: b.height }; leer = 0; beurteile(); }
          else if (++leer > 2) { lage = null; eText('Ganzes Board ins Bild, Licht an'); }
        }
      }
      $('ePasst').disabled = !lage; male(); await warte(hand ? 80 : 350);
    }
  })();
  return new Promise(r => eFertig = r);
}
const eText = t => { if ($('eText').textContent !== t) $('eText').textContent = t; };
function beurteile() {
  const k = E.kamera(lage.H, lage.W, lage.Hh), m = E.wende(lage.H, 0, 0), r = E.wende(lage.H, 170, 0), u = E.wende(lage.H, 0, 170);
  const gross = Math.max(Math.hypot(r[0] - m[0], r[1] - m[1]), Math.hypot(u[0] - m[0], u[1] - m[1]));
  eText(k.winkel < 26 ? 'Gefunden. Stell das Handy weiter zur Seite' : k.winkel > 54 ? 'Gefunden. Stell das Handy weiter nach vorne' : gross < 190 ? 'Gefunden. Geh näher ran' : 'Board gefunden ✓');
}
function handModus(an) {
  const W = video.videoWidth, H = video.videoHeight, r = Math.min(W, H) * .33;
  hand = an ? (lage ? E.zuAnkern(lage.H) : E.ANKER.map(p => [W / 2 + p[0] / 170 * r, H / 2 + p[1] / 170 * r])) : null;
  if (an) { lage = { H: E.ausAnkern(hand), W, Hh: H }; eText('Zieh die 4 Punkte auf den äußeren Draht'); }
  $('eHand').hidden = an; $('eAuto').hidden = $('eDreh').hidden = !an; male();
}
function abbild() {                            // Video(px) -> Bildschirm(px), object-fit: contain
  const c = $('overlay'), W = video.videoWidth || 16, H = video.videoHeight || 9, f = Math.min(c.clientWidth / W, c.clientHeight / H);
  return { f, x: (c.clientWidth - W * f) / 2, y: (c.clientHeight - H * f) / 2 };
}
function male() {
  const c = $('overlay'), d = devicePixelRatio || 1, g = c.getContext('2d'), a = abbild();
  c.width = c.clientWidth * d; c.height = c.clientHeight * d; g.scale(d, d);
  if (!lage || !lage.H) return;
  const P = (x, y) => { const p = E.wende(lage.H, x, y); return [a.x + p[0] * a.f, a.y + p[1] * a.f]; };
  g.strokeStyle = '#39ff9f'; g.lineWidth = 1.5;
  for (const r of Object.values(E.R)) { g.beginPath(); for (let w = 0; w <= 360; w += 4) g.lineTo(...P(...E.polar(r, w))); g.stroke(); }
  g.beginPath(); for (let s = 0; s < 20; s++) { g.moveTo(...P(...E.polar(E.R.single, s * 18 + 9))); g.lineTo(...P(...E.polar(E.R.d1, s * 18 + 9))); } g.stroke();
  g.fillStyle = '#39ff9f'; g.font = '800 20px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('20', ...P(0, -192));
  if (hand) for (const p of hand) { g.beginPath(); g.arc(a.x + p[0] * a.f, a.y + p[1] * a.f, 15, 0, 7); g.strokeStyle = '#ffc53d'; g.lineWidth = 4; g.stroke(); }
}
const overlay = $('overlay');
overlay.onpointerdown = e => {
  if (!hand) return; const a = abbild(); let m = 46; zug = -1;
  hand.forEach((p, i) => { const d = Math.hypot(a.x + p[0] * a.f - e.clientX, a.y + p[1] * a.f - e.clientY); if (d < m) { m = d; zug = i; zugVon = [p[0] - e.clientX / a.f, p[1] - e.clientY / a.f]; } });
  if (zug >= 0) overlay.setPointerCapture(e.pointerId);
};
let zugVon = [0, 0];
overlay.onpointermove = e => { if (zug < 0 || !hand) return; const a = abbild(); hand[zug] = [zugVon[0] + e.clientX / a.f, zugVon[1] + e.clientY / a.f]; const H = E.ausAnkern(hand); if (H) lage.H = H; male(); };
overlay.onpointerup = overlay.onpointercancel = () => {
  if (zug < 0 || !hand) return; zug = -1;
  // Nah genug dran? Dann auf die Drähte einrasten.
  const b = bild(), v = b && E.passung(b, lage.H) > .5 && E.verfeinere(b, lage.H, 6);
  if (v && E.passung(b, v.H) > .7) { lage.H = v.H; hand = E.zuAnkern(v.H); eText('Eingerastet ✓'); }
  male();
};
$('eHand').onclick = () => handModus(true);
$('eAuto').onclick = () => { handModus(false); lage = null; eText('Board suchen …'); };
$('eDreh').onclick = () => { const w = 18 * Math.PI / 180, c = Math.cos(w), s = Math.sin(w); lage.H = E.mal(lage.H, [c, -s, 0, s, c, 0, 0, 0, 1]); hand = E.zuAnkern(lage.H); male(); };
$('ePasst').onclick = () => { if (!lage) return; eLauf++; eFertig(true); };
$('eZurueck').onclick = () => { eLauf++; eFertig(false); };

/* ---------- Erkennung im Spiel ---------- */
let ab = null, aus = null, sLauf = 0;
function setzeLage(H) {
  lage.H = H;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let w = 0; w < 360; w += 10) { const p = E.wende(H, ...E.polar(300, w)); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(lage.W, Math.ceil(x1)); y1 = Math.min(lage.Hh, Math.ceil(y1));
  const f = Math.min(1, 1300 / Math.max(x1 - x0, y1 - y0)), k = 340 / Math.max(x1 - x0, y1 - y0);
  aus = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; aus.gw = Math.round(aus.w * f); aus.gh = Math.round(aus.h * f); aus.kw = Math.round(aus.w * k); aus.kh = Math.round(aus.h * k);
  const km = E.kamera(H, lage.W, lage.Hh);
  ab.H = E.mal([f, 0, -x0 * f, 0, f, -y0 * f, 0, 0, 1], H);
  ab.kam = { proj: (x, y, h) => { const p = km.proj(x, y, h); return [(p[0] - x0) * f, (p[1] - y0) * f]; } };
}
async function erkennungAn() {
  const nr = ++sLauf;
  ab = new E.Ablauf({
    holeKlein: () => bild(aus, aus.kw, aus.kh),
    holeGross: async () => {                  // Mittel aus 3 Bildern gegen Rauschen
      const a = bild(aus, aus.gw, aus.gh); if (!a) return null;
      const s = new Uint16Array(a.data.length); let n = 0;
      for (let i = 0; i < 3; i++) { const b = i ? bild(aus, aus.gw, aus.gh) : a; if (b) { for (let k = 0; k < s.length; k++) s[k] += b.data[k]; n++; } if (i < 2) await warte(45); }
      for (let k = 0; k < s.length; k++) a.data[k] = s[k] / n;
      return a;
    },
    status: s => { kStatus = s; zeigeStatus(); },
    wurf: (d, b) => wurf({ name: d.name, feld: d.feld, mal: d.mal, punkte: d.punkte, x: d.x, y: d.y, unsicher: d.draht < 2 || b.e.guete < 1.3 }, b),
    leerGeraeumt: () => { if (S && $('sieg').hidden && S.wurf.length) naechster(); },
    verschoben: () => {
      const b = bild(), f = b && E.findeBoard(b);
      if (!f) return;                          // jemand steht davor: einfach warten
      const weit = Math.max(...E.zuAnkern(f.H).map((p, i) => { const q = E.zuAnkern(lage.H)[i]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
      verrutscht = ab.darts > 0 || (S && S.wurf.length > 0);
      if (weit > 1) setzeLage(f.H);
      ab.neuStart(); zeigeStatus();
    }
  });
  setzeLage(lage.H);
  while (nr === sLauf) {
    if (video.videoWidth && (video.videoWidth !== lage.W || video.videoHeight !== lage.Hh)) {   // Handy gedreht
      const b = bild(), f = E.findeBoard(b);
      if (f) { lage = { H: f.H, W: b.width, Hh: b.height }; setzeLage(f.H); ab.neuStart(); } else { kStatus = 'weg'; zeigeStatus(); await warte(500); continue; }
    }
    try { await ab.tick(); } catch (e) { console.error(e); }
    await warte(90);
  }
}
let kStatus = '', verrutscht = false;
function zeigeStatus() {
  const e = $('status'); let t, k = '';
  const voll = S && (S.wurf.length >= 3 || S.bust);
  if (verrutscht) { t = 'Kamera neu eingestellt. Darts ziehen, dann „Weiter“'; k = 'achtung'; }
  else if (kStatus === 'weg') { t = 'Board nicht im Bild'; k = 'achtung'; }
  else if (voll || kStatus === 'ziehen' || kStatus === 'voll') { t = 'Darts ziehen'; k = 'ziehen'; }
  else if (kStatus === 'verdeckt') { t = 'Board verdeckt'; k = 'achtung'; }
  else if (kStatus === 'bereit') { t = 'Wirf!'; k = 'gut'; }
  else { t = '…'; }
  if (e.textContent !== t) e.textContent = t; e.className = k;
}

/* ---------- Spiel ---------- */
let S = null, verlauf = [], bilder = [], fehlerbilder = [];
function neuesSpiel() {
  S = { sp: einst.namen.map((n, i) => ({ name: n.trim() || 'Spieler ' + (i + 1), rest: einst.modus, summe: 0, darts: 0 })), dran: 0, wurf: [], bust: false, modus: einst.modus, doppel: einst.doppel };
  verlauf = []; bilder = []; zeichne();
}
const schnapp = () => { verlauf.push(JSON.stringify(S)); if (verlauf.length > 200) verlauf.shift(); };
// Zählt die aktuelle Aufnahme durch: Rest, Überworfen, Gewonnen
function rechne() {
  const p = S.sp[S.dran]; let rest = p.rest, bust = false, aus = false, n = 0;
  for (const w of S.wurf) {
    n++; if (!S.modus) continue;
    rest -= w.punkte;
    if (rest === 0 && (!S.doppel || w.mal === 2)) { aus = true; break; }
    if (rest < (S.doppel ? 2 : 1)) { bust = true; break; }
  }
  return { rest: bust ? p.rest : rest, bust, aus, n, punkte: S.wurf.reduce((s, w) => s + w.punkte, 0) };
}
function wurf(w, b) {
  if (!S || !$('sieg').hidden || verrutscht || S.wurf.length >= 3 || S.bust) return;
  schnapp(); S.wurf.push(w); bilder[S.wurf.length - 1] = b || null;
  const r = rechne(); S.bust = r.bust; zeichne();
  // Steckt gar kein Dart (alle daneben), gibt es nichts zu ziehen: von selbst weiter
  if (S.wurf.length === 3 && !r.aus && ab && !ab.darts) { const n = verlauf.length; setTimeout(() => { if (S && verlauf.length === n && S.wurf.length === 3 && $('korrektur').hidden) naechster(); }, 2500); }
  ton(r.bust ? 'bust' : w.mal === 3 || w.punkte >= 25 ? 'gut' : w.punkte ? 'treffer' : 'null');
  if (r.aus) return gewonnen();
  if (r.bust) sprich('Überworfen'); else if (S.wurf.length === 3) sprich(String(r.punkte)); else sprich(w.punkte ? (w.mal === 3 ? 'Triple ' : w.mal === 2 && w.feld < 25 ? 'Doppel ' : '') + (w.feld === 25 ? w.name : w.feld) : 'Daneben');
}
function naechster() {
  schnapp(); const p = S.sp[S.dran], r = rechne();
  p.rest = r.rest; p.summe += r.bust ? 0 : r.punkte; p.darts += Math.max(r.n, 3); S.dran = (S.dran + 1) % S.sp.length; S.wurf = []; S.bust = false; bilder = []; zeichne();
}
function gewonnen() {
  const p = S.sp[S.dran], r = rechne(), d = p.darts + r.n;
  $('sGewinner').textContent = p.name + ' gewinnt!'; $('sInfo').textContent = `${d} Darts · Schnitt ${((p.summe + r.punkte) / d * 3).toFixed(1).replace('.', ',')}`;
  ton('sieg'); sprich(p.name + ' gewinnt'); zeige('sieg');
}
function zeichne() {
  const p = S.sp[S.dran], r = rechne();
  $('name').textContent = S.bust ? p.name + ' · überworfen' : p.name; $('name').hidden = S.sp.length === 1 && !S.bust;
  $('rest').textContent = S.modus ? r.rest : r.punkte; $('rest').className = S.bust ? 'bust' : '';
  const z = $('wuerfe'); z.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const w = S.wurf[i], b = document.createElement('button'); b.className = 'wurf' + (w ? w.unsicher ? ' unsicher' : '' : ' frei');
    if (w) { b.innerHTML = `${sicher(w.name === 'Daneben' ? '0' : w.name === 'Bullseye' ? '50' : w.name === 'Bull' ? '25' : w.name)}<small>${w.unsicher ? 'stimmt das?' : w.punkte}</small>`; b.setAttribute('aria-label', w.name + ' ändern'); b.onclick = () => korrigiere(i); }
    else { b.textContent = '•'; b.disabled = true; }
    z.append(b);
  }
  $('tafel').innerHTML = S.sp.length < 2 && S.modus ? '' : S.sp.map((q, i) => `<div class="${i === S.dran ? 'dran' : ''}"><span>${sicher(q.name)}</span><span>${S.modus ? (i === S.dran ? r.rest : q.rest) : q.darts ? 'Ø ' + (q.summe / q.darts * 3).toFixed(1).replace('.', ',') : '–'}</span></div>`).join('');
  $('brett').innerHTML = brett(S.wurf); zeigeStatus();
}
$('sDaneben').onclick = () => wurf({ name: 'Daneben', feld: 0, mal: 0, punkte: 0 });
$('sZurueck').onclick = () => { if (!verlauf.length) return; S = JSON.parse(verlauf.pop()); bilder = []; zeichne(); };
$('sWeiter').onclick = () => {
  if (S.wurf.length) naechster();
  // Stecken noch Darts, auf das leere Board warten. Nochmal tippen heißt: Board ist leer.
  if (ab) { if (ab.darts && !ab.zieht && !verrutscht) ab.zieht = true; else ab.neuStart(); }
  verrutscht = false; kStatus = ab && ab.zieht ? 'ziehen' : ''; zeigeStatus();
};
$('sEnde').onclick = () => { sLauf++; S = null; kameraAus(); startseite(); };
$('sKamera').onclick = async () => { sLauf++; if (await einrichten()) { verrutscht = false; zeige('spiel'); zeichne(); erkennungAn(); } else { zeige('spiel'); if (lage) erkennungAn(); else $('sEnde').onclick(); } };
$('nochmal').onclick = () => { S.sp.push(S.sp.shift()); einst.namen.push(einst.namen.shift()); merken(); neuesSpiel(); zeige('spiel'); if (ab && ab.darts) ab.zieht = true; };
$('sSieg0').onclick = () => $('sEnde').onclick();
$('los').onclick = async () => { tonAn(); if (await einrichten()) { neuesSpiel(); verrutscht = false; zeige('spiel'); erkennungAn(); } else { kameraAus(); startseite(); } };

/* ---------- Korrektur ---------- */
let kIdx = 0;
function korrigiere(i) { kIdx = i; $('kBrett').innerHTML = brett([S.wurf[i]]); $('korrektur').hidden = false; }
function setze(neu) {
  const alt = S.wurf[kIdx], b = bilder[kIdx]; schnapp();
  if (b && alt && !alt.hand) merkeFehler(b, alt, neu);
  if (neu) S.wurf[kIdx] = { ...neu, hand: true }; else { S.wurf.splice(kIdx, 1); bilder.splice(kIdx, 1); }
  const r = rechne(); S.bust = r.bust; $('korrektur').hidden = true; zeichne(); if (r.aus) gewonnen();
}
$('kBrett').onclick = e => {
  const s = $('kBrett').querySelector('svg'), m = s.getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m), w = E.werte(p.x, p.y);
  setze({ name: w.name, feld: w.feld, mal: w.mal, punkte: w.punkte, x: p.x, y: p.y });
};
$('kDaneben').onclick = () => setze({ name: 'Daneben', feld: 0, mal: 0, punkte: 0 });
$('kWeg').onclick = () => setze(null);
$('kZu').onclick = () => $('korrektur').hidden = true;
// Falsch erkannte Würfe (vorher/nachher) zum Verbessern der Erkennung; bleiben auf dem Handy, bis man sie teilt
function merkeFehler(b, alt, neu) {
  const c = document.createElement('canvas'), w = b.alt.width, h = b.alt.height; c.width = w * 2; c.height = h;
  const g = c.getContext('2d'), n = [alt, neu].map(d => d ? `${d.name}${d.x !== undefined ? ` ${d.x.toFixed(0)},${d.y.toFixed(0)}` : ''}` : 'kein Dart').join(' statt ');
  g.putImageData(b.alt, 0, 0); g.putImageData(b.neu, w, 0);
  const H = ab.H.map(v => +v.toPrecision(7)).join(' ');
  c.toBlob(q => { if (!q) return; fehlerbilder.push(new File([q], `dart-${fehlerbilder.length + 1}.jpg`, { type: 'image/jpeg' })); fehlertexte.push(`${n} | ${H}`); if (fehlerbilder.length > 12) { fehlerbilder.shift(); fehlertexte.shift(); } }, 'image/jpeg', .93);
}
const fehlertexte = [];
$('teilen').onclick = async () => {
  const files = [...fehlerbilder, new File([fehlertexte.join('\n')], 'dart-info.txt', { type: 'text/plain' })];
  try { if (navigator.canShare && navigator.canShare({ files })) return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; }
  for (const f of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); await warte(300); }
};

/* ---------- Board-Grafik ---------- */
const brettGrund = (() => {
  const ring = (a, b, s, f) => { const P = [[b, s * 18 - 9], [b, s * 18 + 9], [a, s * 18 + 9], [a, s * 18 - 9]].map(p => E.polar(...p).map(v => v.toFixed(1)).join(' ')); return `<path d="M${P[0]}A${b} ${b} 0 0 1 ${P[1]}L${P[2]}A${a} ${a} 0 0 0 ${P[3]}Z" fill="${f}"/>`; };
  let t = '<circle r="222" fill="#14171c"/>';
  E.FELDER.forEach((f, s) => { const d = s % 2 === 0, [x, y] = E.polar(194, s * 18); t += ring(15.9, 170, s, d ? '#20242a' : '#d9cba6') + ring(99, 107, s, d ? '#d23a3c' : '#1f9159') + ring(162, 170, s, d ? '#d23a3c' : '#1f9159') + `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="#c9ced6" font-size="25" font-weight="700" text-anchor="middle" dominant-baseline="central">${f}</text>`; });
  return t + '<circle r="15.9" fill="#1f9159"/><circle r="6.35" fill="#d23a3c"/>';
})();
const brett = W => `<svg viewBox="-224 -224 448 448" role="img" aria-label="Dartboard">${brettGrund}${W.map((w, i) => w && w.x !== undefined ? `<circle cx="${w.x.toFixed(1)}" cy="${w.y.toFixed(1)}" r="8" fill="#ffc53d" stroke="#000" stroke-width="2.5"/>` : '').join('')}</svg>`;

/* ---------- Ton ---------- */
let ac = null;
function tonAn() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* ohne Ton */ } }
function ton(a) {
  if (!ac) return; ac.resume();
  const N = { treffer: [[660, 0, .09]], gut: [[660, 0, .08], [990, .09, .14]], null: [[220, 0, .15]], bust: [[300, 0, .15], [200, .16, .3]], sieg: [[523, 0, .12], [659, .13, .12], [784, .26, .12], [1047, .39, .4]] }[a];
  for (const [f, t, d] of N) { const o = ac.createOscillator(), g = ac.createGain(), z = ac.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, z); g.gain.exponentialRampToValueAtTime(.5, z + .01); g.gain.exponentialRampToValueAtTime(.0001, z + d); o.connect(g).connect(ac.destination); o.start(z); o.stop(z + d + .02); }
}
function sprich(t) { if (!einst.stimme || !window.speechSynthesis) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; speechSynthesis.speak(u); }

startseite();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
