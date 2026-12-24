import { UEBUNGEN, BEREICHE, ORTE, ALLE, RUHE, AKTIV, WOCHENZIEL, plan } from './uebungen.js';

const $ = id => document.getElementById(id), NAME = { g: 'Gabi', f: 'Franz' };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tag = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const vor = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const montag = d => { d = new Date(d); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const zahl = (n, k = 0) => n.toLocaleString('de-AT', { maximumFractionDigits: k });

// ================= Daten (nur auf dem Gerät, auf Wunsch zusätzlich im eigenen privaten Speicher) =================
// t: { id: Training }, z: { Tag: { n, at } }, norm / arzt: { v, at }. Jeder Eintrag hat eine Zeit, der neuere gewinnt.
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
    for (const f of ['norm', 'arzt']) { const x = neuer(A[f], B[f]); if (x) r[f] = x; }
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
    Object.assign(cfg, { repo: j.r, token: j.t, zuschauer: false, offen: true }); sichern(); sync(); return true;
  } catch { return false; }
}

// ================= Kleine Helfer =================
function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2600); }
function blatt(html, tasten = {}) { $('blattIn').innerHTML = html; $('blatt').hidden = false; $('blatt').scrollTop = 0; for (const [id, f] of Object.entries(tasten)) $(id).onclick = f; }
const zu = () => { $('blatt').hidden = true; $('blattIn').innerHTML = ''; };
function sprich(t, weg = true) {
  if (!cfg.ton || !('speechSynthesis' in window)) return;
  if (weg) speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; u.rate = .92;
  const v = speechSynthesis.getVoices().filter(x => x.lang.startsWith('de')); u.voice = v.find(x => /premium|enhanced|erweitert/i.test(x.name)) || v.find(x => x.lang === 'de-AT') || v[0] || null;
  speechSynthesis.speak(u);
}
let wach = null; const wachhalten = async () => { try { wach = await navigator.wakeLock?.request('screen'); } catch {} };

