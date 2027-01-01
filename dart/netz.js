/* Online-Party: zwei Handys verbinden sich ohne eigenen Server.
   1. Vermittler: drei kostenlose öffentliche MQTT-Broker gleichzeitig (fällt einer aus, reichen die anderen).
      Alles ist mit dem Party-Code verschlüsselt (PBKDF2 + AES-GCM), auch Namen und Adressen.
   2. WebRTC: direkte Verbindung Handy zu Handy für Livebild und Spielstand.
   Kommt WebRTC nicht zustande, laufen Spielstand und Fotos weiter über die Vermittler. */
(root => {
'use strict';
const VERSION = 8;
const BROKER = root.DARTS_BROKER || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';           // ohne I, L, O, 0, 1
const zufall = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ABC[b % ABC.length]).join('');
const neuerCode = () => zufall(8);
// Nimmt den Code oder den ganzen Einladungslink
function liesCode(t) { const s = String(t || ''), m = s.match(/party=([A-Za-z0-9-]+)/), c = (m ? m[1] : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 8 && [...c].every(z => ABC.includes(z)) ? c : null; }
const zeigCode = c => c.slice(0, 4) + '-' + c.slice(4);
const text = new TextEncoder(), lies = new TextDecoder();

/* ---------- MQTT 3.1.1, nur was wir brauchen (QoS 0) ---------- */
const feld = s => { const b = text.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
function paket(typ, kopf, daten) {
  let n = kopf.length + (daten ? daten.length : 0); const l = []; do { let b = n & 127; n >>= 7; if (n) b |= 128; l.push(b); } while (n);
  const r = new Uint8Array(1 + l.length + kopf.length + (daten ? daten.length : 0)); r.set([typ, ...l, ...kopf]); if (daten) r.set(daten, 1 + l.length + kopf.length); return r;
}
class Vermittler {
  constructor(url, hoert, empfang) { Object.assign(this, { url, hoert, empfang, da: false, aus: false, pause: 1000 }); this.verbinde(); }
  verbinde() {
    if (this.aus) return; clearTimeout(this.neu); let w; const nochmal = () => { if (this.w !== w) return; this.da = false; clearInterval(this.takt); this.w = null; clearTimeout(this.neu); if (!this.aus) { this.neu = setTimeout(() => this.verbinde(), this.pause); this.pause = Math.min(30000, this.pause * 2); } };
    try { w = this.w = new WebSocket(this.url, 'mqtt'); } catch (e) { w = this.w = undefined; return nochmal(); }
    w.binaryType = 'arraybuffer'; let rest = new Uint8Array(0);
    this.start = this.zuletzt = Date.now();
    w.onopen = () => w.send(paket(0x10, [...feld('MQTT'), 4, 2, 0, 60, ...feld('d' + zufall(16).toLowerCase())]));
    w.onclose = nochmal;
    w.onmessage = e => {
      this.zuletzt = Date.now(); const n = new Uint8Array(e.data), a = new Uint8Array(rest.length + n.length); a.set(rest); a.set(n, rest.length); let p = 0;
      for (;;) {
        let l = 0, f = 0, q = p + 1; while (q < a.length && a[q] & 128) { l |= (a[q] & 127) << f; f += 7; q++; } if (q >= a.length) break; l |= a[q++] << f; if (q + l > a.length) break;
        const t = a[p] >> 4;
        if (t === 2) { if (a[q + 1]) { w.close(); return; } w.send(paket(0x82, [0, 1, ...feld(this.hoert), 0])); this.takt = setInterval(() => { if (Date.now() - this.zuletzt > 70000) this.frisch(); else w.send(new Uint8Array([0xC0, 0])); }, 25000); }
        else if (t === 9) { this.da = true; this.pause = 1000; this.empfang(null); }
        else if (t === 3) { const k = a[q] << 8 | a[q + 1]; this.empfang(a.slice(q + 2 + k, q + l)); }
        p = q + l;
      }
      rest = a.slice(p);
    };
  }
  frisch() { const w = this.w; if (w) { w.onclose = null; w.onmessage = null; try { w.close(); } catch (e) { /* schon zu */ } } clearInterval(this.takt); this.w = null; this.da = false; this.pause = 1000; this.verbinde(); }
  sende(thema, daten) { if (this.da && this.w && this.w.readyState === 1) this.w.send(paket(0x30, feld(thema), daten)); }
  ende() { this.aus = true; clearTimeout(this.neu); clearInterval(this.takt); if (this.w) setTimeout(w => w.close(), 400, this.w); }
}

/* ---------- Party ---------- */
// rolle: 0 = hat die Party erstellt, 1 = ist beigetreten. ich(): eigene Angaben für den anderen. an: { aendern, stand, foto, video, ende }
class Party {
  constructor({ code, rolle, geraet, partnerGeraet, stand, ich, an }) {
    Object.assign(this, { code, rolle, geraet, partnerGeraet: partnerGeraet || null, ich, an, sitz: zufall(10), partner: null, gesehen: 0, post: [], stand: stand || { r: 0, k: '', d: null }, dcZeit: 0, versuche: 0, naechster: 0, laeuft: false, bilder: 0, spur: null, fremd: false, kette: Promise.resolve() });
    this.fertig = this.los();
  }
  async los() {
    const roh = await crypto.subtle.importKey('raw', text.encode(this.code), 'PBKDF2', false, ['deriveBits']);
    const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('darts-party-v1'), iterations: 250000 }, roh, 512));
    this.key = await crypto.subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    this.thema = 'dp1/' + [...b.slice(32, 48)].map(x => x.toString(16).padStart(2, '0')).join('') + '/';
    if (this.zu) return;
    this.post = BROKER.map(u => new Vermittler(u, this.thema + (1 - this.rolle), d => this.ausPost(d)));
    this.uhr = setInterval(() => this.takt(), 1000);
    this.wach = () => { if (document.hidden) return; for (const v of this.post) if (!v.w || Date.now() - v.zuletzt > 40000) v.frisch(); this.lebenszeichen(true); };
    document.addEventListener('visibilitychange', this.wach); addEventListener('online', this.wach);
  }
  get da() { return !!this.partner && Date.now() - this.gesehen < 13000; }
  get direkt() { return !!this.dc && this.dc.readyState === 'open' && Date.now() - this.dcZeit < 7000; }
  get vermittler() { return this.post.filter(v => v.da).length; }

  async perPost(m) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, text.encode(JSON.stringify(m)))), d = new Uint8Array(12 + c.length);
    d.set(iv); d.set(c, 12); for (const v of this.post) v.sende(this.thema + this.rolle, d);
  }
  ausPost(d) {
    if (!d) { this.lebenszeichen(true); this.an.aendern(); return; }
    this.kette = this.kette.then(async () => { let m; try { m = JSON.parse(lies.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, this.key, d.slice(12)))); } catch (e) { return; } await this.empfange(m); }).catch(e => console.warn('Party', e));
  }
  sende(m) { if (this.direkt) { try { this.dc.send(JSON.stringify(m)); return; } catch (e) { /* dann per Post */ } } if (this.key) this.perPost(m); }
  lebenszeichen(alle) {
    if (!this.key || this.zu) return;
    const m = { t: 'da', v: VERSION, s: this.sitz, g: this.geraet, r: this.stand.r, k: this.stand.k, foto: !this.laeuft, ...this.ich() };
    if (this.direkt) try { this.dc.send(JSON.stringify(m)); } catch (e) { /* gleich weg */ }
    const n = Date.now(); if (alle || n - (this.postZeit || 0) > (this.direkt ? 15000 : 3500)) { this.postZeit = n; this.perPost(m); }
  }
  setze(d) { this.stand = { r: this.stand.r + 1, k: zufall(6), d }; this.sende({ t: 'st', ...this.stand }); }
  async empfange(m) {
    if (this.zu) return;
    if (m.t === 'voll') { if (m.g === this.geraet) this.an.ende('voll'); return; }
    if (m.t === 'da') {
      // Der Ersteller merkt sich das erste Gast-Handy, ein drittes kommt nicht dazwischen
      if (this.rolle === 0) { if (!this.partnerGeraet) this.partnerGeraet = m.g; else if (this.partnerGeraet !== m.g && !this.da) this.partnerGeraet = m.g; else if (this.partnerGeraet !== m.g) { this.perPost({ t: 'voll', g: m.g }); return; } }
      const neu = !this.partner || this.partner.s !== m.s, vorher = this.da, alt = JSON.stringify(this.partner); this.partner = m; this.gesehen = Date.now();
      if (neu) { this.versuche = 0; this.naechster = 0; this.lebenszeichen(true); }
      if (this.stand.d && (m.r < this.stand.r || (m.r === this.stand.r && m.k !== this.stand.k && this.rolle === 0))) this.sende({ t: 'st', ...this.stand });
      if (neu || !vorher || alt !== JSON.stringify(m)) this.an.aendern();
      return;
    }
    if (!this.partner) return;
    if (m.t === 'st') { const s = this.stand; if (m.r > s.r || (m.r === s.r && m.k !== s.k && this.rolle === 1)) { this.stand = { r: m.r, k: m.k, d: m.d }; this.an.stand(m.d, s.d); } return; }
    if (m.t === 'foto') return this.an.foto(m.d);
    if (m.t === 'ende') { this.gesehen = 0; return this.an.ende('ende'); }
    if (m.t === 'rtc') return this.rtc(m);
  }

  /* ---------- Direkte Verbindung ---------- */
  takt() {
    const n = Date.now(), da = this.da;
    if (n - (this.zeichen || 0) >= 2000) { this.zeichen = n; this.lebenszeichen(); }
    if (da !== this.warDa) { this.warDa = da; this.an.aendern(); }
    if (this.direkt) { this.versuche = 0; this.naechster = n + 4000; }
    else if (this.rolle === 0 && da && n > this.naechster && root.RTCPeerConnection) { this.naechster = n + Math.min(90000, 14000 * 2 ** Math.min(3, this.versuche++)); this.anrufen().catch(e => console.warn('Anruf', e)); }
    if (this.pc) this.zaehle();
  }
  async zaehle() {                             // kommen wirklich Bilder an?
    const pc = this.pc; if (this.zaehlt) return; this.zaehlt = true;
    try { let b = 0; (await pc.getStats()).forEach(s => { if (s.type === 'inbound-rtp' && (s.kind || s.mediaType) === 'video') b = s.framesDecoded || 0; }); if (pc !== this.pc) return; const n = Date.now(); if (b !== this.bilder) { this.bilder = b; this.bildZeit = n; } const l = b > 0 && n - this.bildZeit < 4000; if (l !== this.laeuft) { this.laeuft = l; this.an.aendern(); } } catch (e) { /* alt */ } finally { this.zaehlt = false; }
  }
  auflegen() { const pc = this.pc; this.pc = this.dc = this.sender = null; this.bilder = 0; if (this.laeuft) { this.laeuft = false; this.an.aendern(); } if (pc) { pc.ontrack = pc.ondatachannel = null; pc.close(); } }
  verbindung(sid) {
    this.auflegen(); const pc = this.pc = new RTCPeerConnection({ iceServers: ICE }); this.sid = sid;
    pc.ontrack = e => this.an.video(e.streams[0] || new MediaStream([e.track]));
    pc.onconnectionstatechange = () => { if (pc !== this.pc) return; if (pc.connectionState === 'connected') this.sparsam(); this.an.aendern(); };
    return pc;
  }
  kanal(dc) { this.dc = dc; dc.onopen = () => { this.dcZeit = Date.now(); this.lebenszeichen(); this.an.aendern(); }; dc.onmessage = e => { this.dcZeit = Date.now(); let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.kette = this.kette.then(() => this.empfange(m)).catch(x => console.warn('Party', x)); }; }
  // Erst alle Wege sammeln, dann eine einzige Nachricht schicken
  gesammelt(pc) { return new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); const t = setTimeout(r, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); }); }
  async anrufen() {
    const sid = zufall(8), pc = this.verbindung(sid); this.kanal(pc.createDataChannel('spiel'));
    this.sender = pc.addTransceiver('video', { direction: 'sendrecv' }).sender; if (this.spur) await this.sender.replaceTrack(this.spur);
    await pc.setLocalDescription(await pc.createOffer()); await this.gesammelt(pc); if (pc !== this.pc) return;
    this.perPost({ t: 'rtc', sid, sdp: pc.localDescription.sdp });
  }
  async rtc(m) {
    if (this.rolle === 0) { const pc = this.pc; if (pc && m.sid === this.sid && pc.signalingState === 'have-local-offer') await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp }); return; }
    if (m.sid === this.sid || !root.RTCPeerConnection) return;
    const pc = this.verbindung(m.sid); pc.ondatachannel = e => this.kanal(e.channel);
    await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
    const t = pc.getTransceivers()[0]; if (t) { t.direction = 'sendrecv'; this.sender = t.sender; if (this.spur) await t.sender.replaceTrack(this.spur); }
    await pc.setLocalDescription(await pc.createAnswer());
    // Nicht auf die Wege warten, solange weitere Nachrichten anstehen
    this.gesammelt(pc).then(() => { if (pc === this.pc) this.perPost({ t: 'rtc', sid: m.sid, sdp: pc.localDescription.sdp }); });
  }
  // Kamera kommt, geht oder wurde neu gestartet
  kamera(spur) { if (spur === this.spur) return; this.spur = spur; if (spur && 'contentHint' in spur) spur.contentHint = 'detail'; if (this.sender) this.sender.replaceTrack(spur).then(() => this.sparsam()).catch(e => console.warn('Kamera', e)); }
  async sparsam() {                            // 720p mit 15 Bildern reicht fürs Board und schont Akku und Leitung
    const s = this.sender, t = this.spur; if (!s || !t) return;
    try { const p = s.getParameters(), g = t.getSettings(); if (!p.encodings || !p.encodings.length) return; const e = p.encodings[0]; e.maxBitrate = 1400000; e.maxFramerate = 15; e.scaleResolutionDownBy = Math.max(1, Math.min(g.width || 1280, g.height || 720) / 720); await s.setParameters(p); } catch (e) { /* dann eben ungedrosselt */ }
  }
  ende(sagen) {
    if (sagen) { this.sende({ t: 'ende' }); if (this.direkt) this.perPost({ t: 'ende' }); }
    this.zu = true; clearInterval(this.uhr); document.removeEventListener('visibilitychange', this.wach); removeEventListener('online', this.wach);
    const post = this.post; setTimeout(() => { post.forEach(v => v.ende()); this.auflegen(); }, sagen ? 600 : 0);
  }
}
root.Netz = { Party, Vermittler, BROKER, VERSION, neuerCode, liesCode, zeigCode, zufall };
})(window);
