// Dart-Erkennung ohne KI: reine Bildverarbeitung, läuft komplett auf dem Handy.
// Koordinaten auf dem Board in Millimetern, Mitte = (0,0), x nach rechts, y nach unten, 20 oben.
// Ein Bild ist immer { width, height, data } mit RGBA (wie ImageData).
(function (root) {
'use strict';

const FELDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const R = { bull: 6.35, single: 15.9, t0: 99, t1: 107, d0: 162, d1: 170 };
const rad = g => g * Math.PI / 180;
// Winkel im Uhrzeigersinn ab oben (20)
const polar = (r, grad) => [r * Math.sin(rad(grad)), -r * Math.cos(rad(grad))];
// Die vier Ziehpunkte: äußerer Doppeldraht an den Grenzen 5|20, 13|6, 17|3, 8|11
const ANKER = [-9, 81, 171, 261].map(w => polar(R.d1, w));

/* ---------- Homographie ---------- */
function loese(A, b) {
  const n = b.length, M = A.map((z, i) => [...z, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
    if (Math.abs(M[p][i]) < 1e-12) return null;
    [M[i], M[p]] = [M[p], M[i]];
    for (let k = i + 1; k < n; k++) {
      const f = M[k][i] / M[i][i];
      if (f) for (let j = i; j <= n; j++) M[k][j] -= f * M[i][j];
    }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = M[i][n];
    for (let j = i + 1; j < n; j++) s -= M[i][j] * x[j];
    x[i] = s / M[i][i];
  }
  return x;
}
// Kleinste Quadrate über >= 4 Punktpaare
function homographie(von, nach) {
  const mitte = P => {
    const n = P.length, mx = P.reduce((s, p) => s + p[0], 0) / n, my = P.reduce((s, p) => s + p[1], 0) / n;
    const d = P.reduce((s, p) => s + Math.hypot(p[0] - mx, p[1] - my), 0) / n || 1;
    return [mx, my, 1.414 / d];
  };
  const a = mitte(von), c = mitte(nach);
  const A = Array.from({ length: 8 }, () => new Array(8).fill(0)), b = new Array(8).fill(0);
  const add = (z, r) => { for (let i = 0; i < 8; i++) { if (!z[i]) continue; b[i] += z[i] * r; for (let j = 0; j < 8; j++) A[i][j] += z[i] * z[j]; } };
  for (let i = 0; i < von.length; i++) {
    const x = (von[i][0] - a[0]) * a[2], y = (von[i][1] - a[1]) * a[2];
    const u = (nach[i][0] - c[0]) * c[2], v = (nach[i][1] - c[1]) * c[2];
    add([x, y, 1, 0, 0, 0, -u * x, -u * y], u);
    add([0, 0, 0, x, y, 1, -v * x, -v * y], v);
  }
  const h = loese(A, b);
  if (!h) return null;
  const T = [a[2], 0, -a[0] * a[2], 0, a[2], -a[1] * a[2], 0, 0, 1];
  const Ti = [1 / c[2], 0, c[0], 0, 1 / c[2], c[1], 0, 0, 1];
  return norm(mal(Ti, mal([...h, 1], T)));
}
function mal(A, B) {
  const C = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++)
    C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return C;
}
const norm = H => H.map(v => v / H[8]);
function inv(H) {
  const [a, b, c, d, e, f, g, h, i] = H;
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return norm([A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / det));
}
function wende(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
// Homographie Board->Bild aus den vier Ziehpunkten im Bild
const ausAnkern = p => homographie(ANKER, p);
const zuAnkern = H => ANKER.map(a => wende(H, a[0], a[1]));

/* ---------- Punkte ---------- */
function werte(x, y) {
  const r = Math.hypot(x, y);
  if (r <= R.bull) return { feld: 25, mal: 2, punkte: 50, name: 'Bullseye' };
  if (r <= R.single) return { feld: 25, mal: 1, punkte: 25, name: 'Bull' };
  if (r > R.d1) return { feld: 0, mal: 0, punkte: 0, name: 'Daneben' };
  let w = Math.atan2(x, -y) * 180 / Math.PI; if (w < 0) w += 360;
  const feld = FELDER[Math.floor((w + 9) / 18) % 20];
  const m = r >= R.d0 ? 2 : (r >= R.t0 && r <= R.t1) ? 3 : 1;
  return { feld, mal: m, punkte: feld * m, name: (m === 3 ? 'T' : m === 2 ? 'D' : '') + feld };
}
// Abstand zum nächsten Draht in mm (klein = unsicher)
function drahtAbstand(x, y) {
  const r = Math.hypot(x, y);
  let d = Infinity;
  for (const k of Object.values(R)) d = Math.min(d, Math.abs(r - k));
  if (r > R.single && r < R.d1) {
    let w = Math.atan2(x, -y) * 180 / Math.PI + 9; w = ((w % 18) + 18) % 18;
    d = Math.min(d, r * Math.sin(rad(Math.min(w, 18 - w))));
  }
  return d;
}

/* ---------- Bildhilfen ---------- */
function probe(b, x, y, o) {
  const W = b.width, x0 = Math.floor(x), y0 = Math.floor(y);
  if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= b.height - 1) return false;
  const fx = x - x0, fy = y - y0, i = (y0 * W + x0) * 4, D = b.data;
  for (let c = 0; c < 3; c++)
    o[c] = (D[i + c] * (1 - fx) + D[i + 4 + c] * fx) * (1 - fy) + (D[i + W * 4 + c] * (1 - fx) + D[i + W * 4 + 4 + c] * fx) * fy;
  return true;
}
function verkleinere(b, f) {
  if (f <= 1) return b;
  const W = Math.floor(b.width / f), H = Math.floor(b.height / f), D = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, l = 0, n = 0;
    for (let v = Math.floor(y * f); v < Math.floor((y + 1) * f); v++) for (let u = Math.floor(x * f); u < Math.floor((x + 1) * f); u++) {
      const i = (v * b.width + u) * 4; r += b.data[i]; g += b.data[i + 1]; l += b.data[i + 2]; n++;
    }
    const k = (y * W + x) * 4; D[k] = r / n; D[k + 1] = g / n; D[k + 2] = l / n; D[k + 3] = 255;
  }
  return { width: W, height: H, data: D };
}
function gebiete(maske, W, H, min) {
  const lab = new Int32Array(W * H), st = new Int32Array(W * H), aus = [];
  for (let s = 0; s < W * H; s++) {
    if (!maske[s] || lab[s]) continue;
    const id = aus.length + 1; let n = 0, sx = 0, sy = 0, k = 0;
    st[k++] = s; lab[s] = id;
    while (k) {
      const p = st[--k], x = p % W, y = (p / W) | 0; n++; sx += x; sy += y;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        const a = x + u, c = y + v, q = c * W + a;
        if (a >= 0 && c >= 0 && a < W && c < H && maske[q] && !lab[q]) { lab[q] = id; st[k++] = q; }
      }
    }
    aus.push({ id, n, x: sx / n, y: sy / n });
  }
  return { lab, liste: aus.filter(g => g.n >= min) };
}

