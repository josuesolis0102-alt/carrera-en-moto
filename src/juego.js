import * as THREE from 'three';
import { devolverCarro, pedirCarro } from './carros.js';
import { lienzo } from './formas.js';
import { crearMoto } from './motos.js';
import { crearMundo } from './mundo.js';
import { entrar, hayOnline, limpiarCodigo, MAX_JUGADORES, nuevoCodigo } from './online.js';
import { avanzar, choca, crearTrafico, META, MODELOS, MOTOS, nuevoPiloto, V_MIN, V_TRAFICO } from './reglas.js';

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
const tactil = matchMedia('(pointer: coarse)').matches;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
const mundo = crearMundo(renderer), { escena, sol } = mundo;
sol.shadow.mapSize.setScalar(tactil ? 1024 : 2048);
const camara = new THREE.PerspectiveCamera(60, 1, 0.1, 5000);

// ---------- Calidad: empieza alta y baja sola si el celular no alcanza ----------
const maxima = Math.min(devicePixelRatio, 2);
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
  if (fps > 42) return;
  // Si bajar la calidad no ayuda, el límite es del equipo (por ejemplo, ahorro de batería a 30 cuadros): mejor nítido.
  if (fpsAntes && fps < fpsAntes * 1.08) { medirMas = false; nitidez = Math.max(nitidez, fps > 27 ? maxima : 0); sol.castShadow ||= fps > 27; ajustar(); return; }
  fpsAntes = fps;
  if (nitidez > 0.8) { nitidez = Math.max(0.75, nitidez * 0.78); ajustar(); } else sol.castShadow = false;
}

// ---------- Estado ----------
let modo = 'menu'; // menu | cuenta | corriendo | fin
let elegida = MOTOS[Number(leer('moto'))] ? Number(leer('moto')) : 0;
let yo = nuevoPiloto(), miMoto, trafico, t = 0, cuenta = 0, inicio = 0, record = Number(leer('record')) || 0, ultimoEnvio = 0;
let sala = null, codigo = '', jugadores = new Map(), conectado = false;
const rivales = new Map(), finales = new Map(), visibles = new Map();

function ponerMoto() {
  if (miMoto) quitar(miMoto.raiz);
  miMoto = crearMoto(MOTOS[elegida]);
  escena.add(miMoto.raiz);
  const m = MOTOS[elegida], pct = (v, a, b) => 30 + (70 * (v - a)) / (b - a) + '%';
  $('nombreMoto').textContent = m.nombre;
  $('bVel').style.width = pct(m.vmax, 56, 74); $('bAce').style.width = pct(m.acel, 7.6, 9.4); $('bAgi').style.width = pct(m.manejo, 6.8, 9.2);
  guardar('moto', elegida);
}
function quitar(raiz) {
  raiz.removeFromParent();
  raiz.traverse((o) => o.geometry?.dispose());
}

function mostrar(id) {
  for (const p of ['menu', 'conectar', 'sala', 'fin']) $(p).hidden = p !== id;
  $('hud').hidden = !!id;
  if (id) soltar();
}
function limpiarTrafico() {
  for (const g of visibles.values()) devolverCarro(g);
  visibles.clear();
}

function irAlMenu() {
  modo = 'menu'; yo = nuevoPiloto(); limpiarTrafico();
  mostrar('menu');
  $('notaMenu').textContent = record ? `Tu récord solo: ${record} m` : 'Esquiva el tráfico y llega lo más lejos que puedas.';
}

function largar(semilla) {
  yo = nuevoPiloto(); t = 0; cuenta = 3; modo = 'cuenta';
  limpiarTrafico(); finales.clear();
  trafico = crearTrafico(semilla);
  miMoto.inclina.rotation.set(0, 0, 0);
  if (sala) {
    const ids = [...jugadores.keys()];
    const lugar = (id) => (ids.indexOf(id) - (ids.length - 1) / 2) * 2.4;
    yo.x = lugar(sala.id);
    armarRivales();
    for (const [id, v] of rivales) Object.assign(v, { s: 0, v: 0, x: lugar(id), xm: lugar(id), sm: 0 });
    sala.actualizar(misDatos(true));
  }
  mostrar(null);
}

function terminar() {
  modo = 'fin';
  if (sala) {
    const tiempo = (performance.now() - inicio) / 1000;
    finales.set(sala.id, tiempo);
    sala.enviar('fin', { t: tiempo });
    sala.actualizar(misDatos(false));
    limpiarTrafico();
    mostrar('sala'); pintarSala();
    return;
  }
  const metros = Math.floor(yo.s), nuevo = metros > record;
  if (nuevo) guardar('record', (record = metros));
  miMoto.inclina.rotation.z = yo.vx > 0 ? -1.25 : 1.25;
  $('tituloFin').textContent = nuevo ? '¡Nuevo récord!' : '¡Chocaste!';
  $('textoFin').textContent = `Recorriste ${metros} m. Tu récord es ${record} m.`;
  mostrar('fin');
  $('otra').focus();
}

