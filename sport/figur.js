// Einfache 3D-Figur, die alle Übungen live vormacht.
// Kein Skelett-Import: Rumpf ist ein gerader Block (der Rücken bleibt immer gerade), Arme und Beine
// werden aus Zielpunkten für Hände und Füße berechnet (2-Knochen-IK). Meter, Blickrichtung +z, links = +x.
import * as T from './three.min.js';

const V = (x, y, z) => new T.Vector3(x, y, z), UP = V(0, 1, 0), rad = g => g * Math.PI / 180;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const OBERARM = .27, UNTERARM = .24, OBERSCHENKEL = .42, UNTERSCHENKEL = .41, KNOECHEL = .085, HUEFTE = .09, SCHULTER = .172, STAND = .903, SITZ = .57;
const ORANGE = new T.Color('#ff7a00');

export const LOOK = {
  g: { hemd: '#ff4f8b', hose: '#7f8da3', haar: '#d9d6d2', haut: '#e9b796', schuh: '#f7f7f7', frisur: 'bob' },
  f: { hemd: '#2f95ff', hose: '#8a93a0', haar: '#b9bcc0', haut: '#e3ab88', schuh: '#f2f4f7', frisur: 'kurz' }
};

// ---------- Haltungen: k = 0..1 (Bewegung), s = 1 links / -1 rechts ----------
const fuss = (x, z, pitch = 0, y = 0) => ({ x, y, z, pitch });
const standFuesse = (b = .1) => [fuss(b, 0), fuss(-b, 0)];
const sitzFuesse = (z = .4) => [fuss(.11, z), fuss(-.11, z)];
const THEKE = { typ: 'theke', z: .25 }, THEKE_SEITE = { typ: 'thekeSeite', x: .36 };
const thekeHaende = [{ p: [.19, .955, .30], dir: [0, 0, 1] }, { p: [-.19, .955, .30], dir: [0, 0, 1] }];
const seitHand = { p: [.42, .955, .06], dir: [.25, 0, 1] };
const bauchHaende = (y, z) => [{ p: [.13, y, z], dir: [-1, .05, .15], pole: [1, -.4, -.5] }, { p: [-.13, y, z], dir: [1, .05, .15], pole: [-1, -.4, -.5] }];
const beinFrei = (seite, hip, achse, winkel) => {   // gestrecktes Bein, das um die Hüfte schwingt
  const l = .81, a = rad(winkel);
  return achse === 'x' ? { knoechel: [hip[0] + seite * (HUEFTE + l * Math.sin(a)), hip[1] - l * Math.cos(a), hip[2]], pitch: 0 }
    : { knoechel: [hip[0] + seite * HUEFTE, hip[1] - l * Math.cos(a), hip[2] - l * Math.sin(a)], pitch: a };
};

