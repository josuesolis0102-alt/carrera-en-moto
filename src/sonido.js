// Motor, viento y golpes hechos con el audio del navegador, sin archivos. Cada escape cambia volumen, tono y petardeo.
const ESCAPES = [
  { fuerza: 0.16, filtro: 650, ronco: 2, petardeo: 0 },
  { fuerza: 0.24, filtro: 1500, ronco: 6, petardeo: 0.05 },
  { fuerza: 0.3, filtro: 2600, ronco: 14, petardeo: 0.13 },
];
let c, n, encendido = true;

function crear() {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AC) return;
  c = new AC();
  const salida = c.createDynamicsCompressor(), motor = c.createGain(), filtro = c.createBiquadFilter(), ronco = c.createWaveShaper();
  salida.connect(c.destination);
  motor.gain.value = 0; filtro.type = 'lowpass'; filtro.Q.value = 1.2;
  ronco.connect(filtro); filtro.connect(motor); motor.connect(salida);
  const osc = [['sawtooth', 1, 0.5], ['sawtooth', 0.5, 0.4], ['square', 1 / 3, 0.22], ['triangle', 2.01, 0.14]].map(([type, k, vol]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; g.gain.value = vol; o.connect(g); g.connect(ronco); o.start();
    return [o, k];
  });
  const ruido = c.createBuffer(1, c.sampleRate, c.sampleRate), d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const aire = c.createBufferSource(), tonoAire = c.createBiquadFilter(), viento = c.createGain();
  aire.buffer = ruido; aire.loop = true; tonoAire.type = 'bandpass'; tonoAire.frequency.value = 700; tonoAire.Q.value = 0.4; viento.gain.value = 0;
  aire.connect(tonoAire); tonoAire.connect(viento); viento.connect(salida); aire.start();
  n = { salida, motor, filtro, ronco, osc, ruido, viento, tipo: -1 };
}

function estallido(vol, dura, tono) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  s.buffer = n.ruido; f.type = 'lowpass'; f.frequency.value = tono;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura);
  s.connect(f); f.connect(g); g.connect(n.salida); s.start(t, Math.random() * 0.4, dura);
}
const listo = () => encendido && n && c.state === 'running';

export const sonido = {
  // Los celulares solo dejan sonar después de un toque
  activar() { if (!encendido) return; if (!c) crear(); c?.resume(); },
  poner(si) { encendido = si; if (si) this.activar(); else c?.suspend(); },
  // rpm de 0 a 1; explosiones = por vuelta del cigüeñal (cilindros / 2)
  motor(rpm, explosiones, escape, freno, v) {
    if (!listo()) return;
    const e = ESCAPES[escape], t = c.currentTime, f = ((1500 + rpm * 9500) / 60) * explosiones;
    if (n.tipo !== escape) {
      n.tipo = escape;
      n.ronco.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 255.5 - 1) * e.ronco) );
    }
    for (const [o, k] of n.osc) o.frequency.setTargetAtTime(f * k, t, 0.03);
    n.filtro.frequency.setTargetAtTime(e.filtro * (0.45 + rpm), t, 0.05);
    n.motor.gain.setTargetAtTime(e.fuerza * (freno ? 0.4 : 0.55 + rpm * 0.45), t, 0.06);
    n.viento.gain.setTargetAtTime((v / 75) ** 2 * 0.22, t, 0.2);
    if (freno && Math.random() < e.petardeo) estallido(0.5, 0.07, 1400);
  },
  // vol 0 a 1 según lo cerca que esté la patrulla
  sirena(vol) {
    if (!listo()) return;
    if (!n.sirena) {
      const o = c.createOscillator(), sube = c.createOscillator(), rango = c.createGain(), g = c.createGain(), f = c.createBiquadFilter();
      o.type = 'square'; o.frequency.value = 950; sube.type = 'triangle'; sube.frequency.value = 0.55; rango.gain.value = 420;
      f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.7; g.gain.value = 0;
      sube.connect(rango); rango.connect(o.frequency); o.connect(f); f.connect(g); g.connect(n.salida); o.start(); sube.start();
      n.sirena = g;
    }
    n.sirena.gain.setTargetAtTime(vol * 0.16, c.currentTime, 0.1);
  },
  callar() { if (n) { n.motor.gain.setTargetAtTime(0, c.currentTime, 0.12); n.viento.gain.setTargetAtTime(0, c.currentTime, 0.3); n.sirena?.gain.setTargetAtTime(0, c.currentTime, 0.2); } },
  golpe(fuerza = 1) { if (listo()) { estallido(0.9 * fuerza, 0.5, 500); estallido(0.5 * fuerza, 0.18, 3500); } },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) c?.suspend(); else if (encendido) c?.resume(); });
