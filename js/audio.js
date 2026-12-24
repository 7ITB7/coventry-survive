// Optional procedural sound (WebAudio only). create(travel, app) -> {on(), off(), update(dt), enabled}
export default function createAudio(travel, app) {
  let ac = null, out, n = {}, enabled = false, birdT = 1, stepPhase = 0, slow = 0, shore = 160;
  const env = { season: 'summer', hours: 12, weather: 'clear' };
  function noise(sec, brown) { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + .02 * w) / 1.02; d[i] = l * 3.2; } else d[i] = w; } const f = 2000; for (let i = 0; i < f; i++) { const t = i / f; d[i] = d[i] * t + d[d.length - f + i] * (1 - t); } return b; }
  const loop = (buf, rate = 1) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(); return s; };
  const filt = (type, f, q = .7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
  const chain = (...a) => { for (let i = 0; i + 1 < a.length; i++) a[i].connect(a[i + 1]); return a[a.length - 1]; };
  const set = (p, v, t = .25) => p.setTargetAtTime(v, ac.currentTime, t);
  function build() {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = gain(0); const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    const white = noise(4), brown = noise(6, true);
    n.wind = gain(0); n.windF = filt('bandpass', 320, .5); chain(loop(brown), n.windF, n.wind, out); n.leaf = gain(0); chain(loop(white, .8), filt('bandpass', 2600, .4), n.leaf, out);
    n.tyre = gain(0); n.tyreF = filt('lowpass', 500, .5); chain(loop(brown, 1.3), n.tyreF, n.tyre, out);
    n.hum = gain(0); n.humF = filt('lowpass', 180, .6); n.o1 = ac.createOscillator(); n.o1.type = 'sawtooth'; n.o2 = ac.createOscillator(); n.o2.type = 'triangle'; n.o1.start(); n.o2.start(); const h1 = gain(.35); n.o1.connect(h1); h1.connect(n.humF); n.o2.connect(n.humF); chain(n.humF, n.hum, out);
    n.water = gain(0); const wf = filt('bandpass', 700, .6), wl = ac.createOscillator(), wg = gain(260); wl.frequency.value = .23; wl.start(); wl.connect(wg); wg.connect(wf.frequency); chain(loop(brown, .9), wf, n.water, out);
    n.rain = gain(0); chain(loop(white), filt('highpass', 1800), n.rain, out);
    n.cric = gain(0); const co = ac.createOscillator(), cm = ac.createOscillator(), ca = gain(0), cs = gain(.5); co.frequency.value = 4300; cm.type = 'square'; cm.frequency.value = 19; cm.connect(cs); cs.connect(ca.gain); co.connect(ca); chain(ca, n.cric, out); co.start(); cm.start();
    n.white = white;
  }
  function chirp(kind, pan, vol) { // small synthesised calls
    const t0 = ac.currentTime + .02, p = ac.createStereoPanner ? ac.createStereoPanner() : gain(1); if (p.pan) p.pan.value = pan; p.connect(out); const note = (t, d, f0, f1, v = 1) => { const o = ac.createOscillator(), g = gain(0); o.type = 'sine'; o.frequency.setValueAtTime(f0, t0 + t); o.frequency.exponentialRampToValueAtTime(f1, t0 + t + d); g.gain.setValueAtTime(0, t0 + t); g.gain.linearRampToValueAtTime(vol * v, t0 + t + d * .25); g.gain.linearRampToValueAtTime(0, t0 + t + d); o.connect(g); g.connect(p); o.start(t0 + t); o.stop(t0 + t + d + .02); };
    if (kind === 0) { note(0, .28, 3900, 3800); note(.34, .22, 3300, 3250); note(.6, .2, 3300, 3230, .8); } // chickadee whistle
    else if (kind === 1) for (let i = 0; i < 5; i++) note(i * .17, .13, 2300 + Math.random() * 700, 2900 + Math.random() * 600, .8); // robin phrases
    else if (kind === 2) for (let i = 0; i < 9; i++) note(i * .075, .055, 4300, 3500, .6); // sparrow trill
    else if (kind === 3) { const f = 700; for (let i = 0; i < 3; i++) { const o = ac.createOscillator(), g = gain(0), b = filt('bandpass', 1300, 2); o.type = 'sawtooth'; o.frequency.value = f; const t = t0 + i * .42; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .7, t + .04); g.gain.linearRampToValueAtTime(0, t + .26); o.connect(b); b.connect(g); g.connect(p); o.start(t); o.stop(t + .3); } } // crow
    setTimeout(() => p.disconnect(), 3000);
  }
  function step(surf, wade) { const s = ac.createBufferSource(), g = gain(0), f = filt(wade ? 'bandpass' : 'lowpass', wade ? 900 : surf === 0 ? 900 : 480, .8), t = ac.currentTime; s.buffer = n.white; s.playbackRate.value = .7 + Math.random() * .3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(env.season === 'winter' ? .1 : .07, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + (surf === 0 ? .09 : .16)); chain(s, f, g, out); s.start(t, Math.random() * 3, .25); }
  app.on?.('season', v => env.season = v?.season || v); app.on?.('weather', v => env.weather = v?.weather || v); app.on?.('time', v => env.hours = typeof v === 'number' ? v : v?.hours ?? env.hours);
  return {
    env, get enabled() { return enabled; },
    on() { try { if (!ac) build(); ac.resume(); enabled = true; set(out.gain, .9, .4); return true; } catch { return false; } },
    off() { enabled = false; if (ac) { set(out.gain, 0, .08); setTimeout(() => { if (!enabled) ac.suspend(); }, 500); } },
    update(dt) {
      if (!enabled || ac.state !== 'running') return; const s = travel.state, v = s.speed, drive = s.mode === 'drive', night = env.hours < 5.5 || env.hours > 20, winter = env.season === 'winter', wet = /rain|storm/.test(env.weather);
      slow += dt; if (slow > .25) { slow = 0; shore = travel.shoreDist(s.x, s.z); const fly = s.mode === 'fly', a = fly ? Math.min(1, s.altitude / 120) : 0;
        set(n.wind.gain, (drive ? .05 : .09) + a * .25 + (drive ? Math.min(.22, v * .009) : v * .004) + (winter ? .05 : 0)); set(n.windF.frequency, 260 + v * (drive ? 14 : 5) + Math.sin(performance.now() / 3700) * 90); set(n.leaf.gain, winter ? .001 : (env.season === 'fall' ? .010 : .006) * (1 + Math.sin(performance.now() / 5100) * .6) * (1 - a));
        set(n.tyre.gain, drive ? Math.min(.55, v * .03) * (s.surface ? 1.5 : 1) : 0, .12); set(n.tyreF.frequency, 260 + v * (wet ? 70 : 34) + (s.surface ? 300 : 0)); set(n.hum.gain, drive ? .035 + Math.min(.05, v * .0025) : 0, .15); const rpm = v < .3 ? 27 : 32 + (v % 8.5) * 3.2 + v * .7; set(n.o1.frequency, rpm, .18); set(n.o2.frequency, rpm * 2, .18); set(n.humF.frequency, 130 + v * 9);
        set(n.water.gain, shore < 150 ? .22 * (1 - shore / 150) ** 2 * (1 - a) : 0); set(n.rain.gain, wet ? .05 : 0); set(n.cric.gain, night && env.season === 'summer' && !wet ? .012 * (1 - a) : 0); }
      birdT -= dt; if (birdT < 0) { const busy = winter ? .25 : env.season === 'fall' ? .5 : 1; birdT = (night ? 40 : 2.2 + Math.random() * 7) / busy; if (!night && !wet && s.altitude < 150 && (!drive || v < 14)) chirp(winter ? (Math.random() < .5 ? 0 : 3) : env.season === 'fall' ? (Math.random() < .5 ? 3 : 0) : Math.random() * 3.3 | 0, Math.random() * 1.6 - .8, .012 + Math.random() * .03); }
      if (s.mode === 'walk' && s.speed > .3) { const p = Math.floor(s.step / Math.PI); if (p !== stepPhase) { stepPhase = p; step(s.surface, s.wading); } }
    }
  };
}
