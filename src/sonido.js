// Motor, viento y golpes hechos con el audio del navegador, sin archivos. Cada escape cambia volumen, tono y petardeo.
import { VOCES } from './voces.js';
const ESCAPES = [
  { fuerza: 0.6, filtro: 2600, ronco: 0.8, petardeo: 0 },
  { fuerza: 0.72, filtro: 6000, ronco: 1.2, petardeo: 0.05 },
  { fuerza: 0.8, filtro: 10000, ronco: 2, petardeo: 0.13 },
];
let c, n, encendido = true;

// Cada motor se arma con sus explosiones reales (encendido = grados del cigüeñal en dos vueltas, 720) y con la huella de la moto:
// cuánta fuerza tiene cada tercio de octava (dB, desde 31,5 Hz) a distintas rpm, medida en videos de esa moto. No hay grabaciones.
// corta: segundos entre cortes al tope; desigual: diferencia entre cilindros; aire: soplido; suelto: qué tan irregular es en ralentí
export const ralentiDe = (voz) => VOCES[voz].ralenti / VOCES[voz].corte, vacioDe = (voz) => VOCES[voz].vacio / VOCES[voz].corte;
function fft(re, im, inv) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let x = re[i]; re[i] = re[j]; re[j] = x; x = im[i]; im[i] = im[j]; im[j] = x; } }
  for (let l = 2; l <= n; l <<= 1) {
    const m = l >> 1, a = ((inv ? 2 : -2) * Math.PI) / l, cos = new Float64Array(m), sen = new Float64Array(m); for (let k = 0; k < m; k++) { cos[k] = Math.cos(a * k); sen[k] = Math.sin(a * k); }
    for (let i = 0; i < n; i += l) for (let k = 0, p = i, q = i + m; k < m; k++, p++, q++) { const x = re[q] * cos[k] - im[q] * sen[k], y = re[q] * sen[k] + im[q] * cos[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const BANDAS = Array.from({ length: 27 }, (_, i) => 31.5 * 2 ** (i / 3));
// Suaviza entre bandas vecinas: con el motor en un solo punto de rpm, hay bandas vacías entre armónicos
const suave = (v) => v.map((_, b) => { const w = [[b - 1, 0.5], [b, 1], [b + 1, 0.5]].filter(([i]) => v[i] !== undefined); return 10 * Math.log10(w.reduce((s, [i, p]) => s + p * 10 ** (v[i] / 10), 0) / w.reduce((s, [, p]) => s + p, 0)); });
export function grabar({ encendido, desigual, aire, suelto }, huella, rpm, hz, N = 32768) {
  let q = 7; const azar = () => (q = (q * 16807) % 2147483647) / 2147483647, re = new Float64Array(N), im = new Float64Array(N);
  const ciclos = Math.round((N / hz) * rpm / 120), ciclo = N / ciclos, cil = encendido.map((_, i) => 1 + desigual * [0.9, -0.7, 0.35, -0.5][i]);
  const ancho = Math.max(3, hz * Math.min(0.0016, 9 / rpm)), flojo = suelto * Math.max(0.25, 1.3 - rpm / 5000);
  for (let k = 0; k < ciclos; k++) { const vuelta = 1 + (azar() - 0.5) * flojo; encendido.forEach((g, i) => {
    const d = (k + g / 720 + (azar() - 0.5) * 0.03 * flojo) * ciclo + N, a = cil[i] * vuelta * (1 + (azar() - 0.5) * flojo), largo = Math.round(ancho * 9), d0 = Math.floor(d), fr = d - d0;
    for (let j = 0; j < largo; j++) { const u = (j + 1 - fr) / ancho, p = u * Math.exp(1 - u) * 1 - 0.32 * Math.exp(-((u - 4.2) ** 2) / 1.6); re[(d0 + j) % N] += a * (p + aire * (azar() * 2 - 1) * Math.exp(-u / 2.4)); }
  }); }
  for (let i = 0; i < N; i++) re[i] += (azar() * 2 - 1) * aire * 0.12;
  fft(re, im);
  const h = hz / N, hay = BANDAS.map((f) => { let s = 1e-9; const a = Math.max(1, Math.round((f * 0.89) / h)), z = Math.min(N / 2 - 1, Math.round((f * 1.12) / h)); for (let i = a; i <= z; i++) s += re[i] ** 2 + im[i] ** 2; return 10 * Math.log10(s); });
  const quiero = suave(huella), tengo = suave(hay), g = quiero.map((x, b) => x - tengo[b]);
  const cr = new Float64Array(N), ci = new Float64Array(N);
  for (let i = 0; i <= N / 2; i++) { const p = Math.max(0, Math.min(25.999, 3 * Math.log2(Math.max(1, i * h) / 31.5))), b = Math.floor(p), l = ((g[b] + (g[b + 1] - g[b]) * (p - b)) / 20) * Math.LN10 - (i * h > 10000 ? 3 : 0); cr[i] = l; if (i && i < N / 2) cr[N - i] = l; }
  fft(cr, ci, true); for (let i = 1; i < N / 2; i++) { cr[i] *= 2; cr[N - i] = 0; } ci.fill(0); fft(cr, ci);
  for (let i = 0; i < N; i++) { const m = Math.exp(cr[i]), a = m * Math.cos(ci[i]), b = m * Math.sin(ci[i]), x = re[i]; re[i] = x * a - im[i] * b; im[i] = x * b + im[i] * a; }
  re[0] = im[0] = 0; fft(re, im, true);
  let e = 0; for (const x of re) e += x * x / N; return Float32Array.from(re, (x) => x * 0.2 / Math.sqrt(e));
}
// Las capas de una moto: las rpm medidas y, donde hay un salto grande, puntos intermedios
export function capasDe({ huellas, ralenti, corte }) {
  const en = (rpm) => { const j = huellas.findIndex(([r]) => r >= rpm); if (j < 1) return huellas.at(j)[1]; const [ra, a] = huellas[j - 1], [rb, b] = huellas[j], p = Math.log(rpm / ra) / Math.log(rb / ra); return a.map((x, i) => x + (b[i] - x) * p); };
  const cuantas = Math.max(6, huellas.length); return Array.from({ length: cuantas }, (_, i) => { const rpm = ralenti * (corte * 0.97 / ralenti) ** (i / (cuantas - 1)); return [rpm, en(rpm)]; });
}
const HZ = 22050, hechas = {};
// Cada capa tarda unas centésimas en calcularse: se hacen de a una, empezando por el ralentí, para no trabar la pantalla
function ponerVoz(voz) {
  const z = VOCES[voz], capas = capasDe(z), listas = (hechas[voz] ??= []);
  n.capas?.forEach((k) => { k.g.gain.setTargetAtTime(0, c.currentTime, 0.03); k.s.stop(c.currentTime + 0.2); });
  n.voz = voz; n.capas = [];
  const sonar = ({ rpm, b }) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(n.ronco); s.start(); n.capas.push({ rpm, s, g }); n.capas.sort((x, y) => x.rpm - y.rpm); };
  const seguir = () => {
    if (n.voz !== voz) return;
    const falta = capas[listas.length]; if (!falta) return;
    const d = grabar(z, falta[1], falta[0], HZ), b = c.createBuffer(1, d.length, HZ); b.getChannelData(0).set(d);
    listas.push({ rpm: falta[0], b }); sonar(listas.at(-1)); setTimeout(seguir, 30);
  };
  listas.forEach(sonar); seguir();
}

function crear() {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!AC) return;
  c = new AC();
  const salida = c.createDynamicsCompressor(), motor = c.createGain(), filtro = c.createBiquadFilter(), ronco = c.createWaveShaper();
  salida.connect(c.destination);
  motor.gain.value = 0; filtro.type = 'lowpass'; filtro.Q.value = 1.2;
  ronco.connect(filtro); filtro.connect(motor); const corte = c.createGain(); motor.connect(corte); corte.connect(salida);
  const ruido = c.createBuffer(1, c.sampleRate, c.sampleRate), d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const aire = c.createBufferSource(), tonoAire = c.createBiquadFilter(), viento = c.createGain();
  aire.buffer = ruido; aire.loop = true; tonoAire.type = 'bandpass'; tonoAire.frequency.value = 700; tonoAire.Q.value = 0.4; viento.gain.value = 0;
  aire.connect(tonoAire); tonoAire.connect(viento); viento.connect(salida); aire.start();
  n = { salida, corte, motor, filtro, ronco, ruido, viento, tipo: -1 };
}

function estallido(vol, dura, tono, en = 0) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = Math.max(en, c.currentTime);
  s.buffer = n.ruido; f.type = 'lowpass'; f.frequency.value = tono;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dura);
  s.connect(f); f.connect(g); g.connect(n.salida); s.start(t, Math.random() * 0.4, dura);
}
const listo = () => encendido && n && c.state === 'running';

