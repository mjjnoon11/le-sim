// أصوات مولّدة برمجياً + نطق عربي إن توفر في المتصفح
let ac, top, out, noise, talk = null, lv = -1;
const ear = { x: 0, z: 0, yaw: 0 };
export const audio = {
  ear,
  init() {
    if (ac) { ac.resume(); return; } const A = window.AudioContext; if (!A) return; ac = new A(); top = ac.createGain(); top.gain.value = .7; top.connect(ac.destination); out = ac.createGain(); out.connect(top); // out: أصوات المشهد، top: الكلام والتنبيهات
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 230; g.gain.value = .09; lfo.frequency.value = .07; lg.gain.value = .035; lfo.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(out); s.start(); lfo.start();
  },
  burst({ dur = .3, freq = 1800, q = .7, vol = .5, type = 'lowpass', at = 0, pos } = {}) {
    if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * .15), t + dur); f.Q.value = q;
    if (pos) { const dx = pos.x - ear.x, dz = pos.z - ear.z, d = Math.hypot(dx, dz) || 1; vol /= 1 + d * .12; p.pan.value = Math.max(-1, Math.min(1, (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d)) * .8; }
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random()); s.stop(t + dur);
  },
  tone(f, dur, vol = .15, at = 0, type = 'sine', to = f) { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g).connect(top); o.start(t); o.stop(t + dur); },
  // أصوات المشهد: تسكت في القوائم والإيقاف المؤقت، وتنخفض أثناء الكلام
  level(live, speech) { const v = !live ? 0 : speech || talk ? .5 : 1; if (!ac || v === lv) return; lv = v; out.gain.setTargetAtTime(v, ac.currentTime, .12); },
  sleep(on) { if (ac) on ? ac.suspend() : ac.resume(); },
  get talking() { return !!talk; }, stopTalk() { talk?.stop(); talk = null; },
  // كلام شخصية من موضعها في المشهد
  say(buf, pos) { audio.stopTalk(); const s = audio.clip(buf, () => { if (talk === s) talk = null; }, pos); talk = s; },
  decode(b) { return ac ? ac.decodeAudioData(b) : Promise.resolve(null); },
  // مقطع صوتي مع تجاوز الصمت في طرفيه
  clip(buf, end, pos) {
    if (!ac) return null; if (!buf.cut) { const d = buf.getChannelData(0); let a = 0, b = d.length - 1; while (a < b && Math.abs(d[a]) < .012) a++; while (b > a && Math.abs(d[b]) < .012) b--; buf.cut = [Math.max(0, a / buf.sampleRate - .03), (b - a) / buf.sampleRate + .16]; }
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = 1.25; if (pos) { const p = ac.createStereoPanner(), dx = pos.x - ear.x, dz = pos.z - ear.z, d = Math.hypot(dx, dz) || 1; g.gain.value = Math.max(.55, 1.5 / (1 + d * .05)); p.pan.value = (dx * Math.cos(ear.yaw) - dz * Math.sin(ear.yaw)) / d * .7; s.connect(g).connect(p).connect(top); } else s.connect(g).connect(top); s.onended = end; s.start(0, ...buf.cut); return { stop() { s.onended = null; g.gain.setTargetAtTime(0, ac.currentTime, .03); s.stop(ac.currentTime + .15); } };
  },
    shot(pos) { audio.burst({ dur: .16, freq: 7000, vol: 1, pos }); audio.burst({ dur: .7, freq: 900, vol: .55, pos }); audio.burst({ dur: 1.4, freq: 420, vol: .2, at: .12, pos }); audio.tone(150, .16, pos ? .25 : .6, 0, 'sine', 45); },
  taser() { for (let i = 0; i < 22; i++) audio.burst({ dur: .03, freq: 5200, type: 'highpass', vol: .25, at: i * .055 }); audio.burst({ dur: .08, freq: 3000, vol: .6 }); },
  click() { audio.burst({ dur: .03, freq: 4200, type: 'highpass', vol: .25 }); }, dry() { audio.burst({ dur: .02, freq: 3000, type: 'highpass', vol: .3 }); },
  reload() { audio.click(); audio.burst({ dur: .05, freq: 2400, vol: .4, at: .28 }); audio.burst({ dur: .05, freq: 3200, vol: .4, at: .5 }); },
  step() { audio.burst({ dur: .07, freq: 600, vol: .1 }); },
  radio() { audio.burst({ dur: .1, freq: 2400, type: 'bandpass', vol: .3 }); audio.tone(1250, .08, .1, .1, 'square'); audio.burst({ dur: .5, freq: 1500, type: 'bandpass', q: 3, vol: .16, at: .22 }); audio.tone(900, .07, .1, .8, 'square'); },
  ui() { audio.tone(620, .06, .08); }, ok() { audio.tone(523, .14, .14); audio.tone(784, .25, .14, .13); }, bad() { audio.tone(280, .2, .16, 0, 'triangle'); audio.tone(196, .4, .16, .18, 'triangle'); },
  engine(v) {                                                   // v: 0..1، أو null للإيقاف
    if (!ac) return; if (!audio.eng) { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(out); o.start(); o2.start(); audio.eng = { o, o2, f, g }; }
    const e = audio.eng, t = ac.currentTime, k = v ?? 0; e.o.frequency.setTargetAtTime(38 + k * 74, t, .2); e.o2.frequency.setTargetAtTime(19.3 + k * 37, t, .2); e.f.frequency.setTargetAtTime(170 + k * 520, t, .2); e.g.gain.setTargetAtTime(v == null ? 0 : .05 + k * .1, t, .15);
  },
  siren() { for (let i = 0; i < 3; i++) { audio.tone(560, .5, .11, i, 'triangle', 1150); audio.tone(1150, .5, .11, i + .5, 'triangle', 560); } }, horn() { audio.tone(138, 1.3, .22, 0, 'sawtooth'); audio.tone(174, 1.3, .15, 0, 'sawtooth'); },
  splash() { audio.burst({ dur: .5, freq: 1600, vol: .4 }); audio.burst({ dur: .9, freq: 700, vol: .2, at: .1 }); },
};
