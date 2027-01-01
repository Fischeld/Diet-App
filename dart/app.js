'use strict';
const $ = id => document.getElementById(id), E = window.Erkennung;
const warte = ms => new Promise(r => setTimeout(r, ms));
const sicher = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* ---------- Gespeichertes ---------- */
const KEY = 'darts.v1';
let einst = { modus: 501, doppel: true, namen: ['', ''], ich: null, geraet: '', ansage: true, echtGross: false };
try { Object.assign(einst, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* kaputt: Standard */ }
if (einst.ich === null) einst.ich = einst.namen[0] || '';
const merken = () => { try { localStorage.setItem(KEY, JSON.stringify(einst)); } catch (e) { /* voll/privat */ } };

function zeige(id) {
  for (const s of ['start', 'aufbau', 'online', 'lobby', 'einrichten', 'spiel', 'sieg']) $(s).hidden = s !== id;
  $('korrektur').hidden = $('namen').hidden = true; fest(!['aufbau', 'online', 'lobby'].includes(id)); ordne();
}

const fest = an => { document.documentElement.classList.toggle('fest', an); scrollTo(0, 0); };

/* ---------- Startseite ---------- */
function startseite() {
  $('stimme').checked = einst.ansage;
  $('teilen').hidden = !fehlerbilder.length;
  $('teilen').textContent = `${fehlerbilder.length} Fehlerbild${fehlerbilder.length === 1 ? '' : 'er'} teilen`;
  const p = gemerkt(); $('fortsetzen').hidden = !p; if (p) $('fortsetzen').textContent = 'Online Party fortsetzen';
  $('meldung').hidden = true; zeige('start');
}
let art = 'solo';                              // solo | lokal | online
$('solo').onclick = () => { art = 'solo'; aufbau(); };
$('lokal').onclick = () => { art = 'lokal'; while (einst.namen.length < 2) einst.namen.push(''); aufbau(); };
$('online1').onclick = () => onlineSeite('');
$('aZurueck').onclick = () => startseite();
function spielwahl(modus, ausgang, neu) {
  const wahl = (box, liste, wert, setze) => {
    box.innerHTML = '';
    for (const [w, t] of liste) {
      const b = document.createElement('button'); b.className = 'wahl'; b.textContent = t; b.setAttribute('aria-pressed', w === wert);
      b.onclick = () => { setze(w); merken(); neu(); }; box.append(b);
    }
  };
  wahl(modus, [[301, '301'], [501, '501'], [0, 'Training']], einst.modus, w => einst.modus = w);
  wahl(ausgang, [[true, 'Double Out'], [false, 'Single Out']], einst.doppel, w => einst.doppel = w);
  ausgang.hidden = !einst.modus;
}
function aufbau() {
  const lokal = art === 'lokal'; spielwahl($('modus'), $('ausgang'), aufbau);
  $('aTitel').textContent = lokal ? 'Local Party' : 'Solo'; $('aTipp').hidden = !lokal;
  const box = $('spieler'); box.innerHTML = '';
  if (!lokal) { const z = document.createElement('div'); z.className = 'sp'; z.append(namensfeld(0, true)); box.append(z); return zeige('aufbau'); }
  einst.namen.forEach((n, i) => {
    const z = document.createElement('div'); z.className = 'sp';
    z.append(namensfeld(i));
    if (einst.namen.length > 2) { const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Spieler entfernen'); x.onclick = () => { einst.namen.splice(i, 1); merken(); aufbau(); }; z.append(x); }
    box.append(z);
  });
  if (einst.namen.length < 4) { const b = document.createElement('button'); b.className = 'dazu'; b.textContent = '＋ Add Player'; b.onclick = () => { einst.namen.push(''); merken(); aufbau(); }; box.append(b); }
  zeige('aufbau');
}
$('stimme').onchange = e => { einst.ansage = e.target.checked; merken(); tonAn(); if (einst.ansage) sag(['e180a1']); else still(); };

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
  if (netz) netz.kamera(strom.getVideoTracks()[0]);
  video.hidden = false; video.srcObject = strom; await video.play().catch(() => {});
  for (let i = 0; i < 60 && !video.videoWidth; i++) await warte(50);
  return !!video.videoWidth;
}
function kameraAus() { if (netz) netz.kamera(null); if (strom) strom.getTracks().forEach(t => t.stop()); strom = null; video.srcObject = null; video.hidden = true; }
async function wachBleiben() { try { wach = await navigator.wakeLock.request('screen'); } catch (e) { /* nicht unterstützt */ } }
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || !strom) return;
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
  if (!await kameraAn()) return confirm('Ohne Kamera spielen und die Würfe selbst eintippen?') ? 'ohne' : false;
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
          if (f) { lage = { H: f.H, W: b.width, Hh: b.height }; leer = 0; beurteile(E.belegt(b, f.H)); }
          else if (++leer > 2) { lage = null; eText('Ganzes Board ins Bild, Licht an'); }
        }
      }
      $('ePasst').disabled = !lage; male(); await warte(hand ? 80 : 350);
    }
  })();
  return new Promise(r => eFertig = r);
}
const eText = t => { if ($('eText').textContent !== t) $('eText').textContent = t; };
function beurteile(voll) {
  const k = E.kamera(lage.H, lage.W, lage.Hh), m = E.wende(lage.H, 0, 0), r = E.wende(lage.H, 170, 0), u = E.wende(lage.H, 0, 170);
  const gross = Math.max(Math.hypot(r[0] - m[0], r[1] - m[1]), Math.hypot(u[0] - m[0], u[1] - m[1]));
  eText(voll > .025 ? 'Stecken noch Darts? Erst rausziehen' : k.winkel < 26 ? 'Gefunden. Stell das Handy weiter zur Seite' : k.winkel > 54 ? 'Gefunden. Stell das Handy weiter nach vorne' : gross < 190 ? 'Gefunden. Geh näher ran' : 'Board gefunden ✓');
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
$('eOhne').onclick = () => { eLauf++; eFertig('ohne'); };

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
// Echte Kamerabilder rauschen immer. Ist ein Bild haargenau wie das vorige, steht die Kamera: neu anstoßen.
let summe = 0, steht = 0, takte = [];
function lebt(b) {
  let s = 0; for (let i = 0; i < b.data.length; i += 52) s = (s * 31 + b.data[i]) | 0;
  steht = s === summe ? steht + 1 : 0; summe = s;
  takte.push(performance.now()); if (takte.length > 12) takte.shift();
  if (steht === 15) video.play().catch(() => {});
  if (steht === 45) { kameraAus(); kameraAn().then(() => ordne()); steht = 0; }
}
async function erkennungAn() {
  const nr = ++sLauf;
  ab = new E.Ablauf({
    holeKlein: () => { const b = bild(aus, aus.kw, aus.kh); if (b) lebt(b); return b; },
    holeGross: async j => { if (j) await warte(40); return bild(aus, aus.gw, aus.gh); },
    status: s => { kStatus = s; zeigeStatus(); },
    wurf: (d, b) => darf() && wurf({ name: d.name, feld: d.feld, mal: d.mal, punkte: d.punkte, x: d.x, y: d.y, unsicher: d.draht < 2 || b.e.guete < 1.3 || !!b.e.geraten }, b),
    verworfen: b => merkeFehler(b, null, null),
    leerGeraeumt: () => { if (!$('korrektur').hidden) kWeiter = true; else if (S && $('sieg').hidden && S.wurf.length) naechster(); },
    verschoben: () => {
      const b = bild(), f = b && E.findeBoard(b);
      if (!f) return;                          // jemand steht davor: einfach warten
      const weit = Math.max(...E.zuAnkern(f.H).map((p, i) => { const q = E.zuAnkern(lage.H)[i]; return Math.hypot(p[0] - q[0], p[1] - q[1]); }));
      verrutscht = ab.darts > 0 || (S && S.wurf.length > 0);
      if (weit > 1) { setzeLage(f.H); ordne(); }
      ab.neuStart(); zeigeStatus();
    }
  });
  setzeLage(lage.H);
  while (nr === sLauf) {
    if (video.videoWidth && (video.videoWidth !== lage.W || video.videoHeight !== lage.Hh)) {   // Handy gedreht
      const b = bild(), f = E.findeBoard(b);
      if (f) { lage = { H: f.H, W: b.width, Hh: b.height }; setzeLage(f.H); ab.neuStart(); ordne(); } else { kStatus = 'weg'; zeigeStatus(); await warte(500); continue; }
    }
    try { await ab.tick(); fehlerText = ''; } catch (e) { console.error(e); fehlerText = String(e.message || e).slice(0, 70); }
    zeigeDiag();
    await warte(ab.still > 12 ? 200 : 90);   // in Ruhe seltener schauen, schont den Akku
  }
}
let kStatus = '', verrutscht = false, fehlerText = '';
// Kleine Zeile unter der Scheibe: was die Erkennung gerade macht
function zeigeDiag() {
  if (!ab || !S || !darf()) return; const d = takte.length > 2 ? (takte.length - 1) / (takte[takte.length - 1] - takte[0]) * 1000 : 0;
  const t = fehlerText ? 'Fehler: ' + fehlerText : steht > 8 ? 'Kamera steht still, starte neu' : !ab.ref ? 'Merke mir das leere Board …' : (kStatus === 'bewegung' ? 'Bewegung im Bild' : kStatus === 'weg' ? 'Board nicht gefunden' : kStatus === 'verdeckt' ? 'Board verdeckt' : ab.zieht ? 'Warte, bis alle Darts weg sind' : 'Schaue aufs Board') + (ab.grund ? ' · zuletzt: ' + ab.grund : '');
  const z = `${t} (${d.toFixed(0)}/s)`; if ($('diag').textContent !== z) $('diag').textContent = z;
}
/* Echtes und virtuelles Board: eins groß, eins klein. Online zeigt „echt“ immer das Board, an dem gerade geworfen wird. */
// Legt ein laufendes Video so über das Rechteck r, dass das Board darin formatfüllend liegt
function legeVideo(v, l, r, rund) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let w = 0; w < 360; w += 15) { const p = E.wende(l.H, ...E.polar(232, w)); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const s = Math.min(r.width / (x1 - x0), r.height / (y1 - y0)), L = r.left + r.width / 2 - (x0 + x1) / 2 * s, T = r.top + r.height / 2 - (y0 + y1) / 2 * s, w = l.W * s, h = l.Hh * s, c = v => Math.max(0, v).toFixed(1) + 'px';
  Object.assign(v.style, { left: L + 'px', top: T + 'px', width: w + 'px', height: h + 'px', clipPath: `inset(${c(r.top - T)} ${c(L + w - r.right)} ${c(T + h - r.bottom)} ${c(r.left - L)} round ${rund}px)` });
  return { s, L, T };
}
function ordne() {
  const sp = !$('spiel').hidden, ich = !!(sp && ab && lage && aus), fremd = !!(sp && netz && S && (!meinZug() || !ich)), da = ich || fremd, g = da && einst.echtGross;
  $('klein').hidden = $('tausch').hidden = !da; if (!da) $('diag').textContent = '';
  const G = $('gross'), K = $('klein'), e = $('echt'), b = $('brett'), P = netz && netz.partner, fl = fremd && P && P.lage, lebend = !!(fl && netz.laeuft);
  if (g && e.parentNode !== G) { G.append(e); K.append(b); } else if (!g && b.parentNode !== G) { G.append(b); K.append(e); }
  $('tausch').textContent = g ? '⇄ Virtuell groß' : '⇄ Echtes Board groß';
  video.classList.toggle('imSpiel', ich); video.classList.toggle('pip', ich && fremd);
  fern.hidden = !lebend; if (lebend && fern.paused) fern.play().catch(() => {});
  $('fernFoto').hidden = !(fremd && !lebend && foto); $('echtText').textContent = !fremd || lebend || foto ? '' : !netz.da ? 'Keine Verbindung' : P && P.bereit && !P.lage ? 'Spielt ohne Kamera' : 'Bild kommt …';
  $('spur').hidden = !(fremd ? lebend : da);
  if (!ich) video.removeAttribute('style');
  if (!da) { $('spur').removeAttribute('style'); return; }
  const r = e.getBoundingClientRect(); let o = null, H = null;
  if (ich && fremd) { const n = Math.max(46, r.width * (g ? .24 : .36)); legeVideo(video, lage, { left: r.right - n - 4, top: r.bottom - n - 4, right: r.right - 4, bottom: r.bottom - 4, width: n, height: n }, 10); }
  if (fremd) { if (lebend) { o = legeVideo(fern, P.lage, r, 14); H = P.lage.H; } } else { o = legeVideo(video, lage, r, 14); H = lage.H; }
  if (!o) return;
  const q = $('spur'), d = devicePixelRatio || 1, x = q.getContext('2d'); Object.assign(q.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  q.width = r.width * d; q.height = r.height * d; x.scale(d, d); x.font = '800 15px system-ui'; x.lineWidth = 2.5;
  S.wurf.forEach(v => { if (v.x === undefined) return; const p = E.wende(H, v.x, v.y), X = o.L + p[0] * o.s - r.left, Y = o.T + p[1] * o.s - r.top; x.strokeStyle = '#ffc53d'; x.beginPath(); x.arc(X, Y, g ? 9 : 5, 0, 7); x.stroke(); if (g) { x.strokeStyle = '#000'; x.lineWidth = 4; x.strokeText(kurz(v.name), X + 13, Y + 5); x.lineWidth = 2.5; x.fillStyle = '#ffc53d'; x.fillText(kurz(v.name), X + 13, Y + 5); } });
}
addEventListener('resize', () => ordne());
function zeigeStatus() {
  const e = $('status'); let t, k = '';
  const voll = S && (S.wurf.length >= 3 || S.bust), wirf = `Wirf Dart ${S ? Math.min(3, S.wurf.length + 1) : 1}`;
  if (S && !darf()) {
    const n = S.sp[S.dran].name; t = !netz.da ? `${n} ist weg, warte …` : voll ? `${n} zieht die Darts` : `${n} wirft Dart ${Math.min(3, S.wurf.length + 1)}`; k = netz.da ? 'fremd' : 'achtung';
    $('diag').textContent = !netz.da ? 'Der Spielstand bleibt gespeichert' : netz.laeuft ? 'Live verbunden' : !netz.partner.lage ? 'Verbunden' : netz.versuche > 1 || !window.RTCPeerConnection ? 'Verbunden. Livebild kommt nicht durch, ich zeige Fotos' : 'Verbunden, Livebild kommt …';
  }
  else if (!ab) { t = voll ? 'Fertig, tipp auf Next' : S ? `Dart ${S.wurf.length + 1} eintragen` : ''; k = voll ? 'ziehen' : 'gut'; }
  else if (verrutscht) { t = 'Kamera neu eingestellt. Darts ziehen, dann „Next“'; k = 'achtung'; }
  else if (kStatus === 'weg') { t = 'Board nicht im Bild'; k = 'achtung'; }
  else if (voll || kStatus === 'ziehen' || kStatus === 'voll') { t = 'Darts ziehen'; k = 'ziehen'; }
  else if (kStatus === 'verdeckt') { t = 'Board verdeckt'; k = 'achtung'; }
  else if (kStatus === 'bewegung' && ab.unruhe > 14) { t = 'Bild wackelt, Handy fest hinstellen'; k = 'achtung'; }
  else if (kStatus === 'bereit' || (kStatus === 'bewegung' && ab.ref)) { t = wirf; k = 'gut'; }
  else { t = '…'; }
  if (e.textContent !== t) e.textContent = t; e.className = k;
}

/* ---------- Spiel ---------- */
let beginnt = 0, S = null, verlauf = [], bilder = [], fehlerbilder = [];
const namen = () => art === 'lokal' ? einst.namen : art === 'online' && netz ? (netz.rolle ? [netz.partner && netz.partner.name || '', einst.ich] : [einst.ich, netz.partner && netz.partner.name || '']) : [einst.ich];
function neuesSpiel() {
  kStatus = ''; const m = netz && S ? S : einst;   // Revanche online: gleiches Spiel, egal wer tippt
  S = { sp: namen().map((n, i) => ({ name: n.trim() || 'Player ' + (i + 1), rest: m.modus, summe: 0, darts: 0, ...(netz ? { wer: i } : {}) })), dran: netz ? beginnt : 0, wurf: [], bust: false, modus: m.modus, doppel: m.doppel, start: beginnt };
  verlauf = []; bilder = []; zeichne();
  sag([S.modus ? 'los' : 'training']);
}
// Großer Name, wenn der Nächste dran ist
let bUhr = 0;
function banner() {
  if (S.sp.length < 2) return; const b = $('banner'); b.textContent = netz ? meinZug() ? 'Du bist dran' : S.sp[S.dran].name : S.sp[S.dran].name; b.hidden = true; void b.offsetWidth; b.hidden = false; clearTimeout(bUhr); bUhr = setTimeout(() => b.hidden = true, 1700);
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
  if (!S || !darf() || !$('sieg').hidden || (verrutscht && !w.hand) || S.wurf.length >= 3 || S.bust) return;
  schnapp(); S.wurf.push(w); bilder[S.wurf.length - 1] = b || null;
  const r = rechne(); S.bust = r.bust; zeichne();
  // Steckt gar kein Dart (alle daneben), gibt es nichts zu ziehen: von selbst weiter
  if (S.wurf.length === 3 && !r.aus && ab && !ab.darts) { const n = verlauf.length; setTimeout(() => { if (S && verlauf.length === n && S.wurf.length === 3 && $('korrektur').hidden) naechster(); }, 2500); }
  if (r.aus) return gewonnen();
  if (!einst.ansage || !stimme) ton(r.bust ? 'bust' : w.mal === 3 || w.punkte >= 25 ? 'gut' : w.punkte ? 'treffer' : 'null');
  else if (S.wurf.length < 3 && !r.bust) ton(w.punkte ? 'treffer' : 'null');
  ansage(r);
}
function naechster() {
  if (!darf()) return;
  schnapp(); const p = S.sp[S.dran], r = rechne();
  p.rest = r.rest; p.summe += r.bust ? 0 : r.punkte; p.darts += Math.max(r.n, 3); S.dran = (S.dran + 1) % S.sp.length; S.wurf = []; S.bust = false; bilder = []; zeichne();
  ansageDran(r.bust); banner();
}
function gewonnen() {
  const p = S.sp[S.dran], r = rechne(), d = p.darts + r.n;
  $('sGewinner').textContent = p.name + ' wins!'; $('sInfo').textContent = `${d} Darts · Schnitt ${((p.summe + r.punkte) / d * 3).toFixed(1).replace('.', ',')}`;
  if (einst.ansage && stimme) sag([S.modus && r.punkte >= 100 ? eins('siegHoch1', 'siegHoch2') : eins('sieg1', 'sieg2')]); else ton('sieg');
  zeige('sieg');
}
function zeichne() {
  teile(); const p = S.sp[S.dran], r = rechne(), zu = !darf();
  $('name').textContent = S.bust ? p.name + ' · Bust' : p.name; $('sWeiter').textContent = S.sp.length > 1 ? 'Next Player' : 'Next'; 
  $('rest').textContent = S.modus ? r.rest : r.punkte; $('rest').className = S.bust ? 'bust' : '';
  const z = $('wuerfe'); z.innerHTML = '';
  for (let i = 0; i < 3; i++) {
    const w = S.wurf[i], b = document.createElement('button'); b.className = 'wurf' + (w ? w.unsicher ? ' unsicher' : '' : ' frei');
    if (w) { b.innerHTML = `${sicher(kurz(w.name))}<small>${w.unsicher ? 'stimmt das?' : w.punkte}</small>`; b.disabled = zu; b.setAttribute('aria-label', w.name + ' ändern'); b.onclick = () => korrigiere(i); }
    else { b.textContent = '＋'; b.setAttribute('aria-label', 'Dart von Hand eintragen'); b.disabled = zu || i > S.wurf.length || S.bust; b.onclick = () => korrigiere(i); }
    z.append(b);
  }
  $('tafel').innerHTML = S.sp.length < 2 && S.modus ? '' : S.sp.map((q, i) => `<div class="${i === S.dran ? 'dran' : ''}"><span>${sicher(q.name)}</span><span>${S.modus ? (i === S.dran ? r.rest : q.rest) : q.darts ? 'Ø ' + (q.summe / q.darts * 3).toFixed(1).replace('.', ',') : '–'}</span></div>`).join('');
  $('sDaneben').disabled = $('sWeiter').disabled = zu; $('sZurueck').disabled = !darfZurueck();
  $('brett').innerHTML = brett(S.wurf); zeigeStatus(); ordne();
}
$('sDaneben').onclick = () => wurf({ name: 'Daneben', feld: 0, mal: 0, punkte: 0 });
const darfZurueck = () => verlauf.length > 0 && (!netz || JSON.parse(verlauf[verlauf.length - 1]).sp[JSON.parse(verlauf[verlauf.length - 1]).dran].wer === netz.rolle);
$('sZurueck').onclick = () => { if (!darfZurueck()) return; const n = S.sp.map(q => q.name), d = S.sp.length; S = JSON.parse(verlauf.pop()); if (S.sp.length === d) S.sp.forEach((q, i) => q.name = n[i]); bilder = []; still(); zeichne(); };
$('sWeiter').onclick = () => {
  if (!darf()) return;
  if (S.wurf.length) naechster();
  // Stecken noch Darts, auf das leere Board warten. Nochmal tippen heißt: Board ist leer.
  if (ab) { if (ab.darts && !ab.zieht && !verrutscht) ab.zieht = true; else ab.neuStart(); }
  verrutscht = false; kStatus = ab && ab.zieht ? 'ziehen' : ''; zeigeStatus();
};
$('sEnde').onclick = e => { if (e && S && $('sieg').hidden && (netz || verlauf.length) && !confirm(netz ? 'Party für beide beenden?' : 'Spiel beenden?')) return; still(); partyEnde(true); ab = null; sLauf++; S = null; kameraAus(); startseite(); };
// Danach läuft die Erkennung, oder man trägt ohne Kamera von Hand ein
function spielen(wie) {
  verrutscht = false; zeige('spiel');
  if (wie === 'ohne') { sLauf++; ab = null; lage = null; kameraAus(); } else erkennungAn();
  zeichne();
}
$('sKamera').onclick = async () => { sLauf++; const w = await einrichten(); if (w) spielen(w); else if (lage && ab) spielen(true); else spielen('ohne'); };
$('nochmal').onclick = () => { if (netz) { beginnt = 1 - S.start; neuesSpiel(); zeige('spiel'); zeichne(); banner(); return; } if (art === 'lokal') { einst.namen.push(einst.namen.shift()); merken(); } neuesSpiel(); zeige('spiel'); if (ab && ab.darts) ab.zieht = true; };
$('sSieg0').onclick = () => $('sEnde').onclick();
$('klein').onclick = $('tausch').onclick = () => { einst.echtGross = !einst.echtGross; merken(); ordne(); };
$('los').onclick = async () => { tonAn(); const w = await einrichten(); if (w) { neuesSpiel(); spielen(w); } else { kameraAus(); aufbau(); } };

/* ---------- Umbenennen ---------- */
// Normales Textfeld mit der Handy-Tastatur. Das <label> gibt jeden Tipp auf die Zeile ans Feld weiter.
// Nie außerhalb eines Tipps fokussieren: auf dem iPhone ist das Feld dann markiert, die Tastatur bleibt aber zu.
function namensfeld(i, ich) {          // ich: der eigene Name (Solo, Online), sonst Spieler i der lokalen Party
  const l = document.createElement('label'), e = document.createElement('input'); l.className = 'feld'; l.innerHTML = ich ? '' : `<b>${i + 1}</b>`; l.append(e);
  e.type = 'text'; e.value = ich ? einst.ich : einst.namen[i]; e.placeholder = ich ? 'Dein Name' : 'Player ' + (i + 1); e.maxLength = 14; e.autocomplete = 'off'; e.spellcheck = false; e.setAttribute('autocapitalize', 'words'); e.setAttribute('enterkeyhint', 'done'); e.setAttribute('aria-label', 'Name Player ' + (i + 1));
  e.oninput = () => { if (ich) einst.ich = e.value; else einst.namen[i] = e.value; merken(); tast.e++; if (S) S.sp[i].name = e.value.trim() || 'Player ' + (i + 1); };
  e.onkeydown = k => { if (k.key === 'Enter') e.blur(); };
  e.onfocus = () => tast.f++; e.onblur = () => tast.b++;
  return l;
}
// Zählt mit, was beim Tippen auf ein Feld passiert. Bleibt die Tastatur zu, steht der Grund als Code auf der Seite.
const tast = { t: 0, c: 0, f: 0, b: 0, e: 0, kick: 0 };
document.addEventListener('touchend', ev => {
  const l = ev.target.closest && ev.target.closest('.feld'); if (!l) return;
  const e = l.querySelector('input'), v = window.visualViewport, zu = () => !v || v.height > innerHeight * .85; tast.t++;
  // Feld ist schon markiert, aber die Tastatur ist zu: einmal neu fokussieren
  if (e === document.activeElement && zu() && Date.now() - tast.kick > 1500) { tast.kick = Date.now(); e.blur(); e.focus(); }
  const n = tast.e;
  setTimeout(() => { for (const q of document.querySelectorAll('.tastInfo')) { q.hidden = !zu() || tast.e > n; q.textContent = `Tastatur geht nicht auf? Schick mir ein Foto von diesem Code: V8 T${tast.t} C${tast.c} F${tast.f} B${tast.b} A${document.activeElement === e ? 1 : 0} H${Math.round(v ? v.height : 0)}/${innerHeight} ${navigator.standalone ? 'App' : 'Web'} ${(navigator.userAgent.match(/Version\/[\d.]+/) || ['?'])[0]}`; } }, 1500);
}, true);
document.addEventListener('click', ev => { if (ev.target.closest && ev.target.closest('.feld')) tast.c++; }, true);
function umbenennen() {
  const box = $('nListe'); box.innerHTML = '';
  S.sp.forEach((q, i) => { if (netz && i !== netz.rolle) return; const z = document.createElement('div'); z.className = 'sp'; z.append(namensfeld(i, art !== 'lokal')); box.append(z); });
  $('spiel').hidden = true; $('namen').hidden = false; fest(false); ordne();
}
$('name').onclick = $('tafel').onclick = umbenennen;
$('nFertig').onclick = () => { document.activeElement.blur(); $('namen').hidden = true; $('spiel').hidden = false; fest(true); if (netz) { namenHolen(); netz.lebenszeichen(true); } zeichne(); };

/* ---------- Korrektur ---------- */
let kIdx = 0, kNeu = false, kWeiter = false;   // kWeiter: Darts wurden gezogen, während man noch ausbessert
function kSchluss() { $('korrektur').hidden = true; if (kWeiter && S && $('sieg').hidden && S.wurf.length) naechster(); kWeiter = false; }
const kurz = n => n === 'Daneben' ? '0' : n === 'Bullseye' ? '50' : n === 'Bull' ? '25' : n;
// Was es wohl wirklich war: die Felder rund um die erkannte Stelle, das nächste zuerst
function nachbarn(w) {
  if (!w || w.x === undefined) return [];
  const L = new Map([[w.name, null]]);
  for (let r = 1; r < 45 && L.size < 6; r += 1.5) for (let a = 0; a < 360; a += 15) { const p = E.polar(r, a), x = w.x + p[0], y = w.y + p[1], q = E.werte(x, y); if (!L.has(q.name) && L.size < 6) L.set(q.name, { name: q.name, feld: q.feld, mal: q.mal, punkte: q.punkte, x, y }); }
  return [...L.values()].filter(Boolean);
}
function korrigiere(i) {
  if (!darf()) return;
  if ($('korrektur').hidden) kWeiter = false;
  kIdx = i; const w = S.wurf[i]; kNeu = !w; kMal = w && w.mal && w.feld !== 25 ? w.mal : 1;
  const dr = $('kDarts'); dr.innerHTML = '';
  for (let d = 0; d < 3; d++) { const q = S.wurf[d], x = document.createElement('button'); x.innerHTML = `<small>Dart ${d + 1}</small>${q ? sicher(kurz(q.name)) : '＋'}`; x.setAttribute('aria-pressed', d === i); x.disabled = d > S.wurf.length || (d === S.wurf.length && S.bust); x.onclick = () => korrigiere(d); dr.append(x); }
  const box = $('kWahl'); box.innerHTML = '';
  for (const n of nachbarn(w)) { const b = document.createElement('button'); b.textContent = kurz(n.name); b.onclick = () => setze(n); box.append(b); }
  $('kVor').hidden = !box.children.length; $('kWeg').disabled = !w;
  feld(); $('korrektur').hidden = false;
}
let kMal = 1;
const MAL = { 1: ['', 'Single'], 2: ['D', 'Double'], 3: ['T', 'Triple'] };
// Zahlenfeld: erst Single/Double/Triple, dann die Zahl. Ein Tipp auf die Zahl ist fertig.
function feld() {
  const m = $('kMal'), z = $('kZahlen'), akt = S.wurf[kIdx]; m.innerHTML = z.innerHTML = '';
  for (const k of [1, 2, 3]) { const b = document.createElement('button'); b.textContent = MAL[k][1]; b.setAttribute('aria-pressed', k === kMal); b.onclick = () => { kMal = k; feld(); }; m.append(b); }
  for (let f = 1; f <= 20; f++) {
    const b = document.createElement('button'), n = MAL[kMal][0] + f; b.textContent = n; if (akt && akt.name === n) b.className = 'akt';
    b.onclick = () => { const [x, y] = E.polar({ 1: 135, 2: 166, 3: 103 }[kMal], E.FELDER.indexOf(f) * 18); setze({ name: n, feld: f, mal: kMal, punkte: f * kMal, x, y }); };
    z.append(b);
  }
}
$('k25').onclick = () => setze({ name: 'Bull', feld: 25, mal: 1, punkte: 25, x: 0, y: 11 });
$('k50').onclick = () => setze({ name: 'Bullseye', feld: 25, mal: 2, punkte: 50, x: 0, y: 0 });
function setze(neu) {
  const alt = S.wurf[kIdx], b = bilder[kIdx];
  if (kNeu || !alt) { 
    // Die Kamera hat diesen Dart verpasst: Bild dazu merken
    if (neu && kNeu && ab && ab.ref && aus) { const b = bild(aus, aus.gw, aus.gh); if (b && b.width === ab.ref.width && b.height === ab.ref.height) merkeFehler({ alt: ab.ref, neu: b }, null, neu); }
    if (neu) wurf({ ...neu, hand: true });
    // Ohne Kamera bleibt das Feld offen, bis alle drei Darts eingetragen sind
    if (!ab && $('sieg').hidden && S.wurf.length < 3 && !S.bust) return korrigiere(S.wurf.length);
    return kSchluss();
  }
  schnapp();
  if (b && !alt.hand) merkeFehler(b, alt, neu);
  if (neu) S.wurf[kIdx] = { ...neu, hand: true }; else { S.wurf.splice(kIdx, 1); bilder.splice(kIdx, 1); }
  const r = rechne(); S.bust = r.bust; zeichne(); still();
  if (r.aus) gewonnen(); else if (r.bust || S.wurf.length === 3) ansage(r);
  kSchluss();
}
// Tipp auf die Scheibe im Spiel: letzten Dart ausbessern
$('gross').onclick = () => !darf() ? $('klein').onclick() : korrigiere(ab ? Math.max(0, S.wurf.length - 1) : Math.min(2, S.wurf.length));
$('kDaneben').onclick = () => setze({ name: 'Daneben', feld: 0, mal: 0, punkte: 0 });
$('kWeg').onclick = () => setze(null);
$('kZu').onclick = kSchluss;
// Falsch erkannte Würfe (vorher/nachher) zum Verbessern der Erkennung; bleiben auf dem Handy, bis man sie teilt
function merkeFehler(b, alt, neu) {
  const c = document.createElement('canvas'), w = b.alt.width, h = b.alt.height; c.width = w * 2; c.height = h;
  const g = c.getContext('2d'), n = [alt, neu].map(d => d ? `${d.name}${d.x !== undefined ? ` ${d.x.toFixed(0)},${d.y.toFixed(0)}` : ''}` : 'kein Dart').join(' statt ');
  [b.alt, b.neu].forEach((q, i) => g.putImageData(new ImageData(q.data, w, h), i * w, 0));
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
function ring(a, b, s, fuell, k = '') { const P = [[b, s * 18 - 9], [b, s * 18 + 9], [a, s * 18 + 9], [a, s * 18 - 9]].map(p => E.polar(...p).map(v => v.toFixed(1)).join(' ')); return `<path d="M${P[0]}A${b} ${b} 0 0 1 ${P[1]}L${P[2]}A${a} ${a} 0 0 0 ${P[3]}Z" fill="${fuell}"${k}/>`; }
const RINGE = [6.35, 15.9, 99, 107, 162, 170];
const grund = (() => {
  const [b1, b2, t0, t1, d0, d1] = RINGE;
  let t = '<circle r="222" fill="#14171c"/>';
  E.FELDER.forEach((f, s) => { const d = s % 2 === 0, [x, y] = E.polar((d1 + 222) / 2 - 2, s * 18), bunt = d ? '#d23a3c' : '#1f9159'; t += ring(b2, d1, s, d ? '#20242a' : '#d9cba6') + ring(t0, t1, s, bunt) + ring(d0, d1, s, bunt) + `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" fill="#c9ced6" font-size="25" font-weight="700" text-anchor="middle" dominant-baseline="central">${f}</text>`; });
  return t + `<circle r="${b2}" fill="#1f9159"/><circle r="${b1}" fill="#d23a3c"/>`;
})();
function leuchte(w, k) {                    // das getroffene Feld hervorheben
  if (!w.feld) return '';
  const g = RINGE, r = Math.hypot(w.x || 0, w.y || 0);
  if (w.feld === 25) return `<circle r="${w.mal === 2 ? g[0] : g[1]}" fill="#ffc53d"${k}/>`;
  const s = E.FELDER.indexOf(w.feld), [a, b] = w.mal === 3 ? [g[2], g[3]] : w.mal === 2 ? [g[4], g[5]] : r > 103 ? [g[3], g[4]] : [g[1], g[2]];
  return ring(a, b, s, '#ffc53d', k);
}
function brett(W) {
  const da = W.filter(Boolean), l = da[da.length - 1];
  return `<svg viewBox="-224 -224 448 448" role="img" aria-label="${l ? 'Zuletzt ' + sicher(l.name) : 'Dartboard'}">${grund}` +
    da.map(w => leuchte(w, w === l ? ' class="neu"' : ' opacity=".5"')).join('') +
    da.map(w => { if (w.x === undefined) return ''; const r = Math.hypot(w.x, w.y) || 1, f = Math.min(216, r) / r; return `<circle cx="${(w.x * f).toFixed(1)}" cy="${(w.y * f).toFixed(1)}" r="${w === l ? 8 : 6}" fill="#fff" stroke="#000" stroke-width="2.5"/>`; }).join('') +
    (l ? `<text x="-222" y="-180" fill="#ffc53d" font-size="54" font-weight="900" letter-spacing="-2">${sicher(kurz(l.name))}</text>` : '') + '</svg>';
}

/* ---------- Ton ---------- */
let ac = null;
function tonAn() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* ohne Ton */ } ladeStimme(); }
function ton(a) {
  if (!ac) return; ac.resume();
  const N = { treffer: [[660, 0, .09]], gut: [[660, 0, .08], [990, .09, .14]], null: [[220, 0, .15]], bust: [[300, 0, .15], [200, .16, .3]], sieg: [[523, 0, .12], [659, .13, .12], [784, .26, .12], [1047, .39, .4]] }[a];
  for (const [f, t, d] of N) { const o = ac.createOscillator(), g = ac.createGain(), z = ac.currentTime + t; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(.0001, z); g.gain.exponentialRampToValueAtTime(.5, z + .01); g.gain.exponentialRampToValueAtTime(.0001, z + d); o.connect(g).connect(ac.destination); o.start(z); o.stop(z + d + .02); }
}

