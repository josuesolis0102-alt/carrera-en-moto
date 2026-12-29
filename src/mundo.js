// Cielo, luz, carretera y paisaje. La moto se queda en z = 0 y el mundo pasa por debajo.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bola, caja, cilindro, lienzo, mat } from './formas.js';
import { cielo as luzCielo, simplificar } from './ligero.js';
import { crearNubes, crearSonda } from './efectos.js';
import { azar, CADA_RADAR, CONTRA, curva, FICHA as P, hayRetorno, LIMITE_KMH, META, RETORNO, zonaDe } from './reglas.js';

// Las curvas se hacen al dibujar: cada vértice se corre según lo lejos que está de la cámara a lo largo de la vía.
export const dobla = { value: new THREE.Vector2() };
THREE.Material.prototype.onBeforeCompile = function (shader) {
  if (this.isMeshDepthMaterial || this.userData.recto) return; // las sombras se calculan sin doblar
  shader.uniforms.uDobla = dobla;
  shader.vertexShader = 'uniform vec2 uDobla;\n' + shader.vertexShader.replace('#include <logdepthbuf_vertex>', `
    float lejos = clamp(dot(vec3(viewMatrix[2]), mvPosition.xyz), -520.0, 520.0);
    mvPosition.xyz += mat3(viewMatrix) * vec3(uDobla * lejos * lejos * 0.5, 0.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <logdepthbuf_vertex>`);
};

const LEJOS = 700, DETRAS = 420, MEDIO = CONTRA / 2, VUELTA = 276; // al mirar hacia atrás, lo largo se corre VUELTA metros (múltiplo de 12, para que no salte el dibujo)
const modulo = (a, n) => ((a % n) + n) % n;
const r = azar(11);

function textura(canvas, u, v, color = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(u, v);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grano(c, w, h, n, tonos, max) {
  for (let i = 0; i < n; i++) {
    c.fillStyle = tonos[Math.floor(r() * tonos.length)];
    c.fillRect(r() * w, r() * h, 1 + r() * max, 1 + r() * max);
  }
}

function asfalto() {
  const W = 1536, H = 1024, px = W / 21; // 21 m de ancho, 12 m de largo
  const base = lienzo(W, H, (c) => {
    c.fillStyle = '#4a4b4d'; c.fillRect(0, 0, W, H);
    for (const x of [-7, -3.5, 0, 3.5, 7]) for (const l of [-0.75, 0.75]) { // huellas de llantas
      const cx = (10.5 + x + l) * px, g = c.createLinearGradient(cx - 34, 0, cx + 34, 0);
      g.addColorStop(0, 'rgba(20,20,22,0)'); g.addColorStop(0.5, 'rgba(20,20,22,.34)'); g.addColorStop(1, 'rgba(20,20,22,0)');
      c.fillStyle = g; c.fillRect(cx - 34, 0, 68, H);
    }
    grano(c, W, H, 70000, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.16)', 'rgba(150,140,125,.12)', 'rgba(0,0,0,.1)'], 2.2);
    c.strokeStyle = 'rgba(15,15,16,.55)'; c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      let x = r() * W, y = 100 + r() * 600;
      c.beginPath(); c.moveTo(x, y);
      for (let j = 0; j < 14; j++) c.lineTo(x += (r() - 0.5) * 36, y += r() * 16);
      c.stroke();
    }
    c.fillStyle = '#d9d9d2';
    for (const x of [-5.25, -1.75, 1.75, 5.25]) c.fillRect((10.5 + x) * px - 5, 0, 10, H / 3);
    c.fillRect((10.5 + 8.95) * px - 5, 0, 11, H);
    c.fillStyle = '#d6a21c'; c.fillRect((10.5 - 8.95) * px - 5, 0, 11, H);
    grano(c, W, H, 9000, ['rgba(60,60,62,.5)'], 2.5); // pintura gastada
  });
  const relieve = lienzo(512, 512, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 512, 512); grano(c, 512, 512, 60000, ['#5a5a5a', '#a8a8a8', '#707070', '#959595'], 1.6); });
  // Las huellas y la pintura están más pulidas que el resto
  const pulido = lienzo(512, 256, (c) => {
    c.fillStyle = '#e6e6e6'; c.fillRect(0, 0, 512, 256);
    for (const x of [-7, -3.5, 0, 3.5, 7]) for (const l of [-0.75, 0.75]) { const cx = ((10.5 + x + l) / 21) * 512, g = c.createLinearGradient(cx - 14, 0, cx + 14, 0); g.addColorStop(0, 'rgba(130,130,130,0)'); g.addColorStop(0.5, 'rgba(130,130,130,.9)'); g.addColorStop(1, 'rgba(130,130,130,0)'); c.fillStyle = g; c.fillRect(cx - 14, 0, 28, 256); }
    grano(c, 512, 256, 9000, ['rgba(255,255,255,.2)', 'rgba(60,60,60,.16)'], 3);
  });
  return { map: textura(base, 1, 1), roughnessMap: textura(pulido, 1, 1, false), bumpMap: textura(relieve, 5, 4, false) };
}

const alto = (x, z) => {
  const a = (z / P) * Math.PI * 2, d = Math.max(0, Math.abs(x) - (x < 0 ? 36 : 15.5)), l = Math.sign(x);
  return Math.min(1, d / 45) * (7 + 4 * Math.sin(a * 2 + l) + 3 * Math.sin(a * 5 + x * 0.05) + d * 0.13 + 2.2 * Math.sin(x * 0.13 + a * 3)) - 0.12;
};

// Caja con las cuatro paredes juntas y luego techo y piso: dos órdenes de dibujo en vez de seis
function edificio() {
  const g = caja(1, 1, 1).translate(0, 0.5, 0), i = [...g.index.array];
  g.setIndex([...i.slice(0, 12), ...i.slice(24), ...i.slice(12, 24)]); g.clearGroups(); g.addGroup(0, 24, 0); g.addGroup(24, 12, 1);
  return g;
}