/* ---------- Board finden ---------- */
const istRot = (r, g, b) => r > 45 && r > 1.45 * g && r > 1.35 * b;
const istGruen = (r, g, b) => g > 25 && g > 1.12 * r && g > 1.02 * b;
// Anteil der Ringfelder mit der richtigen Farbe, 0..1
function passung(bild, H) {
  const o = [0, 0, 0]; let gut = 0, n = 0;
  for (let s = 0; s < 20; s++) for (const r of [103, 166]) for (const dw of [-5, 0, 5]) {
    const p = polar(r, s * 18 + dw), q = wende(H, p[0], p[1]); n++;
    if (!probe(bild, q[0], q[1], o)) continue;
    if (s % 2 === 0 ? istRot(...o) : istGruen(...o)) gut++;
  }
  return gut / n;
}
function findeBoard(voll) {
  const f = Math.max(1, Math.max(voll.width, voll.height) / 800), b = verkleinere(voll, f), W = b.width, H = b.height;
  const rot = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) rot[i] = istRot(b.data[i * 4], b.data[i * 4 + 1], b.data[i * 4 + 2]) ? 1 : 0;
  const P = gebiete(rot, W, H, 8).liste.filter(g => g.n < W * H * .02).sort((a, c) => c.n - a.n).slice(0, 45);
  if (P.length < 7) return null;
  let best = null, samen = 7;
  const zufall = () => (samen = (samen * 16807) % 2147483647) / 2147483647;
  for (let it = 0; it < 5000; it++) {
    const w = new Set(); while (w.size < 5) w.add(Math.floor(zufall() * P.length));
    const e = ellipse([...w].map(i => P[i]), W);
    if (!e || e.a > W || e.b < 15 || e.b / e.a < .25) continue;
    const ein = P.filter(p => Math.abs(Math.hypot(...e.rund(p.x, p.y)) - 1) < .035);
    if (ein.length < 7 || ein.length < (best ? best.n : 0) - 1) continue;
    // Drehung: rote Felder liegen alle 36°, die 20 liegt am nächsten bei oben
    const w0 = ein.map(p => { const [u, v] = e.rund(p.x, p.y); return Math.atan2(u, -v) * 180 / Math.PI; });
    let cs = 0, sn = 0; for (const x of w0) { cs += Math.cos(rad(x * 10)); sn += Math.sin(rad(x * 10)); }
    const ph = Math.atan2(sn, cs) * 180 / Math.PI / 10;
    const von = ein.map((p, i) => polar(166, Math.round((w0[i] - ph) / 36) * 36)), nach = ein.map(p => [p.x, p.y]);
    if (new Set(von.map(String)).size < 6) continue;
    let h = homographie(von, nach); if (!h) continue;
    let g = passung(b, h);
    if (!best || g > best.g) best = { g, h, n: ein.length };
    if (g > .93) break;
  }
  if (!best || best.g < .45) return null;
  let h = mal([f, 0, 0, 0, f, 0, 0, 0, 1], best.h);
  const v = verfeinere(voll, h, 8);
  if (v) h = v.H;
  const g = passung(voll, h);
  return g < .6 ? null : { H: norm(h), guete: g };
}
function ellipse(p, skala) {
  const A = [], z = [];
  for (const q of p) { const x = q.x / skala, y = q.y / skala; A.push([x * x, x * y, y * y, x, y]); z.push(1); }
  const k = loese(A, z); if (!k) return null;
  let [a, b, c, d, e] = k; const det = 4 * a * c - b * b;
  if (det <= 1e-9) return null;
  const x0 = (b * e - 2 * c * d) / det, y0 = (b * d - 2 * a * e) / det;
  const s = 1 + a * x0 * x0 + b * x0 * y0 + c * y0 * y0;
  a /= s; b /= s; c /= s; if (a <= 0 || c <= 0) return null;
  // symmetrische Wurzel, damit "oben" erhalten bleibt
  const dd = a * c - b * b / 4; if (dd <= 0) return null;
  const wd = Math.sqrt(dd), t = Math.sqrt(a + c + 2 * wd), m11 = (a + wd) / t, m22 = (c + wd) / t, m12 = b / 2 / t;
  const tr = a + c, q = Math.sqrt(Math.max(0, tr * tr / 4 - dd)), l1 = tr / 2 + q, l2 = tr / 2 - q;
  return {
    a: skala / Math.sqrt(l2), b: skala / Math.sqrt(l1),
    rund: (x, y) => { const u = x / skala - x0, v = y / skala - y0; return [m11 * u + m12 * v, m12 * u + m22 * v]; }
  };
}
// Passt die Lage an die echten Feldgrenzen im Bild an (Gauß-Newton, Abstand quer zur Grenze in mm)
function verfeinere(bild, H0, weite) {
  let H = norm(H0.slice()), rms = null, anzahl = 0;
  const M = [];
  for (let s = 0; s < 20; s++) {
    for (const r of [R.t0, R.t1, R.d0, R.d1]) for (const dw of [-5, 0, 5]) { const p = polar(r, s * 18 + dw), n = polar(1, s * 18 + dw); M.push([p, n]); }
    for (const r of [35, 55, 75, 90, 118, 135, 150]) { const w = s * 18 + 9; M.push([polar(r, w), polar(1, w + 90)]); }
  }
  for (let it = 0; it < 7; it++) {
    const w = Math.max(3, (weite || 5) * Math.pow(.7, it)), st = .4, n = Math.ceil(w / st), mess = [];
    for (const [p, nr] of M) {
      const pr = []; let ok = true;
      for (let k = -n - 2; k <= n + 2 && ok; k++) {
        const q = wende(H, p[0] + nr[0] * k * st, p[1] + nr[1] * k * st), o = [0, 0, 0];
        ok = probe(bild, q[0], q[1], o); pr.push(o);
      }
      if (!ok) continue;
      // Schwerpunkt der Farbänderung
      let s = 0, sk = 0, mx = 0;
      const g = [];
      for (let i = 2; i < pr.length - 2; i++) {
        let d = 0; for (let c = 0; c < 3; c++) d += Math.abs(pr[i + 2][c] + pr[i + 1][c] - pr[i - 1][c] - pr[i - 2][c]);
        g.push(d); mx = Math.max(mx, d);
      }
      if (mx < 50) continue;
      g.forEach((d, i) => { if (d > mx * .55) { s += d; sk += d * (i - n); } });
      mess.push([p, nr, sk / s * st]);
    }
    if (mess.length < 60) return null;
    // Korrektur als kleine Homographie im Board-Raum: p -> p + delta(p)
    const A = Array.from({ length: 8 }, () => new Array(8).fill(0)), b = new Array(8).fill(0);
    let q2 = 0, qn = 0;
    const med = mess.map(m => Math.abs(m[2])).sort((a, c) => a - c)[mess.length >> 1], grenz = Math.max(.8, med * 2.5);
    for (const [p, nr, d] of mess) {
      const g = Math.abs(d) < grenz ? 1 : grenz / Math.abs(d) * .2;
      const x = p[0] / 170, y = p[1] / 170;
      const z = [nr[0] * x, nr[0] * y, nr[0], nr[1] * x, nr[1] * y, nr[1], -(nr[0] * x + nr[1] * y) * x, -(nr[0] * x + nr[1] * y) * y];
      for (let i = 0; i < 8; i++) { b[i] += g * z[i] * d; for (let j = 0; j < 8; j++) A[i][j] += g * z[i] * z[j]; }
      if (g === 1) { q2 += d * d; qn++; }
    }
    for (let i = 0; i < 8; i++) A[i][i] += 1e-3;
    const k = loese(A, b); if (!k) return null;
    const e = 1 / 170, D = [1 + k[0] * e, k[1] * e, k[2], k[3] * e, 1 + k[4] * e, k[5], k[6] * e * e, k[7] * e * e, 1];
    H = norm(mal(H, D)); rms = Math.sqrt(q2 / qn); anzahl = qn;
  }
  return { H, rms, anzahl };
}