// ---------- En línea ----------
const misDatos = (corriendo) => ({ nombre: $('nombre').value.trim() || 'Piloto', moto: elegida, corriendo });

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
  for (const [id, v] of rivales) if (!jugadores.has(id) || v.moto !== jugadores.get(id).moto) { quitar(v.modelo.raiz); rivales.delete(id); }
  for (const [id, j] of jugadores) if (id !== sala?.id && !rivales.has(id)) {
    const modelo = crearMoto(MOTOS[j.moto]);
    modelo.raiz.add(etiqueta(j.nombre));
    modelo.raiz.visible = false;
    escena.add(modelo.raiz);
    rivales.set(id, { modelo, moto: j.moto, s: 0, x: 0, v: 0, sm: 0, xm: 0 });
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
    estado(id, e) { const v = rivales.get(id); if (v) { v.sm = e.s; v.xm = e.x; v.v = e.v; } },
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
const toques = new Map(), teclas = new Set();
const soltar = () => { toques.clear(); teclas.clear(); $('freno').classList.remove('on'); };
$('lienzo').addEventListener('pointerdown', (e) => toques.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1));
$('lienzo').addEventListener('pointermove', (e) => { if (toques.has(e.pointerId)) toques.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); });
$('freno').addEventListener('pointerdown', (e) => { toques.set(e.pointerId, 'freno'); $('freno').classList.add('on'); });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (toques.get(e.pointerId) === 'freno') $('freno').classList.remove('on'); toques.delete(e.pointerId); });
addEventListener('keydown', (e) => {
  if (modo === 'menu' && !$('menu').hidden && !e.repeat) { if (e.key === 'ArrowLeft') cambiar(-1); if (e.key === 'ArrowRight') cambiar(1); }
  teclas.add(e.key.toLowerCase());
});
addEventListener('keyup', (e) => teclas.delete(e.key.toLowerCase()));
addEventListener('blur', soltar);
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('resize', ajustar);
const tecla = (...k) => k.some((x) => teclas.has(x));
function mando() {
  const v = [...toques.values()];
  const izq = tecla('arrowleft', 'a') || v.includes(-1), der = tecla('arrowright', 'd') || v.includes(1);
  return { dir: der - izq, freno: tecla('arrowdown', 's', ' ') || v.includes('freno') };
}

const cambiar = (n) => { elegida = (elegida + n + MOTOS.length) % MOTOS.length; ponerMoto(); };
const semilla = () => Math.floor(Math.random() * 2 ** 31);
$('antes').onclick = () => cambiar(-1);
$('despues').onclick = () => cambiar(1);
$('solo').onclick = $('otra').onclick = () => largar(semilla());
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
function simular(dt) {
  const moto = MOTOS[elegida];
  if (modo === 'cuenta') {
    cuenta -= dt;
    if (cuenta <= 0) { modo = 'corriendo'; inicio = performance.now(); }
    return;
  }
  if (modo === 'fin' && sala) { yo.v *= Math.exp(-0.6 * dt); yo.s += yo.v * dt; yo.vx = 0; }
  if (modo !== 'corriendo') return;
  const m = mando(), pasos = Math.ceil(dt * 90);
  for (let i = 0; i < pasos && modo === 'corriendo'; i++) {
    const h = dt / pasos;
    t += h;
    avanzar(yo, moto, m.dir, m.freno, h);
    if (sala && yo.s >= META) terminar();
    else if (choca(yo, trafico(yo.s, t), t)) {
      if (sala) { yo.v = Math.min(yo.v, V_MIN); yo.inmune = 2.5; } else terminar();
    }
  }
}

function dibujarTrafico() {
  if (modo !== 'cuenta' && modo !== 'corriendo') return;
  const lista = trafico(yo.s, t), siguen = new Set();
  for (const c of lista) {
    const id = c.fila * 3 + c.carril;
    siguen.add(id);
    let g = visibles.get(id);
    if (!g) { g = pedirCarro(c); escena.add(g); visibles.set(id, g); }
    g.position.set(c.x, 0, yo.s - c.s0 - V_TRAFICO * t);
  }
  for (const [id, g] of visibles) if (!siguen.has(id)) { devolverCarro(g); visibles.delete(id); }
}

function dibujarHud(ahora) {
  const kmh = yo.v * 3.6, tope = MOTOS[elegida].vmax * 3.6, f = Math.min(0.999, kmh / tope) ** 0.75 * 6, marcha = Math.floor(f);
  $('kmh').textContent = Math.round(kmh);
  $('marcha').textContent = marcha + 1;
  $('rpm').firstElementChild.style.transform = `scaleX(${0.35 + 0.65 * (f - marcha)})`;
  $('aviso').className = modo === 'cuenta' ? 'cuenta' : '';
  $('aviso').textContent = modo === 'cuenta' ? Math.max(1, Math.ceil(cuenta)) : sala && !conectado ? 'Se cortó la conexión' : yo.inmune ? '¡Chocaste!' : '';
  if (!sala) { $('avance').textContent = Math.floor(yo.s) + ' m'; $('detalle').textContent = `Récord ${record} m`; $('puestos').replaceChildren(); return; }
  $('avance').textContent = `Faltan ${Math.max(0, Math.ceil(META - yo.s))} m`;
  $('detalle').textContent = '';
  pintarLista($('puestos'), puestos().map((p, i) => [`${i + 1}. ${p.nombre}`, '', p.id === sala.id]));
  if (modo === 'corriendo' && ahora - ultimoEnvio > 200) { ultimoEnvio = ahora; sala.enviar('e', { s: +yo.s.toFixed(1), x: +yo.x.toFixed(2), v: +yo.v.toFixed(1) }); }
}