export const sonido = {
  // Los celulares solo dejan sonar después de un toque
  activar() { if (!encendido) return; if (!c) crear(); c?.resume(); },
  poner(si) { encendido = si; if (si) this.activar(); else c?.suspend(); },
  // rpm de 0 a 1 (1 = corte); moto: la voz de reglas.js
  motor(rpm, voz, escape, freno, v, vol = 1) {
    if (!listo()) return;
    const e = ESCAPES[escape], t = c.currentTime, z = VOCES[voz], quieto = Math.max(0, 1 - (rpm * z.corte - z.ralenti) / 500);
    // En ralentí las vueltas suben y bajan solas, como en la moto real
    n.vaiven = (n.vaiven ?? 0) * 0.97 + (Math.random() - 0.5) * 0.012;
    const real = Math.max(z.ralenti, rpm * z.corte) * (1 + quieto * (0.025 * Math.sin(t * 6.1) + n.vaiven));
    if (n.tipo !== escape) {
      n.tipo = escape;
      n.ronco.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 255.5 - 1) * e.ronco) / Math.tanh(e.ronco));
    }
    if (n.voz !== voz) ponerVoz(voz);
    // Capas hechas a distintas rpm: se funden según las vueltas, así el timbre del escape no se vuelve de juguete
    n.capas.forEach((k, i) => {
      const antes = n.capas[i - 1]?.rpm ?? 0, sigue = n.capas[i + 1]?.rpm ?? Infinity;
      const peso = real <= k.rpm ? (i ? Math.max(0, (real - antes) / (k.rpm - antes)) : 1) : sigue === Infinity ? 1 : Math.max(0, (sigue - real) / (sigue - k.rpm));
      k.g.gain.setTargetAtTime(Math.sqrt(peso), t, 0.04); k.s.playbackRate.setTargetAtTime(real / k.rpm, t, 0.03);
    });
    n.filtro.frequency.setTargetAtTime(e.filtro * (0.5 + rpm) * (freno ? 0.45 : 1), t, 0.05);
    n.motor.gain.setTargetAtTime(vol * e.fuerza * (freno ? 0.45 : 0.6 + rpm * 0.5), t, 0.06);
    n.viento.gain.setTargetAtTime((v / 75) ** 2 * 0.22, t, 0.2);
    if (freno && rpm > 0.3 && Math.random() < e.petardeo) estallido(0.5, 0.07, 1400);
  },
  // El corte: al llegar al tope se apaga y prende la chispa varias veces por segundo, y la gasolina que sobra explota en el escape
  cortar(si, voz, escape) {
    if (!listo()) return;
    const t = c.currentTime, g = n.corte.gain, cada = VOCES[voz].corta;
    if (!si) { if (n.proximo) { g.cancelScheduledValues(t); g.setTargetAtTime(1, t, 0.01); n.proximo = 0; } return; }
    n.proximo = Math.max(n.proximo || 0, t);
    while (n.proximo < t + 0.16) { // se programa un poco adelante para que el ritmo no dependa de los cuadros
      const p = n.proximo, prende = p + cada * 0.48;
      g.setValueAtTime(0.07, p); g.setValueAtTime(1.15, prende);
      estallido(0.3 + ESCAPES[escape].petardeo * 3 + Math.random() * 0.15, 0.05, 1500 + escape * 700, prende);
      n.proximo = p + cada * (0.94 + Math.random() * 0.12);
    }
  },
  // Cambio de marcha: un corte cortito
  cambio(escape) { if (!listo() || n.proximo) return; const t = c.currentTime, g = n.corte.gain; g.setValueAtTime(0.15, t); g.setTargetAtTime(1, t + 0.05, 0.012); if (escape) estallido(0.25 * escape, 0.06, 1600, t + 0.05); },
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
  callar() { if (n) { n.proximo = 0; n.corte.gain.cancelScheduledValues(c.currentTime); n.corte.gain.setTargetAtTime(1, c.currentTime, 0.02); n.motor.gain.setTargetAtTime(0, c.currentTime, 0.12); n.viento.gain.setTargetAtTime(0, c.currentTime, 0.3); n.sirena?.gain.setTargetAtTime(0, c.currentTime, 0.2); } },
  golpe(fuerza = 1) { if (listo()) { estallido(0.9 * fuerza, 0.5, 500); estallido(0.5 * fuerza, 0.18, 3500); } },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) c?.suspend(); else if (encendido) c?.resume(); });