// Anteil dunkler Stellen auf den hellen Feldern: leer fast 0, mit steckenden Darts deutlich mehr
function belegt(bild, H) {
  const o = [0, 0, 0], h = [];
  for (let s = 1; s < 20; s += 2) { const f = []; for (const r of [35, 42, 49, 56, 63, 70, 77, 84, 91, 114, 121, 128, 135, 142, 149, 155]) for (const w of r < 60 ? [-4, 0, 4] : [-6, -3, 0, 3, 6]) { const q = wende(H, ...polar(r, s * 18 + w)); if (probe(bild, q[0], q[1], o)) f.push(o[0] + o[1]); } if (f.length < 20) continue; const m = [...f].sort((a, b) => a - b)[Math.floor(f.length * .7)]; for (const x of f) h.push(x < m * .5 ? 1 : 0); }
  return h.length ? h.reduce((a, b) => a + b, 0) / h.length : 0;
}

/* ---------- Kameralage ---------- */
// Liefert eine Funktion: Board-Punkt (x,y) + Höhe z über dem Board -> Bildpunkt
function kamera(H, W, Hh) {
  const cx = W / 2, cy = Hh / 2, G = mal([1, 0, -cx, 0, 1, -cy, 0, 0, 1], H);
  const h1 = [G[0], G[3], G[6]], h2 = [G[1], G[4], G[7]], h3 = [G[2], G[5], G[8]];
  const L = Math.max(W, Hh);
  let f = null;
  const z = h1[2] * h2[2], f2 = -(h1[0] * h2[0] + h1[1] * h2[1]) / z;
  const n = h1[2] * h1[2] - h2[2] * h2[2], f3 = (h2[0] * h2[0] + h2[1] * h2[1] - h1[0] * h1[0] - h1[1] * h1[1]) / n;
  const kand = [[f2, Math.abs(z)], [f3, Math.abs(n)]].filter(k => k[0] > 0 && isFinite(k[0]));
  if (kand.length) { kand.sort((a, b) => b[1] - a[1]); f = Math.sqrt(kand[0][0]); }
  if (!f || f < L * .55 || f > L * 1.6) f = L * .8;
  const r1 = [h1[0] / f, h1[1] / f, h1[2]], r2 = [h2[0] / f, h2[1] / f, h2[2]];
  const s = 2 / (Math.hypot(...r1) + Math.hypot(...r2));
  const a = r1.map(v => v * s), b = r2.map(v => v * s), t = [h3[0] / f * s, h3[1] / f * s, h3[2] * s];
  // Board-Normale zur Kamera hin: x rechts, y unten -> z zeigt ins Board, also negativ
  const nz = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]].map(v => -v);
  const proj = (x, y, h) => {
    const X = [0, 1, 2].map(i => a[i] * x + b[i] * y + nz[i] * h + t[i]);
    return [cx + f * X[0] / X[2], cy + f * X[1] / X[2]];
  };
  const C = [a, b, nz].map(v => -(v[0] * t[0] + v[1] * t[1] + v[2] * t[2]));
  return { f, proj, ort: C, winkel: Math.acos(Math.min(1, Math.abs(C[2]) / Math.hypot(...C))) * 180 / Math.PI };
}

