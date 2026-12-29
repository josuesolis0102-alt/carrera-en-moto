import * as THREE from 'three';
import { balizas, crearFlota, crearPatrulla, devolverCarro, dibujarFlota, letreroPolicia, pedirCarro } from './carros.js';
import { crearParticulas, crearReflejos } from './efectos.js';
import { lienzo, rapido, tactil } from './formas.js';
import { crearGaraje } from './garaje.js';
import { crearMoto, ponerTablero } from './motos.js';
import { crearMundo, dobla } from './mundo.js';
import { entrar, hayOnline, limpiarCodigo, MAX_JUGADORES, nuevoCodigo } from './online.js';
import { ralentiDe, sonido, vacioDe } from './sonido.js';
import { abierta, avanzar, caer, choca, COMBINACIONES, CONTRA, crearTrafico, ESCAPES, leerPiloto, mediaVuelta, LEJOS_POLI, NIVELES, META, MODELOS, motorDe, MOTOS, nuevaPolicia, nuevoPiloto, pasarRadar, pasoCaida, pasoPolicia, ROPERO } from './reglas.js';

const $ = (id) => document.getElementById(id);
// El navegador puede bloquear el guardado (modo privado); el juego sigue igual.
const leer = (k) => { try { return localStorage.getItem('moto:' + k); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem('moto:' + k, v); } catch { /* sin guardado */ } };

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas: $('lienzo'), antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('cargando').textContent = 'Este navegador no puede mostrar gráficos 3D. Actualízalo o prueba con Chrome o Safari al día.';
  throw e;
}
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.debug.checkShaderErrors = false; // revisar cada material frena mucho el arranque
renderer.shadowMap.enabled = !rapido; // en modo rápido quedan las sombras pintadas debajo de cada vehículo
renderer.shadowMap.type = THREE.PCFShadowMap;
const mundo = crearMundo(renderer, tactil, rapido), { escena, sol } = mundo;
crearFlota(escena);
const reflejos = crearReflejos(renderer, dobla, tactil);
let conReflejos = !rapido;
const particulas = tactil ? null : crearParticulas(escena);
const garaje = crearGaraje(renderer);
const camara = new THREE.PerspectiveCamera(60, 1, 0.08, 5000);

// ---------- Calidad: empieza alta y baja sola si el celular no alcanza ----------
const maxima = Math.min(devicePixelRatio, rapido ? 1.35 : 2);
let nitidez = maxima, cuadros = 0, lento = 0, fpsAntes = 0, medirMas = true;
function ajustar() {
  renderer.setPixelRatio(nitidez);
  renderer.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight;
}
function medir(dt) {
  if (!medirMas || dt > 0.25 || document.hidden) return; // más de 0.25 s: volvió de otra pestaña
  cuadros++; lento += dt;
  if (lento < 1.5) return;
  const fps = cuadros / lento;
  cuadros = lento = 0;
  if (fps > (conReflejos && nitidez <= 1 ? 32 : 42)) return; // los reflejos son lo último que se quita antes de perder nitidez
  // Si bajar la calidad no ayuda, el límite es del equipo (por ejemplo, ahorro de batería a 30 cuadros): mejor nítido.
  if (fpsAntes && fps < fpsAntes * 1.08) { medirMas = false; nitidez = Math.max(nitidez, fps > 27 ? (rapido ? 1 : maxima) : 0); sol.castShadow ||= !rapido && fps > 27; conReflejos ||= !rapido && fps > 27; ajustar(); return; }
  fpsAntes = fps;
  if (nitidez > 1) { nitidez = Math.max(1, nitidez * 0.78); ajustar(); } else if (conReflejos) conReflejos = false; else if (nitidez > 0.8) { nitidez = Math.max(0.75, nitidez * 0.78); ajustar(); } else sol.castShadow = false;
}

// ---------- Estado ----------
let modo = 'menu'; // menu | cuenta | corriendo | caida o detenido (solo) | fin (en línea)
let elegida = MOTOS[Number(leer('moto'))] ? Number(leer('moto')) : 0;
let tubo = ESCAPES[Number(leer('escape'))] ? Number(leer('escape')) : 0, caida = null;
let ropa = leerPiloto((() => { try { return JSON.parse(leer('piloto')); } catch { return null; } })());
let vista = Number(leer('vista')) % 3 || 0; // 0 de atrás, 1 cerca, 2 desde el casco
let yo = nuevoPiloto(), miMoto, trafico, t = 0, cuenta = 0, inicio = 0, record = Number(leer('record')) || 0, ultimoEnvio = 0;
let sala = null, codigo = '', jugadores = new Map(), conectado = false;
let pol = nuevaPolicia(), mensaje = '', mensajeHasta = 0, detenido = 0;
const rivales = new Map(), finales = new Map(), visibles = new Map();

function ponerMoto() {
  if (miMoto) { quitar(miMoto.piloto.raiz); quitar(miMoto.raiz); }
  miMoto = crearMoto(MOTOS[elegida], tubo, ropa);
  escena.add(miMoto.raiz);
  const m = MOTOS[elegida];
  const pct = (k) => { const v = MOTOS.map((x) => x[k]), a = Math.min(...v); return 30 + (70 * (m[k] - a)) / (Math.max(...v) - a) + '%'; };
  $('nombreEscape').textContent = ESCAPES[tubo];
  $('nombreMoto').textContent = m.nombre;
  $('bVel').style.width = pct('vmax'); $('bAce').style.width = pct('acel'); $('bAgi').style.width = pct('manejo');
  guardar('moto', elegida); guardar('escape', tubo);
}
function quitar(raiz) {
  raiz.removeFromParent();
  raiz.traverse((o) => { o.geometry?.dispose(); o.skeleton?.dispose(); if (o.material?.map?.userData.propia) o.material.map.dispose(); }); // solo los dibujos propios del piloto
}

function mostrar(id) {
  for (const p of ['menu', 'ropero', 'conectar', 'sala', 'fin']) $(p).hidden = p !== id;
  $('hud').hidden = !!id;
  if (id) soltar();
}
function limpiarTrafico() {
  for (const g of visibles.values()) devolverCarro(g);
  visibles.clear();
}

function irAlMenu() {
  pol = nuevaPolicia(); mensajeHasta = 0;
  levantar(); sonido.callar();
  modo = 'menu'; yo = nuevoPiloto(); limpiarTrafico();
  mostrar('menu');
  $('notaMenu').textContent = record ? `Tu récord solo: ${record} m` : 'Mantén el dedo sobre la moto para hacer el corte. En la vía: Freno mantenido va en reversa, y Dar la vuelta te regresa.';
}