// ================= Startseite, Zigaretten =================
let seite = 'start';
function render() {
  const w = cfg.wer; document.body.className = w;
  document.querySelectorAll('[data-wer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.wer === w));
  document.querySelectorAll('[data-seite]').forEach(b => b.setAttribute('aria-pressed', b.dataset.seite === seite));
  $('start').hidden = seite !== 'start'; $('fort').hidden = seite !== 'fort';
  const n = D().z[tag()]?.n, norm = D().norm?.v;
  $('zText').textContent = '🚬 Heute: ' + (n ?? 0); $('zNorm').textContent = norm ? `sonst ${norm} am Tag` : 'Zigaretten zählen';
  $('zMinus').hidden = !n || cfg.zuschauer; $('zPlus').hidden = !!cfg.zuschauer;
  const ts = trainings(w), letztes = ts.at(-1), h = $('hinweis');
  const text = letztes?.gefuehl === 'schmerz' ? 'Letztes Mal hattest du Schmerzen. Bitte zuerst den Arzt fragen.'
    : letztes?.tag === tag() ? 'Heute schon geschafft! ✓ Morgen ist Pause.' : letztes?.tag === tag(vor(1)) ? 'Gestern trainiert. Heute darfst du ausruhen.' : '';
  h.textContent = text; h.hidden = !text; h.style.color = letztes?.gefuehl === 'schmerz' ? 'var(--rot)' : 'var(--gruenD)';
  if (seite === 'fort') fortschritt();
}
document.querySelectorAll('[data-wer]').forEach(b => b.onclick = () => { cfg.wer = b.dataset.wer; sichern(); render(); });
document.querySelectorAll('[data-seite]').forEach(b => b.onclick = () => { seite = b.dataset.seite; render(); document.querySelector('main').scrollTop = 0; });
const setzeZig = n => { D().z[tag()] = { n: Math.max(0, n), at: Date.now() }; geaendert(); };
$('zPlus').onclick = () => { setzeZig((D().z[tag()]?.n || 0) + 1); if (!D().norm) frageNorm(); };
$('zMinus').onclick = () => setzeZig((D().z[tag()]?.n || 0) - 1);
function frageNorm() {
  let n = D().norm?.v || 20;
  blatt(`<h1>Wie viele Zigaretten rauchst du sonst am Tag?</h1><div class="zaehler"><button id="nM" aria-label="weniger">−</button><b id="nN">${n}</b><button id="nP" aria-label="mehr">+</button></div><button class="knopf gruen" id="nOk">Fertig</button>`, {
    nM: () => $('nN').textContent = n = Math.max(1, n - 1), nP: () => $('nN').textContent = n = Math.min(99, n + 1),
    nOk: () => { D().norm = { v: n, at: Date.now() }; zu(); geaendert(); }
  });
}

// ================= Fortschritt =================
function fortschritt() {
  const w = cfg.wer, d = D(), ts = trainings(w), mo = montag(new Date()), moT = tag(mo), heute = tag();
  const woche = ts.filter(t => t.tag >= moT), tageJa = new Set(woche.map(t => t.tag)), min = l => Math.round(l.reduce((s, t) => s + t.sek, 0) / 60);
  const tage = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((n, i) => { const x = new Date(mo); x.setDate(x.getDate() + i); const k = tag(x); return `<div class="${tageJa.has(k) ? 'ja' : ''} ${k === heute ? 'heute' : ''}"><i>${tageJa.has(k) ? '✓' : ''}</i>${n}</div>`; }).join('');
  const anz = tageJa.size, lob = anz >= WOCHENZIEL ? 'Wochenziel geschafft! An den anderen Tagen reicht ein Spaziergang.' : anz ? `Noch ${WOCHENZIEL - anz}-mal, dann ist das Wochenziel geschafft.` : `Ziel: ${WOCHENZIEL} Trainings in der Woche, mit Pausentagen dazwischen.`;
  // Was wurde bewegt?
  const summe = l => { const s = {}; l.forEach(t => t.ueb.forEach(id => UEBUNGEN[id]?.bereiche.forEach(b => s[b] = (s[b] || 0) + 1))); return s; };
  const ist = summe(woche), soll = summe(Array.from({ length: WOCHENZIEL }, (_, i) => ({ ueb: plan(w, i) })));
  const gut = Object.entries(BEREICHE).map(([k, [ic, name, was]]) => { const m = (ist[k] || 0) * AKTIV / 60; return `<div class="gut"><span>${ic}</span><b>${name}</b><em>${m ? zahl(m, m < 10 ? 1 : 0) + ' Min.' : '–'}</em><div class="balken"><u style="width:${Math.min(100, (ist[k] || 0) / soll[k] * 100)}%"></u></div><small>${was}</small></div>`; }).join('');
  const wdh = id => ts.reduce((s, t) => s + t.ueb.filter(x => x === id).length, 0) * UEBUNGEN[id].wdh;
  const zahlen = [[ts.length, 'Trainings'], [min(ts), 'Minuten bewegt'], [wdh('fersen'), 'Mal Fersen gehoben'], w === 'g' ? [wdh('aufstehen'), 'Mal aufgestanden'] : [wdh('wand'), 'Mal von der Wand abgedrückt']].map(([a, b]) => `<div><b>${zahl(a)}</b><span>${b}</span></div>`).join('');
  // Trainings pro Woche, 8 Wochen
  const wo = Array.from({ length: 8 }, (_, i) => { const a = new Date(mo); a.setDate(a.getDate() - 7 * (7 - i)); const e = new Date(a); e.setDate(e.getDate() + 7); return { n: new Set(ts.filter(t => t.tag >= tag(a) && t.tag < tag(e)).map(t => t.tag)).size, l: i === 7 ? 'jetzt' : `${a.getDate()}.${a.getMonth() + 1}.` }; });
  // Zigaretten: nur Tage mit Eintrag zählen, der heutige Tag ist noch nicht fertig
  const norm = d.norm?.v, zt = Array.from({ length: 14 }, (_, i) => { const x = vor(13 - i), k = tag(x); return { n: d.z[k]?.n ?? null, l: i === 13 ? 'heute' : i % 3 === 1 ? `${x.getDate()}.${x.getMonth() + 1}.` : '', heute: k === heute }; });
  const fertig = zt.slice(6, 13).filter(x => x.n !== null), schnitt = fertig.length ? fertig.reduce((s, x) => s + x.n, 0) / fertig.length : null;
  const alle = Object.entries(d.z).filter(([k]) => k < heute), gespart = norm ? alle.reduce((s, [, v]) => s + norm - v.n, 0) : 0;
  let zig;
  if (!norm) zig = `<p>Trag zuerst ein, wie viele Zigaretten du sonst am Tag rauchst.</p>${cfg.zuschauer ? '' : '<button class="knopf" id="normB" style="margin-top:12px">Eintragen</button>'}`;
  else {
    const p = schnitt === null ? 0 : Math.round((1 - schnitt / norm) * 100);
    zig = (schnitt === null ? `<div class="gross">${d.z[heute]?.n ?? 0} <small>heute, sonst ${norm}</small></div><p style="margin-top:8px">Ab morgen siehst du hier den Vergleich.</p>`
      : `<div class="gross">${zahl(schnitt, 1)} <small>am Tag statt ${norm}</small></div><p style="margin-top:8px;font-weight:700;color:${p > 0 ? 'var(--gruenD)' : 'var(--ink)'}">${p > 0 ? `${p} % weniger als sonst` : p < 0 ? `${-p} % mehr als sonst` : 'So viel wie sonst'}</p>`)
      + balken(zt, norm, 'Zigaretten pro Tag, letzte 14 Tage', true)
      + `<p style="margin-top:10px">Die gestrichelte Linie ist dein Standard. Gezählt werden nur Tage mit Eintrag.${gespart > 0 ? ` Bisher <b>${zahl(gespart)} Zigaretten weniger</b> als sonst.` : ''}</p>`
      + (cfg.zuschauer ? '' : `${d.z[heute] ? '' : '<button class="knopf" id="nullB" style="margin-top:12px">Heute noch keine geraucht</button>'}<button class="knopf" id="normB" style="margin-top:10px">Standard ändern</button>`)
      + '<p style="margin-top:12px">Hilfe beim Aufhören: Rauchfrei Telefon <a href="tel:0800810013" style="color:inherit;font-weight:700">0800 810 013</a>, kostenlos, Mo–Fr 10–18 Uhr.</p>';
  }
  const GEF = { gut: '😊 gut', muede: '😮‍💨 müde', schmerz: '⚠️ Schmerzen' };
  const liste = ts.slice(-6).reverse().map(t => { const x = new Date(t.at); return `<li><span><b>${x.toLocaleDateString('de-AT', { weekday: 'short', day: 'numeric', month: 'numeric' })}</b> · ${Math.round(t.sek / 60)} Min.${t.gefuehl ? ' · ' + GEF[t.gefuehl] : ''}</span>${cfg.zuschauer ? '' : `<button data-weg="${esc(t.id)}" aria-label="Eintrag löschen">✕</button>`}</li>`; }).join('');
  $('fort').innerHTML = `
    <div class="karte"><h2>Diese Woche</h2><div class="gross">${anz} <small>von ${WOCHENZIEL} Trainings · ${min(woche)} Min.</small></div><div class="tage">${tage}</div><p>${lob}</p></div>
    <div class="karte"><h2>Das hast du diese Woche für deinen Körper getan</h2>${gut}</div>
    <div class="karte"><h2>🚬 Zigaretten</h2>${zig}</div>
    <div class="karte"><h2>Insgesamt</h2><div class="zahlen">${zahlen}</div>${balken(wo, WOCHENZIEL, 'Trainingstage pro Woche, letzte 8 Wochen', false)}<p style="margin-top:8px">Trainingstage pro Woche. Die Linie ist das Ziel.</p></div>
    ${liste ? `<div class="karte"><h2>Letzte Trainings</h2><ul class="liste">${liste}</ul></div>` : ''}
    <button class="knopf" id="alleB">Alle Übungen ansehen</button><button class="knopf" id="einB">⚙️ Einstellungen</button>`;
  if ($('normB')) $('normB').onclick = frageNorm; if ($('nullB')) $('nullB').onclick = () => setzeZig(0);
  $('alleB').onclick = katalog; $('einB').onclick = einstellungen;
  document.querySelectorAll('[data-weg]').forEach(b => b.onclick = () => blatt('<h1>Dieses Training löschen?</h1><button class="knopf rot" id="wJa">Löschen</button><button class="knopf" id="wNein">Behalten</button>', { wJa: () => { Object.assign(D().t[b.dataset.weg], { weg: true, at2: Date.now() }); zu(); geaendert(); }, wNein: zu }));
}
function balken(l, linie, titel, zig) {
  const W = 340, H = 130, u = 20, ob = 18, max = Math.max(linie * 1.15, ...l.map(x => x.n || 0), 1), b = W / l.length, y = n => H - u - n / max * (H - u - ob), oben = x => x.n ? y(x.n) : H - u - 2;
  const saeulen = l.map((x, i) => x.n === null ? '' : `<rect x="${i * b + 3}" width="${b - 6}" y="${oben(x)}" height="${H - u - oben(x)}" rx="3" fill="${zig && x.n > linie ? '#b3261e' : '#15753f'}" ${x.heute ? 'opacity=".45"' : ''}/>`).join('');
  const texte = l.map((x, i) => (x.n === null ? '' : `<text x="${(i + .5) * b}" y="${oben(x) - 4}" text-anchor="middle">${x.n}</text>`) + (x.l ? `<text x="${i === l.length - 1 ? W : (i + .5) * b}" y="${H - 5}" text-anchor="${i === l.length - 1 ? 'end' : 'middle'}">${x.l}</text>` : '')).join('');
  return `<svg class="dia" viewBox="0 0 ${W} ${H}" role="img" aria-label="${titel}">${saeulen}<line x1="0" x2="${W}" y1="${y(linie)}" y2="${y(linie)}" stroke="#12233a" stroke-width="2" stroke-dasharray="6 5"/>${texte}</svg>`;
}

// ================= Training =================
const T = { an: false }; let buehne = null, F = null;
async function ladeBuehne(wer) { F ||= await import('./figur.js'); buehne ||= new F.Buehne($('figur')); buehne.setPerson(wer); }
const jetztStarten = () => starte(plan(cfg.wer, trainings(cfg.wer).length));
$('los').onclick = () => {
  if (!cfg.zuschauer && D().arzt?.v && trainings(cfg.wer).at(-1)?.gefuehl === 'schmerz')
    return blatt('<h1>Letztes Mal hattest du Schmerzen.</h1><p>Hat der Arzt gesagt, dass du weitermachen darfst?</p><button class="knopf" id="sN">Noch nicht</button><button class="knopf gruen" id="sJ">Ja, Training starten</button>', { sN: zu, sJ: () => { zu(); jetztStarten(); } });
  if (cfg.zuschauer || D().arzt?.v) return jetztStarten();
  blatt(`<h1>Einmal vor dem ersten Training</h1><p>Zeig die Übungen bitte zuerst deinem Arzt. Hat der Arzt Ja gesagt?</p><button class="knopf gruen" id="aJa">Ja, ich darf trainieren</button><button class="knopf" id="aZeig">Übungen zum Herzeigen</button><button class="knopf" id="aNein">Noch nicht</button>`, {
    aJa: () => { D().arzt = { v: true, at: Date.now() }; zu(); geaendert(); jetztStarten(); }, aZeig: () => { zu(); katalog(); }, aNein: zu
  });
};
async function starte(liste, ansehen = false) {
  sprich(ansehen ? ' ' : `Hallo ${NAME[cfg.wer]}. Los geht's.`);
  Object.assign(T, { an: true, liste, i: 0, teil: 'ruhe', t: 0, vorher: performance.now(), pause: false, ansehen, ueb: [], sek: 0, gesagt: '', wer: cfg.wer });
  $('training').hidden = false; $('ton').textContent = cfg.ton ? '🔊' : '🔇'; $('weiter').textContent = ansehen ? 'Nächste' : 'Auslassen'; $('pause').textContent = ansehen ? 'Vorherige' : 'Pause'; $('stopp').textContent = ansehen ? 'Zurück' : 'Stopp';
  wachhalten(); zeigeText();
  try { await ladeBuehne(cfg.wer); } catch (e) { console.error(e); buehne = null; toast('Die Figur lädt nicht. Bitte die App neu öffnen.'); }
  T.vorher = performance.now(); cancelAnimationFrame(T.raf); T.raf = requestAnimationFrame(bild);
}
function zeigeText() {
  const u = UEBUNGEN[T.liste[T.i]], ruhe = T.teil === 'ruhe' || T.ansehen;
  $('nr').textContent = `Übung ${T.i + 1} von ${T.liste.length}`; $('titel').textContent = u.name; $('ort').textContent = ORTE[u.ort].join(' ');
  $('ansage').hidden = ruhe; $('schritte').hidden = !ruhe; $('uhr').hidden = T.ansehen; $('leiste').hidden = T.ansehen;
  $('schritte').innerHTML = u.schritte.map(s => `<li>${s}</li>`).join(''); $('achte').textContent = u.achte; $('nicht').textContent = u.nicht;
  $('uhr').style.setProperty('--uf', ruhe ? '#1a5aa3' : 'var(--gruen)'); T.phase = -1; T.gesagt = '';
  if (T.pause) return;
  if (T.ansehen) sprich([u.name, ...u.schritte, u.achte, u.nicht].map(x => x.replace(/\.$/, '')).join('. '));
  else if (ruhe) sprich([T.i ? 'Pause. Nächste Übung: ' + u.name : 'Erste Übung: ' + u.name, ...u.schritte, u.achte].map(x => x.replace(/\.$/, '')).join('. '), T.i > 0);
}
function naechste(gemacht) {
  const id = T.liste[T.i];
  if (gemacht) T.ueb.push(id);
  if (T.teil === 'ruhe' && gemacht === null) { T.teil = 'aktiv'; T.t = 0; return zeigeText(); }
  if (++T.i >= T.liste.length) return fertig();
  T.teil = 'ruhe'; T.t = 0; zeigeText();
}
function bild(jetzt) {
  if (!T.an) return; T.raf = requestAnimationFrame(bild);
  const dt = Math.min(1, (jetzt - T.vorher) / 1000); T.vorher = jetzt; if (!T.pause) { T.t += dt; if (!T.ansehen) T.sek += dt; }
  const u = UEBUNGEN[T.liste[T.i]], ruhe = T.teil === 'ruhe', dauer = ruhe ? RUHE : AKTIV;
  if (!T.ansehen && T.t >= dauer) { naechste(ruhe ? null : true); return; }
  const z = phase(u, T.t);
  if (buehne) buehne.zeige(u, z, .5 + .5 * Math.sin(jetzt / 260));
  if (T.ansehen) return;
  const rest = Math.ceil(dauer - T.t), uhr = $('uhr'); uhr.firstElementChild.textContent = rest; uhr.style.setProperty('--p', T.t / dauer * 100 + '%');
  const ges = T.liste.length * (RUHE + AKTIV), um = T.i * (RUHE + AKTIV) + (ruhe ? 0 : RUHE) + T.t; $('leiste').firstElementChild.style.width = um / ges * 100 + '%'; $('restzeit').textContent = `noch ${Math.max(1, Math.ceil((ges - um) / 60))} Min.`;
  if (!ruhe && !T.pause) {
    const nr = z.runde * 100 + z.i;
    if (nr !== T.phase) { T.phase = nr; $('ansage').textContent = z.text; if (rest <= 11 && T.gesagt !== '10' && rest > 6) { T.gesagt = '10'; sprich('Noch zehn Sekunden.', false); } else if (z.runde < 2 || z.text === 'Füße tauschen') sprich(z.text); }
  }
}
function phase(u, t) { return F ? F.phaseBei(u, t) : { k: 0, s: 1, i: 0, runde: 0, text: u.phasen[0].t }; }
function pausiere(an) { T.pause = an; T.vorher = performance.now(); if (an) window.speechSynthesis?.cancel(); }
function pauseBlatt() {
  pausiere(true);
  blatt('<h1>Pause</h1><p>Lass dir Zeit. Trink einen Schluck Wasser.</p><button class="knopf gruen" id="pW" style="min-height:120px;font-size:34px">Weiter</button><button class="knopf" id="pA">Training beenden</button>', { pW: () => { zu(); pausiere(false); }, pA: () => { zu(); fertig(true); } });
}
$('pause').onclick = () => { if (T.ansehen) { T.i = (T.i + T.liste.length - 1) % T.liste.length; T.t = 0; return zeigeText(); } pauseBlatt(); };
$('weiter').onclick = () => { if (T.ansehen) { T.i = (T.i + 1) % T.liste.length; T.t = 0; return zeigeText(); } naechste(false); };
$('ton').onclick = () => { cfg.ton = !cfg.ton; sichern(); $('ton').textContent = cfg.ton ? '🔊' : '🔇'; if (!cfg.ton) window.speechSynthesis?.cancel(); };
const NOTFALL = `<ul><li>Schmerzen oder Druck in der Brust</li><li>Atemnot, die nicht rasch besser wird</li><li>Plötzliche Schwäche, Taubheit oder Lähmung</li><li>Blase oder Darm plötzlich nicht mehr unter Kontrolle</li><li>Sturz auf den Kopf, auch wenn es dir gut geht</li><li>Blutung, die nicht aufhört</li></ul><a class="knopf rot" href="tel:144">144 anrufen</a>`;
$('stopp').onclick = () => {
  if (T.ansehen) return beenden();
  pausiere(true);
  blatt(`<h1>Gut, dass du stoppst.</h1><button class="knopf gruen" id="sW">Alles in Ordnung, weiter</button><button class="knopf" id="sA">Für heute aufhören</button><p style="margin-top:12px"><b>Sofort Hilfe holen bei:</b></p>${NOTFALL}`, { sW: () => { zu(); pausiere(false); }, sA: () => { zu(); fertig(true); } });
};
function beenden() { T.an = false; cancelAnimationFrame(T.raf); window.speechSynthesis?.cancel(); wach?.release?.().catch(() => {}); wach = null; $('training').hidden = true; render(); }
function fertig(frueher) {
  const { ueb, sek, wer } = T; beenden();
  if (cfg.zuschauer || !ueb.length) return; // nur zugeschaut oder nichts gemacht: nichts eintragen
  const at = Date.now(), id = at.toString(36) + Math.random().toString(36).slice(2, 5), t = daten[wer].t[id] = { id, at, tag: tag(), sek: Math.round(sek), ueb, ganz: !frueher }; geaendert();
  sprich(frueher ? 'Gut gemacht. Jede Minute zählt.' : `Geschafft! Sehr gut, ${NAME[wer]}.`);
  const fuehl = g => () => { t.gefuehl = g; t.at2 = Date.now(); geaendert(); if (g !== 'schmerz') { zu(); seite = 'fort'; return render(); } blatt(`<h1>Bitte ausruhen</h1><p>Trainiere erst wieder, wenn du mit deinem Arzt gesprochen hast.</p><p><b>Sofort Hilfe holen bei:</b></p>${NOTFALL}<button class="knopf" id="gOk">Verstanden</button>`, { gOk: () => { zu(); render(); } }); };
  blatt(`<h1>${frueher ? 'Gut gemacht!' : '🎉 Geschafft!'}</h1><p>${Math.max(1, Math.round(sek / 60))} Minuten für deinen Körper.</p><p><b>Wie geht es dir?</b></p><button class="knopf gruen" id="gG">😊 Gut</button><button class="knopf" id="gM">😮‍💨 Müde</button><button class="knopf" id="gS">⚠️ Ich habe Schmerzen</button>`, { gG: fuehl('gut'), gM: fuehl('muede'), gS: fuehl('schmerz') });
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (T.an && !T.ansehen && !T.pause) pauseBlatt(); } else { if (T.an) wachhalten(); else render(); sync(); } });
setInterval(() => { if (!document.hidden && !T.an) sync(); }, 120000);