/* ---------- Wackeln ausgleichen ---------- */
// Ein Handy auf dem Stativ wackelt bei jedem Schritt und jedem Treffer. Jedes neue Bild wird deshalb auf das
// Vergleichsbild gelegt. p: 8 Zahlen, Verschiebung in Bildbreiten: dx = p0+p1X+p2Y+p6XX+p7XY, dy = p3+p4X+p5Y+p6XY+p7YY
function grauStufen(b) {
  const n = b.width * b.height; let g = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++, k += 4) g[i] = b.data[k + 3] ? (b.data[k] + 2 * b.data[k + 1] + b.data[k + 2]) / 4 : -1;
  const S = [{ W: b.width, H: b.height, g }];
  while (S[S.length - 1].W > 70) {
    const a = S[S.length - 1], W = a.W >> 1, H = a.H >> 1, q = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = 2 * y * a.W + 2 * x, A = a.g[i], B = a.g[i + 1], C = a.g[i + a.W], D = a.g[i + a.W + 1]; q[y * W + x] = A < 0 || B < 0 || C < 0 || D < 0 ? -1 : (A + B + C + D) / 4; }
    S.push({ W, H, g: q });
  }
  return S;
}
// Sucht p so, dass b(x + d(x)) auf a(x) passt. Was sich wirklich geändert hat (Darts, Hände), zählt kaum mit.
function deckung(A, B, p0, feinste) {
  let p = (p0 || [0, 0, 0, 0, 0, 0, 0, 0]).slice(), rest = 99;
  const grob = Math.min(A.length, B.length) - 1;
  for (let l = grob; l >= (feinste || 0); l--) {
    const { W, H, g: a } = A[l], b = B[l].g, sp = Math.max(1, Math.round(Math.sqrt(W * H / 7000)));
    // grob nur schieben, dann auch drehen und zoomen, Perspektive nur im großen Bild
    const I = [0, 3, ...(l < grob ? [1, 2, 4, 5] : []), ...(l <= 1 && W > 500 ? [6, 7] : []), 8, 9], N = I.length;
    let gr = 25;
    for (let it = 0; it < (l === grob ? 12 : 5); it++) {
      const M = Array.from({ length: N }, () => new Float64Array(N)), v = new Float64Array(N), J = new Float64Array(10), R = [];
      for (let y = 2; y < H - 2; y += sp) for (let x = 2; x < W - 2; x += sp) {
        const va = a[y * W + x]; if (va < 0 || va > 250) continue;
        const X = x / W - .5, Y = (y - H / 2) / W;
        const u = x + W * (p[0] + p[1] * X + p[2] * Y + p[6] * X * X + p[7] * X * Y), w = y + W * (p[3] + p[4] * X + p[5] * Y + p[6] * X * Y + p[7] * Y * Y);
        const x0 = Math.floor(u), y0 = Math.floor(w); if (x0 < 1 || y0 < 1 || x0 >= W - 2 || y0 >= H - 2) continue;
        const i = y0 * W + x0, fx = u - x0, fy = w - y0, b0 = b[i], b1 = b[i + 1], b2 = b[i + W], b3 = b[i + W + 1]; if (b0 < 0 || b1 < 0 || b2 < 0 || b3 < 0) continue;
        const vb = (b0 * (1 - fx) + b1 * fx) * (1 - fy) + (b2 * (1 - fx) + b3 * fx) * fy;
        const gx = ((b[i + 1] - b[i - 1]) * (1 - fx) + (b[i + 2] - b[i]) * fx) / 2 * W, gy = ((b[i + W] - b[i - W]) * (1 - fy) + (b[i + 2 * W] - b[i]) * fy) / 2 * W, e = va - vb;
        J[0] = gx; J[1] = gx * X; J[2] = gx * Y; J[3] = gy; J[4] = gy * X; J[5] = gy * Y; J[6] = X * (gx * X + gy * Y); J[7] = Y * (gx * X + gy * Y); J[8] = -va; J[9] = -50;
        // erst mit der Helligkeit vom letzten Durchgang vergleichen, dann gewichten
        const ee = e + (hell0[0] * va + hell0[1] * 50), z = ee / gr, g = 1 / (1 + z * z); R.push(Math.abs(ee)); const gg = g * g;
        for (let m = 0; m < N; m++) { const q = gg * J[I[m]]; v[m] += q * e; for (let n = m; n < N; n++) M[m][n] += q * J[I[n]]; }
      }
      if (R.length < 300) return null;
      for (let m = 0; m < N; m++) { for (let n = 0; n < m; n++) M[m][n] = M[n][m]; M[m][m] *= 1.0001; M[m][m] += 1e-3; }
      const k = loese(M.map(z => [...z]), [...v]); if (!k || !k.every(isFinite)) return null;
      for (let m = 0; m < N - 2; m++) p[I[m]] += k[m];
      hell0[0] = k[N - 2]; hell0[1] = k[N - 1];
      R.sort((c, d) => c - d); rest = R[R.length >> 1]; gr = Math.max(4, rest * 3);
      if (Math.hypot(...k.slice(0, N - 2)) * W < .03) break;
    }
  }
  hell0[0] = hell0[1] = 0;
  return p.some(x => Math.abs(x) > .25) ? null : { p, rest };
}
const hell0 = [0, 0];
function lege(b, p) {
  const { width: W, height: H, data: D } = b, Z = new Uint8ClampedArray(W * H * 4);
  if (Math.hypot(p[0], p[3]) * W + Math.hypot(...p.slice(1)) * W * .3 < .08) return b;
  for (let y = 0; y < H; y++) { const Y = (y - H / 2) / W; for (let x = 0; x < W; x++) {
    const X = x / W - .5, u = x + W * (p[0] + p[1] * X + p[2] * Y + p[6] * X * X + p[7] * X * Y), w = y + W * (p[3] + p[4] * X + p[5] * Y + p[6] * X * Y + p[7] * Y * Y);
    const x0 = Math.floor(u), y0 = Math.floor(w); if (x0 < 0 || y0 < 0 || x0 >= W - 1 || y0 >= H - 1) continue;
    const fx = u - x0, fy = w - y0, i = (y0 * W + x0) * 4, k = (y * W + x) * 4, a = (1 - fx) * (1 - fy), c = fx * (1 - fy), d = (1 - fx) * fy, e = fx * fy, s = W * 4;
    if (!D[i + 3] || !D[i + 7] || !D[i + s + 3] || !D[i + s + 7]) continue;
    for (let q = 0; q < 3; q++) Z[k + q] = D[i + q] * a + D[i + 4 + q] * c + D[i + s + q] * d + D[i + s + 4 + q] * e + .5; Z[k + 3] = 255;
  } }
  return { width: W, height: H, data: Z };
}