const POSEN = {
  aufstehen(k) {
    const h = smooth((k - .22) / .78), v = smooth(k / .85), lehn = rad(34) * Math.sin(Math.PI * Math.pow(clamp(k), .75));
    return { hip: [0, lerp(SITZ, STAND, h), lerp(0, .27, v)], lean: lehn, fuesse: sitzFuesse(.27), haende: 'schenkel', haengen: smooth((k - .55) / .45), dinge: [{ typ: 'stuhl' }] };
  },
  marschSitz(k, s) {
    const f = sitzFuesse(); const i = s > 0 ? 0 : 1; f[i].y = .15 * k; f[i].z -= .03 * k; f[i].pitch = rad(6) * k;
    return { hip: [0, SITZ, 0], fuesse: f, haende: 'sitzflaeche', dinge: [{ typ: 'stuhl' }] };
  },
  fusswippe(k) {
    const p = k > 0 ? rad(30) * k : rad(24) * k;
    return { hip: [0, SITZ, 0], fuesse: [fuss(.11, .4, p), fuss(-.11, .4, p)], haende: 'schenkel', dinge: [{ typ: 'stuhl' }] };
  },
  schultern(k) {
    const w = k * Math.PI * 2; // hoch -> zurück -> tief -> vor
    return { hip: [0, SITZ, 0], fuesse: sitzFuesse(), haende: 'schenkel', schulter: [0, .045 * (1 - Math.cos(w)) / 1.4 - .008, -.045 * Math.sin(w * .5)], dinge: [{ typ: 'stuhl' }] };
  },
  schulterblatt(k) {
    const h = s => ({ p: [s * lerp(.19, .25, k), lerp(.86, .87, k), lerp(.28, .07, k)], dir: [0, .05, 1], pole: [s * .25, -.3, -1] });
    return { hip: [0, SITZ, .06], fuesse: sitzFuesse(.46), haende: [h(1), h(-1)], schulter: [0, -.006 * k, -.035 * k], dinge: [{ typ: 'stuhl' }] };
  },
  kniestrecken(k, s) {
    const f = sitzFuesse(), i = s > 0 ? 0 : 1, a = rad(68) * k, kn = [s * .105, SITZ - .06, .41];
    if (k > .001) f[i] = { knoechel: [kn[0], kn[1] - .405 * Math.cos(a), kn[2] - .01 + .405 * Math.sin(a)], pitch: -a * .95 };
    return { hip: [0, SITZ, 0], fuesse: f, haende: 'sitzflaeche', dinge: [{ typ: 'stuhl' }] };
  },
  atmen(k) {
    return { hip: [0, SITZ, 0], fuesse: sitzFuesse(), haende: bauchHaende(SITZ + .17, .165 + .018 * k), schulter: [0, .012 * k, 0], bauch: k, dinge: [{ typ: 'stuhl' }] };
  },
  fersen(k) {
    const p = rad(30) * k, hub = .165 * Math.sin(p);
    return { hip: [0, STAND + hub, .025 * k], fuesse: [fuss(.1, 0, p), fuss(-.1, 0, p)], haende: thekeHaende, dinge: [THEKE] };
  },
  beinSeite(k, s) {
    const hip = [-s * .035 * Math.min(1, k * 2), STAND, 0], f = standFuesse(.09); f[s > 0 ? 0 : 1] = k > .001 ? beinFrei(s, hip, 'x', 24 * k + .5) : f[s > 0 ? 0 : 1];
    return { hip, fuesse: f, haende: thekeHaende, dinge: [THEKE] };
  },
  beinHinten(k, s) {
    const hip = [-s * .025 * Math.min(1, k * 2), STAND, 0], f = standFuesse(.09); f[s > 0 ? 0 : 1] = k > .001 ? beinFrei(s, hip, 'z', 22 * k + .5) : f[s > 0 ? 0 : 1];
    return { hip, lean: rad(3), fuesse: f, haende: thekeHaende, dinge: [THEKE] };
  },
  miniKnie(k) {
    return { hip: [0, lerp(STAND, .80, k), lerp(0, -.10, k)], lean: rad(14) * k, fuesse: standFuesse(.13), haende: thekeHaende, dinge: [THEKE] };
  },
  gewicht(k) { // k -1..1
    return { hip: [.1 * k, STAND - .035, 0], fuesse: [fuss(.17, 0), fuss(-.17, 0)], haende: thekeHaende, dinge: [THEKE] };
  },
  gehen(k, s) {
    const f = standFuesse(.09), i = s > 0 ? 0 : 1; f[i].y = .15 * k; f[i].z = .05 * k; f[i].pitch = rad(14) * k;
    return { hip: [-s * .02 * k, STAND, 0], fuesse: f, haende: [seitHand, null], dinge: [THEKE_SEITE] };
  },
  sicherStehen(k) { // k -1..1: welcher Fuß vorne ist; beim Wechsel wird der Fuß angehoben
    const z = .15 * k, hub = .05 * (1 - k * k);
    return { hip: [0, STAND - .02, 0], fuesse: [fuss(.055, z, 0, hub), fuss(-.055, -z)], haende: [seitHand, null], dinge: [THEKE_SEITE] };
  },
  wand(k) {
    const a = rad(lerp(7, 19, k)), l = .822, hz = l * Math.sin(a), hy = KNOECHEL + l * Math.cos(a);
    const h = s => ({ p: [s * .2, 1.27, .60], dir: [0, 1, .12], pole: [s * .8, -1, -.1] });
    return { hip: [0, hy, hz], lean: a, fuesse: standFuesse(.1), haende: [h(1), h(-1)], dinge: [{ typ: 'wand', z: .645 }] };
  },
  seitSchritt(k, s) {
    const f = standFuesse(.09), i = s > 0 ? 0 : 1; f[i].x = s * (.09 + .19 * k); f[i].y = .2 * k * (1 - k);
    return { hip: [s * .09 * k, STAND - .012 * k, 0], fuesse: f, haende: thekeHaende, dinge: [THEKE] };
  },
  ferseTippen(k, s) {
    const f = standFuesse(.09), i = s > 0 ? 0 : 1; f[i].z = .27 * k; f[i].y = .22 * k * (1 - k); f[i].pitch = -rad(22) * k;
    return { hip: [-s * .025 * k, STAND - .02 * k, 0], fuesse: f, haende: [seitHand, null], dinge: [THEKE_SEITE] };
  },
  ferseHeben(k, s) {
    const hip = [-s * .025 * Math.min(1, k * 2), STAND, 0], f = standFuesse(.09), i = s > 0 ? 0 : 1, a = rad(70) * k, u = smooth(k * 8);
    if (k > .001) f[i] = { knoechel: [hip[0] + s * HUEFTE, lerp(KNOECHEL, hip[1] - .418 - .405 * Math.cos(a), u), lerp(0, .02 - .405 * Math.sin(a), u)], pitch: a * .9 };
    return { hip, fuesse: f, haende: thekeHaende, dinge: [THEKE] };
  },
  poSpannen(k) { return { hip: [0, STAND, 0], fuesse: standFuesse(.1), haende: thekeHaende, dinge: [THEKE] }; },
  haendeDruck(k) {
    const h = s => ({ p: [s * lerp(.045, .026, k), .83, .27], dir: [-s * .05, 1, .15], pole: [s, -.55, -.1] });
    return { hip: [0, SITZ, 0], fuesse: sitzFuesse(), haende: [h(1), h(-1)], dinge: [{ typ: 'stuhl' }] };
  },
  armeHeben(k) {
    const a = rad(lerp(38, 86, k)), h = s => ({ p: [s * .2, SITZ + .425 - .485 * Math.cos(a), .485 * Math.sin(a)], dir: [0, -Math.cos(a), Math.sin(a)], pole: [s * .6, -1, 0] });
    return { hip: [0, SITZ, 0], fuesse: sitzFuesse(), haende: [h(1), h(-1)], dinge: [{ typ: 'stuhl' }] };
  },
  bauchWand(k) {
    return { hip: [0, STAND - .025, 0], fuesse: [fuss(.11, .13), fuss(-.11, .13)], haende: bauchHaende(STAND + .13, .165 - .012 * k), bauch: -k * .7, dinge: [{ typ: 'wand', z: -.145 }] };
  }
};