function terreno(l, tonoSeco = '#b9a565', tonoVerde = '#6d8a3c') {
  const nx = 24, nz = 38, largo = P, g = new THREE.PlaneGeometry(1, largo, nx, nz).rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = [], c = new THREE.Color(), seco = new THREE.Color(tonoSeco), verde = new THREE.Color(tonoVerde);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * l + 0.5, x = l * ((l < 0 ? 31.8 : 10.4) + u ** 1.8 * 200), z = p.getZ(i) - P / 2;
    p.setXYZ(i, x, alto(x, z), z);
    const n = 0.5 + 0.28 * Math.sin((z / P) * Math.PI * 6 + x * 0.09) + 0.22 * Math.sin((z / P) * Math.PI * 14 - x * 0.21);
    c.copy(verde).lerp(seco, Math.min(1, Math.max(0, n + (u < 0.12 ? 0.35 : 0))));
    col.push(c.r, c.g, c.b);
    g.attributes.uv.setXY(i, x / 9, z / 10);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Plantas: una foto pintada hoja por hoja, puesta en planos cruzados. Se ve natural y le cuesta poco al celular.
function planta(ancho, alto, planos, pintar) {
  const t = textura(lienzo(512, 512, pintar), 1, 1), pos = [], nor = [], uv = [];
  for (let i = 0; i < planos; i++) for (const cara of [1, -1]) {
    const a = (i / planos) * Math.PI, x = (Math.cos(a) * ancho) / 2, z = (Math.sin(a) * ancho) / 2;
    for (const [l, h] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) {
      pos.push(l * cara * x, h * alto, l * cara * z);
      nor.push(...new THREE.Vector3(l * cara * x * 0.35, ancho * 0.5, l * cara * z * 0.35).normalize().toArray());
      uv.push((l * cara + 1) / 2, h);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [n, d, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, k));
  return [g, mat('#ffffff', 0.95, 0, { map: t, alphaTest: 0.4, envMapIntensity: 0.4 })];
}
const tono = (h, s, l) => `hsl(${h + (r() - 0.5) * 16} ${s + (r() - 0.5) * 14}% ${Math.max(4, l + (r() - 0.5) * 9)}%)`;
const pino = () => planta(6.4, 11, 3, (c) => {
  c.fillStyle = '#3a2a1e'; c.fillRect(250, 60, 12, 452);
  for (let y = 14; y < 478; y += 5) {
    const f = (y - 14) / 464, ancho = 10 + f ** 0.85 * 225 * (0.78 + 0.22 * Math.sin(y * 0.33));
    for (const l of [-1, 1]) for (let k = 0; k < 3; k++) {
      const largo = ancho * (0.35 + r() * 0.65), cae = 8 + f * 34 * r();
      for (let p = 0; p < largo; p += 2.2) {
        const q = p / largo, x = 256 + l * p, yy = y + cae * q * q + (r() - 0.5) * 4;
        c.strokeStyle = tono(104, 42, 9 + q * 15 + (l < 0 ? 5 : 0));
        c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(x, yy); c.lineTo(x + l * (3 + r() * 7), yy + 5 + r() * 9); c.stroke();
      }
    }
  }
});
const hojas = (c, cx, cy, rx, ry, n, h, s, l) => {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * (0.82 + 0.2 * Math.sin(a * 5 + cx) + 0.16 * Math.sin(a * 11 + cy) + (r() > 0.93 ? 0.25 : 0)), x = Math.cos(a) * d, y = Math.sin(a) * d;
    c.fillStyle = tono(h, s, l + (-y * 0.6 - x * 0.4) * 13);
    c.beginPath(); c.ellipse(cx + x * rx, cy + y * ry, 1.6 + r() * 2.6, 3 + r() * 4, (r() - 0.5) * 2, 0, 6.283); c.fill();
  }
};
const eucalipto = () => planta(8.5, 13.5, 3, (c) => {
  c.strokeStyle = '#8f8271'; c.lineCap = 'round';
  const rama = (x1, y1, x2, y2, w) => { c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x1 + (x2 - x1) * 0.2, (y1 + y2) / 2, x2, y2); c.stroke(); };
  rama(256, 512, 250, 110, 13);
  const copas = [[250, 70, 62, 46], [180, 125, 70, 44], [330, 130, 72, 46], [120, 200, 66, 40], [255, 185, 80, 46], [395, 205, 64, 40], [180, 262, 70, 38], [330, 270, 74, 40], [262, 318, 50, 28]];
  for (const [x, y] of copas) rama(254, Math.min(470, y + 130), x, y, 5);
  for (const [x, y, a, b] of copas) hojas(c, x, y, a * 1.12, b * 1.15, 1700, 88, 38, 23);
});
const matorral = () => planta(2.4, 1.5, 2, (c) => {
  for (const [x, y, a, b] of [[256, 330, 210, 170], [150, 390, 130, 110], [370, 390, 130, 110]]) hojas(c, x, y, a, b, 1700, 74, 42, 21);
});
const yerba = () => planta(1.5, 0.75, 2, (c) => {
  for (let i = 0; i < 420; i++) {
    const x = 60 + r() * 392, h = 180 + r() * 310;
    c.strokeStyle = tono(54 + r() * 28, 42, 33); c.lineWidth = 3 + r() * 3;
    c.beginPath(); c.moveTo(x, 512); c.quadraticCurveTo(x, 512 - h * 0.6, x + (r() - 0.5) * 170, 512 - h); c.stroke();
  }
});

function montanas() {
  const g = new THREE.Group();
  const cordillera = (radio, altura, color, cima, semilla) => {
    const n = 220, f = 10, pos = [], col = [], idx = [], c = new THREE.Color(), a0 = new THREE.Color(color), a1 = new THREE.Color(cima);
    for (let j = 0; j <= f; j++) for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      let h = 0;
      for (const [k, w] of [[3, 0.3], [7, 0.25], [17, 0.17], [31, 0.13], [53, 0.09], [97, 0.06]]) h += w * (1 - Math.abs(Math.sin((a * k) / 2 + semilla * k)));
      const t = j / f, y = altura * h * t + (j && j < f ? Math.sin(i * 1.7 + j * 2.3) * altura * 0.022 : 0), d = radio - t * 90 + Math.sin(i * 0.9 + j) * 14;
      pos.push(Math.sin(a) * d, y - 12, Math.cos(a) * d);
      c.copy(a0).lerp(a1, t * h * 1.4);
      col.push(c.r, c.g, c.b);
      if (j < f && i < n) { const p = j * (n + 1) + i; idx.push(p, p + n + 1, p + 1, p + 1, p + n + 1, p + n + 2); }
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    m.setIndex(idx); m.computeVertexNormals();
    g.add(new THREE.Mesh(m, new THREE.MeshLambertMaterial({ color: '#8b7f9c', emissive: '#4b4058', emissiveIntensity: 0.55, vertexColors: true, fog: false, side: THREE.DoubleSide })));
  };
  cordillera(1500, 330, '#8ba0ae', '#a3b2bd', 2);
  cordillera(1050, 170, '#6f8578', '#8b9b90', 5);
  // Volcán nevado
  const cono = new THREE.ConeGeometry(560, 480, 90, 40, true).toNonIndexed(), p = cono.attributes.position, col = [];
  const nieve = new THREE.Color('#f3f6f9'), roca = new THREE.Color('#7f91a0');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), h = (y + 240) / 480;
    const surco = Math.sin(a * 13) * 0.5 + Math.sin(a * 29 + h * 4) * 0.3 + Math.sin(a * 47) * 0.2, k = 0.8 + 0.35 * (1 - h) ** 1.5 + surco * 0.045;
    p.setXYZ(i, x * k, h > 0.93 ? 206 : y, z * k);
    const c = h + surco * 0.07 > 0.55 ? nieve : roca;
    col.push(c.r, c.g, c.b);
  }
  cono.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  cono.computeVertexNormals();
  const volcan = new THREE.Mesh(cono, new THREE.MeshLambertMaterial({ color: '#b79fae', emissive: '#5a4a5e', emissiveIntensity: 0.4, vertexColors: true, fog: false }));
  volcan.position.set(620, 205, -1750);
  g.add(volcan);
  return g;
}

const conMar = (z) => z === 4 || z === 6 || z === 7;

