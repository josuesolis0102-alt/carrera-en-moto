// Garaje del menú: hormigón, luces de tubo, herramientas y llantas. La moto queda en el centro.
import * as THREE from 'three';
import { Armador, bola, caja, cilindro, lienzo, luz, mat, palo, rapido } from './formas.js';
import { azar } from './reglas.js';

const LADO = 9, ALTO = 4.6;

export function crearGaraje(renderer) {
  const r = azar(5), escena = new THREE.Scene(), a = new Armador();
  escena.background = new THREE.Color('#0b0c0d');
  const foto = (w, h, dibujo, color = true) => {
    const t = new THREE.CanvasTexture(lienzo(w, h, dibujo));
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const mancha = (c, x, y, q, tono, fuerza) => {
    const g = c.createRadialGradient(x, y, 0, x, y, q);
    g.addColorStop(0, `rgba(${tono},${fuerza})`); g.addColorStop(1, `rgba(${tono},0)`);
    c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2);
  };
  const hormigon = (base, juntas) => (c) => {
    c.fillStyle = base; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 90; i++) mancha(c, r() * 1024, r() * 1024, 40 + r() * 200, r() < 0.55 ? '0,0,0' : '255,250,240', 0.05 + r() * 0.09);
    for (let i = 0; i < 26000; i++) { c.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.06)'; c.fillRect(r() * 1024, r() * 1024, 1 + r() * 2, 1 + r() * 2); }
    c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 3;
    for (const p of juntas) { c.beginPath(); c.moveTo(p, 0); c.lineTo(p, 1024); c.moveTo(0, p); c.lineTo(1024, p); c.stroke(); }
  };
  // Piso con charcos: donde está mojado brilla
  const charcos = [[300, 330, 120], [640, 700, 150], [760, 380, 90], [420, 760, 100], [560, 250, 80]];
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(LADO, LADO).rotateX(-Math.PI / 2), mat('#ffffff', 1, 0, {
    map: foto(1024, 1024, (c) => {
      hormigon('#55544f', [340, 682])(c);
      for (const [x, y, q] of charcos) mancha(c, x, y, q, '10,11,12', 0.7);
      c.strokeStyle = 'rgba(12,12,13,.16)'; c.lineWidth = 15; // marcas de llanta
      for (const d of [0, 90]) { c.beginPath(); c.arc(860 + d, 900, 420, 2.6, 4.2); c.stroke(); }
    }),
    roughnessMap: foto(512, 512, (c) => {
      c.fillStyle = '#009600'; c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 60; i++) mancha(c, r() * 512, r() * 512, 20 + r() * 70, r() < 0.5 ? '0,95,0' : '0,215,0', 0.35);
      for (const [x, y, q] of charcos) for (let i = 0; i < 3; i++) mancha(c, x / 2, y / 2, q / 2, '0,60,0', 0.8);
    }, false),
  }));
  piso.receiveShadow = true;
  escena.add(piso);
  const muro = mat('#ffffff', 0.92, 0, { map: foto(1024, 1024, (c) => {
    hormigon('#64635c', [512])(c);
    for (let i = 0; i < 16; i++) { const x = r() * 1024, g = c.createLinearGradient(0, 0, 0, 300 + r() * 500); g.addColorStop(0, 'rgba(15,14,12,.13)'); g.addColorStop(1, 'rgba(15,14,12,0)'); c.fillStyle = g; c.fillRect(x, 0, 8 + r() * 34, 900); }
    const z = c.createLinearGradient(0, 860, 0, 1024); z.addColorStop(0, 'rgba(0,0,0,0)'); z.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = z; c.fillRect(0, 860, 1024, 164);
  }) });
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(LADO, ALTO), muro), g = (i * Math.PI) / 2;
    p.position.set((-Math.sin(g) * LADO) / 2, ALTO / 2, (-Math.cos(g) * LADO) / 2); p.rotation.y = g; p.receiveShadow = true;
    escena.add(p);
  }
  const techo = mat('#17181a', 0.9), viga = mat('#2a2b2d', 0.6, 0.6), negro = mat('#17181b', 0.45, 0.3), goma = mat('#111213', 0.85), acero = mat('#a9adb0', 0.35, 0.9), madera = mat('#8a6238', 0.6), rojo = mat('#a3161a', 0.35, 0.2), azul = mat('#17457e', 0.45, 0.2), tablero = mat('#3b4045', 0.7, 0.3);
  a.poner(techo, caja(LADO, 0.1, LADO), [0, ALTO, 0]);
  for (const z of [-3, 0, 3]) { a.poner(viga, caja(LADO, 0.28, 0.05), [0, ALTO - 0.2, z]); for (const y of [0.06, 0.34]) a.poner(viga, caja(LADO, 0.03, 0.22), [0, ALTO - y, z]); }

  const llanta = (x, y, z, rx = 0, ry = 0) => a.poner(goma, new THREE.TorusGeometry(0.235, 0.085, 12, 36), [x, y, z], [rx, ry, 0]);
  // Cada pared lleva sus cosas; (u, y, f) = a lo largo, altura y distancia al muro. Se gira después al sitio.
  const tubosLuz = luz('#f3f8ff', 9);
  const pared = (giro, poner) => {
    const antes = a.piezas; a.piezas = new Map(); poner();
    for (const [m, geos] of a.piezas) { for (const g of geos) g.applyMatrix4(new THREE.Matrix4().makeRotationY(giro)); antes.set(m, [...(antes.get(m) ?? []), ...geos]); }
    a.piezas = antes;
  };
  const F = -LADO / 2;
  const banco = (u, ancho) => {
    a.poner(negro, caja(ancho, 0.78, 0.6), [u, 0.5, F + 0.34]);
    a.poner(madera, caja(ancho + 0.1, 0.05, 0.68), [u, 0.92, F + 0.36]);
    const n = Math.round(ancho / 0.75);
    for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) {
      const x = u - ancho / 2 + ((i + 0.5) * ancho) / n;
      a.poner(tablero, caja(ancho / n - 0.04, 0.125, 0.02), [x, 0.2 + j * 0.145, F + 0.645]);
      a.poner(acero, caja(ancho / n - 0.16, 0.014, 0.02), [x, 0.245 + j * 0.145, F + 0.665]);
    }
    for (const s of [-1, 1]) a.poner(goma, cilindro(0.055, 0.05, 16), [u + s * (ancho / 2 - 0.1), 0.055, F + 0.55], [0, 0, Math.PI / 2]);
    // Tablero de herramientas
    a.poner(tablero, caja(ancho, 0.95, 0.03), [u, 1.72, F + 0.03]);
    for (let i = 0; i < ancho * 6; i++) {
      const x = u - ancho / 2 + 0.12 + i / 6.4, y = 1.95 - (i % 3) * 0.05, q = 0.1 + r() * 0.13;
      if (x > u + ancho / 2 - 0.1) break;
      a.poner(i % 4 ? acero : i % 8 ? rojo : azul, caja(0.018 + r() * 0.016, q * 2, 0.014), [x, y - q / 2, F + 0.06]);
      if (i % 4) for (const s of [-1, 1]) a.poner(acero, new THREE.TorusGeometry(0.02, 0.007, 6, 14), [x, y - q / 2 + s * q, F + 0.06]);
      if (i % 2) a.poner(i % 4 === 1 ? rojo : negro, cilindro(0.014, 0.1, 10), [x, 1.42, F + 0.07]);
    }
    a.poner(azul, caja(0.36, 0.24, 0.2), [u - ancho / 2 + 0.3, 1.07, F + 0.25]);
    a.poner(rojo, caja(0.2, 0.09, 0.12), [u + 0.25, 0.99, F + 0.4]); a.poner(acero, caja(0.07, 0.13, 0.16), [u + 0.25, 1.03, F + 0.4]);
    // Luz de tubo
    a.poner(acero, caja(1.5, 0.05, 0.12), [u, 2.62, F + 0.3]); a.poner(tubosLuz, cilindro(0.028, 1.42, 12), [u, 2.575, F + 0.3], [0, 0, Math.PI / 2]);
  };
  const estante = (u) => {
    for (const x of [-0.85, 0.85]) for (const f of [0.1, 0.62]) a.poner(viga, caja(0.05, 2.1, 0.05), [u + x, 1.05, F + f]);
    for (const y of [0.35, 1.2]) { a.poner(viga, caja(1.75, 0.04, 0.58), [u, y, F + 0.36]); for (let i = 0; i < 7; i++) llanta(u - 0.7 + i * 0.232, y + 0.34, F + 0.37, 0, Math.PI / 2 + 0.12); }
  };
  const pila = (u, n, f = 0.5) => { for (let i = 0; i < n; i++) llanta(u, 0.09 + i * 0.172, F + f, Math.PI / 2); };
  const caballete = (u, f) => { for (const s of [-1, 1]) { a.poner(acero, palo([u + s * 0.17, 0.04, F + f], [u + s * 0.1, 0.45, F + f - 0.1], 0.013)); a.poner(acero, palo([u + s * 0.17, 0.04, F + f], [u + s * 0.17, 0.04, F + f - 0.4], 0.013)); } a.poner(acero, palo([u - 0.1, 0.45, F + f - 0.1], [u + 0.1, 0.45, F + f - 0.1], 0.013)); };
  const extintor = (u) => { a.poner(rojo, cilindro(0.09, 0.46, 20), [u, 0.3, F + 0.25]); a.poner(rojo, bola(0.09, 16), [u, 0.53, F + 0.25]); a.poner(negro, caja(0.05, 0.1, 0.12), [u, 0.65, F + 0.27]); };
  const caños = (u) => { for (const x of [0, 0.12]) a.poner(viga, cilindro(0.018, 3, 8), [u + x, 2.9, F + 0.04]); a.poner(tablero, caja(0.34, 0.5, 0.12), [u + 0.06, 1.55, F + 0.08]); };
  // La pared de la izquierda de la moto es la que más se ve en el menú
  pared(Math.PI / 2, () => { banco(2.7, 2.2); estante(0.3); banco(-2.6, 2.4); extintor(-1.1); caños(1.42); pila(4.05, 4); caballete(1.5, 1.2); });
  pared(0, () => { banco(-1.6, 2.4); pila(0.4, 5); estante(2.2); caños(3.7); });
  pared(Math.PI, () => { estante(-2); banco(1.4, 2.4); pila(3.5, 3); });
  pared(-Math.PI / 2, () => { banco(1.6, 2.4); pila(-0.4, 4); caballete(-2, 0.9); extintor(3.6); });
  // Lámparas del techo sobre la moto
  for (const x of [-1.1, 1.1]) { a.poner(viga, caja(0.3, 0.06, 2.6), [x, 3.45, 0]); a.poner(tubosLuz, caja(0.2, 0.02, 2.5), [x, 3.41, 0]); }
  a.poner(acero, palo([-0.13, 0.32, 0.12], [-0.33, 0.01, 0.06], 0.013)); a.poner(negro, cilindro(0.035, 0.012, 14), [-0.335, 0.008, 0.06]); // pata de apoyo
  escena.add(a.armar());

  const foco = new THREE.SpotLight('#fff6ea', 70, 14, 0.95, 0.9, 2);
  foco.position.set(1.7, 4.1, -1.9); foco.target.position.set(-0.2, 0.2, -0.3);
  foco.castShadow = !rapido; foco.shadow.mapSize.setScalar(2048); foco.shadow.camera.near = 1; foco.shadow.bias = -0.0035; foco.shadow.normalBias = 0.05; foco.shadow.radius = 4;
  const fria = new THREE.PointLight('#cfe2ff', 16, 9, 2); fria.position.set(-3.4, 2.5, -2.4);
  const fria2 = new THREE.PointLight('#cfe2ff', 16, 9, 2); fria2.position.set(-3.4, 2.5, 2.6);
  const relleno = new THREE.PointLight('#fff2e2', 9, 7, 2); relleno.position.set(3.2, 1.5, -1.6); // para que se lea el motor
  escena.add(foco, foco.target, fria, fria2, relleno);
  // Los reflejos de la moto son los del propio garaje
  const pmrem = new THREE.PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(escena, 0.01, 0.1, 30, { position: new THREE.Vector3(0.3, 1.1, 0) }).texture;
  escena.environmentIntensity = 1.1;
  return escena;
}
