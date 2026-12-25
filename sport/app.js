import { UEBUNGEN, BEREICHE, ORTE, ALLE, ruheVor, aktiv, ringAb, WOCHENZIEL, plan } from './uebungen.js';

const $ = id => document.getElementById(id), NAME = { g: 'Gabi', f: 'Franz' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tag = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const vor = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const montag = d => { d = new Date(d); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const zahl = (n, k = 0) => n.toLocaleString('de-AT', { maximumFractionDigits: k });

// ================= Daten (nur auf dem Gerät, auf Wunsch zusätzlich im eigenen privaten Speicher) =================
// t: { id: Training }, z: { Tag: { n, at } }, norm: { v, at }. Jeder Eintrag hat eine Zeit, der neuere gewinnt.
const leer = () => ({ t: {}, z: {} });
const lies = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch { return d; } };
let daten = lies('sport-data', { g: leer(), f: leer() }), cfg = lies('sport-cfg', { wer: 'g', ton: true });
const sichern = () => { try { localStorage.setItem('sport-data', JSON.stringify(daten)); localStorage.setItem('sport-cfg', JSON.stringify(cfg)); } catch { toast('Speichern nicht möglich'); } };
const geaendert = () => { cfg.offen = true; sichern(); render(); syncBald(); };
const D = () => daten[cfg.wer];
const trainings = w => Object.values(daten[w].t).filter(t => !t.weg).sort((a, b) => a.at - b.at);

function mische(a, b) {
  const neuer = (x, y) => !x ? y : !y ? x : (y.at2 || y.at) > (x.at2 || x.at) ? y : x, raus = {};
  for (const w of ['g', 'f']) {
    const A = a?.[w] || leer(), B = b?.[w] || leer(), r = raus[w] = leer();
    for (const f of ['t', 'z']) for (const k of new Set([...Object.keys(A[f] || {}), ...Object.keys(B[f] || {})])) r[f][k] = neuer(A[f]?.[k], B[f]?.[k]);
    for (const f of ['norm']) { const x = neuer(A[f], B[f]); if (x) r[f] = x; }
  }
  return raus;
}

// ================= Übertragung über ein privates GitHub-Repo =================
let laeuft = false, syncFehler = '', timer = null;
const b64e = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))), b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));
const verbunden = () => !!(cfg.repo && cfg.token), syncBald = () => { clearTimeout(timer); timer = setTimeout(sync, 1500); };
const gh = (method, body) => fetch(`https://api.github.com/repos/${cfg.repo}/contents/sport.json`, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + cfg.token, Accept: 'application/vnd.github+json' }, body: body && JSON.stringify(body) });
const gleich = (a, b) => { const o = x => x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, o(x[k])])) : x; return JSON.stringify(o(a)) === JSON.stringify(o(b)); };
async function sync() {
  if (!verbunden() || laeuft) return; laeuft = true; syncFehler = '';
  try {
    let fertig = false;
    for (let i = 0; i < 4 && !fertig; i++) {
      const r = await gh('GET'); let fern = null, sha;
      if (r.ok) { const j = await r.json(); sha = j.sha; fern = JSON.parse(b64d(j.content)); }
      else if (r.status !== 404) throw Error(r.status === 401 ? 'Schlüssel ungültig' : 'Fehler ' + r.status);
      daten = cfg.zuschauer ? mische(fern, null) : mische(daten, fern); // Zuschauer zeigt genau den gemeinsamen Stand
      const stand = mische(daten, null);
      if (cfg.zuschauer || gleich(stand, mische(fern, null))) { fertig = true; break; }
      const p = await gh('PUT', { message: 'Stand', content: b64e(JSON.stringify(stand)), sha });
      if (p.ok) fertig = true; else if (p.status !== 409 && p.status !== 422) throw Error(p.status === 404 || p.status === 403 ? 'Schlüssel darf nicht schreiben' : 'Fehler ' + p.status);
    }
    if (!fertig) throw Error('Speicher gerade belegt');
    cfg.offen = false; cfg.syncAt = Date.now();
  } catch (e) { syncFehler = e instanceof TypeError ? 'Kein Internet' : e.message; }
  laeuft = false; sichern(); if (!T.an) render();
}
function einladung(text) {
  try {
    const j = JSON.parse(b64d(decodeURIComponent(text.trim().replace(/^.*#start=/, ''))));
    if (!/^[\w.-]+\/[\w.-]+$/.test(j.r) || !j.t) throw 0;
    if (cfg.zuschauer) cfg.fest = false;
    Object.assign(cfg, { repo: j.r, token: j.t, zuschauer: false, offen: true }); sichern(); sync(); return true;
  } catch { return false; }
}

// ================= Kleine Helfer =================
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2600); }
function blatt(html, tasten = {}) { $('blattIn').innerHTML = html; $('blatt').hidden = false; $('blatt').scrollTop = 0; for (const [id, f] of Object.entries(tasten)) $(id).onclick = f; }
const zu = () => { $('blatt').hidden = true; $('blattIn').innerHTML = ''; };
// Stimme: fertige Aufnahmen (stimme.mp3, Positionen in stimme.json). Fehlt etwas, bleibt es still.
const st = { ton: null, plan: null, buf: null, laedt: null, spielt: [] };
function ladeStimme() { // beim Tipp auf START aufrufen, sonst bleibt iOS stumm
  try { st.ton ||= new (window.AudioContext || window.webkitAudioContext)(); st.ton.resume?.(); } catch { return Promise.resolve(); }
  return st.laedt ||= (async () => {
    try { const [p, a] = await Promise.all([fetch('stimme.json').then(r => r.json()), fetch('stimme.mp3').then(r => r.arrayBuffer())]); st.buf = await st.ton.decodeAudioData(a); st.plan = p; } catch { st.laedt = null; }
  })();
}
function schweig() { st.spielt.forEach(q => { try { q.stop(); } catch {} }); st.spielt = []; }
function sag(...was) {
  if (!cfg.ton || !st.buf) return; schweig(); let t = st.ton.currentTime + .05;
  for (const w of was) { const x = st.plan[w]; if (!x) continue; const q = st.ton.createBufferSource(); q.buffer = st.buf; q.connect(st.ton.destination); q.start(t, x[0], x[1]); st.spielt.push(q); t += x[1] + .15; }
}
let wach = null; const wachhalten = async () => { try { wach = await navigator.wakeLock?.request('screen'); } catch {} };

// ================= Startseite, Zigaretten =================
let seite = 'start';
function render() {
  const w = cfg.wer; document.body.className = w;
  // Einmal beim ersten Öffnen fragen, danach gehört das Handy dieser Person. Nur wer zuschaut, wechselt zwischen beiden.
  $('erst').hidden = !!(cfg.fest || cfg.zuschauer); $('wahl').hidden = !cfg.zuschauer;
  document.querySelectorAll('[data-wer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.wer === w));
  document.querySelectorAll('[data-seite]').forEach(b => b.setAttribute('aria-pressed', b.dataset.seite === seite));
  $('start').hidden = seite !== 'start'; $('fort').hidden = seite !== 'fort';
  const n = D().z[tag()]?.n, norm = D().norm?.v;
  $('zText').textContent = '🚬 ' + (n ?? 0); $('zNorm').textContent = norm ? `von sonst ${norm}` : 'Zigaretten';
  $('zMinus').hidden = !n || cfg.zuschauer; $('zPlus').hidden = !!cfg.zuschauer;
  const ts = trainings(w), letztes = ts.at(-1), h = $('hinweis');
  const text = letztes?.tag === tag() ? '✓ Heute geschafft' : letztes?.tag === tag(vor(1)) ? '😴 Heute Ruhetag' : '';
  h.textContent = text; h.hidden = !text;
  if (seite === 'fort') fortschritt();
}
document.querySelectorAll('[data-wer]').forEach(b => b.onclick = () => { cfg.wer = b.dataset.wer; sichern(); render(); });
document.querySelectorAll('[data-ich]').forEach(b => b.onclick = () => { cfg.wer = b.dataset.ich; cfg.fest = true; seite = 'start'; sichern(); render(); });
$('erstZu').onclick = () => einstellungen();
document.querySelectorAll('[data-seite]').forEach(b => b.onclick = () => { seite = b.dataset.seite; render(); document.querySelector('main').scrollTop = 0; });
const setzeZig = n => { D().z[tag()] = { n: Math.max(0, n), at: Date.now() }; geaendert(); };
$('zPlus').onclick = () => { setzeZig((D().z[tag()]?.n || 0) + 1); if (!D().norm) frageNorm(); };
$('zMinus').onclick = () => setzeZig((D().z[tag()]?.n || 0) - 1);
function frageNorm() {
  let n = D().norm?.v || 20;
  blatt(`<h1>🚬 Sonst am Tag?</h1><div class="zaehler"><button id="nM" aria-label="weniger">−</button><b id="nN">${n}</b><button id="nP" aria-label="mehr">+</button></div><button class="knopf gruen" id="nOk">Fertig</button>`, {
    nM: () => $('nN').textContent = n = Math.max(1, n - 1), nP: () => $('nN').textContent = n = Math.min(99, n + 1),
    nOk: () => { D().norm = { v: n, at: Date.now() }; zu(); geaendert(); }
  });
}

// ================= Fortschritt =================
function fortschritt() {
  const w = cfg.wer, d = D(), ts = trainings(w), mo = montag(new Date()), moT = tag(mo), heute = tag();
  const woche = ts.filter(t => t.tag >= moT), tageJa = new Set(woche.map(t => t.tag)), min = l => Math.round(l.reduce((s, t) => s + t.sek, 0) / 60);
  const tage = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((n, i) => { const x = new Date(mo); x.setDate(x.getDate() + i); const k = tag(x); return `<div class="${tageJa.has(k) ? 'ja' : ''} ${k === heute ? 'heute' : ''}"><i>${tageJa.has(k) ? '✓' : ''}</i>${n}</div>`; }).join('');
  const anz = tageJa.size;
  // Was wurde bewegt?
  const summe = l => { const s = {}; l.forEach(t => t.ueb.forEach(id => UEBUNGEN[id]?.bereiche.forEach(b => s[b] = (s[b] || 0) + 1))); return s; };
  const ist = summe(woche), soll = summe(Array.from({ length: WOCHENZIEL }, (_, i) => ({ ueb: plan(w, i) })));
  const ringe = Object.entries(BEREICHE).map(([k, [ic, name]]) => { const p = Math.min(100, Math.round((ist[k] || 0) / soll[k] * 100)); return `<div class="${p >= 100 ? 'voll' : ''}" aria-label="${name}: ${p} Prozent vom Wochenziel"><div class="ring" style="--p:${p}%">${ic}</div>${name}</div>`; }).join('');
  // Trainings pro Woche, 8 Wochen
  const wo = Array.from({ length: 8 }, (_, i) => { const a = new Date(mo); a.setDate(a.getDate() - 7 * (7 - i)); const e = new Date(a); e.setDate(e.getDate() + 7); return { n: new Set(ts.filter(t => t.tag >= tag(a) && t.tag < tag(e)).map(t => t.tag)).size, l: i === 7 ? 'jetzt' : `${a.getDate()}.${a.getMonth() + 1}.` }; });
  // Zigaretten: nur Tage mit Eintrag zählen, der heutige Tag ist noch nicht fertig
  const norm = d.norm?.v, zt = Array.from({ length: 14 }, (_, i) => { const x = vor(13 - i), k = tag(x); return { n: d.z[k]?.n ?? null, l: i === 13 ? 'heute' : i % 3 === 1 ? `${x.getDate()}.${x.getMonth() + 1}.` : '', heute: k === heute }; });
  const fertig = zt.slice(6, 13).filter(x => x.n !== null), schnitt = fertig.length ? fertig.reduce((s, x) => s + x.n, 0) / fertig.length : null;
  const alle = Object.entries(d.z).filter(([k]) => k < heute), gespart = norm ? alle.reduce((s, [, v]) => s + norm - v.n, 0) : 0;
  const rauchfrei = '<a class="klein" href="tel:0800810013">📞 Rauchfrei-Hilfe</a>', stift = cfg.zuschauer ? '' : `<button class="klein" id="normB">${norm ? '✎ Sonst ' + norm : 'Sonst am Tag?'}</button>`;
  const p = !norm || schnitt === null ? null : Math.round((schnitt / norm - 1) * 100);
  const marke = p === null ? '' : `<div class="marke ${p < 0 ? 'gut' : p > 0 ? 'mehr' : ''}">${p > 0 ? '+' : p < 0 ? '−' : '±'}${Math.abs(p)} %</div>`;
  const zig = `<div class="reihe"><div class="gross">🚬 ${p === null ? d.z[heute]?.n ?? 0 : zahl(schnitt)}<small>${norm ? ' statt ' + norm : ''}</small></div>${marke || (norm ? '' : stift)}</div>`;
  const GEF = { gut: '😊 gut', muede: '🥱 müde', schmerz: '🤕 Schmerzen' };
  const liste = ts.slice(-6).reverse().map(t => { const x = new Date(t.at); return `<li><span><b>${x.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' })}</b> · ${Math.round(t.sek / 60)} Min.${t.gefuehl ? ' · ' + GEF[t.gefuehl] : ''}</span>${cfg.zuschauer ? '' : `<button data-weg="${esc(t.id)}" aria-label="Eintrag löschen">✕</button>`}</li>`; }).join('');
  const offen = $('mehr')?.open; // Alles Wichtige auf einen Blick, der Rest steckt hinter „Mehr“
  $('fort').innerHTML = `
    <div class="karte"><div class="reihe"><div class="gross">${anz}<small> / ${WOCHENZIEL} Trainings</small></div>${anz >= WOCHENZIEL ? '<div class="marke gut">🏆</div>' : ''}</div><div class="tage">${tage}</div></div>
    <div class="karte ringe">${ringe}</div>
    <div class="karte">${zig}</div>
    <details id="mehr" ${offen ? 'open' : ''}><summary>Mehr</summary>
      ${norm ? `<div class="karte"><h2>🚬 14 Tage</h2>${balken(zt, norm, 'Zigaretten pro Tag, letzte 14 Tage, Linie ist der Standard', true)}${gespart > 0 ? `<p class="plus">${zahl(gespart)} weniger geraucht</p>` : ''}<div class="reihe" style="margin-top:14px;flex-wrap:wrap">${stift}${cfg.zuschauer || d.z[heute] ? '' : '<button class="klein" id="nullB">Heute 0</button>'}${rauchfrei}</div></div>` : ''}
      <div class="karte"><h2>🏋️ 8 Wochen</h2>${balken(wo, WOCHENZIEL, 'Trainingstage pro Woche, letzte 8 Wochen, Linie ist das Ziel', false)}<p class="plus">${ts.length} Trainings, ${zahl(min(ts))} Min.</p></div>
      ${liste ? `<div class="karte"><h2>Verlauf</h2><ul class="liste">${liste}</ul></div>` : ''}
      <button class="knopf" id="alleB">👀 Alle Übungen</button><button class="knopf" id="einB">⚙️ Einstellungen</button>
    </details>`;
  if ($('normB')) $('normB').onclick = frageNorm; if ($('nullB')) $('nullB').onclick = () => setzeZig(0);
  $('alleB').onclick = katalog; $('einB').onclick = einstellungen;
  document.querySelectorAll('[data-weg]').forEach(b => b.onclick = () => blatt('<h1>Dieses Training löschen?</h1><button class="knopf rot" id="wJa">Löschen</button><button class="knopf" id="wNein">Behalten</button>', { wJa: () => { Object.assign(D().t[b.dataset.weg], { weg: true, at2: Date.now() }); zu(); geaendert(); }, wNein: zu }));
}
function balken(l, linie, titel, zig) {
  const W = 340, H = 130, u = 20, ob = 18, max = Math.max(linie * 1.15, ...l.map(x => x.n || 0), 1), b = W / l.length, y = n => H - u - n / max * (H - u - ob), oben = x => x.n ? y(x.n) : H - u - 2;
  const saeulen = l.map((x, i) => x.n === null ? '' : `<rect x="${i * b + 3}" width="${b - 6}" y="${oben(x)}" height="${H - u - oben(x)}" rx="3" fill="${zig && x.n > linie ? '#ff7468' : '#c4f82a'}" ${x.heute ? 'opacity=".45"' : ''}/>`).join('');
  const texte = l.map((x, i) => (x.n === null ? '' : `<text x="${(i + .5) * b}" y="${oben(x) - 4}" text-anchor="middle">${x.n}</text>`) + (x.l ? `<text x="${i === l.length - 1 ? W : (i + .5) * b}" y="${H - 5}" text-anchor="${i === l.length - 1 ? 'end' : 'middle'}">${x.l}</text>` : '')).join('');
  return `<svg class="dia" viewBox="0 0 ${W} ${H}" role="img" aria-label="${titel}">${saeulen}<line x1="0" x2="${W}" y1="${y(linie)}" y2="${y(linie)}" stroke="#f5f8fb" stroke-width="2" stroke-dasharray="6 5"/>${texte}</svg>`;
}

// ================= Training =================
const T = { an: false }; let buehne = null, F = null;
async function ladeBuehne(wer) { F ||= await import('./figur.js'); buehne ||= new F.Buehne($('figur')); buehne.setPerson(wer); }
$('los').onclick = () => {
  const l = plan(cfg.wer, trainings(cfg.wer).length), ring = UEBUNGEN[l[0]].ring; if (!ring) return starte(l);
  blatt(`<h1>🟡 Ringband anziehen</h1><ol class="ringListe"><li>Aufrecht hinsetzen</li><li>Fuß zum Band heben, nicht bücken</li><li>${ring}</li></ol><button class="knopf gruen" id="rJa" style="min-height:120px;font-size:34px">Fertig</button><button class="knopf" id="rNein">Ohne Band</button>`, { rJa: () => { zu(); starte(l); }, rNein: () => { zu(); starte(['marschSitz', ...l.slice(1)]); } });
};
async function starte(liste, ansehen = false) {
  const stimme = ladeStimme();
  Object.assign(T, { an: true, liste, i: 0, teil: 'ruhe', t: 0, vorher: performance.now(), pause: false, ansehen, ueb: [], sek: 0, gesagt: '', wer: cfg.wer });
  $('training').hidden = false; $('ton').textContent = cfg.ton ? '🔊' : '🔇'; $('weiter').textContent = ansehen ? 'Nächste' : 'Auslassen'; $('pause').textContent = ansehen ? 'Vorherige' : 'Pause'; $('stopp').textContent = ansehen ? 'Zurück' : 'Stopp';
  wachhalten(); zeigeText();
  try { await stimme; await ladeBuehne(cfg.wer); } catch (e) { console.error(e); buehne = null; toast('Die Figur lädt nicht. Bitte die App neu öffnen.'); }
  if (!T.an) return;
  T.vorher = performance.now(); ansage(); cancelAnimationFrame(T.raf); T.raf = requestAnimationFrame(bild);
}
function zeigeText() {
  const u = UEBUNGEN[T.liste[T.i]], ruhe = T.teil === 'ruhe' || T.ansehen, ab = !T.ansehen && ruhe && ringAb(T.liste, T.i);
  $('nr').textContent = `${T.i + 1} / ${T.liste.length}`; $('titel').textContent = u.name; $('ort').textContent = u.ring ? '🪑 Stuhl + 🟡 Ringband' : u.band ? '🪑 Stuhl + 🟡 Band' : ORTE[u.ort].join(' ');
  $('ansage').hidden = ruhe; $('schritte').hidden = !ruhe; $('uhr').hidden = T.ansehen; $('leiste').hidden = T.ansehen;
  $('schritte').className = T.ansehen ? 'lang' : ''; $('ort').classList.toggle('mitBand', !!(u.band || u.ring)); $('schritte').innerHTML = (T.ansehen ? u.schritte : ab ? u.kurz.slice(0, 2) : u.kurz).map(s => `<li>${s}</li>`).join('');
  if (ab) $('schritte').insertAdjacentHTML('afterbegin', '<li class="ab">Zuerst Ringband ausziehen</li>');
  $('achte').textContent = u.achte; $('nicht').textContent = u.nicht;
  $('uhr').style.setProperty('--uf', ruhe ? 'var(--ich)' : 'var(--gruen)'); T.phase = -1; T.gesagt = '';
}
function ansage() { // wenig reden: beim Ansehen Name + ein Hinweis, beim Start ein Wort, vor dem Ende ein Satz
  const id = T.liste[T.i];
  if (T.ansehen) sag(id); else if (T.teil === 'aktiv') sag('los'); else if (ringAb(T.liste, T.i)) sag('ringAb', id); else if (T.i) sag(...(st.plan?.[id] ? ['pause', id] : ['naechste'])); else sag('hallo-' + T.wer, id);
}
function naechste(gemacht) {
  const id = T.liste[T.i];
  if (gemacht) T.ueb.push(id);
  if (T.teil === 'ruhe' && gemacht === null) { T.teil = 'aktiv'; T.t = 0; zeigeText(); return ansage(); }
  if (++T.i >= T.liste.length) return fertig();
  T.teil = 'ruhe'; T.t = 0; zeigeText(); ansage();
}
function bild(jetzt) {
  if (!T.an) return; T.raf = requestAnimationFrame(bild);
  const dt = Math.min(1, (jetzt - T.vorher) / 1000); T.vorher = jetzt; if (!T.pause) { T.t += dt; if (!T.ansehen) T.sek += dt; }
  const u = UEBUNGEN[T.liste[T.i]], ruhe = T.teil === 'ruhe', dauer = ruhe ? ruheVor(T.liste, T.i) : aktiv(T.liste[T.i]);
  if (!T.ansehen && T.t >= dauer) { naechste(ruhe ? null : true); return; }
  const z = phase(u, T.t);
  if (buehne) buehne.zeige(u, z, .5 + .5 * Math.sin(jetzt / 260));
  if (T.ansehen) return;
  const rest = Math.ceil(dauer - T.t), uhr = $('uhr'); uhr.firstElementChild.textContent = rest; uhr.style.setProperty('--p', T.t / dauer * 100 + '%');
  const bis = n => T.liste.slice(0, n).reduce((x, id, i) => x + ruheVor(T.liste, i) + aktiv(id), 0), ges = bis(T.liste.length), um = bis(T.i) + (ruhe ? 0 : ruheVor(T.liste, T.i)) + T.t; $('leiste').firstElementChild.style.width = um / ges * 100 + '%'; $('restzeit').textContent = `noch ${Math.max(1, Math.ceil((ges - um) / 60))} Min.`;
  if (!ruhe && !T.pause) {
    const nr = z.runde * 100 + z.i;
    if (nr !== T.phase) { T.phase = nr; $('ansage').textContent = z.text; if (z.text === 'Füße tauschen') sag('tausch'); }
    if (rest === 10 && !T.gesagt) { T.gesagt = '10'; sag('zehn'); }
  }
}
function phase(u, t) { return F ? F.phaseBei(u, t) : { k: 0, s: 1, i: 0, runde: 0, text: u.phasen[0].t }; }
function pausiere(an) { T.pause = an; T.vorher = performance.now(); if (an) schweig(); }
function pauseBlatt() {
  pausiere(true);
  blatt('<h1>💧 Pause</h1><button class="knopf gruen" id="pW" style="min-height:120px;font-size:34px">Weiter</button><button class="knopf" id="pA">Beenden</button>', { pW: () => { zu(); pausiere(false); }, pA: () => { zu(); fertig(true); } });
}
$('pause').onclick = () => { if (T.ansehen) { T.i = (T.i + T.liste.length - 1) % T.liste.length; T.t = 0; zeigeText(); return ansage(); } pauseBlatt(); };
$('weiter').onclick = () => { if (T.ansehen) { T.i = (T.i + 1) % T.liste.length; T.t = 0; zeigeText(); return ansage(); } naechste(false); };
$('ton').onclick = () => { cfg.ton = !cfg.ton; sichern(); $('ton').textContent = cfg.ton ? '🔊' : '🔇'; if (!cfg.ton) schweig(); };
$('stopp').onclick = () => {
  if (T.ansehen) return beenden();
  pausiere(true);
  blatt('<h1>Stopp</h1><button class="knopf gruen" id="sW">Weiter</button><button class="knopf" id="sA">Aufhören</button>', { sW: () => { zu(); pausiere(false); }, sA: () => { zu(); fertig(true); } });
};
function beenden() { T.an = false; cancelAnimationFrame(T.raf); schweig(); wach?.release?.().catch(() => {}); wach = null; $('training').hidden = true; render(); }
function fertig(frueher) {
  const { ueb, sek, wer } = T; beenden();
  if (cfg.zuschauer || !ueb.length) return; // nur zugeschaut oder nichts gemacht: nichts eintragen
  const at = Date.now(), id = at.toString(36) + Math.random().toString(36).slice(2, 5), t = daten[wer].t[id] = { id, at, tag: tag(), sek: Math.round(sek), ueb, ganz: !frueher }; geaendert();
  sag(frueher ? 'gut' : 'fertig-' + wer);
  const fuehl = g => () => { t.gefuehl = g; t.at2 = Date.now(); geaendert(); zu(); seite = 'fort'; render(); };
  blatt(`<h1>${frueher ? 'Gut gemacht!' : '🎉 Geschafft!'}</h1><p style="font-size:30px;font-weight:800;color:var(--gruen)">+${Math.max(1, Math.round(sek / 60))} Minuten</p><div class="drei"><button id="gG"><i>😊</i>Gut</button><button id="gM"><i>🥱</i>Müde</button><button id="gS"><i>🤕</i>Schmerzen</button></div>`, { gG: fuehl('gut'), gM: fuehl('muede'), gS: fuehl('schmerz') });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (T.an && !T.ansehen && !T.pause) pauseBlatt(); } else { if (T.an) wachhalten(); else render(); sync(); } });
setInterval(() => { if (!document.hidden && !T.an) sync(); }, 120000);

function katalog() {
  const l = ALLE[cfg.wer];
  blatt(`<h1>Übungen für ${NAME[cfg.wer]}</h1>${l.map((id, i) => `<button class="knopf" data-u="${i}" style="text-align:left;background:var(--karte)">${ORTE[UEBUNGEN[id].ort][0]} ${UEBUNGEN[id].name}</button>`).join('')}<button class="knopf gruen" id="kZ">Zurück</button>`, { kZ: zu });
  document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { zu(); starte(l, true); T.i = +b.dataset.u; zeigeText(); });
}
function einstellungen() {
  const an = verbunden(), wann = cfg.syncAt ? new Date(cfg.syncAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie';
  blatt(`<h1>Einstellungen</h1><p>${an ? (syncFehler ? '⚠️ ' + esc(syncFehler) : `✓ Verbunden. Zuletzt übertragen: ${wann}`) : 'Noch nicht verbunden. Alles bleibt nur auf diesem Gerät.'}</p>
    ${an ? `<button class="knopf" id="eEin">Einladung für das andere Handy teilen</button><button class="knopf" id="eZu">Dieses Handy schaut nur zu: <b>${cfg.zuschauer ? 'Ja' : 'Nein'}</b></button><button class="knopf" id="eAus">Verbindung trennen</button>`
      : `<label>Einladung einfügen<input id="eCode" autocomplete="off" autocapitalize="off" placeholder="Link hier einfügen"></label><button class="knopf gruen" id="eJoin">Verbinden</button>
      <details><summary style="font-size:19px;padding:10px 0">Zum ersten Mal einrichten</summary><div style="display:grid;gap:12px"><label>Privates GitHub-Repo<input id="eRepo" autocomplete="off" autocapitalize="off" value="Fischeld/sport-data"></label><label>Schlüssel (Fine-grained Token, Contents: Read and write)<input id="eTok" type="password" autocomplete="off"></label><button class="knopf" id="eNeu">Als Zuschauer verbinden</button></div></details>`}
    ${cfg.fest && !cfg.zuschauer ? `<button class="knopf" id="eWer">✎ Handy von <b>${NAME[cfg.wer]}</b></button>` : ''}
    <button class="knopf" id="eZ">Zurück</button>`, { eZ: () => { zu(); render(); } });
  if ($('eWer')) $('eWer').onclick = () => { cfg.fest = false; sichern(); zu(); render(); };
  if (an) {
    $('eZu').onclick = async () => { if (cfg.offen) { await sync(); if (cfg.offen) return toast('Bitte mit Internet noch einmal versuchen'); } cfg.zuschauer = !cfg.zuschauer; cfg.fest = false; sichern(); await sync(); render(); einstellungen(); };
    $('eAus').onclick = () => { if (cfg.zuschauer) cfg.fest = false; delete cfg.repo; delete cfg.token; cfg.zuschauer = false; sichern(); render(); einstellungen(); };
    $('eEin').onclick = async () => { const url = location.origin + location.pathname + '#start=' + encodeURIComponent(b64e(JSON.stringify({ r: cfg.repo, t: cfg.token }))); try { if (navigator.share) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); toast('Link kopiert'); } } catch (e) { if (e.name !== 'AbortError') toast('Teilen nicht möglich'); } };
  } else {
    $('eJoin').onclick = () => { if (einladung($('eCode').value)) { toast('Verbunden ✓'); zu(); render(); } else toast('Das ist keine gültige Einladung'); };
    $('eNeu').onclick = async () => {
      const r = $('eRepo').value.trim(), t = $('eTok').value.trim(); if (!/^[\w.-]+\/[\w.-]+$/.test(r) || !t) return toast('Bitte Repo und Schlüssel eintragen');
      Object.assign(cfg, { repo: r, token: t });
      try { const x = await fetch('https://api.github.com/repos/' + r, { headers: { Authorization: 'Bearer ' + t }, cache: 'no-store' }); if (!x.ok) throw Error('Repo oder Schlüssel stimmt nicht'); if (!(await x.json()).private) throw Error('Das Repo ist öffentlich. Bitte auf privat stellen.'); }
      catch (e) { delete cfg.repo; delete cfg.token; return toast(e instanceof TypeError ? 'Kein Internet' : e.message); }
      cfg.zuschauer = true; sichern(); await sync(); einstellungen();
    };
  }
}

// Einladungslink: iPhone trennt Safari und Home-Bildschirm-App, darum Link dort noch einmal einfügen
if (location.hash.startsWith('#start=')) {
  const link = location.href, ok = einladung(link); history.replaceState(null, '', location.pathname);
  const alsApp = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!ok) toast('Einladung ungültig');
  else if (!alsApp) blatt('<h1>Verbunden ✓</h1><p>iPhone: Link kopieren, dann Teilen und „Zum Home-Bildschirm“.</p><p>In der neuen App: Fortschritt, Mehr, Einstellungen, Einladung einfügen.</p><button class="knopf" id="cK">Link kopieren</button><button class="knopf gruen" id="cZ">Fertig</button>', { cK: async () => { try { await navigator.clipboard.writeText(link); toast('Kopiert ✓'); } catch { toast('Kopieren nicht möglich'); } }, cZ: zu });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render(); sync();