/* ---------- Unterschied zweier Bilder ---------- */
// Gleicht Helligkeit/Weißabgleich aus und liefert Stärke (0..255) und Schatten-Kennung
function unterschied(alt, neu, kante = .2) {
  const W = alt.width, H = alt.height, n = W * H, a = alt.data, b = neu.data, g = [1, 1, 1];
  const sch = Math.max(1, Math.floor(n / 6000));
  for (let c = 0; c < 3; c++) {
    const v = [];
    for (let i = 0; i < n; i += sch) { const p = a[i * 4 + c], q = b[i * 4 + c]; if (a[i * 4 + 3] && b[i * 4 + 3] && p > 25 && p < 240 && q > 8 && q < 250) v.push(q / p); }
    if (v.length > 50) { v.sort((x, y) => x - y); g[c] = v[v.length >> 1]; }
  }
  // Kunstlicht flackert: helle und dunkle Streifen wandern quer durchs Bild. Ausgleich je Streifen, in beiden Richtungen.
  const streif = (L, Q, px, vor) => {
    const B = Math.min(48, L >> 3), w = L / B, r = new Float32Array(B).fill(1), sq = Math.max(1, Math.floor(Q * w / 400 / 2)), sl = Math.max(1, Math.floor(w / 3));
    for (let s = 0; s < B; s++) { const v = []; for (let l = Math.floor(s * w); l < Math.floor((s + 1) * w); l += sl) for (let q = (l * 7) % sq; q < Q; q += sq) { const k = px(l, q) * 4; if (!a[k + 3] || !b[k + 3]) continue; const A = a[k] * g[0] + a[k + 1] * g[1], z = b[k] + b[k + 1]; if (A > 70 && A < 470 && z > 16) v.push(z / A / (vor ? vor[q] : 1)); } if (v.length > 25) { v.sort((x, y) => x - y); r[s] = v[v.length >> 1]; } else r[s] = 0; }
    for (let s = 0; s < B; s++) if (!r[s]) { let d = 1; while (d < B && !(r[s - d] > 0) && !(r[s + d] > 0)) d++; r[s] = -(r[s - d] > 0 ? r[s - d] : r[s + d] > 0 ? r[s + d] : 1); }
    const e = Array.from(r, Math.abs), aus = new Float32Array(L);
    const m = e.map((x, s) => (e[Math.max(0, s - 1)] + 2 * x + e[Math.min(B - 1, s + 1)]) / 4);
    for (let l = 0; l < L; l++) { const z = Math.max(0, Math.min(B - 1, (l + .5) / w - .5)), i = Math.floor(z), f = z - i; aus[l] = Math.max(.6, Math.min(1.6, m[i] * (1 - f) + m[Math.min(B - 1, i + 1)] * f)); }
    return aus;
  };
  const zy = streif(H, W, (l, q) => l * W + q), zx = streif(W, H, (l, q) => q * W + l, zy);
  // Weiche Schatten (jemand bewegt sich vor der Lampe) ändern große Flächen gleichmäßig, ein Dart ist schmal.
  // Die örtliche Helligkeit im Umkreis von rund 5 cm wird deshalb angeglichen.
  const G = Math.max(2, Math.round(W / 110)), gw = Math.ceil(W / G), gh = Math.ceil(H / G), ia = new Float64Array((gw + 1) * (gh + 1)), ib = new Float64Array((gw + 1) * (gh + 1)), feld = new Float32Array(gw * gh), rr = Math.max(3, Math.round(gw / 14));
  for (let y = 0; y < gh; y++) { let sa = 0, sb = 0; for (let x = 0; x < gw; x++) {
    const px = Math.min(W - 1, x * G + (G >> 1)), py = Math.min(H - 1, y * G + (G >> 1)), k = (py * W + px) * 4;
    if (a[k + 3] && b[k + 3]) { sa += (a[k] * g[0] + a[k + 1] * g[1] + a[k + 2] * g[2]) * zy[py] * zx[px] + 6; sb += b[k] + b[k + 1] + b[k + 2] + 6; }
    const i = (y + 1) * (gw + 1) + x + 1; ia[i] = ia[i - gw - 1] + sa; ib[i] = ib[i - gw - 1] + sb;
  } }
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const x0 = Math.max(0, x - rr), x1 = Math.min(gw, x + rr + 1), y0 = Math.max(0, y - rr), y1 = Math.min(gh, y + rr + 1), s = I => I[y1 * (gw + 1) + x1] - I[y0 * (gw + 1) + x1] - I[y1 * (gw + 1) + x0] + I[y0 * (gw + 1) + x0], A = s(ia);
    feld[y * gw + x] = A > 0 ? Math.max(.4, Math.min(2, s(ib) / A)) : 1;
  }
  // Gleichmäßiges Licht: nichts angleichen, sonst verfälscht der Dart selbst seine Umgebung
  { const q = Array.from(feld).sort((x, y) => x - y); if (q[Math.floor(q.length * .05)] > .93 && q[Math.floor(q.length * .95)] < 1.07) feld.fill(1); }
  // Dunkles Zimmer: rechnerisch aufhellen, sonst gehen dunkle Darts unter
  const hs = []; for (let i = 0; i < n; i += sch) if (a[i * 4 + 3]) hs.push(Math.max(a[i * 4], a[i * 4 + 1], a[i * 4 + 2])); hs.sort((x, y) => x - y);
  const licht = Math.max(1, Math.min(4, 170 / (hs[Math.floor(hs.length * .93)] || 170)));
  // Erst glätten, dann vergleichen: das Rauschen hebt sich auf, dünne Spitzen bleiben
  const D = new Float32Array(n), roh = new Float32Array(n), sh = new Uint8Array(n), st = W * 4;
  const gl = (d, k) => (4 * d[k] + 2 * (d[k - 4] + d[k + 4] + d[k - st] + d[k + st]) + d[k - st - 4] + d[k - st + 4] + d[k + st - 4] + d[k + st + 4]) / 16;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x, k = i * 4, fx4 = Math.min(gw - 1.001, Math.max(0, x / G - .5)), fy4 = Math.min(gh - 1.001, Math.max(0, y / G - .5)), xi = fx4 | 0, yi = fy4 | 0, xf = fx4 - xi, yf = fy4 - yi, fi = yi * gw + xi, st4 = zy[y] * zx[x] * ((feld[fi] * (1 - xf) + feld[fi + 1] * xf) * (1 - yf) + (feld[fi + gw] * (1 - xf) + feld[fi + gw + 1] * xf) * yf);
    if (!(a[k + 3] && b[k + 3] && a[k - 1] && b[k - 1] && a[k + 7] && b[k + 7] && a[k + 3 - st] && b[k + 3 - st] && a[k + 3 + st] && b[k + 3 + st])) continue;
    let m = 0, kn = 0, mi = 9, ma = 0, hl = 0, auf = -99;
    for (let c = 0; c < 3; c++) {
      const p = Math.min(255, gl(a, k + c) * g[c] * st4 * licht), q = Math.min(255, gl(b, k + c) * licht), d = q - p; kn = Math.max(kn, Math.abs(a[k + 4 + c] - a[k - 4 + c]) + Math.abs(a[k + st + c] - a[k - st + c])); if (Math.abs(d) > m) m = Math.abs(d); if (d > auf) auf = d; if (p > hl) hl = p;
      const r = (q + 4) / (p + 4); if (r < mi) mi = r; if (r > ma) ma = r;
    }
    roh[i] = m; D[i] = Math.max(0, m - kante * kn * licht * .5);   // an scharfen Kanten bleibt beim Wackeln immer ein Rest
    // Schatten: alle Farben gleichmäßig dunkler. Auf Schwarz reicht "dunkler", die Farbe sagt dort nichts.
    sh[i] = (ma < .97 && mi > .3 && ma - mi < .1 && ma / mi < 1.16) || (hl < 60 && auf < -1) ? 1 : 0;
  }
  const pr = []; for (let i = 0; i < n; i += sch) if (a[i * 4 + 3] && b[i * 4 + 3]) pr.push(roh[i]); pr.sort((x, y) => x - y);
  const rausch = pr[pr.length >> 1] || 0;
  return { D, sh, rausch, W, H, schwelle: Math.max(10, rausch * 4.5), gain: g, licht };
}