// ---------- Caídas ----------
const MAX_CHISPAS = 140, chispas = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffb347', size: 0.04, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
const pChispa = new Float32Array(MAX_CHISPAS * 3).fill(-50), vChispa = Array.from({ length: MAX_CHISPAS }, () => ({ s: 0, v: 0, vx: 0, vy: 0, vida: 0 }));
chispas.geometry.setAttribute('position', new THREE.BufferAttribute(pChispa, 3));
chispas.frustumCulled = false; chispas.visible = false;
escena.add(chispas);
let turno = 0;
function dibujarChispas(dt, m) {
  if (m.piso && Math.abs(m.v) > 3) for (let i = 0; i < Math.min(m.cuantas ?? 5, Math.abs(m.v) / 6); i++) {
    const k = turno++ % MAX_CHISPAS;
    vChispa[k] = { s: m.s - Math.random(), v: m.v * (0.3 + Math.random() * 0.5), vx: (Math.random() - 0.5) * 5, vy: 1 + Math.random() * 3, vida: 0.25 + Math.random() * 0.5 };
    pChispa[k * 3] = m.x + (Math.random() - 0.5); pChispa[k * 3 + 1] = m.alto ?? 0.05;
  }
  vChispa.forEach((c, k) => {
    c.vida -= dt; c.vy -= 9.8 * dt; c.s += c.v * dt;
    pChispa[k * 3] += c.vx * dt;
    pChispa[k * 3 + 1] = c.vida > 0 ? Math.max(0.03, pChispa[k * 3 + 1] + c.vy * dt) : -50;
    pChispa[k * 3 + 2] = yo.s - c.s;
  });
  chispas.geometry.attributes.position.needsUpdate = true;
}
const ladoBarrera = () => Math.sign(yo.x - (yo.x < CONTRA / 2 ? CONTRA : 0));
function tumbar() {
  caida = { real: 0, ...caer(yo, (yo.golpe && ladoBarrera()) || Math.sign(yo.incl) || (Math.random() < 0.5 ? -1 : 1)) };
  chispas.visible = true;
  soltar(); sonido.golpe(); sonido.callar();
  navigator.vibrate?.(180);
}
function levantar() {
  if (!caida) return;
  caida = null; chispas.visible = false; pChispa.fill(-50);
  for (const c of vChispa) c.vida = 0;
  miMoto.levantar();
}
const reintentar = () => largar(semilla(), true);
const verFin = () => { mostrar('fin'); $('otra').focus(); };
// Jugando solo, la caída va en cámara lenta y vuelve de a poco a la velocidad normal; saltarla muestra el resultado de una vez
const lentitud = () => (modo !== 'caida' || !$('fin').hidden ? 1 : 0.3 + 0.7 * Math.max(0, Math.min(1, (caida.edad - 1.4) / 0.6)));
const edadFin = () => (modo === 'caida' ? caida.real : modo === 'detenido' ? detenido : 0); // segundos desde que terminó la partida
const decir = (texto, seg = 2.2) => { mensaje = texto; mensajeHasta = performance.now() + seg * 1000; };