/* ---------- Ansager (ElevenLabs-Aufnahmen, stimme.bin = viele kleine MP3) ---------- */
let stimme = null, laedt = null, reihe = Promise.resolve(), sNr = 0, quelle = null, letzte = '';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* alt */ }
function ladeStimme() {
  return laedt = laedt || Promise.all([fetch('stimme.json').then(r => r.json()), fetch('stimme.bin').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })]).then(([plan, bin]) => stimme = { plan, bin }).catch(() => { laedt = null; });
}
const eins = (...a) => { const b = a.filter(x => x !== letzte); return letzte = b[Math.floor(Math.random() * b.length)]; };
function still() { sNr++; reihe = Promise.resolve(); if (quelle) { try { quelle.stop(); } catch (e) { /* schon aus */ } quelle = null; } }
// Spielt Ansagen hintereinander. Neue Ansagen unterbrechen alte, außer mit danach=true.
function sag(liste, danach) {
  if (!einst.ansage || !ac) return;
  if (!danach) still();
  const nr = sNr;
  reihe = reihe.then(async () => {
    await ladeStimme(); if (!stimme) return;
    for (const k of liste) {
      const p = stimme.plan[k]; if (!p || nr !== sNr) continue;
      const a = await new Promise((ok, f) => ac.decodeAudioData(stimme.bin.slice(p[0], p[0] + p[1]), ok, f)); if (nr !== sNr) return;
      gesagt.push(k); if (gesagt.length > 30) gesagt.shift();
      await new Promise(ok => { const q = quelle = ac.createBufferSource(); q.buffer = a; q.connect(ac.destination); q.onended = ok; q.start(); setTimeout(ok, a.duration * 1000 + 400); });
    }
  }).catch(() => {});
}
const gesagt = [];
const machbar = n => n > 1 && n <= 170 && ![159, 162, 163, 165, 166, 168, 169].includes(n);
function ansage(r) {
  const W = S.wurf, w = W[W.length - 1], n = W.length;
  if (r.bust) return sag(['bust']);
  if (n === 3) {
    const p = r.punkte;
    if (!p) return sag(['null']);
    if (p < 100) return sag(['n' + p]);
    if (p === 180) return sag([eins('e180a1', 'e180a2', 'e180b1', 'e180b2'), eins('praechtig1', 'praechtig2', 'score1', 'score2', 'sensation1', 'sensation2')]);
    return sag(['e' + p, ...(p >= 140 ? [eins('praechtig1', 'score2', 'sensation1', 'schoen', 'brillant')] : [])]);
  }
  const start = S.sp[S.dran].rest;
  if (S.modus && n === 2 && start > 60 && (r.rest === 50 || (r.rest <= 40 && r.rest % 2 === 0))) return sag(['einDart']);
  if (w.name === 'T20') return sag([n === 2 && W[0].name === 'T20' ? eins('gross1', 'gross2', 'zweiT20') : eins('t201', 't202')]);
  if (w.name === 'Bullseye') return sag([eins('bull1', 'bull2')]);
  if (['T19', 'T18', 'T17'].includes(w.name)) sag([w.name.toLowerCase()]);
}
function ansageDran(bust) {
  const p = S.sp[S.dran];
  if (S.modus && machbar(p.rest)) sag(['brauchst', 'n' + p.rest], true);
  else if (bust && S.sp.length > 1) sag(['wechsel'], true);
}

