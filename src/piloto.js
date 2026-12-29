// Piloto con cara, ropa a elección y movimiento propio. Brazos y piernas buscan solos el manubrio y las estriberas,
// así el cuerpo puede moverse libre: se inclina, respira, mira la curva, apoya el pie y saluda.
import * as THREE from 'three';
import { Armador, bola, caja, cuerpo, lienzo, mat, rapido } from './formas.js';
import { compactar } from './ligero.js';
import { doblable, malla } from './modelos.js';
import { HUESOS, P } from './muneco.js';
import { COLORES, PELO, PIEL } from './reglas.js';
import { colores, cueroLiso, dibujoZapatilla, pintarCasco, relieve, tejido } from './trajes.js';

const ESCALA = matchMedia('(pointer: coarse)').matches ? 0.5 : 1; // en celulares, dibujos a la mitad

export const CADERA = [0, 1.02, 0.16], DE_PIE = 1.07; // altura de la cadera sentado y parado
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const SOMBRA = { vertexColors: true }; // las piezas de Blender traen su sombra de contacto
const negro = mat('#141517', 0.55, 0, SOMBRA), suela = mat('#e9e9e6', 0.8, 0, SOMBRA), blancoOjo = mat('#f7f5f0', 0.25), pupila = mat('#1a0f08', 0.1);