// ---------- Policía ----------
const UNIFORME = leerPiloto({ casco: 0, diseno: 1, casco2: 7, visor: 1, ropa: 0, ropaColor: 7, detalle: 4, abajo: 0, abajoColor: 1, numero: 1 });
const patrullas = [];
async function crearPatrullas() {
  for (const estilo of ['aventura', null, 'deportiva']) { patrullas.push(crearUna(estilo)); await respiro(); }
  for (const p of patrullas) { p.raiz.visible = false; escena.add(p.raiz); }
}
function crearUna(estilo) {
    if (!estilo) return crearPatrulla();
    const moto = crearMoto({ estilo, pintura: '#f3f5f6', acento: '#1746b8', aro: '#1b1e20', horquilla: '#c79a45', aletas: estilo === 'deportiva', franjas: estilo === 'deportiva' ? ['#1746b8', '#f2b705', '#1746b8'] : undefined, sinLetras: true }, 0, UNIFORME);
    const adv = estilo === 'aventura', luces = balizas([[-0.2, adv ? 1.06 : 0.98, -0.66, true, 0.07], [0.2, adv ? 1.06 : 0.98, -0.66, false, 0.07], [-0.12, 1.03, 0.82, false, 0.07], [0.12, 1.03, 0.82, true, 0.07]]);
    for (const x of [-1, 1]) { const l = letreroPolicia(adv ? 0.38 : 0.34, 0.1); l.position.set(x * (adv ? 0.437 : 0.268), adv ? 0.66 : 0.77, adv ? 0.62 : -0.36); l.rotation.y = (x * Math.PI) / 2; moto.inclina.add(l); }
    moto.inclina.add(luces.g);
    return { raiz: moto.raiz, luces, moto };
}
function dibujarPolicia(dt, ahora) {
  patrullas.forEach((p, i) => {
    const u = pol.unidades[i];
    p.raiz.visible = !!u && Math.abs(u.s - yo.s) < 260;
    if (!p.raiz.visible) return;
    p.raiz.position.set(u.x, 0, yo.s - u.s);
    const vuelto = u.v < -1 ? Math.PI : u.v > 1 ? 0 : p.meta ?? 0, desvio = Math.abs(u.v) > 2 ? Math.atan2(u.vx, Math.abs(u.v)) : 0;
    p.meta = vuelto; p.giro ??= vuelto; p.giro += (vuelto - p.giro) * Math.min(1, 5 * dt); // da la vuelta sin saltar
    const rumbo = p.giro + (vuelto ? -desvio : desvio);
    if (p.moto) p.moto.mover(dt, Math.abs(u.v), vuelto ? -u.vx : u.vx, { quieto: Math.abs(u.v) < 1, rumbo }); else p.raiz.rotation.y = -rumbo;
    p.luces.parpadear(ahora / 1000 + i * 0.13);
  });
  sonido.sirena(pol.unidades.length && modo !== 'menu' ? Math.max(0.15, 1 - pol.distancia / 110) : 0);
}
// Retrovisor: se dibuja lo de atrás en una textura y se muestra al revés, como un espejo
// En modo rápido se dibuja en una esquina de la pantalla, antes que el cuadro, y se copia: así usa los materiales ya preparados
const copia = rapido && new THREE.FramebufferTexture(240, 75), espejo = new THREE.WebGLRenderTarget(512, 160), camAtras = new THREE.PerspectiveCamera(34, 512 / 160, 0.3, 900), plano = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), escEspejo = new THREE.Scene();
const marco = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#0b0d0f', toneMapped: false, depthTest: false }));
const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), rapido ? new THREE.ShaderMaterial({ uniforms: { t: { value: copia } }, depthTest: false, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = vec4(texture2D(t, v).rgb, 1.0); }' }) : new THREE.MeshBasicMaterial({ map: espejo.texture, depthTest: false }));
vidrio.geometry.attributes.uv.array.set([1, 1, 0, 1, 1, 0, 0, 0]);
marco.material.userData.recto = vidrio.material.userData.recto = true;
vidrio.renderOrder = 1; escEspejo.add(marco, vidrio);
let turnoEspejo = 0; // en modo rápido, la imagen del retrovisor cambia cada tres cuadros
function mirarAtras() {
  const S = Math.sin(yo.rumbo), C = Math.cos(yo.rumbo);
  camAtras.position.set(yo.x - S * 1.3, 1.7, C * 1.3); camAtras.lookAt(yo.x - S * 30, 1.1, C * 30);
  mundo.verTodo(true);
  const sombra = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  if (rapido) {
    renderer.setViewport(0, 0, 240 / nitidez, 75 / nitidez); renderer.render(escena, camAtras);
    renderer.copyFramebufferToTexture(copia); renderer.setViewport(0, 0, innerWidth, innerHeight);
  } else { renderer.setRenderTarget(espejo); renderer.render(escena, camAtras); renderer.setRenderTarget(null); }
  renderer.shadowMap.autoUpdate = sombra;
  mundo.verTodo(false);
}
function dibujarEspejo() {
  const bajo = innerHeight < 480, arriba = bajo ? 10 : 66, w = bajo ? innerWidth * 0.29 : Math.min(innerWidth * 0.62, 380), h = w * 0.3125, x = innerWidth / 2, y = innerHeight - arriba - h / 2; // en el celular acostado va arriba, entre los datos y los botones
  plano.right = innerWidth; plano.top = innerHeight; plano.updateProjectionMatrix();
  marco.position.set(x, y, 0); marco.scale.set(w + 8, h + 8, 1); vidrio.position.set(x, y, 0); vidrio.scale.set(w, h, 1);
  $('poli').style.top = arriba + h + (bajo ? 6 : 10) + 'px';
  renderer.autoClear = false; renderer.render(escEspejo, plano); renderer.autoClear = true;
}

function largar(semilla, seguido = false) {
  levantar(); pol = nuevaPolicia(); mensajeHasta = 0; detenido = 0;
  vuelta = null; $('vuelta').hidden = !!sala;
  yo = nuevoPiloto(); t = 0; cuenta = sala ? 3 : 0; modo = 'cuenta'; acelerada = 0; giroCam = 0; // la cuenta regresiva es solo para las carreras
  if (!sala && !seguido) decir(tactil ? 'Mantén Acelerar para salir' : 'Acelera con la flecha arriba', 5);
  limpiarTrafico(); finales.clear();
  trafico = crearTrafico(semilla); trafico.paso(yo, 0);
  miMoto.inclina.rotation.set(0, 0, 0);
  if (sala) {
    const ids = [...jugadores.keys()];
    const lugar = (id) => (ids.indexOf(id) - (ids.length - 1) / 2) * 2.4;
    yo.x = lugar(sala.id);
    armarRivales();
    for (const [id, v] of rivales) Object.assign(v, { caido: false, s: 0, v: 0, rumbo: 0, x: lugar(id), xm: lugar(id), sm: 0 });
    sala.actualizar(misDatos(true));
  }
  mostrar(null);
}

function terminar(atrapado = false) {
  if (sala) {
    modo = 'fin'; sonido.callar();
    const tiempo = (performance.now() - inicio) / 1000;
    finales.set(sala.id, tiempo);
    sala.enviar('fin', { t: tiempo });
    sala.actualizar(misDatos(false));
    limpiarTrafico();
    mostrar('sala'); pintarSala();
    return;
  }
  if (atrapado) { modo = 'detenido'; soltar(); } else { tumbar(); modo = 'caida'; }
  const metros = Math.floor(yo.recorrido), nuevo = metros > record;
  $('avance').textContent = metros + ' m';
  if (nuevo) guardar('record', (record = metros));
  $('tituloFin').textContent = nuevo ? '¡Nuevo récord!' : atrapado ? 'Te atrapó la policía' : '¡Te caíste!';
  $('textoFin').textContent = `${atrapado ? 'Te atrapó la policía. ' : ''}Recorriste ${metros} m. Tu récord es ${record} m.${pol.escapes ? ` Te escapaste de la policía ${pol.escapes} ${pol.escapes === 1 ? 'vez' : 'veces'}.` : ''}`;
}

// ---------- En línea ----------
const misDatos = (corriendo) => ({ nombre: $('nombre').value.trim() || 'Piloto', moto: elegida, escape: tubo, piloto: ropa, corriendo });

function etiqueta(texto) {
  const c = lienzo(256, 64, (g) => {
    g.fillStyle = 'rgba(14,18,20,.75)'; g.fillRect(0, 6, 256, 52);
    g.fillStyle = '#fff'; g.font = '700 36px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(texto, 128, 45, 240);
  });
  const mapa = new THREE.CanvasTexture(c);
  mapa.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapa, toneMapped: false, fog: false }));
  s.scale.set(1.7, 0.42, 1); s.position.y = 2.1;
  return s;
}
function armarRivales() {
  for (const [id, v] of rivales) if (!jugadores.has(id) || v.moto !== jugadores.get(id).moto || v.escape !== jugadores.get(id).escape || v.ropa !== JSON.stringify(jugadores.get(id).piloto)) { quitar(v.modelo.raiz); rivales.delete(id); }
  for (const [id, j] of jugadores) if (id !== sala?.id && !rivales.has(id)) {
    const modelo = crearMoto(MOTOS[j.moto], j.escape, j.piloto);
    modelo.raiz.add(etiqueta(j.nombre));
    modelo.raiz.visible = false;
    escena.add(modelo.raiz);
    rivales.set(id, { modelo, moto: j.moto, escape: j.escape, ropa: JSON.stringify(j.piloto), s: 0, x: 0, v: 0, rumbo: 0, sm: 0, xm: 0 });
  }
}

function conectar(cod) {
  codigo = cod; conectado = false; jugadores = new Map(); finales.clear();
  guardar('nombre', $('nombre').value.trim());
  $('codigoSala').textContent = codigo;
  mostrar('sala');
  sala = entrar(codigo, misDatos(false), {
    jugadores(lista) {
      const ids = [...lista.keys()];
      if (sala && !conectado && lista.has(sala.id) && ids.length > MAX_JUGADORES) {
        dejarSala('conectar'); $('notaConectar').textContent = `Esa sala ya está llena (${MAX_JUGADORES} jugadores).`;
        return;
      }
      if (sala && lista.has(sala.id)) conectado = true;
      jugadores = lista;
      armarRivales(); pintarSala();
    },
    estado(id, e) { const v = rivales.get(id); if (v) { v.sm = e.s; v.xm = e.x; v.v = e.v; v.rumbo = e.rumbo; v.caido = e.caido; } },
    salida(semilla) { if (conectado && (modo === 'menu' || modo === 'fin')) largar(semilla); },
    fin(id, tiempo) { if (jugadores.has(id)) { finales.set(id, tiempo); pintarSala(); } },
    conexion(c) { if (c === 'cortada') { conectado = false; pintarSala(); } },
  });
  pintarSala();
}
function dejarSala(destino = 'menu') {
  sala?.salir(); sala = null; jugadores = new Map(); armarRivales();
  irAlMenu(); mostrar(destino);
}

