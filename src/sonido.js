// Motor, viento y golpes hechos con el audio del navegador, sin archivos. Cada escape cambia volumen, tono y petardeo.
const ESCAPES = [
  { fuerza: 0.42, filtro: 1100, ronco: 1.2, petardeo: 0 },
  { fuerza: 0.5, filtro: 2300, ronco: 2.4, petardeo: 0.05 },
  { fuerza: 0.55, filtro: 3600, ronco: 4, petardeo: 0.13 },
];
let c, n, encendido = true;

// Cada motor suena distinto porque explota en momentos distintos: encendido = grados del cigüeñal en dos vueltas (720).
// tonos: resonancias del escape [Hz, fuerza, cuánto dura en s]; desigual: cuánto cambia cada cilindro; corta: segundos entre cortes al tope
const VOCES = {
  cp3: { encendido: [0, 240, 480], corta: 0.084, ralenti: 1250, corte: 10800, tonos: [[92, 1, 0.024], [215, 0.75, 0.014], [470, 0.4, 0.008], [1150, 0.16, 0.004]], aspero: 0.35, desigual: 0.16, brillo: 1 },
  cruzado: { encendido: [0, 270, 450, 540], corta: 0.07, ralenti: 1250, corte: 14000, tonos: [[78, 1, 0.026], [170, 0.85, 0.017], [390, 0.45, 0.009], [980, 0.2, 0.004]], aspero: 0.45, desigual: 0.22, brillo: 0.95 },
  bmw: { encendido: [0, 180, 360, 540], corta: 0.06, ralenti: 1300, corte: 14600, tonos: [[120, 0.8, 0.017], [330, 0.8, 0.01], [820, 0.55, 0.006], [2100, 0.3, 0.003]], aspero: 0.4, desigual: 0.1, brillo: 1.35 },
  z900: { encendido: [0, 180, 360, 540], corta: 0.074, ralenti: 1150, corte: 10500, tonos: [[105, 1, 0.022], [260, 0.7, 0.013], [560, 0.4, 0.007], [1300, 0.14, 0.004]], aspero: 0.28, desigual: 0.12, brillo: 1.05 },
  zx10: { encendido: [0, 180, 360, 540], corta: 0.064, ralenti: 1200, corte: 14000, tonos: [[112, 0.9, 0.019], [290, 0.8, 0.012], [700, 0.5, 0.007], [1750, 0.24, 0.003]], aspero: 0.36, desigual: 0.14, brillo: 1.2 },
  bicilindrico: { encendido: [0, 270], corta: 0.105, ralenti: 1250, corte: 8200, tonos: [[62, 1, 0.036], [138, 0.85, 0.022], [310, 0.4, 0.011], [760, 0.15, 0.005]], aspero: 0.4, desigual: 0.2, brillo: 0.8 },
};
export const ralentiDe = (voz) => VOCES[voz].ralenti / VOCES[voz].corte;
// Una "grabación" que se repite sin costura: cada explosión golpea el escape y este resuena
export function grabar({ encendido, tonos, aspero, desigual }, rpm, hz) {
  const ciclo = 120 / rpm, ciclos = Math.max(6, Math.round(0.9 / ciclo)), largo = Math.round(ciclo * ciclos * hz), sale = new Float32Array(largo), n = Math.round(0.11 * hz), golpe = new Float32Array(n), aire = new Float32Array(n);
  let q = 7; const azar = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (const [f, a, dura] of tonos) for (let i = 0; i < n; i++) golpe[i] += a * Math.exp(-i / hz / dura) * Math.sin((2 * Math.PI * f * i) / hz);
  for (let i = 0, y = 0; i < n; i++) { y += (azar() * 2 - 1 - y) * 0.55; aire[i] = y * aspero * Math.exp(-i / hz / 0.007); }
  const cilindro = encendido.map(() => 1 + (azar() - 0.5) * 2 * desigual), suelto = Math.max(0.05, 0.16 - rpm / 60000); // en ralentí ninguna explosión sale igual a otra
  for (let k = 0; k < ciclos; k++) encendido.forEach((g, i) => {
    const desde = Math.round((k + g / 720 + (azar() - 0.5) * 0.012 * suelto) * ciclo * hz) + largo, a = cilindro[i] * (1 + (azar() - 0.5) * 2 * suelto), b = 0.6 + azar() * 0.8;
    for (let j = 0; j < n; j++) sale[(desde + j) % largo] += golpe[j] * a + aire[j] * b;
  });
  let media = 0, energia = 0; for (const x of sale) media += x / largo; for (let i = 0; i < largo; i++) { sale[i] -= media; energia += sale[i] ** 2 / largo; }
  const k = 0.24 / Math.sqrt(energia); for (let i = 0; i < largo; i++) sale[i] *= k;
  return sale;
}
const hechas = {};
function ponerVoz(voz) {
  const z = VOCES[voz], HZ = 22050;
  hechas[voz] ??= [z.ralenti, z.corte * 0.38, z.corte * 0.8].map((rpm) => { const d = grabar(z, rpm, HZ), b = c.createBuffer(1, d.length, HZ); b.getChannelData(0).set(d); return { rpm, b }; });
  n.capas?.forEach((k) => { k.s.stop(); k.g.disconnect(); });
  n.capas = hechas[voz].map(({ rpm, b }) => { const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(n.ronco); s.start(); return { rpm, s, g }; });
  n.voz = voz;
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
    const e = ESCAPES[escape], t = c.currentTime, z = VOCES[voz], real = Math.max(z.ralenti, rpm * z.corte);
    if (n.tipo !== escape) {
      n.tipo = escape;
      n.ronco.curve = Float32Array.from({ length: 512 }, (_, i) => Math.tanh((i / 255.5 - 1) * e.ronco) / Math.tanh(e.ronco));
    }
    if (n.voz !== voz) ponerVoz(voz);
    // Tres grabaciones hechas a baja, media y alta: se funden según las vueltas, así el timbre del escape no se vuelve de juguete
    n.capas.forEach((k, i) => {
      const antes = n.capas[i - 1]?.rpm ?? 0, sigue = n.capas[i + 1]?.rpm ?? Infinity;
      const peso = real <= k.rpm ? (i ? Math.max(0, (real - antes) / (k.rpm - antes)) : 1) : sigue === Infinity ? 1 : Math.max(0, (sigue - real) / (sigue - k.rpm));
      k.g.gain.setTargetAtTime(Math.sqrt(peso), t, 0.04); k.s.playbackRate.setTargetAtTime(real / k.rpm, t, 0.03);
    });
    n.filtro.frequency.setTargetAtTime(e.filtro * z.brillo * (0.6 + rpm * 1.3) * (freno ? 0.6 : 1), t, 0.05);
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