// ---------- Bauteile ----------
function glied(r1, r2, l) { // Kapsel mit zwei Radien, von 0 bis l entlang y
  const p = []; const n = 10;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI / 2; p.push(new T.Vector2(Math.max(1e-4, r1 * Math.cos(a)), r1 * Math.sin(a))); }
  for (let i = 1; i < 8; i++) { const t = i / 8; p.push(new T.Vector2(lerp(r1, r2, t) + Math.sin(t * Math.PI) * (r1 - r2) * .12, l * t)); }
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; p.push(new T.Vector2(Math.max(1e-4, r2 * Math.cos(a)), l + r2 * Math.sin(a))); }
  return new T.LatheGeometry(p, 28);
}
const kugel = (rx, ry, rz) => { const g = new T.SphereGeometry(1, 32, 24); g.scale(rx, ry, rz); return g; };
function profil(punkte, tiefe) { // weiche Rumpfform
  const p = []; for (let i = 0; i < punkte.length - 1; i++) for (let j = 0; j < 8; j++) {
    const [y0, r0] = punkte[i], [y1, r1] = punkte[i + 1], k = j / 8; p.push(new T.Vector2(lerp(r0, r1, smooth(k)), lerp(y0, y1, k)));
  }
  const e = punkte[punkte.length - 1]; p.push(new T.Vector2(e[1], e[0]));
  const g = new T.LatheGeometry(p, 40); g.scale(1, 1, tiefe); g.computeVertexNormals(); return g;
}