const puestos = () => [...jugadores].map(([id, j]) => ({ id, ...j, t: finales.get(id), s: id === sala.id ? yo.s : rivales.get(id)?.s ?? 0 }))
  .sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9) || b.s - a.s);
function pintarLista(ol, filas) {
  ol.replaceChildren(...filas.map(([izq, der, mio]) => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span');
    a.textContent = izq; b.textContent = der; li.className = mio ? 'yo' : ''; li.append(a, b);
    return li;
  }));
}
function pintarSala() {
  if (!sala) return;
  const corriendo = [...jugadores.values()].some((j) => j.corriendo);
  pintarLista($('lista'), puestos().map((p, i) => [finales.size ? `${i + 1}. ${p.nombre}` : p.nombre, p.t ? p.t.toFixed(2) + ' s' : p.corriendo ? 'corriendo' : MOTOS[p.moto].nombre, p.id === sala.id]));
  $('empezar').disabled = !conectado || corriendo || jugadores.size < 2;
  $('empezar').textContent = finales.size ? 'Otra carrera' : 'Empezar carrera';
  $('notaSala').textContent = !conectado ? 'Conectando… Si no entra, revisa tu internet.' : corriendo ? 'Hay una carrera en curso.'
    : jugadores.size < 2 ? 'Pásale el código a tus amigos. Falta al menos una persona.' : `Carrera de ${META / 1000} km. Cualquiera puede empezar.`;
}