let telas;
function texturaTela() {
  if (telas) return telas;
  telas = new THREE.CanvasTexture(lienzo(256, 256, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) { // pliegues suaves
      const x = Math.random() * 256, y = Math.random() * 256, l = 30 + Math.random() * 80, a = (Math.random() - 0.5) * 0.9;
      for (const [d, col] of [[0, 'rgba(255,255,255,.16)'], [5, 'rgba(0,0,0,.2)']]) {
        c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y + d); c.quadraticCurveTo(x + l / 2, y + d + a * 40, x + l, y + d + a * 20); c.stroke();
      }
    }
    for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; c.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  }));
  telas.wrapS = telas.wrapT = THREE.RepeatWrapping;
  return telas;
}
const tela = (color, cuero, extra) => mat(color, cuero ? 0.4 : 0.92, cuero ? 0.04 : 0, { bumpMap: rapido ? null : cuero ? cueroLiso() : texturaTela(), bumpScale: cuero ? 1.4 : 1.1, ...SOMBRA, ...extra });
let hilos;
function texturaHilos() { // la misma tela, repetida: tramado fino para la ropa de calle
  if (!hilos) { hilos = texturaTela().clone(); hilos.repeat.set(3, 2); }
  return hilos;
}
const telaDe = (parte, diseno, c1, c2, numero) => mat('#ffffff', 0.88, 0, { map: tejido(parte, diseno, ESCALA, c1, c2, numero), bumpMap: rapido ? null : texturaHilos(), bumpScale: 0.9, ...SOMBRA });
// Cada prenda de arriba: dibujo, si es de manga corta, y lo que lleva en el cuello
const ARRIBA = [null, { d: 'buzo', capucha: 1 }, { d: 'camiseta', corta: 1 }, { d: 'cortavientos', capucha: 1 }, { d: 'reflectiva', alto: 1 }, { d: 'futbol', corta: 1 }, { d: 'grafiti', capucha: 1 }, { d: 'universitaria', alto: 1 }, { d: 'jersey', suelta: 1 }];
const ABAJO = [null, null, { d: 'bermuda', corto: 1, bolsillos: 1 }, { d: 'deportivo' }, { d: 'cargo', bolsillos: 1 }, { d: 'estampada', corto: 1 }];
const imagen = (ancho, alto, dibujo) => { const t = new THREE.CanvasTexture(lienzo(ancho, alto, dibujo)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.propia = true; return t; };
const trajeDe = (parte, diseno, c1, c2, numero) => mat('#ffffff', diseno === 'jean' ? 0.9 : 0.4, diseno === 'jean' ? 0 : 0.04, { map: colores(parte, diseno, ESCALA, c1, c2, numero), bumpMap: rapido ? null : relieve(parte, diseno, ESCALA), bumpScale: diseno === 'jean' ? 0.8 : 1.4, ...SOMBRA });

function dibujoCasco(diseno, c1, c2) {
  return imagen(1024, 512, (c) => {
    c.fillStyle = c1; c.fillRect(0, 0, 1024, 512);
    pintarCasco(c, diseno, c2);
    c.fillStyle = c2;
    if (diseno === 1) for (const u of [256, 768]) { c.fillRect(u - 62, 0, 48, 512); c.fillRect(u + 14, 0, 48, 512); }
    if (diseno === 2) for (const [u, s] of [[512, 1], [0, -1], [1024, -1]]) for (let i = 0; i < 4; i++) { // tajos hacia atrás a cada lado
      const y = 95 + i * 74;
      c.fillStyle = i % 2 ? '#0d0e10' : c2;
      c.beginPath(); c.moveTo(u + s * 215, y); c.lineTo(u - s * 60, y + 26); c.lineTo(u - s * 235, y - 32); c.lineTo(u - s * 90, y + 58); c.lineTo(u + s * 120, y + 40); c.fill();
    }
    if (diseno === 3) for (let i = 0; i < 34; i++) {
      const x = (i * 197) % 1024, y = 60 + ((i * 131) % 330), r = 12 + ((i * 7) % 20);
      c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, d = k % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill();
    }
  });
}
function crearCabeza(cfg, piel) {
  const g = new THREE.Group(), a = new Armador(), cara = new THREE.Group(), pelo = mat(PELO[cfg.peloColor], 0.7);
  const material = new THREE[rapido ? 'MeshStandardMaterial' : 'MeshPhysicalMaterial']({ map: dibujoCasco(cfg.diseno, COLORES[cfg.casco], COLORES[cfg.casco2]), roughness: rapido ? 0.16 : 0.26, ...(rapido ? {} : { clearcoat: 1, clearcoatRoughness: 0.04 }), ...SOMBRA });
  g.add(malla('casco', material), malla('gomaVisor', negro), malla('tomas', negro), malla('boca', negro), malla('acolchado', negro), malla('pivotes', negro), malla('aleron', negro));
  // Cara
  a.poner(piel, bola(0.12, 28).scale(0.86, 1.06, 0.98), [0, 0, -0.012]);
  a.poner(piel, cuerpo([{ z: -0.152, b: -0.028, t: -0.01, w: 0.011 }, { z: -0.128, b: -0.03, t: 0.02, w: 0.012 }, { z: -0.1, b: -0.02, t: 0.035, w: 0.008 }]));
  for (const x of [-1, 1]) a.poner(pelo, caja(0.036, 0.007, 0.012), [x * 0.04, 0.041, -0.124], [0, x * -0.35, x * -0.12]);
  if (cfg.pelo === 2) a.poner(pelo, cuerpo([{ z: 0.075, b: -0.2, t: -0.07, w: 0.09 }, { z: 0.125, b: -0.29, t: -0.05, w: 0.105 }, { z: 0.165, b: -0.26, t: -0.08, w: 0.075 }]));
  g.add(a.armar());
  const ojos = new Armador();
  for (const x of [-1, 1]) {
    ojos.poner(blancoOjo, bola(0.0185, 16).scale(1.15, 0.8, 0.6), [x * 0.04, 0, -0.113]);
    ojos.poner(pupila, bola(0.0092, 12).scale(1, 1, 0.6), [x * 0.039, 0, -0.1225]);
  }
  cara.add(ojos.armar()); cara.position.y = 0.012;
  g.add(cara);
  const tipos = [{ color: '#bcd0da', opacity: 0.16 }, { color: '#2b2726', opacity: 1, metalness: 1 }, { color: COLORES[cfg.casco2], opacity: 1, metalness: 1 }, { color: '#bcd0da', opacity: 0.25 }, { color: '#ffffff', opacity: 1, metalness: 0.9, roughness: 0.1 }];
  const visor = malla('visor', new THREE.MeshStandardMaterial({ roughness: 0.04, metalness: 0.3, transparent: true, side: THREE.DoubleSide, ...tipos[cfg.visor] }));
  if (cfg.visor === 4) { // tornasol: del azul al amarillo de arriba hacia abajo
    const t = visor.material.map = imagen(8, 256, (c) => { const g = c.createLinearGradient(0, 0, 0, 256); ['#1846ff', '#19c8f0', '#38e08a', '#ffe03a', '#ff7a2a', '#ff2f8e', '#7a2cff', '#1846ff'].forEach((x, i) => g.addColorStop(i / 7, x)); c.fillStyle = g; c.fillRect(0, 0, 8, 256); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); t.offset.y = 0.4;
  }
  if (cfg.visor === 3) visor.rotation.x = 0.85;
  g.add(visor);
  let cola = null;
  if (cfg.pelo === 1) {
    cola = new THREE.Group();
    cola.add(new Armador().poner(pelo, cuerpo([{ z: 0, b: -0.02, t: 0.02, w: 0.02 }, { z: 0.1, b: -0.035, t: 0.03, w: 0.034 }, { z: 0.24, b: -0.03, t: 0.02, w: 0.028 }, { z: 0.36, b: -0.01, t: 0.0, w: 0.006 }])).armar());
    cola.position.set(0, -0.09, 0.12);
    g.add(cola);
  }
  return { g, cara, cola };
}

// Orienta un hueso que en reposo cuelga hacia abajo; `atras` es hacia dónde queda su espalda
const X = V(), Y = V(), Z = V(), base = new THREE.Matrix4();
function apuntar(o, a, b, atras) {
  Y.copy(a).sub(b).normalize(); X.crossVectors(Y, atras).normalize(); Z.crossVectors(X, Y);
  o.position.copy(a); o.quaternion.setFromRotationMatrix(base.makeBasis(X, Y, Z));
}
// Codo o rodilla: dónde queda la articulación para que la punta llegue a su destino
function doblar(a, b, l1, l2, hacia, medio, punta) {
  const u = V().copy(b).sub(a), largo = Math.min(l1 + l2 - 0.002, Math.max(0.12, u.length())), k = (l1 * l1 - l2 * l2 + largo * largo) / (2 * largo);
  u.normalize();
  const p = V().copy(hacia).addScaledVector(u, -hacia.dot(u)).normalize();
  medio.copy(a).addScaledVector(u, k).addScaledVector(p, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
  punta.copy(a).addScaledVector(u, largo);
}

export function crearPiloto(cfg, estilo) {
  const dep = estilo === 'deportiva', adv = estilo === 'aventura', ancho = [0.9, 1, 1.13][cfg.cuerpo];
  const inclinado = dep ? 0.75 : adv ? 0.12 : 0.4, talle = 0.44;
  const manubrio = dep ? [0.31, 0.985, -0.36] : adv ? [0.36, 1.17, -0.32] : [0.36, 1.09, -0.32];
  const piel = mat(PIEL[cfg.piel], 0.62), c1 = COLORES[cfg.ropaColor], c2 = COLORES[cfg.detalle], cuero = cfg.ropa === 0, abajoCuero = cfg.abajo === 0;
  const alto = ARRIBA[cfg.ropa], bajo = ABAJO[cfg.abajo], corta = !!alto?.corta, short = !!bajo?.corto, botas = abajoCuero || cfg.calzado === 0;
  const cAbajo = COLORES[cfg.abajoColor], manga = cuero ? trajeDe('brazo', 'brazo', c1, c2) : telaDe('brazo', alto.d, c1, c2, cfg.numero), liso = tela(c1, cuero), detalle = tela(c2, cuero), pant = tela(cAbajo, abajoCuero);
  const pierna = bajo ? telaDe('pierna', bajo.d, cAbajo, c2) : trajeDe('pierna', abajoCuero ? 'pierna' : 'jean', cAbajo, c2), metal = mat('#a9adb1', 0.3, 0.85, SOMBRA), plastico = mat('#17181a', 0.38, 0.1, SOMBRA), refuerzo = mat('#34373b', 0.36, 0.45, SOMBRA);
  const pielS = mat(PIEL[cfg.piel], 0.62, 0, SOMBRA), guante = cfg.guantes === 2 ? pielS : mat('#16171a', 0.6, 0, SOMBRA), adorno = cfg.guantes === 1 ? tela(c2, true) : guante;
  const cPie = COLORES[cfg.calzadoColor], goma = tela(cPie, true), media = tela(COLORES[cfg.mediaColor], false), lona = tela('#1b1d20', false);
  const [zapatilla, suelaZapatilla] = !botas && cfg.calzado === 1 ? [false, true].map((x) => mat('#ffffff', 0.75, 0, { map: dibujoZapatilla(cPie, x), ...SOMBRA })) : [];
  const raiz = new THREE.Group(), torso = new THREE.Group();

  // Torso (parado; el frente mira a -z)
  const W = ancho;
  const tronco = new THREE.Group(), forrado = cuero ? trajeDe('torso', 'torso', c1, c2, cfg.numero) : telaDe('torso', alto.d, c1, c2, cfg.numero);
  tronco.add(malla(cuero ? 'torsoCuero' : corta || alto.suelta ? 'torsoCamiseta' : 'torsoBuzo', forrado));
  const pelvis = malla('pelvis', pant);
  if (!cuero) pelvis.scale.set(0.9, 1, 0.84); // el buzo y la camiseta caen por encima del pantalón
  tronco.add(pelvis);
  if (cuero) tronco.add(malla('cinturon', negro), malla('hebillaCinto', plastico), malla('soporte', negro), malla('soporteCintas', detalle), malla('joroba', liso));
  if (alto?.capucha) tronco.add(malla('capucha', liso), malla('cordones', detalle));
  if (alto?.alto || cfg.ropa === 3) tronco.add(malla('cuello', liso));
  if (cfg.bolso === 1) tronco.add(malla('correaBolso', lona), malla('bolso', lona), malla('bolsoFrente', lona), malla('bolsoCierre', metal));
  if (cfg.bolso === 2) tronco.add(...['chalecoTirante0', 'chalecoTirante1', 'chalecoBanda', 'chalecoPecho'].map((n) => malla(n, lona)));
  tronco.scale.x = W; torso.add(tronco);
  tronco.add(malla('cuelloPiel', pielS));
  const { g: cabeza, cara, cola } = crearCabeza(cfg, piel);
  cabeza.position.set(0, 0.636, -0.012); cabeza.scale.setScalar(0.91);
  torso.add(cabeza);
  raiz.add(torso);

  const L = HUESOS, lados = [-1, 1].map((x) => {
    const o = { x, hombro: new THREE.Bone(), brazo: new THREE.Bone(), ante: new THREE.Bone(), cadera: new THREE.Bone(), muslo: new THREE.Bone(), canilla: new THREE.Bone(), mano: new THREE.Group(), pie: new THREE.Group() };
    const arriba = [o.hombro, o.brazo, o.ante], abajo = [o.cadera, o.muslo, o.canilla];
    const lado = (nombre, material, huesos, largo) => doblable(nombre, material, huesos, largo, W, x > 0);
    const placas = (hueso, ...lista) => { for (const [nombre, material] of lista) { const p = malla(nombre, material); p.scale.set(-x * W, 1, W); hueso.add(p); } };
    raiz.add(...arriba, ...abajo, o.mano, o.pie, lado(cuero ? 'mangaCuero' : corta ? 'mangaCorta' : 'mangaBuzo', manga, arriba, L.brazo), lado(short ? 'piernaBermuda' : bajo ? 'piernaSuelta' : abajoCuero ? 'piernaCuero' : 'piernaJean', pierna, abajo, L.muslo));
    if (corta) raiz.add(lado('brazoPiel', pielS, arriba, L.brazo));
    if (short) raiz.add(lado('piernaPiel', pielS, abajo, L.muslo));
    if (cuero) { placas(o.brazo, ['hombrera', plastico], ['hombreraMetal', metal]); placas(o.ante, ['codera', plastico], ['coderaMetal', metal]); }
    if (abajoCuero) placas(o.canilla, ['rodillera', plastico], ['rodilleraMetal', metal], ['deslizador', negro], ['cana', negro], ['espinillera', refuerzo], ['hebilla', metal]);
    if (bajo?.bolsillos) placas(o.muslo, ['bolsillo', pant], ['bolsilloTapa', pant]);
    if (cfg.protege && !abajoCuero) {
      if (short) placas(o.canilla, ['bandaRodilla', lona]);
      const p = malla('rodillera', plastico), g = short ? 1 : bajo ? 1.24 : 1.08; p.scale.set(-x * W * g, 1, W * g); o.canilla.add(p); // por encima del pantalón
    }
    if (cfg.protege === 2 && !cuero) placas(o.ante, ['bandaCodo', lona], ['codera', plastico]);
    // Al manejar la mano va cerrada en el puño; de pie, suelta
    o.mano.add(malla('guante', guante)); if (cfg.guantes !== 2) o.mano.add(malla('nudillos', cuero && !cfg.guantes ? metal : adorno)); o.mano.scale.x = x; // la izquierda es el espejo de la derecha
    o.suelta = new THREE.Group(); o.suelta.add(malla('manoSuelta', guante)); if (cfg.guantes !== 2) o.suelta.add(malla('nudillosSueltos', cuero && !cfg.guantes ? metal : adorno)); o.suelta.scale.x = -x; o.suelta.position.y = -L.ante;
    o.puno = new THREE.Group(); if (cfg.guantes !== 2) o.puno.add(malla('puno', adorno), malla('correa', cuero ? detalle : negro)); o.puno.scale.x = -x; o.puno.position.y = -L.ante;
    o.ante.add(o.suelta, o.puno);
    o.pie.scale.x = -x;
    if (botas) { o.pie.add(malla('bota', negro), malla('suela', negro), malla('punteraMetal', metal), malla('tobilloMetal', metal)); if (short) placas(o.canilla, ['cana', negro]); }
    else if (cfg.calzado === 1) { o.pie.add(malla('zapatilla', zapatilla), malla('suelaZapatilla', suelaZapatilla), malla('lazos', suela)); placas(o.canilla, ['mediaBaja', media]); }
    else { o.pie.add(malla('suelaSandalia', goma), malla('tiraSandalia', goma), cfg.calzado === 2 ? malla('mediaPie', media) : malla('pieDescalzo', pielS)); if (cfg.calzado === 2) placas(o.canilla, [short ? 'mediaAlta' : 'mediaBaja', media]); }
    return o;
  });

  if (rapido) {
    compactar(torso, [cabeza]); compactar(cabeza, [cara, cola]);
    for (const o of lados) { compactar(o.ante, [o.suelta]); for (const h of [o.suelta, o.brazo, o.muslo, o.canilla, o.mano, o.pie]) compactar(h); }
  }
  raiz.position.set(...CADERA);
  const s = { t: Math.random() * 10, incl: 0, agacha: 0, pie: 1, parpadeo: 2, mira: 0, saludo: 0 }, a = V(), b = V(), c = V(), codo = V(), punta = V(), hacia = V(), resto = V(...CADERA);
  const suave = (k, meta, f) => { s[k] += (meta - s[k]) * Math.min(1, f); };
  // Caída: cada hueso toma la dirección que le dio la física (muneco.js). raiz está en el centro del tronco, sin girar
  const Q = Array.from({ length: 13 }, () => V()), arr = V(), der = V(), eje = new THREE.Matrix4(), giroInv = new THREE.Quaternion(), RECTO = V(0, 1, 0);
  function seguirCuerpo({ muneco, piloto: o0 }) {
    muneco.puntos.forEach((q, i) => Q[i].set(q.x - o0.x, q.y - o0.y, o0.s - q.s));
    a.copy(Q[P.hombro]).add(Q[P.hombro + 1]).multiplyScalar(0.5); b.copy(Q[P.cadera]).add(Q[P.cadera + 1]).multiplyScalar(0.5);
    arr.copy(a).sub(b).normalize(); der.copy(Q[P.hombro + 1]).sub(Q[P.hombro]); const atras = V().crossVectors(der, arr).normalize(); der.crossVectors(arr, atras);
    torso.quaternion.setFromRotationMatrix(eje.makeBasis(der, arr, atras)); torso.position.copy(b).addScaledVector(arr, 0.07);
    torso.updateMatrix(); giroInv.copy(torso.quaternion).invert();
    cabeza.quaternion.setFromUnitVectors(RECTO, c.copy(Q[P.cabeza]).sub(a).normalize().applyQuaternion(giroInv));
    for (const o of lados) {
      const { x } = o, l = x > 0 ? 1 : 0, hueso = (cerca, medio, lejos, l1, l2, signo, h1, h2) => {
        const A = Q[cerca + l], M = Q[medio + l], B = Q[lejos + l];
        hacia.copy(A).add(B).multiplyScalar(-0.5).add(M).multiplyScalar(signo).addScaledVector(atras, 0.03); // hacia dónde dobla; estirado, manda el torso
        codo.copy(M).sub(A).normalize().multiplyScalar(l1).add(a); punta.copy(B).sub(M).normalize().multiplyScalar(l2).add(codo);
        apuntar(h1, a, codo, hacia); apuntar(h2, codo, punta, hacia);
      };
      a.set(x * L.hombro * W, talle - 0.055, 0).applyMatrix4(torso.matrix); o.hombro.position.copy(a); o.hombro.quaternion.copy(torso.quaternion);
      hueso(P.hombro, P.codo, P.mano, L.brazo, L.ante, 1, o.brazo, o.ante); o.mano.visible = false; o.suelta.visible = true;
      a.set(x * L.cadera * W, -0.07, 0.01).applyMatrix4(torso.matrix); o.cadera.position.copy(a); o.cadera.quaternion.copy(torso.quaternion);
      hueso(P.cadera, P.rodilla, P.pie, L.muslo, L.canilla, -1, o.muslo, o.canilla);
      o.pie.position.copy(punta); o.pie.quaternion.copy(o.canilla.quaternion).multiply(giroInv.setFromAxisAngle(der.set(1, 0, 0), -0.35)); giroInv.copy(torso.quaternion).invert();
    }
  }
  return {
    raiz,
    saludar() { s.saludo = 1.7; },
    soloBrazos(si) { torso.visible = !si; },
    // quieto: moto parada; mirar: hacia dónde voltea la cabeza; caida: datos de la caída o null
    animar(dt, { v = 0, vx = 0, freno = false, quieto = false, mirar = 0, caida = null, dePie = false }) {
      s.t += dt; s.saludo = Math.max(0, s.saludo - dt);
      if (caida) { cara.scale.y = 1; if (cola) cola.rotation.x = 0.5; seguirCuerpo(caida); return; }
      suave('incl', vx / 8, 7 * dt); suave('agacha', Math.min(1, v / 60) ** 2 - (freno ? 0.6 : 0), 4 * dt);
      suave('pie', quieto ? 1 : 0, 5 * dt); suave('mira', mirar, 3 * dt);
      const respira = Math.sin(s.t * 2.1), i = s.incl;
      const pecho = dePie ? respira * 0.012 : (inclinado + s.agacha * (dep ? 0.2 : 0.24) - s.pie * (dep ? 0.12 : 0.1)) + respira * 0.012;
      torso.rotation.set(-pecho, -i * 0.12, -i * 0.3);
      torso.position.set(i * 0.075, -0.02 + respira * 0.002, dePie ? 0 : 0.13);
      cabeza.rotation.set(pecho * 0.93 + s.agacha * 0.04 + (s.pie ? Math.sin(s.t * 0.7) * 0.05 * s.pie : 0), THREE.MathUtils.clamp(-i * 0.55 + s.mira, -1.15, 1.15), i * 0.42);
      if (cola) cola.rotation.x = 1.15 - Math.min(1, v / 25) * 1.05 + Math.sin(s.t * 13) * 0.05 * Math.min(1, v / 20);
      if ((s.parpadeo -= dt) < 0) s.parpadeo = 1.5 + Math.random() * 3.5;
      cara.scale.y = s.parpadeo < 0.12 ? 0.12 : 1;
      torso.updateMatrix();
      for (const o of lados) {
        const { x } = o;
        // Brazo: del hombro al puño (o al aire si saluda)
        a.set(x * HUESOS.hombro * W, talle - 0.055, 0).applyMatrix4(torso.matrix);
        b.set(x * manubrio[0], manubrio[1] + 0.012, manubrio[2] + 0.012).sub(resto);
        if (dePie) b.set(x * 0.37, -0.125 + respira * 0.003, -0.03);
        const alza = x < 0 ? Math.min(1, s.saludo * 3) : 0;
        if (alza) b.lerp(c.set(-0.42 + Math.sin(s.t * 11) * 0.09, 0.78, -0.2), alza);
        doblar(a, b, L.brazo, L.ante, hacia.set(x * 1, dep ? 0.1 : -0.35, 0.55), codo, punta);
        apuntar(o.brazo, a, codo, hacia); apuntar(o.ante, codo, punta, hacia); o.hombro.position.copy(a); o.hombro.quaternion.copy(torso.quaternion); o.mano.position.copy(punta); o.mano.visible = !dePie; o.suelta.visible = dePie; o.mano.rotation.set(alza ? alza * 1.5 : dePie ? -1.35 : 0, 0, 0);
        // Pierna: de la cadera a la estribera; al estar parado apoya el pie izquierdo
        a.set(x * 0.095 * W, -0.07, 0.01).applyMatrix4(torso.matrix); a.y = Math.max(a.y, -0.16);
        b.set(x * 0.185, dep ? 0.52 : 0.5, dep ? 0.3 : 0.26).sub(resto);
        if (x < 0) b.lerp(c.set(-0.4, 0.11, 0.06).sub(resto), s.pie);
        if (dePie) b.set(x * 0.18, 0.11 - DE_PIE, x * 0.05 + 0.02);
        doblar(a, b, L.muslo, L.canilla, hacia.set(dePie ? x * 0.2 : x * (0.42 + Math.max(0, i * x) * 0.9), 0.35, -1), codo, punta);
        hacia.negate(); apuntar(o.muslo, a, codo, hacia); apuntar(o.canilla, codo, punta, hacia); o.cadera.position.copy(a); o.cadera.quaternion.copy(torso.quaternion); o.pie.position.copy(punta); o.pie.rotation.set(0, x * (dePie ? -0.3 : -0.12), 0);
      }
    },
  };
}