/* ---------- Dartspitze ---------- */
// alt/neu: Bildausschnitte vor/nach dem Wurf, H: Board->Ausschnitt, kam: kamera(H,...) 
// leer: Board ohne Darts (optional), damit Verdeckung durch frühere Darts erkannt wird
// zwang: lieber ein unsicherer Treffer als keiner (wenn sich sicher etwas Dartgroßes geändert hat)
function findeDart(alt, neu, H, kam, leer, zwang) {
  const u = unterschied(alt, neu), { D, sh, W, H: Hh } = u, Hi = inv(H), T = u.schwelle;
  const m0 = wende(H, 0, 0), m1 = wende(H, 100, 0), m2 = wende(H, 0, 100);
  const pxmm = Math.sqrt(Math.abs((m1[0] - m0[0]) * (m2[1] - m0[1]) - (m1[1] - m0[1]) * (m2[0] - m0[0]))) / 100;
  const maske = new Uint8Array(W * Hh);
  let flaeche = 0;
  for (let i = 0; i < maske.length; i++) if (D[i] > T) { maske[i] = 1; flaeche++; }
  const mm2 = flaeche / (pxmm * pxmm);
  // Lücken schließen, Gebiete bilden, kleine Flecken (wackelnde Drähte, alte Darts) weg
  const r = Math.max(1, Math.round(1.6 * pxmm)), zu = dehne(maske, W, Hh, r);
  const g = gebiete(zu, W, Hh, 20 * pxmm * pxmm), masse = new Map();
  for (let i = 0; i < maske.length; i++) if (maske[i] && g.lab[i]) masse.set(g.lab[i], (masse.get(g.lab[i]) || 0) + (sh[i] ? .3 : 1) * Math.min(D[i], 80));
  const info = { flaeche: mm2, pxmm, rausch: u.rausch, u };
  let haupt = null; for (const q of g.liste) { q.m = masse.get(q.id) || 0; if (!haupt || q.m > haupt.m) haupt = q; }
  if (!haupt || haupt.m < (zwang ? 30 : 60) * pxmm * pxmm * 25) return { ...info, dart: null };
  // Hier stecken schon Darts: Lücken in der neuen Linie sind dort normal
  let belegt = null;
  if (leer && leer !== alt) { const v = unterschied(leer, alt); belegt = new Uint8Array(W * Hh); for (let i = 0; i < belegt.length; i++) if (v.D[i] > v.schwelle && !v.sh[i]) belegt[i] = 1; }
  // Punkte aller Gebiete in Reichweite, grobe Liniensuche (Radon)
  const dabei = new Set(g.liste.filter(q => q.m > haupt.m * .04 && Math.hypot(q.x - haupt.x, q.y - haupt.y) < 170 * pxmm).map(q => q.id));
  const X = [], Y = [], G = [];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (maske[i] && dabei.has(g.lab[i])) { X.push(x); Y.push(y); G.push((sh[i] ? .25 : 1) * Math.min(D[i], 60)); }
  }
  const n = X.length, sprung = Math.max(1, Math.floor(n / 5000)), sx = haupt.x, sy = haupt.y, bin = Math.max(1.5, 2.2 * pxmm);
  const hell = (x, y) => { const i = Math.round(y) * W + Math.round(x); return x >= 1 && y >= 1 && x < W - 1 && y < Hh - 1 ? D[i] * (sh[i] ? .08 : 1) : 0; };
  // Wie hell(), aber auf einer Linie (nx,ny = quer dazu): die dünne graue Stahlspitze sieht farblich aus
  // wie Schatten, ist aber ein schmaler Strich. Schatten ist breit und weich.
  const strich = (x, y, nx, ny) => {
    const v = hell(x, y), i = Math.round(y) * W + Math.round(x);
    if (!v || !sh[i]) return v;
    const a = 3.6 * pxmm, l = D[Math.round(y + ny * a) * W + Math.round(x + nx * a)] || 0, r = D[Math.round(y - ny * a) * W + Math.round(x - nx * a)] || 0;
    return Math.max(l, r) < D[i] * .5 ? D[i] * .8 : v;
  };
  const zugedeckt = (x, y) => { const i = Math.round(y) * W + Math.round(x); return belegt && x >= 1 && y >= 1 && x < W - 1 && y < Hh - 1 && belegt[i]; };
  // Dunkler Dart auf schwarzem Feld ist fast unsichtbar: eine Lücke sagt dort wenig aus
  const dunkel = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 4; return x >= 1 && y >= 1 && x < W - 1 && y < Hh - 1 && Math.max(alt.data[i], alt.data[i + 1], alt.data[i + 2]) * u.licht < 62; };
  const tief = Math.max(9, T * .55);
  // 1) Kandidaten-Linien: viel veränderte Fläche auf einem schmalen Streifen
  const linien = [];
  const streifen = w => {
    const c = Math.cos(rad(w)), s = Math.sin(rad(w)), h = new Map();
    for (let i = 0; i < n; i += sprung) { const k = Math.round((-(X[i] - sx) * s + (Y[i] - sy) * c) / bin); h.set(k, (h.get(k) || 0) + G[i]); }
    return h;
  };
  for (let w = 0; w < 180; w += 3) { const h = streifen(w); for (const [k, v0] of h) linien.push({ grad: w, off: k * bin, m: v0 + .6 * ((h.get(k - 1) || 0) + (h.get(k + 1) || 0)) }); }
  linien.sort((p, q) => q.m - p.m);
  const kand = [];
  for (const l of linien) {
    if (kand.length >= 26 || l.m < linien[0].m * .3) break;
    if (!kand.some(k => { let d = Math.abs(k.grad - l.grad), o = l.off; if (d > 90) { d = 180 - d; o = -o; } return d < 7 && Math.abs(k.off - o) < bin * 2.5; })) kand.push(l);
  }
  for (const l of kand) for (const dw of [-2, -1, 1, 2]) { const h = streifen(l.grad + dw); for (const k0 of [-1, 0, 1]) { const k = Math.round(l.off / bin) + k0, m = (h.get(k) || 0) + .6 * ((h.get(k - 1) || 0) + (h.get(k + 1) || 0)); if (m > l.m) { l.m = m; l.neu = [l.grad + dw, k * bin]; } } }
  for (const l of kand) if (l.neu) [l.grad, l.off] = l.neu;
  // 2) Jede Linie gegen das 3D-Modell eines Darts prüfen: Länge und Richtung, die von dieser
  //    Kamera aus möglich sind, Flight hinten breit, vorne schmal, hinter der Spitze nichts mehr
  let summe = 0; for (let i = 0; i < n; i += sprung) summe += G[i];
  const modell = (x, y, ex, ey) => {                 // (ex,ey): Richtung Spitze -> Flight
    const q = wende(Hi, x, y); let gw = 0, gl = 0, mx = 0;
    for (let a = -12; a <= 32; a += 4) for (let c = -18; c <= 18; c += 4.5) {
      const sa = Math.sin(rad(a)), ca = Math.cos(rad(a)), sc = Math.sin(rad(c)), L = 150;
      const e = kam.proj(q[0] + L * sc * ca, q[1] - L * sa, L * ca * Math.cos(rad(c))), ux = e[0] - x, uy = e[1] - y, ul = Math.hypot(ux, uy);
      const fehl = ul < 1 ? 0 : Math.acos(Math.max(-1, Math.min(1, (ux * ex + uy * ey) / ul))) * 180 / Math.PI;
      const pr = Math.exp(-(((a - 10) / 14) ** 2) - (c / 11) ** 2), g = pr * Math.exp(-((fehl / 4) ** 2)); gw += g; gl += g * ul; mx = Math.max(mx, g);
    }
    return { l: gw > 1e-6 ? gl / gw : 0, p: mx };
  };
  let best = { s: -9 };
  const sw = 1.5 * pxmm;
  for (const l of kand) for (const sgn of [1, -1]) {
    const ux = Math.cos(rad(l.grad)) * sgn, uy = Math.sin(rad(l.grad)) * sgn;   // zur Spitze hin
    const qx = sx - Math.sin(rad(l.grad)) * l.off, qy = sy + Math.cos(rad(l.grad)) * l.off;
    const ts = []; for (let i = 0; i < n; i += sprung) { const a = X[i] - qx, c = Y[i] - qy; if (Math.abs(-a * uy + c * ux) < 3 * pxmm) ts.push(a * ux + c * uy); }
    if (ts.length < 5) continue;
    ts.sort((a, c) => a - c); const t0 = ts[Math.floor(ts.length * .01)], t1 = ts[Math.floor(ts.length * .99)];
    const mo = [t0, (t0 + t1) / 2, t1].map(t => modell(qx + ux * t, qy + uy * t, -ux, -uy));
    if (Math.max(mo[0].p, mo[1].p, mo[2].p) < .02) continue;
    // Deckung entlang der Linie (Präfixsummen)
    const von = t0 - 20 * pxmm, N = Math.ceil((t1 - von + 40 * pxmm) / sw), S = [0], V = [0];
    for (let i = 0; i < N; i++) {
      const t = von + i * sw, x = qx + ux * t, y = qy + uy * t; let m = 0;
      for (let q = -1.6 * pxmm; q <= 1.6 * pxmm; q += Math.max(.8, .5 * pxmm)) m = Math.max(m, strich(x - uy * q, y + ux * q, -uy, ux));
      const z = m < tief && (zugedeckt(x, y) || x < 1 || y < 1 || x >= W - 1 || y >= Hh - 1);   // verdeckt oder außerhalb des Bilds
      S.push(S[i] + (m >= tief ? 1 : z ? .5 : dunkel(x, y) ? -.3 : -1.2)); V.push(V[i] + (m >= tief && !zugedeckt(x, y) ? 1 : 0));
    }
    // Masse nach Lage zur Linie: schmal (|q|<4mm) und breit (Flight, |q|<24mm)
    const eng = new Float64Array(N + 1), weit = new Float64Array(N + 1);
    for (let i = 0; i < n; i += sprung) { const a = X[i] - qx, c = Y[i] - qy, q = Math.abs(-a * uy + c * ux) / pxmm; if (q > 24) continue; const k = Math.floor((a * ux + c * uy - von) / sw); if (k < 0 || k >= N) continue; if (q < 4) eng[k + 1] += G[i]; else weit[k + 1] += G[i]; }
    for (let i = 1; i <= N; i++) { eng[i] += eng[i - 1]; weit[i] += weit[i - 1]; }
    const g = (A, a, c) => A[Math.max(0, Math.min(N, Math.round(c)))] - A[Math.max(0, Math.min(N, Math.round(a)))];
    for (let t = t0 + 12 * pxmm; t <= t1 + 3 * pxmm; t += sw) {
      const f = (t - t0) / (t1 - t0 + 1) * 2, m = f < 1 ? [mo[0], mo[1], f] : [mo[1], mo[2], Math.min(1, f - 1)];
      const lg = m[0].l * (1 - m[2]) + m[1].l * m[2], pr = m[0].p * (1 - m[2]) + m[1].p * m[2];
      if (lg < 14 * pxmm) continue;
      const k = (t - von) / sw, ln = lg / sw;
      const deck = g(S, k - ln, k) / ln, ueber = g(V, k + 2 * pxmm / sw, k + 14 * pxmm / sw) / (12 * pxmm / sw);
      const erkl = (g(eng, k - ln * 1.06, k + 1) + g(weit, k - ln * 1.06, k - ln * .68)) / summe;
      const s = deck + 1.3 * erkl + .35 * pr - .6 * ueber;
      if (s > best.s) best = { s, grad: l.grad, ux, uy, qx, qy, t, lg };
    }
  }
  if (best.s < (zwang ? -1 : .35)) return { ...info, dart: null, guete: best.s };
  let dx = best.ux, dy = best.uy, px = best.qx, py = best.qy;
  const t0 = best.t - best.lg, tMax = best.t + 22 * pxmm, tMin = best.t - 25 * pxmm;
  const halb = 2.6 * pxmm + 1;
  // 3) Feinsuche: Profil entlang der Achse, quer wird der Schwerpunkt genommen und die Achse nachgeführt
  const laufe = () => {
    let ende = t0, frei = 0; const pkt = [], luecke = 4 * pxmm;
    for (let t = t0; t < tMax && (t < tMin || t < ende + luecke + frei); t += .5) {
      let mw = 0, mk = 0, mx = 0;
      if (t > ende) { if (zugedeckt(px + dx * t, py + dy * t)) frei += .5; }
      for (let q = -halb; q <= halb; q += .5) { const v = strich(px + dx * t - dy * q, py + dy * t + dx * q, -dy, dx); if (v > tief) { mw += v; mk += v * q; } if (v > mx) mx = v; }
      if (mx > tief) { if (t > ende) { ende = t; frei = 0; } pkt.push([t, mk / mw, Math.min(mx, 60)]); }
    }
    return { t0, ende, pkt };
  };
  let L = laufe();
  for (let it = 0; it < 3; it++) {
    // Achse aus der vorderen Hälfte (Barrel + Spitze), da ist der Dart schmal und gerade
    const ab = L.ende - .62 * (L.ende - L.t0);
    let s = 0, st = 0, sq = 0, stt = 0, stq = 0;
    for (const [t, q, v] of L.pkt) if (t > ab) { s += v; st += v * t; sq += v * q; stt += v * t * t; stq += v * t * q; }
    const det = s * stt - st * st; if (s < 1 || Math.abs(det) < 1e-6) break;
    const m = Math.max(-.2, Math.min(.2, (s * stq - st * sq) / det)), c = (sq - m * st) / s;
    px += -dy * c; py += dx * c;
    const nx = dx - dy * m, ny = dy + dx * m, l = Math.hypot(nx, ny); dx = nx / l; dy = ny / l;
    L = laufe();
  }
  const laenge = (L.ende - L.t0) / pxmm;
  const spitze = [px + dx * L.ende, py + dy * L.ende], bo = wende(Hi, spitze[0], spitze[1]);
  // linie: Verlauf des Darts auf die Board-Ebene übertragen. Zwei Kameras -> Schnittpunkt ihrer Linien = Spitze.
  const linie = wende(Hi, px + dx * (L.ende - 20 * pxmm), py + dy * (L.ende - 20 * pxmm));
  const achse = [[px + dx * L.t0, py + dy * L.t0], spitze];
  if (laenge < (zwang ? 8 : 18)) return { ...info, dart: null, laenge };
  return { ...info, laenge, guete: best.s, dart: { x: bo[0], y: bo[1], linie, bild: spitze, achse, ...werte(bo[0], bo[1]), draht: drahtAbstand(bo[0], bo[1]) } };
}
function dehne(m, W, H, r) {
  const a = new Uint8Array(W * H), b = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) { let bis = -1; for (let x = 0; x < W + r; x++) { if (x < W && m[y * W + x]) bis = x + 2 * r; const z = x - r; if (x <= bis && z >= 0) a[y * W + z] = 1; if (x < r && x < W && m[y * W + x]) for (let k = 0; k <= Math.min(W - 1, x + r); k++) if (k >= x - r) a[y * W + k] = 1; } }
  for (let x = 0; x < W; x++) { let bis = -1; for (let y = 0; y < H + r; y++) { if (y < H && a[y * W + x]) bis = y + 2 * r; const z = y - r; if (y <= bis && z >= 0) b[z * W + x] = 1; } }
  return b;
}