// ---------- Controles ----------
const teclas = new Set(), pedales = { gas: new Set(), freno: new Set(), corte: new Set() };
let volante = null; // dedo que gira: { id, x0, dir }
const soltar = () => {
  teclas.clear(); aFondo = null; volante = null; pintarVolante();
  for (const k in pedales) { pedales[k].clear(); $(k).classList.remove('on'); }
};
function pintarVolante() { $('volante').firstElementChild.style.transform = `translateX(${(volante?.dir ?? 0) * 46}px)`; $('volante').classList.toggle('on', !!volante); }
// Se gira deslizando el pulgar: cuanto más lejos, más dobla. Funciona en toda la mitad izquierda
for (const id of ['lienzo', 'volante']) $(id).addEventListener('pointerdown', (e) => {
  if (id === 'lienzo' && modo === 'menu') { acelerada = 0.4; aFondo = e.pointerId; return; } // tocar la moto la acelera en neutro; mantener el dedo llega al corte
  if (id === 'lienzo' && modo === 'caida' && $('fin').hidden) { if (caida.real > 0.4) verFin(); return; }
  if (id === 'lienzo' && edadFin() > 0.9) { reintentar(); return; }
  if (volante || e.pointerType === 'mouse' && id === 'lienzo' || e.clientX > innerWidth / 2) return;
  const r = $('volante').getBoundingClientRect();
  volante = { id: e.pointerId, x0: id === 'volante' ? r.left + r.width / 2 : e.clientX, dir: 0 };
  girar(e);
});
// El pulgar nunca cae justo en el centro: los primeros 8 px no doblan, y cerca del centro dobla suave
const zonaMuerta = (d) => Math.sign(d) * Math.min(1, Math.max(0, Math.abs(d) - 8) / 46) ** 1.4;
function girar(e) { if (volante?.id === e.pointerId) { volante.dir = zonaMuerta(e.clientX - volante.x0); pintarVolante(); } }
addEventListener('pointermove', girar);
for (const k in pedales) $(k).addEventListener('pointerdown', (e) => { e.preventDefault(); pedales[k].add(e.pointerId); $(k).classList.add('on'); });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => {
  if (aFondo === e.pointerId) aFondo = null;
  if (volante?.id === e.pointerId) { volante = null; pintarVolante(); }
  for (const k in pedales) if (pedales[k].delete(e.pointerId) && !pedales[k].size) $(k).classList.remove('on');
});
// Si el celular se come el aviso de que un dedo se levantó, el mando quedaría pegado: se suelta todo
for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, (e) => { if (e.touches.length < (volante ? 1 : 0) + pedales.gas.size + pedales.freno.size + pedales.corte.size) soltar(); });
addEventListener('keydown', (e) => {
  if (modo === 'menu' && !$('menu').hidden && !e.repeat) { if (e.key === 'ArrowLeft') cambiar(-1); if (e.key === 'ArrowRight') cambiar(1); }
  if (e.key.toLowerCase() === 'x' && modo === 'menu' && !$('menu').hidden) acelerada = 0.45;
  if (e.key.toLowerCase() === 'q' && !e.repeat) darVuelta();
  if (e.key.toLowerCase() === 'c' && !e.repeat && modo === 'corriendo') cambiarVista();
  if (modo === 'caida' && $('fin').hidden && (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')) { e.preventDefault(); if (!e.repeat && caida.real > 0.4) verFin(); return; }
  if (!e.repeat && edadFin() > 0.5 && (e.key.toLowerCase() === 'r' || ($('fin').hidden && (e.key === ' ' || e.key === 'Enter')))) { e.preventDefault(); reintentar(); return; }
  if (modo === 'corriendo' && (e.key.startsWith('Arrow') || e.key === ' ')) e.preventDefault();
  teclas.add(e.key.toLowerCase());
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', soltar);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', ajustar);
const tecla = (...k) => k.some((x) => teclas.has(x));
let vuelta = null; // rumbo al que se quiere llegar con la media vuelta automática
const darVuelta = () => { if (modo !== 'corriendo' || caida || sala) return; delete yo.ladoVuelta; vuelta = Math.cos(yo.rumbo) < 0 ? 0 : Math.PI; };
$('vuelta').onclick = darVuelta;
const enCorte = () => pedales.corte.size > 0 || teclas.has('x'); // embrague apretado y acelerador a fondo
function mando() {
  const dir = tecla('arrowright', 'd') - tecla('arrowleft', 'a');
  return { dir: dir || (volante?.dir ?? 0), gas: !enCorte() && (tecla('arrowup', 'w') || pedales.gas.size > 0) ? 1 : 0, freno: tecla('arrowdown', 's', ' ') || pedales.freno.size > 0 };
}

const cambiar = (n) => { elegida = (elegida + n + MOTOS.length) % MOTOS.length; ponerMoto(); acelerada = 0.45; };
const cambiarEscape = (n) => { tubo = (tubo + n + ESCAPES.length) % ESCAPES.length; ponerMoto(); acelerada = 0.45; };
let aFondo = null; // dedo que acelera la moto en el garaje
let acelerada = 0; // en el menú, un acelerón para oír la moto
const semilla = () => Math.floor(Math.random() * 2 ** 31);
$('antes').onclick = () => cambiar(-1);
$('despues').onclick = () => cambiar(1);
// ---------- Ropero ----------
function ponerRopa(cambio) {
  ropa = leerPiloto({ ...ropa, ...cambio });
  guardar('piloto', JSON.stringify(ropa));
  ponerMoto();
  for (const b of $('opciones').querySelectorAll('button[data-k]')) b.setAttribute('aria-pressed', ropa[b.dataset.k] === Number(b.dataset.i));
  $('numero').value = ropa.numero;
}
{ const caja = document.createElement('div'), t = document.createElement('span'), elige = document.createElement('div'); caja.className = 'opcion'; elige.className = 'elige'; t.textContent = 'Combinaciones';
  for (const [nombre, d] of COMBINACIONES) { const b = document.createElement('button'); b.textContent = nombre; b.onclick = () => ponerRopa(d); elige.append(b); }
  caja.append(t, elige); $('opciones').append(caja); }
for (const [k, titulo, lista] of ROPERO) {
  const caja = document.createElement('div'), t = document.createElement('span'), elige = document.createElement('div');
  caja.className = 'opcion'; elige.className = 'elige'; t.textContent = titulo; t.id = 't-' + k;
  elige.setAttribute('role', 'group'); elige.setAttribute('aria-labelledby', t.id);
  if (k === 'numero') {
    const n = document.createElement('input');
    n.id = 'numero'; n.inputMode = 'numeric'; n.maxLength = 2; n.setAttribute('aria-labelledby', t.id);
    n.onchange = () => ponerRopa({ numero: parseInt(n.value, 10) });
    elige.append(n);
  } else elige.append(...lista.map((v, i) => {
    const b = document.createElement('button');
    b.dataset.k = k; b.dataset.i = i;
    if (v[0] === '#') { b.className = 'color'; b.style.background = v; b.setAttribute('aria-label', `${titulo} ${i + 1}`); } else b.textContent = v;
    b.onclick = () => ponerRopa({ [k]: i });
    return b;
  }));
  caja.append(t, elige); $('opciones').append(caja);
}
$('vestir').onclick = () => { ponerRopa({}); mostrar('ropero'); };
$('listo').onclick = () => { irAlMenu(); miMoto.piloto.saludar(); };
$('azar').onclick = () => ponerRopa(Object.fromEntries(ROPERO.map(([k, , l]) => [k, Math.floor(Math.random() * l.length)])));
const cambiarVista = () => { vista = (vista + 1) % 3; guardar('vista', vista); };
$('vista').onclick = cambiarVista;
$('escAntes').onclick = () => cambiarEscape(-1);
$('escDespues').onclick = () => cambiarEscape(1);
$('solo').onclick = () => largar(semilla());
$('otra').onclick = reintentar;
const ponerSonido = (si) => { sonido.poner(si); $('sonido').setAttribute('aria-pressed', si); guardar('sonido', si ? 1 : 0); };
$('sonido').onclick = () => ponerSonido($('sonido').getAttribute('aria-pressed') !== 'true');
$('calidad').hidden = !tactil; $('calidad').textContent = rapido ? 'Gráficos: modo rápido' : 'Gráficos: calidad buena';
$('calidad').onclick = () => { guardar('calidad', rapido ? 'buena' : 'rapida'); location.reload(); }; // los gráficos se arman al abrir
for (const ev of ['pointerup', 'keydown']) addEventListener(ev, () => sonido.activar());
$('alMenu').onclick = irAlMenu;
$('salir').onclick = () => (sala ? dejarSala() : irAlMenu());
$('linea').onclick = () => { $('notaConectar').textContent = ''; mostrar('conectar'); };
$('volver').onclick = irAlMenu;
$('crear').onclick = () => conectar(nuevoCodigo());
$('unirse').onsubmit = (e) => {
  e.preventDefault();
  const c = limpiarCodigo($('codigo').value);
  if (c.length === 5) conectar(c); else $('notaConectar').textContent = 'El código tiene 5 letras o números.';
};
$('dejar').onclick = () => dejarSala();
$('empezar').onclick = () => { const n = semilla(); sala.enviar('salida', { semilla: n }); largar(n); };
$('invitar').onclick = async () => {
  const link = `${location.origin}${location.pathname}?sala=${codigo}`, texto = `Te reto a una carrera de motos. Código: ${codigo}`;
  try {
    if (navigator.share) await navigator.share({ text: texto, url: link });
    else { await navigator.clipboard.writeText(`${texto} ${link}`); $('notaSala').textContent = 'Invitación copiada.'; }
  } catch (e) { if (e.name !== 'AbortError') $('notaSala').textContent = `Pásales este código: ${codigo}`; }
};

// ---------- Dibujo ----------
const ojos = new THREE.Vector3();
const miraS = () => { const z = camara.getWorldDirection(ojos).z; return z < -0.7 ? 1 : z > 0.7 ? -1 : 0; };
const seguirPiloto = () => { yo.s = caida.piloto.s; yo.x = caida.piloto.x; yo.v = Math.abs(caida.piloto.v); };
function simular(dt) {
  const moto = MOTOS[elegida];
  if (modo === 'cuenta') {
    cuenta -= dt;
    if (cuenta <= 0) { modo = 'corriendo'; inicio = performance.now(); }
    return;
  }
  if (modo === 'caida') {
    caida.real += dt; dt *= lentitud();
    const f = Math.max(0, 1 - caida.edad / 2); // los demás carros frenan al ver la caída
    for (let i = 0; i < 6; i++) { t += (f * dt) / 6; pasoCaida(caida, trafico.paso({ ...caida.piloto, v: 0, vs: 0 }, t, dt / 6, { mira: miraS(), ritmo: f }), dt / 6); }
    seguirPiloto();
    pasoPolicia(pol, yo, trafico.carros, MOTOS[elegida].vmax, dt);
    if (caida.edad > 2.4 && $('fin').hidden) verFin();
    return;
  }
  if (modo === 'detenido') { // te cierran el paso y frenas
    detenido += dt;
    t += Math.max(0, 1 - detenido / 2) * dt;
    yo.v = Math.max(0, yo.v - 17 * dt); yo.vx = 0; yo.vs = yo.v * Math.cos(yo.rumbo); yo.s += yo.vs * dt; yo.incl *= Math.exp(-5 * dt);
    pasoPolicia(pol, { ...yo, s: yo.s + 9 * Math.cos(yo.rumbo) }, /* se adelantan y te cierran el paso */ trafico.paso(yo, t, dt, { mira: miraS(), ritmo: Math.max(0, 1 - detenido / 2) }), MOTOS[elegida].vmax, dt);
    if (detenido > 2.6 && $('fin').hidden) { mostrar('fin'); $('otra').focus(); }
    return;
  }
  if (modo === 'fin' && sala) { yo.v *= Math.exp(-0.6 * dt); yo.s += yo.v * dt; yo.vx = 0; yo.incl *= Math.exp(-5 * dt); }
  if (modo !== 'corriendo') return;
  const pasos = Math.ceil(dt * 90);
  let m = mando();
  if (vuelta !== null) { if (m.dir || m.freno || caida) vuelta = null; else { m = mediaVuelta(yo, vuelta); if (!m) { vuelta = null; delete yo.ladoVuelta; m = mando(); } } }
  for (let i = 0; i < pasos && modo === 'corriendo'; i++) {
    const h = dt / pasos;
    t += h;
    if (caida) { // en línea: te levantas donde quedaste y sigues
      pasoCaida(caida, trafico.paso({ ...caida.piloto, v: 0, vs: 0 }, t, h, { mira: miraS() }), h);
      seguirPiloto();
      if (caida.edad > 1.7) { levantar(); yo = { ...nuevoPiloto(), s: yo.s, x: yo.x, recorrido: yo.recorrido, rumbo: Math.cos(yo.rumbo) < 0 ? Math.PI : 0, inmune: 2 }; }
      continue;
    }
    const sAntes = yo.s;
    const carros = trafico.paso(yo, t, h, { mira: miraS() });
    avanzar(yo, moto, m, h);
    if (yo.golpe > 0.8) { sonido.golpe(Math.min(1, yo.golpe / 5)); navigator.vibrate?.(60); }
    if (!sala) {
      const r = pasarRadar(pol, yo, sAntes);
      if (r) {
        decir(r.rapido ? `Radar: ${r.kmh} km/h. ¡Viene la policía!` : `Radar: ${r.kmh} km/h. Todo bien`);
        if (r.rapido) { $('flash').className = ''; void $('flash').offsetWidth; $('flash').className = 'on'; }
      }
      const f = pasoPolicia(pol, yo, carros, moto.vmax, h);
      if (f === 'escapaste') decir('¡Perdiste a la policía!');
      if (f === 'atrapado') { terminar(true); break; }
    }
    if (sala && yo.s >= META) terminar();
    else if (choca(yo, carros)) {
      if (sala) tumbar(); else terminar();
    }
  }
}

function dibujarTrafico() {
  if (modo !== 'cuenta' && modo !== 'corriendo' && modo !== 'caida' && modo !== 'detenido') return;
  const lista = trafico.carros, siguen = new Set(lista);
  for (const c of lista) {
    let g = visibles.get(c);
    if (!g) { g = pedirCarro(c); visibles.set(c, g); }
    const z = yo.s - c.s, m = MODELOS[c.modelo];
    g.position.set(c.x, 0, z); g.rotation.y = c.sentido > 0 ? 0 : Math.PI;
    // En la caída se esconde el carro que tape al piloto o deje la cámara adentro
    const cz = camara.position.z, cerca = Math.min(cz, 0) - 1, lejos = Math.max(cz, 0) + 1;
    g.visible = !(caida && z - m.largo / 2 < lejos && z + m.largo / 2 > cerca && Math.abs(z) > 1.2 + m.largo / 2 && Math.abs(c.x - camara.position.x) < m.ancho / 2 + 1);
  }
  for (const [id, g] of visibles) if (!siguen.has(id)) { devolverCarro(g); visibles.delete(id); }
}

function dibujarHud(ahora) {
  const rpm = vueltas, marcha = yo.v < -0.3 ? 'R' : Math.abs(yo.v) < 0.8 || enCorte() ? 'N' : motorDe(yo.v, MOTOS[elegida]).marcha;
  const kmh = Math.round(Math.abs(yo.v) * 3.6);
  $('kmh').textContent = kmh;
  $('marcha').textContent = marcha;
  ponerTablero(kmh, marcha, rpm);
  $('rpm').firstElementChild.style.transform = `scaleX(${rpm})`;
  $('aviso').className = modo === 'cuenta' ? 'cuenta' : '';
  $('aviso').textContent = modo === 'cuenta' ? Math.max(1, Math.ceil(cuenta)) : sala && !conectado ? 'Se cortó la conexión' : caida ? (modo === 'caida' && caida.real > 1.2 ? (matchMedia('(pointer: coarse)').matches ? 'Toca para saltar' : 'Clic o espacio para saltar') : '¡Te caíste!')
    : modo === 'detenido' ? (detenido > 0.9 ? 'Toca para reintentar' : '¡Te atraparon!') : ahora < mensajeHasta ? mensaje : '';
  const sigue = pol.unidades.length > 0;
  $('hud').classList.toggle('persecucion', sigue); $('poli').hidden = !sigue;
  if (sigue) {
    $('poliTexto').textContent = `Policía nivel ${pol.nivel} de ${NIVELES}, a ${Math.round(pol.distancia)} m. ${pol.distancia > LEJOS_POLI ? `Los pierdes en ${Math.ceil(Math.max(0, pol.resta))} s` : '¡Aléjate!'}`;
    $('atrapado').firstElementChild.style.transform = `scaleX(${pol.atrapado})`;
  }
  if (!sala) { if (modo !== 'caida' && modo !== 'detenido') $('avance').textContent = Math.floor(yo.recorrido) + ' m'; $('detalle').textContent = `Récord ${record} m`; $('puestos').replaceChildren(); return; }
  $('avance').textContent = `Faltan ${Math.max(0, Math.ceil(META - yo.s))} m`;
  $('detalle').textContent = '';
  pintarLista($('puestos'), puestos().map((p, i) => [`${i + 1}. ${p.nombre}`, '', p.id === sala.id]));
  if (modo === 'corriendo' && ahora - ultimoEnvio > 200) { ultimoEnvio = ahora; sala.enviar('e', { s: +yo.s.toFixed(1), x: +yo.x.toFixed(2), v: +yo.v.toFixed(1), r: +yo.rumbo.toFixed(2), c: caida ? 1 : 0 }); }
}

const mira = new THREE.Vector3();
let miraPiloto = 0, giroCam = 0;
function moverCamara(ahora, dt) {
  // La cámara va detrás del rumbo de la moto y llega un instante después
  if (!caida) giroCam += (yo.rumbo - giroCam) * Math.min(1, 4.5 * dt);
  const S = Math.sin(giroCam), C = Math.cos(giroCam), sentido = C < 0 ? -1 : 1;
  const vertical = innerHeight > innerWidth, w = innerWidth, h = innerHeight;
  const probador = !$('ropero').hidden, adentro = vista === 2 && !caida && (modo === 'corriendo' || modo === 'cuenta');
  miMoto.piloto.soloBrazos(adentro);
  if (modo === 'menu') {
    // Garaje: la moto de tres cuartos y el piloto parado al lado; en el ropero pasa adelante y gira despacio
    const a = 2.02 + Math.sin(ahora / 6000) * 0.22, d = vertical ? 3.9 : 3.7;
    const [px, pz] = probador ? [1.15, -0.45] : vertical ? [-0.62, -0.35] : [-0.75, -1.25], hacia = Math.atan2(px - Math.sin(a) * d, pz - Math.cos(a) * d);
    const giro = probador ? hacia + Math.sin(ahora / 2600) * 1.3 : hacia + 0.25;
    miMoto.bajar(px, pz, giro);
    miraPiloto = giroHacia(hacia - giro) * (probador ? 0.6 : 1);
    camara.position.set(Math.sin(a) * d, probador ? 1.45 : 1.25, Math.cos(a) * d);
    camara.fov = vertical ? Math.min(78, 2 * Math.atan(0.36 / camara.aspect) * 57.3) : 42;
    camara.setViewOffset(w, h, vertical ? 0 : -w * 0.2, vertical ? h * 0.27 : 0, w, h);
    if (probador) mira.set(px, 0.98, pz); else mira.set(vertical ? 0 : -0.15, vertical ? 0.85 : 0.82, vertical ? 0 : -0.3);
  } else if (caida) {
    // La cámara se abre y sigue al piloto
    const f = Math.min(1, 4 * dt);
    camara.clearViewOffset();
    camara.position.lerp(new THREE.Vector3(yo.x + caida.lado * 1.6 * sentido, 2.5, 6.2 * sentido), f);
    camara.fov += ((vertical ? 66 : 54) - camara.fov) * f;
    mira.lerp(new THREE.Vector3(yo.x, Math.max(0.5, caida.piloto.y * 0.7), -sentido), f);
  } else if (adentro) {
    camara.clearViewOffset();
    miMoto.inclina.localToWorld(camara.position.set(0, 1.52, 0.1));
    const f = 74 + (yo.v / 93) * 16 + (vertical ? 8 : 0);
    camara.fov += (f - camara.fov) * Math.min(1, 5 * dt);
    camara.position.y += (Math.random() - 0.5) * 0.004 * (yo.v / 93) ** 2;
    const r = yo.rumbo + yo.giro * 0.12; // la vista se adelanta un poco hacia donde giras
    mira.set(camara.position.x + Math.sin(r) * 6, 0.25, camara.position.z - Math.cos(r) * 6);
  } else {
    const rapidez = yo.v / 93, tiembla = modo === 'corriendo' ? rapidez ** 3 * 0.012 : 0;
    const cerca = vista === 1;
    const d = (cerca ? 2.7 : 3.9) + rapidez * 0.5, alto = (cerca ? 1.45 : 1.85) - rapidez * 0.25;
    camara.position.set(yo.x - S * d + (Math.random() - 0.5) * tiembla, alto + (Math.random() - 0.5) * tiembla, C * d);
    // que no atraviese las barreras al dar la vuelta
    const centro = yo.x < CONTRA / 2 ? CONTRA : 0;
    if (!abierta(yo.s)) camara.position.x = Math.max(centro - 9.9, Math.min(centro + 9.9, camara.position.x));
    camara.fov += ((vertical ? 66 : 52) + rapidez * 20 - camara.fov) * Math.min(1, 5 * dt);
    camara.clearViewOffset();
    mira.set(yo.x + S * 8, 1.05, -C * 8);
  }
  camara.lookAt(mira);
  if (modo === 'corriendo') camara.rotateZ(adentro ? miMoto.inclina.rotation.z * 0.45 : -yo.incl * 0.12);
  camara.updateProjectionMatrix();
}

let vueltas = 0, marchaAntes = 0; // vueltas: qué tan alto gira el motor, de 0 a 1
function sonar(dt) {
  const m = MOTOS[elegida], bajo = ralentiDe(m.voz), tope = vacioDe(m.voz), v = Math.abs(yo.v), { gas, freno } = mando(), { marcha, rpm } = motorDe(yo.v, m);
  if (caida || modo === 'fin') { vueltas = bajo; sonido.cortar(false, m.voz, tubo); return; }
  let meta = bajo, suelta = false, vol = 1, suelto = false; // suelto: sin marcha puesta, el motor sube solo
  if (modo === 'corriendo' || modo === 'cuenta') {
    suelto = enCorte() || ((v < 0.8 || modo === 'cuenta') && gas);
    suelta = !suelto && vuelta === null && (freno || !gas) && v > 3;
    if (suelto) meta = tope * 1.06; else if (modo === 'corriendo' && v >= 0.8) meta = Math.max(bajo * 1.15, rpm * Math.min(1, 0.4 + v / 11));
    if (marcha !== marchaAntes && gas && !suelto && v > 5) sonido.cambio(tubo);
  } else if (modo === 'menu') { // prendida en el garaje
    acelerada = Math.max(0, acelerada - dt); suelto = aFondo !== null || acelerada > 0; vol = suelto ? 0.85 : 0.5;
    if (suelto) meta = tope * 1.06;
  }
  marchaAntes = marcha;
  vueltas += (meta - vueltas) * Math.min(1, (meta > vueltas ? (suelto ? 3.2 : 9) : 4) * dt);
  const alTope = suelto && vueltas > tope * 0.99;
  if (alTope) vueltas = tope * (0.97 + Math.random() * 0.03);
  corto = alTope || (corto && suelto && vueltas > tope * 0.94);
  sonido.motor(vueltas, m.voz, tubo, suelta, v, vol);
  sonido.cortar(corto, m.voz, tubo);
}
let corto = false; // está haciendo el corte

// La cabeza sigue a la cámara hasta donde da el cuello
const giroHacia = (a) => Math.max(-1, Math.min(1, Math.atan2(Math.sin(a), Math.cos(a))));

let antes = performance.now();
// En celulares se juega acostado: parado sale el aviso y todo espera (en línea la carrera sigue)
const parada = matchMedia('(pointer: coarse) and (orientation: portrait)');
$('seguir').onclick = () => { document.body.classList.add('vertical'); };
addEventListener('pointerup', () => { if (tactil) screen.orientation?.lock?.('landscape').catch(() => {}); }, { once: true }); // solo algunos Android lo permiten
function cuadro(ahora) {
  const real = Math.max(0, (ahora - antes) / 1000), dt = Math.min(0.1, real), sAntes = yo.s;
  antes = ahora;
  if (parada.matches && !sala && !document.body.classList.contains('vertical') && $('cargando').hidden) { soltar(); sonido.callar(); requestAnimationFrame(cuadro); return; }
  medir(real);
  simular(dt);
  const lugar = modo === 'menu' ? garaje : escena;
  if (miMoto.raiz.parent !== lugar) { if (!caida) miMoto.levantar(); lugar.add(miMoto.raiz); }
  dibujarTrafico(); dibujarFlota();
  if (caida) { const h = dt * lentitud(); miMoto.dibujarCaida(caida, yo.s, h); dibujarChispas(h, caida.moto); } else { const parado = modo === 'menu' || (modo === 'cuenta' && cuenta > 0.4); miMoto.mover(dt, yo.v, yo.vx, { freno: modo === 'corriendo' && mando().freno, quieto: parado || Math.abs(yo.v) < 0.8, rumbo: modo === 'menu' ? 0 : yo.rumbo, incl: yo.incl + Math.sin(ahora / 38) * 0.09 * yo.sacude, mirar: modo === 'menu' ? miraPiloto : 0, dePie: modo === 'menu' }); miMoto.raiz.position.x = yo.x;
    const m = yo.roza && modo === 'corriendo' && { piso: true, cuantas: 2, alto: 0.7, s: yo.s, v: yo.vs, x: yo.x + 0.4 * ladoBarrera() }; // chispas al raspar la barrera
    chispas.visible = !!m || vChispa.some((c) => c.vida > 0); if (chispas.visible) dibujarChispas(dt, m || { piso: false }); }
  dibujarPolicia(dt, ahora);
  sonar(dt);
  const verMoto = miMoto.raiz.visible = !yo.inmune || Math.floor(ahora / 120) % 2 === 0;
  for (const [id, v] of rivales) {
    // Entre mensaje y mensaje se adivina por dónde va, y se corrige suavemente
    const f = Math.min(1, 6 * dt), x0 = v.x;
    if (finales.has(id)) v.v *= Math.exp(-0.6 * dt);
    const vs = v.v * Math.cos(v.rumbo); v.sm += vs * dt; v.s += vs * dt; v.s += (v.sm - v.s) * f; v.x += (v.xm - v.x) * f;
    v.modelo.raiz.visible = modo !== 'menu' && Math.abs(v.s - yo.s) < 480;
    v.modelo.raiz.position.set(v.x, 0, yo.s - v.s);
    v.modelo.mover(dt, v.v, dt ? (v.x - x0) / dt : 0, { caido: v.caido, quieto: Math.abs(v.v) < 0.8, rumbo: v.rumbo });
  }
  moverCamara(ahora, dt);
  mundo.actualizar(yo.s, Math.abs(yo.s - sAntes) < 20 ? yo.s - sAntes : 0, !!sala, modo === 'menu' ? -1 : camara.getWorldDirection(ojos).z, yo.x);
  if (!$('hud').hidden) dibujarHud(ahora);
  renderer.toneMappingExposure = modo === 'menu' ? 1 : 0.78;
  particulas?.mover(dt, { s: yo.s, x: yo.x, v: caida ? 0 : yo.v, rumbo: yo.rumbo, freno: modo === 'corriendo' && mando().freno, activa: modo !== 'menu', altura: renderer.domElement.height, luz: mundo.claridad() });
  mundo.iluminar(modo === 'menu' ? 0 : dt, yo.x, (si) => { miMoto.raiz.visible = !si && verMoto; });
  const conEspejo = pol.unidades.length && !$('hud').hidden;
  if (conEspejo && (!rapido || turnoEspejo++ % 3 === 0)) mirarAtras();
  if (conReflejos && reflejos.sirve) reflejos.dibujar(lugar, camara, { s: yo.s, garaje: modo === 'menu', fuerza: modo === 'menu' ? 0.7 : 1 });
  else renderer.render(lugar, camara);
  if (conEspejo) dibujarEspejo();
  requestAnimationFrame(cuadro);
}

// ---------- Arranque ----------
// Todo se prepara con la pantalla de carga puesta, de a pedazos: cuando sale el menú ya no queda nada que trabe
const respiro = () => new Promise((r) => setTimeout(r, 16));
async function preparar() {
  const vista = new THREE.PerspectiveCamera(60, 1, 0.1, 3000); vista.position.set(0, 3, 12);
  const compilar = (e) => Promise.race([renderer.compileAsync(e, vista), new Promise((r) => setTimeout(r, 6000))]);
  await crearPatrullas();
  await compilar(garaje); await compilar(escena);
  const todos = MODELOS.map((_, modelo) => pedirCarro({ modelo, color: 0 }));
  todos.forEach((g, i) => { g.position.set(0, 0, -20 - i * 12); });
  dibujarFlota();
  patrullas.forEach((p) => { p.raiz.visible = true; p.luces.parpadear(0); });
  await respiro(); renderer.render(escena, vista); // manda dibujos y formas a la tarjeta gráfica
  patrullas.forEach((p) => { p.raiz.visible = false; });
  todos.forEach(devolverCarro); dibujarFlota();
}
setTimeout(async () => {
  ajustar();
  ponerMoto();
  await respiro();
  try { await preparar(); } catch (e) { console.warn('Preparación incompleta:', e); } // igual se puede jugar
  $('nombre').value = leer('nombre') ?? '';
  ponerSonido(leer('sonido') !== '0');
  ponerTablero(0, 'N', 0);
  if (!hayOnline) { $('linea').disabled = true; $('linea').textContent = 'En línea no disponible'; }
  irAlMenu();
  const invitacion = limpiarCodigo(new URLSearchParams(location.search).get('sala'));
  if (invitacion.length === 5 && hayOnline) { $('codigo').value = invitacion; mostrar('conectar'); }
  antes = performance.now(); cuadro(antes); // el primer cuadro se dibuja todavía tapado
  setTimeout(() => { $('cargando').hidden = true; }, 60);
}, 30);

// Para pruebas desde la consola
globalThis.juego = { escena, mundo, reflejos, renderer, ir: (s, d = {}) => { Object.assign(yo, { s }, d); trafico.carros = []; }, info: () => ({ modo, t, ...yo, caida, pol, fps: cuadros / lento, nitidez, reflejos: conReflejos && reflejos.sirve, sombras: sol.castShadow, dibujos: renderer.info.render.calls, triangulos: renderer.info.render.triangles, carros: modo === 'corriendo' ? trafico.carros.map(({ de, ...c }) => c) : [], finales: [...finales], rivales: [...rivales].map(([id, v]) => [id, v.s, v.x]) }) };

navigator.serviceWorker?.register('sw.js').catch(() => {});
if (!rapido) navigator.serviceWorker?.ready.then(() => caches.open('moto-v1')).then(async (c) => { if (!(await c.match('piezas.bin'))) await c.add('piezas.bin'); }).catch(() => {}); // sin esto solo se pierde el modo sin internet