export class Buehne {
  constructor(canvas) {
    this.c = canvas;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.outputColorSpace = T.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    const s = this.s = new T.Scene(); this.cam = new T.PerspectiveCamera(26, 1, .1, 30);
    s.add(new T.HemisphereLight('#ffffff', '#5a6675', 1.9));
    this.licht = new T.DirectionalLight('#ffffff', 2.2); this.licht.castShadow = true; this.licht.shadow.mapSize.set(1024, 1024); this.licht.shadow.radius = 5;
    Object.assign(this.licht.shadow.camera, { left: -1.6, right: 1.6, top: 2.2, bottom: -1.2, near: .5, far: 9 }); this.licht.shadow.bias = -.0006; this.licht.shadow.normalBias = .02;
    s.add(this.licht, this.licht.target);
    const boden = new T.Mesh(new T.CircleGeometry(4, 48), new T.ShadowMaterial({ color: '#000000', opacity: .55 })); boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; s.add(boden);
    this.dinge = this.baueDinge(); this.pfeil = this.bauePfeil(); s.add(this.pfeil);
    this.person = null; this.az = 0;
  }
  m(farbe, rau = .85) { return new T.MeshStandardMaterial({ color: farbe, roughness: rau }); }
  mesh(g, mat, eltern) { const x = new T.Mesh(g, mat); x.castShadow = true; x.receiveShadow = true; eltern.add(x); return x; }

  bauePfeil() {
    const f = new T.Shape(); [[-.032, -.1], [.032, -.1], [.032, .02], [.085, .02], [0, .13], [-.085, .02], [-.032, .02]].forEach(([x, y], i) => i ? f.lineTo(x, y) : f.moveTo(x, y));
    const g = new T.Group(), ge = new T.ShapeGeometry(f);
    const rand = new T.Mesh(ge, new T.MeshBasicMaterial({ color: '#0b0f14', depthTest: false, transparent: true })); rand.scale.setScalar(1.28); rand.renderOrder = 9;
    const kern = new T.Mesh(ge, new T.MeshBasicMaterial({ color: '#c4f82a', depthTest: false, transparent: true })); kern.renderOrder = 10;
    g.add(rand, kern); g.visible = false; return g;
  }
  baueDinge() {
    const holz = this.m('#c08a52'), holz2 = this.m('#a87340'), kasten = this.m('#8996a6'), platte = this.m('#7d6a58'), wandM = this.m('#5d6b7d');
    const box = (g, m, w, h, d, x, y, z) => { const b = this.mesh(new T.BoxGeometry(w, h, d), m, g); b.position.set(x, y, z); return b; };
    const stuhl = new T.Group(); box(stuhl, holz, .46, .045, .44, 0, .455, -.01);
    for (const x of [-.2, .2]) { box(stuhl, holz2, .04, .435, .04, x, .217, .18); box(stuhl, holz2, .04, .9, .04, x, .45, -.21); }
    box(stuhl, holz, .4, .1, .025, 0, .83, -.21); box(stuhl, holz, .4, .07, .025, 0, .66, -.21);
    const theke = new T.Group(); box(theke, kasten, 1.5, .87, .5, 0, .435, .27); box(theke, platte, 1.56, .045, .56, 0, .905, .26);
    for (const x of [-.37, .37]) { box(theke, this.m('#738092'), .68, .74, .012, x, .46, .015); box(theke, platte, .2, .02, .02, x, .77, .0); }
    const wand = new T.Group(); box(wand, wandM, 1.1, 1.95, .05, 0, .975, 0);
    const o = { stuhl, theke, wand }; for (const g of Object.values(o)) { g.visible = false; this.s.add(g); } return o;
  }