/* ---------- Online-Party (Verbindung: netz.js) ---------- */
// Der Spielstand S ist auf beiden Handys gleich. Ändern darf ihn nur, wer dran ist; jede Änderung geht als Ganzes an den anderen.
const PKEY = 'darts.party', fern = $('fern');
let netz = null, bereit = false, foto = '', fotoZeit = 0, zuletztS = '';
const meinZug = () => !!S && S.sp[S.dran].wer === netz.rolle;
const darf = () => !netz || meinZug();
function gemerkt() { try { const p = JSON.parse(localStorage.getItem(PKEY)); return p && Date.now() - p.zeit < 6 * 3600e3 ? p : null; } catch (e) { return null; } }
function merkeParty() { if (netz) try { localStorage.setItem(PKEY, JSON.stringify({ code: netz.code, rolle: netz.rolle, partnerGeraet: netz.partnerGeraet, stand: netz.stand, zeit: Date.now() })); } catch (e) { /* privat */ } }
function onlineSeite(code) {
  const n = $('oName'); n.innerHTML = ''; n.append(namensfeld(0, true)); $('oCode').value = code ? Netz.zeigCode(code) : ''; $('oFehler').hidden = true;
  $('oNeu').hidden = !!code; $('oTitel').textContent = code ? 'Einladung' : 'Online Party'; zeige('online');
}
$('oZurueck').onclick = () => startseite();
$('oErstellen').onclick = () => { einst.geraet = einst.geraet || Netz.zufall(12); merken(); party({ code: Netz.neuerCode(), rolle: 0 }); };
$('oBeitreten').onclick = () => {
  const c = Netz.liesCode($('oCode').value), g = gemerkt(); if (!c) { $('oFehler').hidden = false; return; }
  party(g && g.code === c ? g : { code: c, rolle: 1 });
};
$('oCode').oninput = () => $('oFehler').hidden = true;
$('oEinfuegen').onclick = async () => { try { const t = await navigator.clipboard.readText(), c = Netz.liesCode(t); if (c) $('oCode').value = Netz.zeigCode(c); $('oFehler').hidden = !!c; } catch (e) { $('oFehler').hidden = false; } };
$('fortsetzen').onclick = () => { const g = gemerkt(); if (g) party(g); else startseite(); };
function party(o) {
  if (!window.crypto || !crypto.subtle) return alert('Dieser Browser kann keine verschlüsselte Verbindung aufbauen.');
  tonAn(); partyEnde(true); art = 'online'; einst.geraet = einst.geraet || Netz.zufall(12); merken(); bereit = false; foto = ''; S = null; verlauf = []; beginnt = 0;
  netz = new Netz.Party({
    ...o, geraet: einst.geraet,
    ich: () => ({ name: einst.ich.trim(), bereit: !!bereit, modus: einst.modus, doppel: einst.doppel, lage: bereit === true && strom && lage ? { H: lage.H.map(v => +v.toPrecision(7)), W: lage.W, Hh: lage.Hh } : null }),
    an: { aendern: partyNeu, stand: standDa, foto: d => { foto = d; $('fernFoto').src = 'data:image/jpeg;base64,' + d; ordne(); }, video: s => { fern.srcObject = s; fern.play().catch(() => {}); ordne(); }, ende: w => { const n = anderer(); partyEnde(false); still(); ab = null; sLauf++; eLauf++; S = null; kameraAus(); startseite(); $('meldung').textContent = w === 'voll' ? 'In dieser Party sind schon zwei Spieler' : n + ' hat die Party beendet'; $('meldung').hidden = false; } }
  });
  if (netz.stand.d) uebernimm(netz.stand.d);
  merkeParty(); lobby();
}
const anderer = () => netz && netz.partner && netz.partner.name || (netz && netz.rolle ? 'Player 1' : 'Player 2');
function partyEnde(sagen) { if (!netz) return; const n = netz; netz = null; n.ende(sagen); fern.srcObject = null; fern.hidden = true; foto = ''; bereit = false; zuletztS = ''; try { localStorage.removeItem(PKEY); } catch (e) { /* egal */ } }
function lobby() {
  const P = netz.partner, da = netz.da, gast = netz.rolle === 1, ja = bereit, er = da && P.bereit;
  $('lCode').textContent = Netz.zeigCode(netz.code); $('lEinladen').hidden = $('lHinweis').hidden = da;
  const z = (n, t, k) => `<div class="mit"><i class="${k}"></i><b>${sicher(n)}</b><span>${t}</span></div>`;
  $('lLeute').innerHTML = z(einst.ich.trim() || 'Du', ja ? 'Bereit' : 'Kamera fehlt noch', ja ? 'an' : 'halb') + z(P ? anderer() : gast ? 'Gastgeber' : 'Dein Gegner', !P ? 'Noch nicht da' : !da ? 'Verbindung weg, suche …' : P.bereit ? 'Bereit' : 'Kamera fehlt noch', er ? 'an' : da ? 'halb' : '');
  const v = netz.vermittler; $('lNetz').textContent = da && P.v !== Netz.VERSION ? 'Ihr habt verschiedene Versionen. Schließt die App beide ganz und öffnet sie neu.' : da ? netz.direkt ? 'Direkt verbunden, Livebild möglich' : 'Verbunden, Livebild wird aufgebaut …' : v ? `Warte auf den anderen … (Vermittler ${v} von ${Netz.BROKER.length})` : navigator.onLine === false ? 'Du bist offline' : 'Verbinde …';
  $('lSpiel').hidden = gast || !!S; if (!gast && !S) spielwahl($('lModus'), $('lAusgang'), () => { netz.lebenszeichen(true); lobby(); });
  $('lInfo').hidden = !(gast && da && !S); if (gast && P) $('lInfo').textContent = P.modus ? `${P.modus} · ${P.doppel ? 'Double Out' : 'Single Out'}` : 'Training';
  $('lKamera').disabled = !!ja; $('lKamera').textContent = ja ? `Warte auf ${P ? anderer() : 'deinen Gegner'} …` : 'Weiter zur Kamera';
  if ($('lobby').hidden) zeige('lobby');
}
$('lZurueck').onclick = () => { if ((netz.partner || S) && !confirm('Party für beide beenden?')) return; partyEnde(true); S = null; kameraAus(); startseite(); };
$('lEinladen').onclick = async () => {
  const url = location.href.split(/[#?]/)[0] + '#party=' + netz.code, t = 'Komm in meine Darts Party: ';
  try { if (navigator.share) return await navigator.share({ text: t + url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); $('lEinladen').textContent = 'Link kopiert ✓'; setTimeout(() => $('lEinladen').textContent = 'Einladung schicken', 1800); } catch (e) { alert(url); }
};
$('lKamera').onclick = async () => { tonAn(); const w = await einrichten(); if (!netz) return; if (!w) { kameraAus(); return lobby(); } bereit = w; if (w === 'ohne') { kameraAus(); lage = null; } netz.lebenszeichen(true); lobby(); beginne(); };
function beginne() {
  if (!netz || !bereit || $('lobby').hidden) return;
  if (!S) { if (netz.rolle || !netz.da || !netz.partner.bereit) return; neuesSpiel(); banner(); }
  spielen(bereit); if (rechne().aus) gewonnen();
}
function namenHolen() { if (!S || !netz) return; const P = netz.partner; S.sp.forEach((q, i) => { const n = i === netz.rolle ? einst.ich.trim() : P ? P.name : q.name; q.name = n || 'Player ' + (i + 1); }); }
function partyNeu() {                          // Partner oder Verbindung hat sich geändert
  if (!netz) return; merkeParty();
  if (!$('lobby').hidden) { lobby(); beginne(); }
  if (S && !$('spiel').hidden) { const n = S.sp.map(q => q.name).join(); namenHolen(); if (n !== S.sp.map(q => q.name).join()) zeichne(); else { zeigeStatus(); ordne(); } fotoSchicken(); }
}
// Namen gehören nicht zum geteilten Stand: jeder meldet seinen eigenen
const ohneNamen = () => JSON.stringify(S, (k, v) => k === 'name' && typeof v === 'string' && !v.match(/^(Daneben|Bull|Bullseye|[DT]?\d+)$/) ? undefined : v);
function teile() { if (!netz || !S) return; const t = ohneNamen(); if (t === zuletztS) return; zuletztS = t; netz.setze({ S, V: verlauf.slice(-5) }); merkeParty(); fotoSchicken(true); }
function uebernimm(d) { S = d.S; verlauf = d.V || []; bilder = []; namenHolen(); zuletztS = ohneNamen(); }
function standDa(d) {                          // der andere hat etwas eingetragen
  const alt = S, war = alt && meinZug(); uebernimm(d); merkeParty();
  if (!meinZug()) { $('korrektur').hidden = true; kWeiter = false; }
  // Stecken vom Üben noch Darts im eigenen Board, erst ziehen lassen
  else if (!war && ab && ab.darts && !ab.zieht) { ab.zieht = true; kStatus = 'ziehen'; }
  if (!$('lobby').hidden) { beginne(); if (!alt) sag([S.modus ? 'los' : 'training']); if (!alt && !$('spiel').hidden) banner(); return; }
  const r = rechne(), neuSpiel = alt && !verlauf.length && !S.wurf.length && !$('sieg').hidden;
  if (neuSpiel) { zeige('spiel'); sag([S.modus ? 'los' : 'training']); banner(); }
  if ($('spiel').hidden) return;
  zeichne(); if (r.aus) return gewonnen();
  if (!alt || neuSpiel) return;
  if (alt.dran !== S.dran) { ansageDran(alt.bust); banner(); }
  else if (S.wurf.length > alt.wurf.length) ansage(r);
}
// Ersatz fürs Livebild: der andere meldet, dass kein Video ankommt, dann gibt es nach jedem Wurf ein Foto vom Board
const fc = document.createElement('canvas');
function fotoSchicken(wurf) {
  if (!netz || !netz.da || !netz.partner.foto || netz.partner.v !== Netz.VERSION || bereit !== true || !lage || !video.videoWidth || $('spiel').hidden || !meinZug()) return;
  const n = Date.now(); if (n - fotoZeit < (wurf ? 1200 : 7000)) return; fotoZeit = n;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let w = 0; w < 360; w += 15) { const p = E.wende(lage.H, ...E.polar(232, w)); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const s = 400 / Math.max(x1 - x0, y1 - y0); fc.width = (x1 - x0) * s; fc.height = (y1 - y0) * s; fc.getContext('2d').drawImage(video, x0, y0, x1 - x0, y1 - y0, 0, 0, fc.width, fc.height);
  netz.sende({ t: 'foto', d: fc.toDataURL('image/jpeg', .55).split(',')[1] });
}

startseite();
{ const c = Netz.liesCode(location.hash.startsWith('#party=') ? location.hash : ''); if (c) { history.replaceState(null, '', location.pathname + location.search); onlineSeite(c); } }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
