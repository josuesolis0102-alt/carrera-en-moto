// Modo rápido de los celulares: une las piezas quietas de un grupo en una sola, para dar pocas órdenes a la tarjeta gráfica.
import * as THREE from 'three';

// Un solo material para todas: el color, lo pulido, lo metálico y el brillo propio van en cada vértice
let unico;
function material() {
  if (unico) return unico;
  unico = new THREE.MeshStandardMaterial({ vertexColors: true });
  unico.onBeforeCompile = function (s, r) {
    THREE.Material.prototype.onBeforeCompile.call(this, s, r); // la curva de la vía
    s.vertexShader = 'attribute vec3 tipo; varying vec3 vTipo;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTipo = tipo;');
    s.fragmentShader = 'varying vec3 vTipo;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vTipo.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vTipo.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vTipo.z * 8.0;');
  };
  unico.customProgramCacheKey = () => 'unico';
  return unico;
}
const unible = (m) => m.isMesh && !m.isSkinnedMesh && !m.isInstancedMesh && m.material.isMeshStandardMaterial && !m.material.map && !m.material.transparent && m.visible;

// aparte: nodos que se mueven o se esconden por su cuenta; sinUnir: materiales que deben quedar solos
export function compactar(grupo, aparte = [], sinUnir = []) {
  const lista = [], I = new THREE.Matrix4();
  (function busca(o, matriz) {
    for (const h of [...o.children]) {
      if (aparte.includes(h)) continue;
      h.updateMatrix();
      const m = matriz.clone().multiply(h.matrix);
      if (unible(h) && !sinUnir.includes(h.material)) lista.push([h, m]);
      busca(h, m);
    }
  })(grupo, I);
  if (lista.length < 2) return grupo;
  let nv = 0, ni = 0;
  for (const [{ geometry: g }] of lista) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), col = new Uint16Array(nv * 3), tipo = new Uint8Array(nv * 3), idx = new Uint32Array(ni), v = new THREE.Vector3(), n3 = new THREE.Matrix3();
  let a = 0, b = 0;
  for (const [o, m] of lista) {
    const { geometry: g, material: q } = o, p = g.attributes.position, n = g.attributes.normal, c = q.vertexColors && g.attributes.color, brilla = q.emissiveIntensity * Math.max(q.emissive.r, q.emissive.g, q.emissive.b) > 0.01;
    const base = brilla ? q.emissive : q.color, liso = q.clearcoat ? Math.min(q.roughness, 0.28) : q.roughness, alReves = m.determinant() < 0;
    n3.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      const k = a + i;
      v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, k * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); nor[k * 4] = v.x * 127; nor[k * 4 + 1] = v.y * 127; nor[k * 4 + 2] = v.z * 127;
      col[k * 3] = Math.min(1, base.r * (c ? c.getX(i) : 1)) * 65535; col[k * 3 + 1] = Math.min(1, base.g * (c ? c.getY(i) : 1)) * 65535; col[k * 3 + 2] = Math.min(1, base.b * (c ? c.getZ(i) : 1)) * 65535;
      tipo[k * 3] = liso * 255; tipo[k * 3 + 1] = q.metalness * 255; tipo[k * 3 + 2] = brilla ? Math.min(1, q.emissiveIntensity / 8) * 255 : 0;
    }
    const cuantos = g.index ? g.index.count : p.count;
    for (let i = 0; i < cuantos; i += 3) for (let j = 0; j < 3; j++) { const l = i + (alReves ? 2 - j : j); idx[b++] = a + (g.index ? g.index.getX(l) : l); }
    a += p.count;
    if (o.children.length) o.material = invisible; else o.removeFromParent();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); g.setAttribute('tipo', new THREE.BufferAttribute(tipo, 3, true));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(idx) : idx, 1));
  const m = new THREE.Mesh(g, material()); m.castShadow = m.receiveShadow = true;
  grupo.add(m);
  return grupo;
}
const invisible = new THREE.MeshBasicMaterial({ visible: false });

// El paisaje deja de reflejar el cielo pixel por pixel: recibe una luz de arriba y otra de abajo, que cuesta casi nada
export const cielo = { alto: { value: new THREE.Color(0.62, 0.55, 0.62) }, bajo: { value: new THREE.Color(0.3, 0.25, 0.24) }, fuerza: { value: 1 } };
export function simplificar(escena) {
  const hechos = new Map(), cambia = (m) => {
    if (!m.isMeshStandardMaterial || m === unico || m.roughness < 0.5 || m.normalMap) return m;
    if (!hechos.has(m)) {
      const { color, map, emissive, emissiveMap, emissiveIntensity, alphaTest, vertexColors, side, transparent, opacity, depthWrite, fog, polygonOffset, polygonOffsetFactor, polygonOffsetUnits, userData } = m;
      const l = new THREE.MeshLambertMaterial({ color, map, emissive, emissiveMap, emissiveIntensity, alphaTest, vertexColors, side, transparent, opacity, depthWrite, fog, polygonOffset, polygonOffsetFactor, polygonOffsetUnits });
      l.userData = userData;
      l.onBeforeCompile = function (s, r) {
        THREE.Material.prototype.onBeforeCompile.call(this, s, r);
        Object.assign(s.uniforms, { uAlto: cielo.alto, uBajo: cielo.bajo, uFuerza: cielo.fuerza });
        s.fragmentShader = 'uniform vec3 uAlto, uBajo; uniform float uFuerza;\n' + s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += mix(uBajo, uAlto, 0.5 + 0.5 * dot(normal, vec3(viewMatrix[1]))) * uFuerza * PI;');
      };
      l.customProgramCacheKey = () => 'paisaje';
      hechos.set(m, l);
    }
    return hechos.get(m);
  };
  escena.traverse((o) => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(cambia) : cambia(o.material); });
}