  setPerson(wer) {
    if (this.wer === wer) return; this.wer = wer;
    if (this.person) this.s.remove(this.person.g);
    const l = LOOK[wer], g = new T.Group(), P = this.person = { g, teile: {} }; this.s.add(g);
    const neu = (name, geo, farbe, eltern = g) => { const mat = this.m(farbe); mat.userData = { basis: new T.Color(farbe) }; const x = this.mesh(geo, mat, eltern); if (name) (P.teile[name] ||= []).push(x); return x; };
    // Rumpf
    const r = P.rumpf = new T.Group(); g.add(r);
    neu('po', profil([[-.1, .02], [-.085, .1], [-.02, .158], [.05, .150], [.12, .130]], .74), l.hose, r);
    const dick = wer === 'f' ? 1.05 : 1;
    neu(null, profil([[.012, .150 * dick], [.02, .172 * dick], [.12, .165 * dick], [.22, .155 * dick], [.33, .168], [.41, .165], [.465, .125], [.495, .062], [.505, .03]], .72), l.hemd, r);
    neu(null, glied(.047, .045, .1), l.haut, r).position.set(0, .47, 0);
    // Markierte Muskeln am Rumpf (nur sichtbar, wenn sie arbeiten)
    const fleck = (name, rx, ry, rz, x, y, z) => { const m = neu(name, kugel(rx, ry, rz), l.hemd, r); m.position.set(x, y, z); m.userData.fleck = true; return m; };
    for (const s of [1, -1]) fleck('ruecken', .062, .085, .03, s * .07, .345, -.1);
    P.bauch = fleck('bauch', .095, .085, .035, 0, .175, .098);
    // Kopf
    const k = P.kopf = new T.Group(); r.add(k);
    neu(null, kugel(.088, .112, .1), l.haut, k); neu(null, kugel(.016, .02, .02), l.haut, k).position.set(0, -.012, .102);
    for (const s of [1, -1]) {
      neu(null, kugel(.0115, .014, .008), '#22262b', k).position.set(s * .034, .014, .0905);
      neu(null, kugel(.014, .026, .018), l.haut, k).position.set(s * .088, -.005, -.005);
      const br = neu(null, kugel(.018, .0045, .006), l.haar, k); br.position.set(s * .034, .042, .0895);
    }
    const mund = neu(null, new T.TorusGeometry(.024, .0042, 10, 24, Math.PI * .7), '#a5483f', k); mund.position.set(0, -.032, .087); mund.rotation.set(.25, 0, Math.PI * 1.15);
    const haar = new T.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * .52);
    const h = neu(null, haar, l.haar, k); h.scale.set(.098, .115, .111); h.position.set(0, .014, -.008); h.rotation.x = -.42;
    if (l.frisur === 'bob') { const b = neu(null, kugel(.1, .1, .07), l.haar, k); b.position.set(0, -.012, -.05); for (const s of [1, -1]) { const x = neu(null, kugel(.025, .075, .055), l.haar, k); x.position.set(s * .088, -.012, -.018); } }
    else { const b = neu(null, kugel(.092, .07, .06), l.haar, k); b.position.set(0, .005, -.052); }
    // Arme und Beine
    P.seiten = [1, -1].map(() => {
      const a = {}; a.ober = neu('arme', glied(.046, .037, OBERARM), l.haut); a.aermel = neu(null, glied(.06, .053, .13), l.hemd, a.ober);
      a.unter = neu('arme', glied(.037, .027, UNTERARM), l.haut);
      a.hand = new T.Group(); g.add(a.hand); neu(null, kugel(.034, .052, .017), l.haut, a.hand).position.y = .045; neu(null, kugel(.011, .03, .012), l.haut, a.hand).position.set(0, .035, .024);
      a.schenkel = neu('schenkel', glied(.082, .058, OBERSCHENKEL), l.hose); a.wade = neu('wade', glied(.0555, .04, UNTERSCHENKEL), l.hose);
      a.fuss = new T.Group(); g.add(a.fuss);
      const sch = neu(null, kugel(.045, .042, .125), l.schuh, a.fuss); sch.position.set(0, -.045, .045); neu(null, kugel(.04, .045, .05), l.schuh, a.fuss).position.set(0, -.035, -.025);
      const so = neu(null, new T.BoxGeometry(.074, .016, .2), '#8b949e', a.fuss); so.position.set(0, -.077, .04);
      return a;
    });
  }

  ik(a, ziel, l1, l2, pol) { // liefert Gelenkpunkt und erreichbares Ziel
    const d = ziel.clone().sub(a); let L = d.length(); const max = (l1 + l2) * .9985; if (L > max) { d.setLength(max); L = max; ziel = a.clone().add(d); }
    const n = d.clone().normalize(), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const p = pol.clone().sub(n.clone().multiplyScalar(pol.dot(n))).normalize();
    return [a.clone().addScaledVector(n, x).addScaledVector(p, h), ziel];
  }
  lege(m, a, b) { m.position.copy(a); m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); }

  // Stellt die Figur in eine Haltung und gibt die Gelenkpunkte zurück (für Pfeile und Tests)
  stelle(pose, k, s = 1) {
    const h = POSEN[pose](k, s), P = this.person, J = {}, hip = V(...h.hip), lean = h.lean || 0;
    P.rumpf.position.copy(hip); P.rumpf.rotation.x = lean; P.rumpf.updateMatrixWorld();
    P.kopf.position.set(0, .625, .012); P.kopf.rotation.x = -lean * .35;
    P.bauch.scale.setScalar(1 + (h.bauch || 0) * .3);
    J.hip = hip; J.kopf = P.rumpf.localToWorld(V(0, .64, 0));
    P.seiten.forEach((a, i) => {
      const se = i ? -1 : 1, n = i ? 'R' : 'L';
      // Bein
      const hg = P.rumpf.localToWorld(V(se * HUEFTE, 0, 0)), f = h.fuesse[i], c = Math.cos(f.pitch), si = Math.sin(f.pitch); let kn;
      if (f.knoechel) kn = V(...f.knoechel);
      else { // Boden-Drehpunkt: Ballen beim Fersenheben, Ferse beim Zehenheben
        const dz = f.pitch >= 0 ? .12 : -.055; kn = V(f.x, f.y + KNOECHEL * c + dz * si, f.z + dz - dz * c + KNOECHEL * si);
      }
      const [knie, k2] = this.ik(hg, kn, OBERSCHENKEL, UNTERSCHENKEL, V(se * .12, .1, 1)); this.lege(a.schenkel, hg, knie); this.lege(a.wade, knie, k2);
      a.fuss.position.copy(k2); a.fuss.rotation.set(f.pitch, se * .08, 0);
      // Arm
      const so = h.schulter || [0, 0, 0], sch = P.rumpf.localToWorld(V(se * SCHULTER, .425 + so[1], so[2]));
      let hz, dir, pol = V(se * .5, -.35, -1);
      const haengt = V(se * .25, sch.y - .495, sch.z + .05), schenkel = hg.clone().lerp(knie, .66).add(V(se * .015, .085, -.01));
      if (h.haende === 'schenkel') { const w = h.haengen || 0; hz = schenkel.lerp(haengt, w); dir = V(0, lerp(-.12, -1, w), lerp(1, .1, w)); pol = V(se * .8, -.2, -1); }
      else if (h.haende === 'sitzflaeche') { hz = V(se * .245, .535, .02); dir = V(0, -.25, 1); pol = V(se * .6, 0, -1); }
      else if (h.haende && h.haende[i]) { hz = V(...h.haende[i].p); dir = V(...h.haende[i].dir); if (h.haende[i].pole) pol = V(...h.haende[i].pole); }
      else { hz = haengt; dir = V(0, -1, .1); }
      const [el, h2] = this.ik(sch, hz, OBERARM, UNTERARM, pol); this.lege(a.ober, sch, el); this.lege(a.unter, el, h2);
      a.hand.position.copy(h2); a.hand.quaternion.setFromUnitVectors(UP, dir.normalize());
      a.fuss.updateMatrixWorld(); Object.assign(J, { ['zehe' + n]: a.fuss.localToWorld(V(0, -.05, .15)), ['ferse' + n]: a.fuss.localToWorld(V(0, -.05, -.06)), ['knie' + n]: knie, ['fuss' + n]: k2, ['ellbogen' + n]: el, ['hand' + n]: h2, ['schulter' + n]: sch, ['handZiel' + n]: hz, ['fussZiel' + n]: kn });
    });
    for (const g of Object.values(this.dinge)) { g.visible = false; g.position.set(0, 0, 0); g.rotation.y = 0; }
    for (const d of h.dinge) {
      if (d.typ === 'stuhl') this.dinge.stuhl.visible = true;
      if (d.typ === 'theke') { this.dinge.theke.visible = true; this.dinge.theke.position.z = d.z; }
      if (d.typ === 'thekeSeite') { this.dinge.theke.visible = true; this.dinge.theke.rotation.y = Math.PI / 2; this.dinge.theke.position.x = d.x; }
      if (d.typ === 'wand') { this.dinge.wand.visible = true; this.dinge.wand.position.z = d.z + Math.sign(d.z) * .025; }
    }
    return J;
  }

  // u = Übung aus uebungen.js, z = { k, s, bewegt, dk } ; puls 0..1 für die Muskelfarbe
  zeige(u, z, puls = .8) {
    if (u.halte) puls = clamp(z.k) * 1.1 - .5; // Spannung sichtbar machen
    const J = this.stelle(u.pose, z.k, z.s);
    for (const [name, liste] of Object.entries(this.person.teile)) liste.forEach((m, i) => {
      let an = u.muskel.includes(name); if (an && u.einseitig && !m.userData.fleck) { const seite = name === 'arme' ? (i < 2 ? 1 : -1) : (i ? -1 : 1); an = seite === z.s; }
      if (m.userData.fleck) m.visible = an;
      m.material.color.copy(m.material.userData.basis).lerp(ORANGE, an ? clamp(.45 + .5 * puls) : 0);
    });
    // Kamera
    const w = this.c.clientWidth || 300, h = this.c.clientHeight || 300, asp = w / h, [az, hoehe, mitte, spanne] = u.kamera, a = rad(az);
    if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); this.r.setSize(w, h, false); }
    const d = Math.max(spanne / 2, 1.25 / 2 / asp) / Math.tan(rad(13)), el = rad(hoehe), ziel = V(0, mitte, u.kamera[4] || 0);
    this.cam.aspect = asp; this.cam.updateProjectionMatrix();
    this.cam.position.set(Math.sin(a) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(a) * Math.cos(el) * d).add(ziel); this.cam.lookAt(ziel);
    const la = a + rad(38); this.licht.position.set(Math.sin(la) * 3, 4.2, Math.cos(la) * 3);
    // Pfeil zeigt, wohin sich der markierte Körperteil gerade bewegt
    const pf = this.pfeil; pf.visible = false;
    const pfl = z.pfeil || u.pfeil;
    if (pfl && z.bewegt) {
      const name = pfl.an.replace('#', z.s > 0 ? 'L' : 'R'), jetzt = J[name].clone();
      const J2 = this.stelle(u.pose, z.k + z.dk * .02, z.s), v = J2[name].clone().sub(jetzt); this.stelle(u.pose, z.k, z.s);
      if (v.length() > 1e-5) {
        const o = pfl.weg, r = V(1, 0, 0).applyQuaternion(this.cam.quaternion), ob = V(0, 1, 0).applyQuaternion(this.cam.quaternion);
        pf.position.copy(jetzt).addScaledVector(r, o[0]).addScaledVector(ob, o[1]);
        pf.quaternion.copy(this.cam.quaternion); pf.rotateZ(Math.atan2(v.dot(ob), v.dot(r)) - Math.PI / 2); pf.scale.setScalar(1.15); pf.visible = true;
      }
    }
    this.r.render(this.s, this.cam); return J;
  }
}

// Zeit -> Phase einer Übung
export function phaseBei(u, sek) {
  const dauer = u.phasen.reduce((s, p) => s + p.d, 0), runde = Math.floor(sek / dauer); let t = sek - runde * dauer, i = 0;
  while (t >= u.phasen[i].d && i < u.phasen.length - 1) { t -= u.phasen[i].d; i++; }
  const p = u.phasen[i], vor = u.phasen[(i + u.phasen.length - 1) % u.phasen.length], von = p.von ?? vor.k, x = t / p.d;
  return { k: lerp(von, p.k, u.linear ? x : smooth(x)), s: p.s || 1, pfeil: p.pfeil, i, runde, text: p.t, rest: p.d - t, bewegt: von !== p.k, dk: Math.sign(p.k - von) || 1 };
}