const mira = new THREE.Vector3();
function moverCamara(ahora, dt) {
  const vertical = innerHeight > innerWidth, w = innerWidth, h = innerHeight;
  if (modo === 'menu') {
    const a = 0.75 + Math.sin(ahora / 5200) * 0.9, d = vertical ? Math.max(4.6, 2.75 / camara.aspect) : 3.5;
    camara.position.set(Math.sin(a) * d, 1.25, Math.cos(a) * d);
    camara.fov = 42;
    camara.setViewOffset(w, h, vertical ? 0 : -w * 0.2, vertical ? h * 0.27 : 0, w, h);
    mira.set(0, 0.8, 0);
  } else {
    const rapidez = yo.v / 74, tiembla = modo === 'corriendo' ? rapidez ** 3 * 0.012 : 0;
    camara.position.set(yo.x * 0.88 + (Math.random() - 0.5) * tiembla, 1.85 - rapidez * 0.25 + (Math.random() - 0.5) * tiembla, 3.9 + rapidez * 0.5);
    camara.fov += ((vertical ? 66 : 52) + rapidez * 20 - camara.fov) * Math.min(1, 5 * dt);
    camara.clearViewOffset();
    mira.set(yo.x * 0.92, 1.05, -8);
  }
  camara.lookAt(mira);
  if (modo === 'corriendo') camara.rotateZ(-yo.vx * 0.006);
  camara.updateProjectionMatrix();
}

let antes = performance.now();
function cuadro(ahora) {
  const real = Math.max(0, (ahora - antes) / 1000), dt = Math.min(0.1, real), sAntes = yo.s;
  antes = ahora;
  medir(real);
  simular(dt);
  dibujarTrafico();
  if (modo !== 'fin' || sala) miMoto.mover(dt, yo.v, yo.vx);
  miMoto.raiz.position.x = yo.x;
  miMoto.raiz.visible = !yo.inmune || Math.floor(ahora / 120) % 2 === 0;
  for (const [id, v] of rivales) {
    // Entre mensaje y mensaje se adivina por dónde va, y se corrige suavemente
    const f = Math.min(1, 6 * dt), x0 = v.x;
    if (finales.has(id)) v.v *= Math.exp(-0.6 * dt);
    v.sm += v.v * dt; v.s += v.v * dt; v.s += (v.sm - v.s) * f; v.x += (v.xm - v.x) * f;
    v.modelo.raiz.visible = modo !== 'menu' && Math.abs(v.s - yo.s) < 480;
    v.modelo.raiz.position.set(v.x, 0, yo.s - v.s);
    v.modelo.mover(dt, v.v, dt ? (v.x - x0) / dt : 0);
  }
  mundo.actualizar(yo.s, Math.max(0, yo.s - sAntes), !!sala);
  moverCamara(ahora, dt);
  if (modo === 'cuenta' || modo === 'corriendo') dibujarHud(ahora);
  renderer.render(escena, camara);
  requestAnimationFrame(cuadro);
}

// ---------- Arranque ----------
navigator.serviceWorker?.register('sw.js').catch(() => {}); // sin esto solo se pierde el modo sin internet
setTimeout(() => {
  ajustar();
  ponerMoto();
  $('nombre').value = leer('nombre') ?? '';
  if (!hayOnline) { $('linea').disabled = true; $('linea').textContent = 'En línea no disponible'; }
  // Se dibujan todos los carros una vez para que la carrera no dé tirones al aparecer cada uno
  const todos = MODELOS.flatMap((_, modelo) => [0, 1, 2, 3, 4].map((color) => pedirCarro({ modelo, color })));
  todos.forEach((g, i) => { g.position.set(0, 0, -20 - i * 12); escena.add(g); });
  camara.position.set(0, 3, 6);
  renderer.render(escena, camara);
  todos.forEach(devolverCarro);
  irAlMenu();
  const invitacion = limpiarCodigo(new URLSearchParams(location.search).get('sala'));
  if (invitacion.length === 5 && hayOnline) { $('codigo').value = invitacion; mostrar('conectar'); }
  $('cargando').hidden = true;
  requestAnimationFrame(cuadro);
}, 30);

// Para pruebas desde la consola
globalThis.juego = { info: () => ({ modo, t, ...yo, fps: cuadros / lento, nitidez, sombras: sol.castShadow, dibujos: renderer.info.render.calls, triangulos: renderer.info.render.triangles, carros: modo === 'corriendo' ? trafico(yo.s, t) : [], finales: [...finales], rivales: [...rivales].map(([id, v]) => [id, v.s, v.x]) }) };