function katalog() {
  const l = ALLE[cfg.wer];
  blatt(`<h1>Übungen für ${NAME[cfg.wer]}</h1><p>Tipp auf eine Übung, um sie anzusehen.</p>${l.map((id, i) => `<button class="knopf" data-u="${i}" style="text-align:left;background:#fff">${ORTE[UEBUNGEN[id].ort][0]} ${UEBUNGEN[id].name}</button>`).join('')}<button class="knopf gruen" id="kZ">Zurück</button>`, { kZ: zu });
  document.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { zu(); starte(l, true); T.i = +b.dataset.u; zeigeText(); });
}
function einstellungen() {
  const an = verbunden(), wann = cfg.syncAt ? new Date(cfg.syncAt).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }) : 'noch nie';
  blatt(`<h1>Einstellungen</h1><p>${an ? (syncFehler ? '⚠️ ' + esc(syncFehler) : `✓ Verbunden. Zuletzt übertragen: ${wann}`) : 'Noch nicht verbunden. Alles bleibt nur auf diesem Gerät.'}</p>
    ${an ? `<button class="knopf" id="eEin">Einladung für das andere Handy teilen</button><button class="knopf" id="eZu">Dieses Handy schaut nur zu: <b>${cfg.zuschauer ? 'Ja' : 'Nein'}</b></button><button class="knopf" id="eAus">Verbindung trennen</button>`
      : `<label>Einladung einfügen<input id="eCode" autocomplete="off" autocapitalize="off" placeholder="Link hier einfügen"></label><button class="knopf gruen" id="eJoin">Verbinden</button>
      <details><summary style="font-size:19px;padding:10px 0">Zum ersten Mal einrichten</summary><div style="display:grid;gap:12px"><label>Privates GitHub-Repo<input id="eRepo" autocomplete="off" autocapitalize="off" value="Fischeld/sport-data"></label><label>Schlüssel (Fine-grained Token, Contents: Read and write)<input id="eTok" type="password" autocomplete="off"></label><button class="knopf" id="eNeu">Als Zuschauer verbinden</button></div></details>`}
    <button class="knopf" id="eZ">Zurück</button>`, { eZ: () => { zu(); render(); } });
  if (an) {
    $('eZu').onclick = async () => { if (cfg.offen) { await sync(); if (cfg.offen) return toast('Bitte mit Internet noch einmal versuchen'); } cfg.zuschauer = !cfg.zuschauer; sichern(); await sync(); render(); einstellungen(); };
    $('eAus').onclick = () => { delete cfg.repo; delete cfg.token; cfg.zuschauer = false; sichern(); render(); einstellungen(); };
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
  else if (!alsApp) blatt('<h1>Verbunden ✓</h1><p>Auf dem iPhone noch zwei Schritte: Link kopieren, dann unten auf Teilen und „Zum Home-Bildschirm“.</p><p>In der neuen App: Fortschritt, Einstellungen, Einladung einfügen.</p><button class="knopf" id="cK">Link kopieren</button><button class="knopf gruen" id="cZ">Fertig</button>', { cK: async () => { try { await navigator.clipboard.writeText(link); toast('Kopiert ✓'); } catch { toast('Kopieren nicht möglich'); } }, cZ: zu });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render(); sync();