const palmera = () => planta(7.5, 10, 3, (c) => {
  c.strokeStyle = '#6f5b45'; c.lineWidth = 15; c.lineCap = 'round'; c.beginPath(); c.moveTo(250, 512); c.quadraticCurveTo(238, 300, 256, 120); c.stroke();
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2, l = 150 + r() * 70, x2 = 256 + Math.cos(a) * l, y2 = 120 + Math.sin(a) * l * 0.45 + 60;
    for (let k = 0; k <= 34; k++) {
      const q = k / 34, x = 256 + (x2 - 256) * q, y = 120 + (y2 - 120) * q * q - Math.sin(q * 3.1) * 42;
      c.strokeStyle = tono(96, 40, 16 + r() * 10); c.lineWidth = 3;
      for (const h of [-1, 1]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 14 + h * 5, y + 34 * (1 - q * 0.5)); c.stroke(); }
    }
  }
});

export function crearMundo(renderer, celular, rapido) {
  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog('#a58d90', 110, rapido ? 480 : 640);
  const dirSol = new THREE.Vector3(-0.62, 0.62, 0.6).normalize(), ocaso = new THREE.Vector3(0.3, 0.045, -1).normalize(); // la luz llega de atrás; el sol se pone al frente
  const cielo = new Sky();
  cielo.scale.setScalar(6000);
  const u = cielo.material.uniforms;
  u.sunPosition.value.copy(ocaso); u.rayleigh.value = 2; u.mieCoefficient.value = 0.014; u.cloudCoverage.value = 0; u.cloudDensity.value = 0;
  u.showSunDisc.value = 0;
  const nubes = crearNubes(renderer, new THREE.Vector3(0.3, 0.13, -1).normalize(), celular), sonda = crearSonda(renderer, escena, celular);
  escena.environmentIntensity = 1.15;
  u.showSunDisc.value = 1;
  escena.add(cielo, nubes.domo);

  const FOCO = celular ? -18 : -36; // centro de la zona con sombras
  const sol = new THREE.DirectionalLight('#ffd9c0', 2.6);
  sol.position.copy(dirSol).multiplyScalar(130).add(new THREE.Vector3(0, 0, FOCO));
  sol.target.position.set(0, 0, FOCO);
  sol.castShadow = !rapido; sol.shadow.mapSize.setScalar(2048);
  Object.assign(sol.shadow.camera, celular ? { left: -34, right: 34, top: 30, bottom: -30, near: 40, far: 230 } : { left: -54, right: 54, top: 48, bottom: -48, near: 30, far: 250 });
  sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.03;
  escena.add(sol, sol.target);

  const tex = asfalto();
  const via = new THREE.Mesh(new THREE.PlaneGeometry(21, LEJOS + DETRAS, 1, 280).rotateX(-Math.PI / 2), mat('#ffffff', 0.92, 0, { ...tex, bumpScale: 1.4 }));
  via.position.z = DETRAS - (LEJOS + DETRAS) / 2;
  tex.map.repeat.y = tex.roughnessMap.repeat.y = (LEJOS + DETRAS) / 12;
  tex.bumpMap.repeat.set(10, (LEJOS + DETRAS) / 2);
  via.receiveShadow = true;
  const largos = [via]; // piezas que cubren toda la vista
  escena.add(via);
  const contraria = new THREE.Mesh(via.geometry.clone(), via.material), uvc = contraria.geometry.attributes.uv;
  for (let i = 0; i < uvc.count; i++) uvc.setX(i, 1 - uvc.getX(i));
  contraria.position.set(CONTRA, 0, via.position.z); contraria.receiveShadow = true;
  escena.add(contraria); largos.push(contraria);

  const pasto = textura(lienzo(512, 512, (c) => {
    c.fillStyle = '#c9c9bd'; c.fillRect(0, 0, 512, 512);
    grano(c, 512, 512, 26000, ['rgba(60,70,35,.3)', 'rgba(255,250,215,.26)', 'rgba(90,75,45,.25)', 'rgba(40,55,25,.3)'], 4);
  }), 1, 1);
  const suelo = mat('#ffffff', 1, 0, { map: pasto, vertexColors: true, side: THREE.DoubleSide }), orillas = [terreno(-1), terreno(1)];
  const suelos = Object.fromEntries([[10, '#efc48a', '#d9a066'], [11, '#ffffff', '#e4ecf6'], [12, '#e8c13c', '#7fa536']].map(([z, a, b]) => [z, [terreno(-1, a, b), terreno(1, a, b)]]));
  // Cinco fichas de 240 m; cada una muestra la zona que le toca según los kilómetros recorridos
  const fichas = Array.from({ length: 5 }, () => {
    const g = new THREE.Group(), zonas = Array.from({ length: 13 }, () => new THREE.Group());
    const tierra = orillas.map((o) => { const m = new THREE.Mesh(o, suelo); m.receiveShadow = true; m.frustumCulled = false; return m; }), corte = new THREE.Group(), boca = new THREE.Group(), salida = new THREE.Group();
    salida.position.z = -P;
    g.add(...zonas, ...tierra, corte, boca, salida); escena.add(g);
    return { g, sombras: [], zonas, tierra, corte, boca, salida };
  });
  const plantar = (geo, material, lista, sombra, zona = -1) => {
    const o = new THREE.Object3D(), matrices = lista.map((it) => {
      o.position.set(it.x, it.y, it.z); o.rotation.set(0, it.a ?? 0, 0);
      if (it.t) o.scale.set(...it.t); else o.scale.setScalar(it.e ?? 1);
      o.updateMatrix();
      return o.matrix.clone();
    });
    for (const f of fichas) {
      const m = new THREE.InstancedMesh(geo, material, lista.length);
      matrices.forEach((x, i) => m.setMatrixAt(i, x));
      m.frustumCulled = false; m.castShadow = sombra; if (sombra) f.sombras.push(m); m.receiveShadow = !!sombra && zona === 2;
      (zona < 0 ? f.g : f.zonas[zona]).add(m);
    }
  };
  const bosque = (n, min, max) => Array.from({ length: n }, () => {
    const d = min + r() ** 1.6 * (max - min), x = r() < 0.5 ? -d - 24.8 : d + 3.4, z = -r() * P;
    return { x, z, y: alto(x, z) - 0.2, a: r() * 6, e: 0.75 + r() * 0.75 };
  });
  const P1 = pino(), P2 = eucalipto(), P3 = matorral(), P4 = yerba();
  // 0 campo
  plantar(...P1, bosque(46, 14, 110), true, 0); plantar(...P2, bosque(36, 12.5, 90), true, 0);
  plantar(...P3, bosque(70, 9, 45), true, 0); plantar(...P4, bosque(420, 7.3, 26), false, 0);
  // 1 bosque cerrado
  plantar(...P1, bosque(150, 10.5, 95), true, 1); plantar(...P2, bosque(30, 11, 60), true, 1); plantar(...P3, bosque(90, 8.6, 30), true, 1); plantar(...P4, bosque(200, 7.3, 16), false, 1);
  // 2 ciudad en la ladera
  for (const [muro, vidrio, filas, cols, n] of [['#c9b79c', '#2c3c48', 9, 6, 13], ['#a8adb0', '#25323c', 14, 8, 14], ['#b5644a', '#33414b', 5, 5, 12], ['#8f9499', '#3b5263', 18, 7, 9]]) {
    const luces = [], vidrios = [], fachada = textura(lienzo(256, 512, (c) => {
      c.fillStyle = muro; c.fillRect(0, 0, 256, 512);
      grano(c, 256, 512, 5000, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.09)'], 4);
      const w = 256 / cols, h = 512 / filas;
      for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) {
        c.fillStyle = 'rgba(0,0,0,.3)'; c.fillRect(i * w + w * 0.18, j * h + h * 0.2, w * 0.68, h * 0.6);
        const viva = r() < 0.3, v = [i * w + w * 0.22, j * h + h * 0.24, w * 0.6, h * 0.5]; (viva ? luces : vidrios).push(v);
        c.fillStyle = viva ? '#ffd48a' : r() < 0.3 ? '#7f9bab' : vidrio; c.fillRect(...v);
        c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(i * w + w * 0.18, j * h + h * 0.78, w * 0.68, h * 0.05);
      }
    }), 1, 1), liso = textura(lienzo(256, 512, (c) => { c.fillStyle = '#00d900'; c.fillRect(0, 0, 256, 512); c.fillStyle = '#0018d0'; for (const v of vidrios) c.fillRect(...v); }), 1, 1, false),
    lado = mat('#ffffff', 1, 1, { map: fachada, roughnessMap: liso, metalnessMap: liso, emissive: '#ffb765', emissiveIntensity: 0.9, emissiveMap: textura(lienzo(256, 512, (c) => { c.fillRect(0, 0, 256, 512); luces.forEach((v, i) => { c.fillStyle = i % 3 ? '#ffffff' : '#8a8a8a'; c.fillRect(...v); }); }), 1, 1) }), techo = mat('#77716a', 0.95);
    plantar(edificio(), [lado, techo], Array.from({ length: n }, () => {
      const d = 22 + r() ** 1.5 * 70, x = r() < 0.5 ? -d - 20 : d, z = -r() * P;
      return { x, z, y: alto(x, z) - 4, a: 0, t: [9 + r() * 7, filas * (3.2 + r() * 1.6) + 4, 11 + r() * 10] };
    }), false, 2);
  }
  plantar(...P2, bosque(14, 11, 30), true, 2); plantar(...P3, bosque(26, 8.8, 18), true, 2);
  // 3 páramo: pajonal y piedras
  plantar(...P4, bosque(620, 7.3, 60), false, 3); plantar(...P3, bosque(24, 9, 70), true, 3);
  const piedra = new THREE.IcosahedronGeometry(1, 2), pp = piedra.attributes.position;
  for (let i = 0; i < pp.count; i++) { const [x, y, z] = [pp.getX(i), pp.getY(i), pp.getZ(i)], k = 1 + 0.16 * Math.sin(x * 4 + y * 3) + 0.12 * Math.sin(z * 6 - y * 5); pp.setXYZ(i, x * k * 1.2, y * k * 0.7, z * k); }
  piedra.computeVertexNormals();
  plantar(piedra, mat('#85807a', 0.95), bosque(60, 9.5, 80).map((b) => ({ ...b, e: 0.3 + r() ** 3 * 2.4 })), true, 3);
  // 10 desierto: cactus, rocas rojas y mesetas al fondo
  const brazo = (l, y, h) => [cilindro(0.17, 0.9, 10).rotateZ(Math.PI / 2).translate(l * 0.5, y, 0), cilindro(0.17, h, 10).translate(l * 0.92, y + h / 2 - 0.1, 0), bola(0.17, 10).translate(l * 0.92, y + h - 0.1, 0)];
  const cactus = mergeGeometries([cilindro(0.24, 4, 12, 0.28).translate(0, 2, 0), bola(0.24, 12).translate(0, 4, 0), ...brazo(1, 1.7, 1.5), ...brazo(-1, 2.2, 1.1)]);
  plantar(cactus, mat('#5d7a3e', 0.9), bosque(34, 9.5, 75), true, 10);
  plantar(piedra, mat('#b5663c', 0.95), bosque(48, 9.5, 90).map((b) => ({ ...b, e: 0.3 + r() ** 3 * 3 })), true, 10); plantar(...P4, bosque(120, 7.5, 40), false, 10);
  plantar(cilindro(0.72, 1, 14, 1).translate(0, 0.5, 0), mat('#b8683f', 0.98), Array.from({ length: 5 }, (_, i) => { const x = i % 2 ? 105 + r() * 60 : -150 - r() * 50, z = -(i + r()) * (P / 5); return { x, z, y: alto(x, z) - 6, a: r() * 6, t: [16 + r() * 22, 24 + r() * 26, 14 + r() * 16] }; }), false, 10);
  // 11 nieve: pinos escarchados y piedras blancas
  const nevado = P1[1].clone(); nevado.color.setRGB(9, 5.2, 19); nevado.userData = P1[1].userData;
  plantar(P1[0], nevado, bosque(110, 10.5, 100), true, 11); plantar(piedra, mat('#dfe6ee', 0.8), bosque(50, 9, 80).map((b) => ({ ...b, e: 0.3 + r() ** 3 * 2.2 })), true, 11);
  // 12 campos sembrados con molinos de viento
  const aspas = [0, 1, 2].map((i) => caja(0.55, 13, 0.16).translate(0, 6.6, 0).rotateZ((i * Math.PI * 2) / 3 + 0.4).translate(0, 30, 1.2));
  plantar(mergeGeometries([cilindro(0.45, 30, 12, 0.95).translate(0, 15, 0), caja(1.1, 1.1, 2.8).translate(0, 30, -0.1), ...aspas]), mat('#e9ecee', 0.55), Array.from({ length: 6 }, (_, i) => { const x = i % 2 ? 40 + r() * 70 : -70 - r() * 60, z = -(i + r() * 0.6) * (P / 6); return { x, z, y: alto(x, z) - 0.6 }; }), true, 12);
  plantar(...P4, bosque(520, 7.5, 55), false, 12); plantar(...P2, bosque(14, 14, 80), true, 12); plantar(...P3, bosque(26, 9, 60), true, 12);

  const galvanizado = mat('#a3a7a9', 0.62, 0.35);
  const largoB = LEJOS + DETRAS;
  for (const l of [CONTRA - 10.3, 10.3]) for (const [y, x] of [[0.64, 0], [0.57, 0.045], [0.71, 0.045]]) { // orilla derecha y orilla de la calzada contraria
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.085, largoB, 1, 1, 280), galvanizado);
    b.position.set(l - Math.sign(l) * (0.05 - x), y, DETRAS - largoB / 2);
    b.castShadow = true; b.receiveShadow = true;
    escena.add(b); largos.push(b);
  }
  const postes = [];
  for (let z = 0; z < P; z += 4) for (const l of [CONTRA - 10.38, 10.38]) postes.push({ x: l, y: 0.35, z: -z });
  plantar(caja(0.1, 0.85, 0.14), galvanizado, postes, true);
  // Muros de contención de la ciudad y barrera de hormigón entre las dos calzadas
  const tira = (g) => { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) / 8, p.getY(i) / 4); return g; };
  const hormigon = mat('#ffffff', 0.9, 0, { map: textura(lienzo(512, 256, (c) => {
    c.fillStyle = '#a39f98'; c.fillRect(0, 0, 512, 256);
    grano(c, 512, 256, 16000, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.09)', 'rgba(70,60,50,.07)'], 3);
    for (let i = 0; i < 26; i++) { const g = c.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, 'rgba(30,26,24,.22)'); g.addColorStop(1, 'rgba(30,26,24,0)'); c.fillStyle = g; c.fillRect(r() * 512, 0, 4 + r() * 18, 200); }
    c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(0, 0, 4, 256); c.fillRect(256, 0, 3, 256); c.fillRect(0, 0, 512, 5);
  }), 1, 1) });
  const muroR = tira(new THREE.BoxGeometry(0.5, 3.6, P, 1, 1, 60).translate(0, 1.8, -P / 2)), muroL = tira(new THREE.BoxGeometry(0.5, 5.2, P, 1, 1, 60).translate(0, 2.6, -P / 2));
  plantar(muroR, hormigon, [{ x: 12.9, y: -0.1, z: 0 }], true, 2); plantar(muroL, hormigon, [{ x: -34.4, y: -0.1, z: 0 }], true, 2);
  for (const [x, y] of [[12.9, 3.55], [-34.4, 5.15]]) plantar(new THREE.BoxGeometry(0.75, 0.22, P, 1, 1, 60).translate(0, 0, -P / 2), galvanizado, [{ x, y, z: 0 }], false, 2);
  const [r0, r1] = RETORNO;
  for (const [w, h, y] of [[0.62, 0.3, 0.13], [0.42, 0.24, 0.38], [0.26, 0.5, 0.7]]) {
    const pared = (a, b) => tira(new THREE.BoxGeometry(w, h, b - a, 1, 1, Math.round((b - a) / 4)).translate(0, 0, -(a + b) / 2));
    plantar(pared(0, P), hormigon, [{ x: MEDIO, y, z: 0 }], true, 8);
    plantar(mergeGeometries([pared(0, r0), pared(r1, P)]), hormigon, [{ x: MEDIO, y, z: 0 }], true, 9);
  }
  plantar(new THREE.PlaneGeometry(1.5, r1 - r0, 1, 9).rotateX(-Math.PI / 2).translate(MEDIO, 0.012, -(r0 + r1) / 2), mat('#4a4a4b', 0.92), [{ x: 0, y: 0, z: 0 }], false, 9);
  // Puntas amarillas y aviso para encontrar el paso a la otra calzada
  plantar(caja(0.7, 1.05, 0.5), mat('#f2b705', 0.5), [r0, r1].map((z) => ({ x: MEDIO, y: 0.5, z: -z })), true, 9);
  const avisoRetorno = textura(lienzo(512, 256, (c) => {
    c.fillStyle = '#0b6b3a'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(12, 12, 488, 232);
    c.fillStyle = '#fff'; c.font = '900 84px "Arial Narrow", system-ui, sans-serif'; c.fillText('RETORNO', 150, 118); c.font = '700 64px "Arial Narrow", system-ui, sans-serif'; c.fillText('100 m', 150, 200);
    c.lineWidth = 18; c.beginPath(); c.moveTo(116, 206); c.lineTo(116, 104); c.arc(84, 104, 32, 0, Math.PI, true); c.lineTo(52, 160); c.stroke(); c.beginPath(); c.moveTo(24, 150); c.lineTo(80, 150); c.lineTo(52, 192); c.fill();
  }), 1, 1), placaRetorno = mat('#ffffff', 0.5, 0, { map: avisoRetorno, emissive: '#ffffff', emissiveMap: avisoRetorno, emissiveIntensity: 0.18 });
  const sitios = [{ x: 11.6, z: -2, a: 0 }, { x: CONTRA - 11.6, z: -P + 2, a: Math.PI }];
  plantar(caja(2.8, 1.4, 0.06).translate(0, 3.2, 0.08), placaRetorno, sitios.map((q) => ({ ...q, y: 0 })), false, 9);
  plantar(cilindro(0.07, 3.9, 10).translate(0, 1.95, 0), galvanizado, sitios.map((q) => ({ ...q, y: 0 })), true, 9);
  // Avisos verdes sobre la vía
  const salida = textura(lienzo(512, 160, (c) => {
    c.fillStyle = '#0b6b3a'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(9, 9, 494, 142);
    c.fillStyle = '#fff'; c.font = '700 54px "Arial Narrow", system-ui, sans-serif'; c.fillText('CENTRO', 34, 72); c.fillText('AUTOPISTA SUR', 34, 130); c.font = '900 60px system-ui'; c.fillText('↑', 430, 96);
  }), 1, 1);
  plantar(mergeGeometries([caja(23, 0.18, 0.18).translate(0.8, 6.9, 0), cilindro(0.14, 7, 12).translate(12.2, 3.5, 0), cilindro(0.14, 7, 12).translate(MEDIO, 3.5, 0)]), galvanizado, [{ x: 0, y: 0, z: -150 }], true, 2);
  plantar(caja(5.2, 1.6, 0.08), mat('#ffffff', 0.5, 0, { map: salida, emissive: '#ffffff', emissiveMap: salida, emissiveIntensity: 0.25 }), [{ x: 5.2, y: 6.9, z: -149.8 }], false, 2);
  // Postes de luz en la ciudad
  const farola = mergeGeometries([cilindro(0.07, 8, 10, 0.11).translate(0, 4, 0), caja(2.4, 0.09, 0.09).translate(-1.1, 7.95, 0), caja(0.7, 0.1, 0.24).translate(-2.3, 7.9, 0)]);
  const luminarias = [0, 1, 2, 3, 4, 5].flatMap((i) => [[11.7, 0], [MEDIO, 0], [MEDIO, Math.PI]].map(([x, a]) => ({ x, y: 0, z: -20 - i * 40, a })));
  for (const zona of [2, 4, 7]) {
  plantar(farola, galvanizado, luminarias, true, zona);
  plantar(caja(0.62, 0.03, 0.2).translate(-2.3, 7.84, 0), mat('#ffe2b0', 0.4, 0, { emissive: '#ffc877', emissiveIntensity: 7 }), luminarias, false, zona);
  }
  const redondo = (pasos) => textura(lienzo(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [d, k] of pasos) g.addColorStop(d, `rgba(255,255,255,${k})`); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }), 1, 1);
  const brilla = { map: redondo([[0, 1], [0.15, 0.65], [0.4, 0.22], [1, 0]]), color: '#ffbe73', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
  plantar(new THREE.PlaneGeometry(15, 19).rotateX(-Math.PI / 2).translate(-3.2, 0.03, 0), new THREE.MeshBasicMaterial({ ...brilla, map: redondo([[0, 1], [0.35, 0.62], [0.7, 0.2], [1, 0]]), opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -2 }), luminarias, false, 2);

  const focos = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(luminarias.flatMap(({ x, z, a }) => [x + (a ? 2.3 : -2.3), 7.8, z]), 3));
  for (const f of fichas) { const q = new THREE.Points(focos, new THREE.PointsMaterial({ ...brilla, size: 7 })); q.frustumCulled = false; f.zonas[2].add(q); }

  // ---------- 4 puente colgante ----------
  const concreto = mat('#8f8d8a', 0.85), acero = mat('#59626a', 0.5, 0.5), lejos = [];
  const cable = (z) => 7 + 45 * ((120 - Math.abs(z + 120)) / 120) ** 2, lados = [13, CONTRA - 13];
  lejos.push(new THREE.BoxGeometry(49, 1.1, P, 1, 1, 60).translate(MEDIO, -0.7, -P / 2));
  plantar(mergeGeometries([...lejos, ...[-60, -180].map((z) => caja(44, 1.4, 2).translate(MEDIO, -1.7, z))]), concreto, [{ x: 0, y: 0, z: 0 }], false, 4);
  plantar(mergeGeometries([...lados.map((x) => caja(3, 64, 4).translate(x, 22, -120)), ...[18, 38, 51].map((y) => caja(28, 2.6, 2.8).translate(MEDIO, y, -120)), caja(34, 4, 9).translate(MEDIO, -7.5, -120)].map((g) => g)), concreto, [{ x: 0, y: 0, z: 0 }], true, 4);
  const tensores = [];
  for (const x of lados) {
    const curvaCable = Array.from({ length: 41 }, (_, i) => new THREE.Vector3(x, cable(-i * 6), -i * 6));
    tensores.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curvaCable), 60, 0.26, 7));
    for (let z = -6; z > -P; z -= 12) tensores.push(new THREE.CylinderGeometry(0.06, 0.06, cable(z), 5).translate(x, cable(z) / 2, z));
  }
  plantar(mergeGeometries(tensores), acero, [{ x: 0, y: 0, z: 0 }], true, 4);

  // ---------- Mar ----------
  const olas = textura(lienzo(512, 512, (c) => { c.fillStyle = '#808080'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { const x = r() * 512, y = r() * 512, l = 8 + r() * 34; c.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.16)'; c.lineWidth = 1 + r() * 3; for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0]]) { c.beginPath(); c.moveTo(x + dx, y + dy); c.quadraticCurveTo(x + l / 2 + dx, y - 5 + dy, x + l + dx, y + dy); c.stroke(); } } }), 110, 92, false);
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1104, 50, 60).rotateX(-Math.PI / 2), mat('#0f3a55', 0.34, 0, { bumpMap: olas, bumpScale: 2, envMapIntensity: 0.9, fog: false }));
  agua.position.set(0, -6, DETRAS - 552);
  escena.add(agua);
  const tierraCorte = new THREE.MeshStandardMaterial({ color: '#6d5a45', roughness: 1 });
  for (const f of fichas) f.corte.add(new THREE.Mesh(caja(480, 7, 4).translate(0, -3.75, 0), tierraCorte));

  // ---------- 5 túnel ----------
  const boveda = (rx, ry, cara) => { // media elipse a lo largo de la ficha
    const g = new THREE.CylinderGeometry(1, 1, P, 40, 60, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
    return g.scale(rx, cara * ry, 1).translate(MEDIO, 0, -P / 2);
  };
  const interior = boveda(23.9, 11.5, 1), alt = interior.attributes.position; let maxY = -99; for (let i = 0; i < alt.count; i++) maxY = Math.max(maxY, alt.getY(i));
  if (maxY < 1) { interior.scale(1, -1, 1); }
  const forro = mat('#77777a', 0.55, 0.1, { side: THREE.DoubleSide, map: textura(lienzo(512, 512, (c) => { c.fillStyle = '#8e8f92'; c.fillRect(0, 0, 512, 512); grano(c, 512, 512, 14000, ['rgba(0,0,0,.1)', 'rgba(255,255,255,.07)'], 3); c.fillStyle = 'rgba(0,0,0,.45)'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 128, 512, 4); c.fillRect(0, 0, 3, 512); c.fillRect(256, 0, 3, 512); }), 12, 20) });
  plantar(interior, forro, [{ x: 0, y: 0, z: 0 }], true, 5);
  plantar(new THREE.BoxGeometry(0.6, 11.4, P, 1, 1, 60).translate(MEDIO, 5.7, -P / 2), hormigon, [{ x: 0, y: 0, z: 0 }], false, 5);
  const neon = (color, x, y, w, h) => plantar(new THREE.BoxGeometry(w, h, P, 1, 1, 60).translate(x, y, -P / 2), new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }), [{ x: 0, y: 0, z: 0 }], false, 5);
  neon('#19e0ff', 11.5, 2.6, 0.1, 0.16); neon('#c44bff', MEDIO + 0.4, 2.6, 0.1, 0.16); neon('#19e0ff', MEDIO - 0.4, 2.6, 0.1, 0.16); neon('#c44bff', CONTRA - 11.5, 2.6, 0.1, 0.16);
  plantar(caja(1.6, 0.1, 5), new THREE.MeshBasicMaterial({ color: '#fff3dc', toneMapped: false }), Array.from({ length: 24 }, (_, i) => ({ x: i % 2 ? 0 : CONTRA, y: 8.6, z: -10 - Math.floor(i / 2) * 20 })), false, 5);
  plantar(new THREE.PlaneGeometry(22, 24).rotateX(-Math.PI / 2).translate(0, 0.03, 0), new THREE.MeshBasicMaterial({ ...brilla, color: '#cfe4ff', map: redondo([[0, 1], [0.35, 0.62], [0.7, 0.2], [1, 0]]), opacity: 0.3 }), Array.from({ length: 24 }, (_, i) => ({ x: i % 2 ? 0 : CONTRA, y: 0, z: -10 - Math.floor(i / 2) * 20 })), false, 5);
  for (const [x, color] of [[8.5, '#19e0ff'], [-8.5, '#c44bff']]) plantar(new THREE.PlaneGeometry(9, P, 1, 60).rotateX(-Math.PI / 2).translate(x, 0.04, -P / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), [{ x: 0, y: 0, z: 0 }], false, 5);
  // Cerro encima y bocas de entrada y salida
  const cerro = (x) => 27 * Math.exp(-(((x - MEDIO) / 62) ** 2)) + 1.6 * Math.sin(x * 0.21) - 1.5;
  const loma = new THREE.PlaneGeometry(300, P, 60, 30).rotateX(-Math.PI / 2).translate(MEDIO, 0, -P / 2), lp = loma.attributes.position;
  for (let i = 0; i < lp.count; i++) { const borde = Math.sin((-lp.getZ(i) / P) * Math.PI); lp.setY(i, cerro(lp.getX(i)) + borde * (2 + 2 * Math.sin(lp.getX(i) * 0.13 + lp.getZ(i) * 0.09))); loma.attributes.uv.setXY(i, lp.getX(i) / 9, lp.getZ(i) / 10); }
  loma.computeVertexNormals();
  plantar(loma, mat('#6f7f45', 1, 0, { map: pasto, side: THREE.DoubleSide }), [{ x: 0, y: 0, z: 0 }], false, 5);
  const frente = new THREE.Shape(), hueco = new THREE.Path();
  frente.moveTo(MEDIO - 150, -7); for (let x = -150; x <= 150; x += 5) frente.lineTo(MEDIO + x, cerro(MEDIO + x)); frente.lineTo(MEDIO + 150, -7);
  hueco.absellipse(MEDIO, -0.3, 23.9, 11.8, 0, Math.PI, false); frente.holes.push(hueco);
  const roca = new THREE.MeshStandardMaterial({ color: '#8a6a50', roughness: 1, side: THREE.DoubleSide, map: textura(lienzo(512, 512, (c) => { c.fillStyle = '#c9bdb0'; c.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { c.fillStyle = r() < 0.5 ? 'rgba(60,45,35,.16)' : 'rgba(255,240,220,.13)'; const x = r() * 512, y = r() * 512, l = 10 + r() * 60; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y + r() * 26); c.lineTo(x + l * 0.4, y + 14 + r() * 30); c.fill(); } }), 0.06, 0.06) });
  const cara = new THREE.ShapeGeometry(frente, 40), aro = new THREE.Shape(), aroH = new THREE.Path();
  aro.absellipse(MEDIO, 0, 26, 13.8, 0, Math.PI, false); aroH.absellipse(MEDIO, 0, 23.7, 11.4, 0, Math.PI, false); aro.holes.push(aroH);
  const anillo = new THREE.ExtrudeGeometry(aro, { depth: 1.6, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -0.8);
  for (const f of fichas) for (const g of [f.boca, f.salida]) { g.add(new THREE.Mesh(cara, roca), new THREE.Mesh(anillo, concreto)); g.children.forEach((m) => { m.receiveShadow = true; }); }

  // ---------- 6 costa: playa y palmeras a la izquierda, cerros a la derecha ----------
  const P5 = palmera(), arena = new THREE.PlaneGeometry(42, P, 14, 38).rotateX(-Math.PI / 2).translate(CONTRA - 31, 0, -P / 2), ap = arena.attributes.position;
  for (let i = 0; i < ap.count; i++) { const q = Math.max(0, (CONTRA - 10 - ap.getX(i)) / 42); ap.setY(i, -0.1 - q ** 1.5 * (6.6 + 0.8 * Math.sin((ap.getZ(i) / P) * Math.PI * 4))); arena.attributes.uv.setXY(i, ap.getX(i) / 6, ap.getZ(i) / 6); }
  arena.computeVertexNormals();
  plantar(arena, mat('#e3c08a', 1, 0, { map: pasto }), [{ x: 0, y: 0, z: 0 }], false, 6);
  plantar(...P5, Array.from({ length: 26 }, (_, i) => i % 3 ? { x: CONTRA - 13 - r() * 16, y: -1.1, z: -r() * P, a: r() * 6, e: 0.8 + r() * 0.5 } : { x: 15 + r() * 6, y: -0.2, z: -r() * P, a: r() * 6, e: 0.8 + r() * 0.5 }), true, 6);
  const derecha = (l) => l.filter((q) => q.x > 0);
  plantar(...P2, derecha(bosque(60, 14, 90)), true, 6); plantar(...P3, derecha(bosque(80, 9, 45)), true, 6); plantar(...P4, derecha(bosque(420, 7.3, 26)), false, 6);

  // ---------- 7 puerto: contenedores, bodegas y grúas ----------
  const chapa = textura(lienzo(256, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 128); for (let x = 0; x < 256; x += 12) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x, 6, 5, 116); } c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, 0, 256, 6); c.fillRect(0, 122, 256, 6); grano(c, 256, 128, 700, ['rgba(80,40,20,.25)'], 4); }), 1, 1);
  const pilas = ['#b5362c', '#1f5fa8', '#d98a1f', '#2f8a57', '#8b9196'].map(() => []);
  for (let i = 0; i < 46; i++) { const x = 17 + Math.floor(r() * 5) * 3, z = -8 - Math.floor(r() * 17) * 13.2, n = 1 + Math.floor(r() * 4); for (let k = 0; k < n; k++) pilas[Math.floor(r() * 5)].push({ x, y: k * 2.62 + 1.2, z }); }
  ['#b5362c', '#1f5fa8', '#d98a1f', '#2f8a57', '#8b9196'].forEach((c, i) => plantar(caja(2.45, 2.6, 12.2), mat(c, 0.7, 0.2, { map: chapa }), pilas[i], true, 7));
  plantar(caja(34, 0.3, P).translate(28, 0.05, -P / 2), concreto, [{ x: 0, y: 0, z: 0 }], false, 7);
  plantar(caja(24, 13, 40), mat('#8d4a3a', 0.8, 0.1, { map: chapa }), [{ x: 50, y: 6, z: -50 }, { x: 52, y: 6, z: -165 }], false, 7);
  const grua = mergeGeometries([...[-9, 9].flatMap((z) => [-7, 7].map((x) => caja(1, 34, 1).translate(x, 17, z))), ...[-7, 7].map((x) => caja(0.9, 1.2, 18).translate(x, 24, 0)), ...[-9, 9].map((z) => caja(14, 1.2, 0.9).translate(0, 34, z)), caja(64, 1.8, 3).translate(-12, 35, 0), caja(1, 14, 1).translate(0, 42, 0), caja(5, 3, 4).translate(-8, 32.5, 0)]);
  plantar(grua, mat('#e0a21b', 0.5, 0.3), [{ x: 32, y: 0, z: -120, a: 0 }, { x: CONTRA - 30, y: -6, z: -60, a: Math.PI }, { x: CONTRA - 30, y: -6, z: -180, a: Math.PI }], true, 7);
  plantar(caja(30, 6, P).translate(CONTRA - 28, -3.4, -P / 2), concreto, [{ x: 0, y: 0, z: 0 }], false, 7);

  // Radar: brazo con cámara sobre la vía, y un aviso 300 m antes
  const letrero = (dibujo, w, h) => new THREE.Mesh(caja(w, h, 0.06), mat('#ffffff', 0.5, 0, { map: textura(lienzo(256, Math.round((256 * h) / w), dibujo), 1, 1) }));
  const limite = (c, cx, cy, q) => {
    c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, q, 0, 7); c.fill();
    c.lineWidth = q * 0.24; c.strokeStyle = '#c9181e'; c.beginPath(); c.arc(cx, cy, q * 0.86, 0, 7); c.stroke();
    c.fillStyle = '#111'; c.font = `900 ${q * 0.78}px "Arial Narrow", system-ui, sans-serif`; c.textAlign = 'center'; c.fillText(LIMITE_KMH, cx, cy + q * 0.28);
  };
  const portico = new THREE.Group(), avisoRadar = new THREE.Group(), oscuro = mat('#1c1f22', 0.5, 0.4);
  portico.add(new THREE.Mesh(mergeGeometries([cilindro(0.13, 6.6, 14, 0.17).translate(11, 3.3, 0), caja(16, 0.2, 0.2).translate(3.1, 6.4, 0)]), galvanizado));
  portico.add(new THREE.Mesh(mergeGeometries([-3.5, 0, 3.5, 7].map((x) => caja(0.42, 0.36, 0.6).translate(x, 6.05, 0.05))), oscuro));
  const cartelRadar = letrero((c) => { c.fillStyle = '#12539c'; c.fillRect(0, 0, 256, 128); limite(c, 60, 64, 48); c.fillStyle = '#fff'; c.font = '900 44px "Arial Narrow", system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('RADAR', 120, 80); }, 2.8, 1.4);
  cartelRadar.position.set(7, 7.3, 0.12); portico.add(cartelRadar);
  avisoRadar.add(new THREE.Mesh(cilindro(0.06, 3.4, 10).translate(11.2, 1.7, 0), galvanizado));
  const cartelAviso = letrero((c) => { c.fillStyle = '#12539c'; c.fillRect(0, 0, 256, 320); limite(c, 128, 108, 88); c.fillStyle = '#fff'; c.font = '900 50px "Arial Narrow", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('RADAR', 128, 246); c.fillText('300 m', 128, 298); }, 1.5, 1.875);
  cartelAviso.position.set(11.2, 3.6, 0.08); avisoRadar.add(cartelAviso);
  escena.add(portico, avisoRadar);

  const meta = new THREE.Group(), blanco = mat('#eef0f1', 0.6), cartel = textura(lienzo(1024, 128, (c) => {
    for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4'; c.fillRect(i * 32, j * 32, 32, 32); }
    c.fillStyle = '#111'; c.fillRect(330, 0, 364, 128);
    c.fillStyle = '#fff'; c.font = '900 104px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('META', 512, 101);
  }), 1, 1);
  for (const l of [-1, 1]) meta.add(new THREE.Mesh(caja(0.35, 7, 0.35).translate(l * 10.8, 3.5, 0), blanco));
  meta.add(new THREE.Mesh(caja(22, 1.8, 0.3).translate(0, 6.4, 0), mat('#ffffff', 0.6, 0, { map: cartel })));
  meta.visible = false;
  escena.add(meta);

  const cordillera = montanas();
  escena.add(cordillera);
  for (const m of largos) m.userData.z = m.position.z;
  let rumbo = 0, sombra = 0;

  // Lo que queda a espaldas de la cámara no se dibuja, salvo que alguien lo mire (espejo o sonda)
  let miraZ = -1;
  const trasera = (si) => { for (const { g } of fichas) g.visible = si || (!rapido || Math.abs(g.position.z - P / 2) < 480 + P / 2) && (miraZ < -0.85 ? g.position.z < P + 45 : miraZ > 0.85 ? g.position.z > -45 : true); };
  const guardada = new THREE.Vector2();
  const preparar = (esconder) => (si) => { trasera(si); u.showSunDisc.value = si ? 0 : 1; // el disco es tan brillante que quemaría toda la luz
    if (si) { guardada.copy(dobla.value); dobla.value.set(0, 0); } else dobla.value.copy(guardada); esconder?.(si); };
  const mundo = {
    escena, sol, luz: { nubes, sonda }, claridad: () => 1 - sombra * 0.85,
    iluminar(dt, x, esconder) { if (rapido) return; nubes.avanzar(performance.now() / 1000); if (dt) sonda.avanzar(x, preparar(esconder)); },
    verTodo: trasera,
    // avance: metros desde el cuadro anterior; z: hacia dónde mira la cámara (-1 adelante, 1 atrás)
    actualizar(s, avance, conMeta, z = -1, x = 0) {
      const atras = z > 0, corre = atras ? VUELTA : 0;
      miraZ = z;
      largos.forEach((m) => { m.position.z = m.userData.z + corre; });
      agua.position.z = DETRAS - 552 + corre;
      const lado = x < MEDIO ? CONTRA : 0, foco = -FOCO * z;
      sol.position.copy(dirSol).multiplyScalar(130); sol.position.x += lado; sol.position.z += foco; sol.target.position.set(lado, 0, foco);
      const k = curva(s);
      rumbo += k * avance;
      cordillera.rotation.y = rumbo;
      dobla.value.set(k, Math.sin(s / 340) / 5200);
      tex.map.offset.y = tex.roughnessMap.offset.y = (s / 12) % 1;
      tex.bumpMap.offset.y = (s / 2) % 1;
      const base = Math.floor(s / P), extra = atras ? 3 : 2;
      fichas.forEach((f, i) => {
        f.g.position.z = modulo(s, P) + (extra - i) * P;
        const cerca = f.g.position.z > (atras ? -45 : -110) && f.g.position.z < P + (atras ? 110 : 45); // lo lejano no gasta en sombras
        for (const m of f.sombras) m.castShadow = cerca && !rapido;
        const n = base + i - extra, z = zonaDe(n), mar = conMar(z), barrera = hayRetorno(n) ? 9 : 8;
        f.zonas.forEach((q, k) => { q.visible = k === z || k === barrera; });
        f.tierra.forEach((m, k) => { m.geometry = (suelos[z] ?? orillas)[k]; });
        f.tierra[0].visible = !mar; f.tierra[1].visible = z !== 4;
        f.corte.visible = mar !== conMar(zonaDe(n - 1)) || (z === 4) !== (zonaDe(n - 1) === 4);
        f.boca.visible = z === 5 && zonaDe(n - 1) !== 5; f.salida.visible = z === 5 && zonaDe(n + 1) !== 5;
      });
      agua.visible = [0, 1, 2, 3, 4].some((i) => conMar(zonaDe(base + i - extra)));
      olas.offset.set(performance.now() / 90000, (s / 12) % 1 + performance.now() / 60000);
      // Dentro del túnel no entra el sol
      const dentro = zonaDe(base) === 5 ? 1 : 0;
      sombra += (dentro - sombra) * Math.min(1, Math.abs(avance) / 25);
      sol.intensity = 2.6 * (1 - sombra * 0.95); escena.environmentIntensity = 1.15 * (rapido ? 1 - sombra * 0.5 : 1); luzCielo.fuerza.value = 1 + sombra * 0.7; // las lámparas del túnel // con la sonda, el túnel ya se oscurece solo
      const radar = Math.max(1, atras ? Math.floor((s + 30) / CADA_RADAR) : Math.ceil((s - 30) / CADA_RADAR)) * CADA_RADAR;
      portico.position.z = s - radar; avisoRadar.position.z = s - radar + 300;
      portico.visible = !conMeta && Math.abs(radar - s) < 620; avisoRadar.visible = !conMeta && Math.abs(radar - s - 300) < 620;
      meta.visible = conMeta && s > META - 600 && s < META + 20;
      meta.position.z = s - META;
      trasera(false);
    },
  };
  if (rapido) simplificar(escena);
  mundo.actualizar(36 * P, 0, false); // en campo abierto: es la luz que se queda fija en el modo rápido
  if (rapido) { // la luz sale solo del cielo y de un piso liso: mirar el paisaje entero obligaría a preparar cada material dos veces
    const piso = new THREE.Mesh(new THREE.CircleGeometry(4000, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7d7266' })), otros = escena.children.filter((o) => o.visible && o !== cielo && o !== nubes.domo && !o.isLight);
    for (const o of otros) o.visible = false;
    escena.add(piso); sonda.completa(preparar()); piso.removeFromParent(); piso.geometry.dispose(); piso.material.dispose();
    for (const o of otros) o.visible = true;
    return mundo;
  }
  renderer.render(escena, new THREE.PerspectiveCamera()); // sombras listas antes de mirar alrededor
  for (let i = 0; i < 2; i++) sonda.completa(preparar()); // la segunda vuelta ya lleva la luz que rebota
  return mundo;
}