/* ---------- Ablauf: still / Bewegung / Wurf / Darts gezogen ---------- */
// holeKlein() und holeGross() liefern Bilder desselben Ausschnitts. H: Board->großer Ausschnitt.
function mitte(L) {
  const n = L.length; if (n < 3) return L[n - 1];
  const a = L[0].data, D = new Uint8ClampedArray(a.length), v = [0, 0, 0, 0, 0];
  for (let i = 0; i < a.length; i++) { for (let j = 0; j < n; j++) { const x = L[j].data[i]; let q = j; while (q && v[q - 1] > x) { v[q] = v[q - 1]; q--; } v[q] = x; } D[i] = v[n >> 1]; }
  return { width: L[0].width, height: L[0].height, data: D };
}
class Ablauf {
  constructor(o) { Object.assign(this, o); this.neuStart(); }
  neuStart() { this.leer = null; this.ref = null; this.refK = null; this.vorK = null; this.still = 0; this.darts = 0; this.zieht = false; this.gemeldet = 0; this.warten = 0; this.p = null; this.refS = this.refGS = null; this.unruhe = 0; this.puffer = []; this.reihe = []; this.versuch = 0; this.grund = ''; }
  // Anteil veränderter Pixel (kleines Bild)
  anteil(a, b) { const u = unterschied(a, b, .9), t = Math.max(18, u.rausch * 5); let n = 0; for (let i = 0; i < u.D.length; i++) if (u.D[i] > t) n++; return n / u.D.length; }
  async tick() {
    let k = this.holeKlein(); if (!k) return;
    const gegen = this.refS || this.vorS, ks = grauStufen(k), dk = gegen && deckung(gegen, ks, this.p);
    if (dk) { if (this.refS) this.p = dk.p; k = lege(k, dk.p); } else this.p = null;
    // Mittleres Bild der letzten 3: was nur kurz vorbeihuscht (Hand, Schatten), verschwindet darin
    if (!this.refS && gegen && !dk) this.puffer = [];
    this.puffer.push(k); if (this.puffer.length > 3) this.puffer.shift();
    k = mitte(this.puffer); this.reihe.push(k); if (this.reihe.length > 2) this.reihe.shift();
    this.vorK = this.reihe[0];
    const ruhig = this.reihe.length > 1 && this.anteil(this.vorK, k) <= .0012;
    if (ruhig) { this.still++; this.unruhe = 0; } else { this.still = 0; this.unruhe++; }
    if (!this.refS && !this.vorS) this.vorS = ks;
    if (this.still < 2 && !(this.unruhe > 14 && this.ref && this.anteil(this.refK, k) < .04)) { if (this.still === 0) this.status('bewegung'); return; }
    if (!this.ref) { const b = await this.gross(); if (!b) return; this.leer = this.ref = b; this.refK = this.leerK = this.holeKlein() || k; this.puffer = []; this.reihe = []; this.still = 0; this.refS = grauStufen(this.refK); this.refGS = grauStufen(b); this.p = null; this.status('bereit'); return; }
    const a = this.anteil(this.refK, k);
    if (a < .0007) {
      // Licht ändert sich langsam: Vergleichsbild in Ruhe ab und zu erneuern
      if (this.still % 150 === 149 && !this.zieht) { const b = await this.gross(); if (b) { this.ref = b; this.refK = k; if (!this.darts) { this.leer = b; this.leerK = k; } } } this.status(this.zieht ? 'ziehen' : this.darts >= 3 ? 'voll' : 'bereit'); return; }
    if (this.warten > 0) { this.warten--; return; }
    const neu = await this.gross(); if (!neu) return;
    this.pruefe(neu, k, a);
  }
  // Großes Bild, auf das erste Vergleichsbild gelegt. So gilt H weiter, auch wenn das Handy etwas wandert.
  // Mehrere Aufnahmen werden einzeln ausgerichtet und dann gemittelt: weniger Rauschen, trotzdem scharf.
  async gross() {
    let s = null, c = null, erst = null, S = this.refGS, p = this.p;
    for (let j = 0; j < 3; j++) {
      const b = await this.holeGross(j); if (!b) break;
      const st = S ? grauStufen(b) : null, d = S && deckung(S, st, p, b.width > 700 ? 1 : 0), D = (d ? lege(b, d.p) : b).data;
      if (!S) { S = grauStufen(b); p = null; } else if (d) p = d.p;
      if (!erst) { erst = b; s = new Uint16Array(D.length); c = new Uint8Array(D.length >> 2); }
      for (let i = 0, k = 0; i < c.length; i++, k += 4) if (D[k + 3]) { s[k] += D[k]; s[k + 1] += D[k + 1]; s[k + 2] += D[k + 2]; c[i]++; }
    }
    if (!erst) return null;
    const D = new Uint8ClampedArray(s.length); for (let i = 0, k = 0; i < c.length; i++, k += 4) if (c[i]) { D[k] = s[k] / c[i]; D[k + 1] = s[k + 1] / c[i]; D[k + 2] = s[k + 2] / c[i]; D[k + 3] = 255; }
    return { width: erst.width, height: erst.height, data: D };
  }
  pruefe(neu, k, a) {
    const merke = () => { this.ref = neu; this.refK = k; this.gemeldet = 0; };
    // Zu viel auf einmal anders: jemand steht davor, oder die Kamera ist verrutscht
    const zuViel = () => { this.grund = 'Zu viel auf einmal anders'; this.status('verdeckt'); this.warten = 3; if (++this.gemeldet % 8 === 0) this.verschoben(); };
    // Alle Darts weg? Dann sieht das Board wieder aus wie leer.
    if (this.darts > 0 || this.zieht) {
      const l = this.anteil(this.leerK, k);
      if (l < .0016 || (l < a * .12 && l < .006)) { merke(); this.leer = neu; this.leerK = k; this.darts = 0; this.zieht = false; this.leerGeraeumt(); return; }
    }
    if (a > .3) return zuViel();
    if (this.darts > 0) {
      // Veränderung geht Richtung leeres Board -> ein Dart wurde gezogen
      const ua = unterschied(this.leer, this.ref), ub = unterschied(this.leer, neu), uc = unterschied(this.ref, neu);
      let vor = 0, nach = 0; for (let i = 0; i < uc.D.length; i++) if (uc.D[i] > uc.schwelle) { vor += ua.D[i]; nach += ub.D[i]; }
      if (nach < vor * .5) { merke(); this.zieht = true; this.status('ziehen'); return; }
    }
    if (this.zieht) { merke(); return; }
    let e = findeDart(this.ref, neu, this.H, this.kam, this.leer);
    // Etwas Dartgroßes ist neu, passt aber nicht gut zum Modell: noch zweimal schauen, dann trotzdem eintragen
    if (!e.dart && e.flaeche < 9000 && ++this.versuch < 3) { this.grund = 'Änderung gesehen, schaue genauer'; this.warten = 1; return; }
    if (!e.dart && e.flaeche < 9000) { e = findeDart(this.ref, neu, this.H, this.kam, this.leer, true); if (e.dart) e.geraten = true; }
    this.versuch = 0;
    if (e.dart && e.flaeche < 16000) {
      const alt = this.ref; merke(); this.grund = e.geraten ? 'Pfeil geraten' : 'Pfeil erkannt';
      if (this.darts < 3) { this.darts++; this.wurf(e.dart, { alt, neu, e }); }
    } else if (e.flaeche < 9000) { this.grund = 'Änderung zu klein für einen Pfeil'; if (this.verworfen) this.verworfen({ alt: this.ref, neu }); merke(); }
    else zuViel();
  }
}

root.Erkennung = { FELDER, R, ANKER, polar, homographie, mal, inv, wende, ausAnkern, zuAnkern, werte, drahtAbstand, findeBoard, verfeinere, passung, belegt, kamera, unterschied, findeDart, verkleinere, grauStufen, deckung, lege, Ablauf };
})(typeof window !== 'undefined' ? window : globalThis);
