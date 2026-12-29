// Nubes volumétricas, luz global con una sonda que viaja con la moto, y reflejos en pantalla sobre el piso.
import * as THREE from 'three';
import { rapido } from './formas.js';
import { azar } from './reglas.js';

const camPlana = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const pantalla = (fragmentShader, uniforms, extra = {}) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, fragmentShader, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', ...extra }));
  m.frustumCulled = false;
  return m;
};
function pintar(renderer, malla, destino, limpiar = false) {
  const antes = renderer.getRenderTarget(), auto = renderer.autoClear, sombra = renderer.shadowMap.autoUpdate;
  renderer.autoClear = limpiar; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(destino); renderer.render(malla, camPlana);
  renderer.setRenderTarget(antes); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sombra;
}

// ---------- Nubes ----------
// Ruido en 3D que se repite sin costura. R: bultos grandes, G: bultos chicos, B: manchas suaves
function ruido3D() {
  const N = rapido ? 32 : 48, r = azar(29), datos = new Uint8Array(N ** 3 * 4), mod = (a, n) => ((a % n) + n) % n;
  const bultos = (c) => {
    const p = Array.from({ length: c ** 3 * 3 }, r), sale = new Float32Array(N ** 3);
    for (let z = 0, i = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i++) {
      const fx = (x / N) * c, fy = (y / N) * c, fz = (z / N) * c, X = Math.floor(fx), Y = Math.floor(fy), Z = Math.floor(fz);
      let min = 9;
      for (let a = Z - 1; a <= Z + 1; a++) for (let b = Y - 1; b <= Y + 1; b++) for (let d = X - 1; d <= X + 1; d++) {
        const k = ((mod(a, c) * c + mod(b, c)) * c + mod(d, c)) * 3, dx = d + p[k] - fx, dy = b + p[k + 1] - fy, dz = a + p[k + 2] - fz, q = dx * dx + dy * dy + dz * dz;
        if (q < min) min = q;
      }
      sale[i] = Math.max(0, 1 - Math.sqrt(min));
    }
    return sale;
  };
  const suave = (c) => {
    const p = Array.from({ length: c ** 3 }, r), s = (t) => t * t * (3 - 2 * t), v = (x, y, z) => p[(mod(z, c) * c + mod(y, c)) * c + mod(x, c)], l = (a, b, t) => a + (b - a) * t;
    return (x, y, z) => {
      const X = Math.floor(x * c), Y = Math.floor(y * c), Z = Math.floor(z * c), a = s(x * c - X), b = s(y * c - Y), d = s(z * c - Z);
      const plano = (k) => l(l(v(X, Y, k), v(X + 1, Y, k), a), l(v(X, Y + 1, k), v(X + 1, Y + 1, k), a), b);
      return l(plano(Z), plano(Z + 1), d);
    };
  };
  const [b4, b8, b16] = [4, 8, 16].map(bultos), s4 = suave(4), s9 = suave(9);
  for (let i = 0; i < N ** 3; i++) {
    const x = (i % N) / N, y = (Math.floor(i / N) % N) / N, z = Math.floor(i / N / N) / N;
    datos.set([(b4[i] * 0.6 + b8[i] * 0.27 + b16[i] * 0.13) * 255, (b8[i] * 0.6 + b16[i] * 0.4) * 255, (s4(x, y, z) * 0.68 + s9(x, y, z) * 0.32) * 255, 255], i * 4);
  }
  const t = new THREE.Data3DTexture(datos, N, N, N);
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
// El cielo se guarda en una lámina con más detalle al frente, que es donde mira la cámara
const LAMINA = '#define ABRE 3.0\n#define PI 3.14159265\n';

// Se calculan por franjas, una por cuadro: el volumen es real y al celular le cuesta muy poco.
export function crearNubes(renderer, sol, celular) {
  const W = celular ? 1024 : 2048, H = W / 4, FRANJA = W / 256;
  const nueva = () => new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping });
  let [vieja, actual, haciendo] = [nueva(), nueva(), nueva()], x = 0;
  const u = { uRuido: { value: ruido3D() }, uSol: { value: sol }, uT: { value: 0 } };
  const calcular = pantalla(`${LAMINA}precision highp sampler3D;
    varying vec2 vUv; uniform sampler3D uRuido; uniform vec3 uSol; uniform float uT;
    const float R = 900000.0, A = 1100.0, B = 3300.0;
    float altura(vec3 p){ return (length(p + vec3(0.0, R, 0.0)) - R - A) / (B - A); }
    float densidad(vec3 p, float h, bool fino){
      if (h < 0.0 || h > 1.0) return 0.0;
      p.x += uT * 14.0; p.z += uT * 5.0;
      float zona = smoothstep(0.40, 0.66, texture(uRuido, vec3(p.x, 3700.0, p.z) / 21000.0).b);
      float perfil = smoothstep(0.0, 0.10, h) * smoothstep(1.0, 0.25, h);
      float d = texture(uRuido, p / 6400.0).r * perfil * (0.45 + 0.75 * zona) - 0.30;
      if (d <= 0.0) return 0.0;
      if (fino) d -= (1.0 - texture(uRuido, p / 1500.0).g) * 0.13 * (1.0 - d) + (1.0 - texture(uRuido, p / 520.0).g) * 0.05;
      return clamp(d * 4.5, 0.0, 1.0);
    }
    float corte(vec3 d, float alto){ float b = d.y * R; return -b + sqrt(b * b + 2.0 * R * alto + alto * alto); }
    float hg(float c, float g){ return (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * c, 1.5) * 0.0796; }
    void main(){
      float a = PI * sinh(ABRE * (vUv.x * 2.0 - 1.0)) / sinh(ABRE), e = pow(vUv.y, 1.5) * PI * 0.5;
      vec3 d = vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e));
      float t0 = corte(d, A), t1 = min(corte(d, B), t0 + 14000.0), paso = (t1 - t0) / float(PASOS);
      float t = t0 + paso * fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584))));
      float c = dot(d, uSol), fase = hg(c, 0.72) * 0.75 + hg(c, -0.15) * 0.8 + 0.035, pasa = 1.0, lejos = 0.0, peso = 0.0;
      vec3 luz = vec3(0.0);
      for (int i = 0; i < PASOS; i++, t += paso) {
        vec3 p = d * t; float h = altura(p), q = densidad(p, h, true);
        if (q <= 0.0) continue;
        float tapa = 0.0, l = 90.0;
        for (int j = 0; j < 5; j++) { vec3 s = p + uSol * l; tapa += densidad(s, altura(s), false) * l * 0.7; l *= 1.9; }
        // Beer con rebotes: dentro de la nube la luz sigue rebotando y no queda negra
        float directa = exp(-tapa * 0.0042) + 0.35 * exp(-tapa * 0.0009);
        vec3 color = vec3(1.0, 0.56, 0.34) * directa * fase * 7.5 + mix(vec3(0.20, 0.15, 0.20), vec3(0.30, 0.33, 0.46), h) * (0.45 + 0.55 * h);
        float k = exp(-q * paso * 0.0052);
        luz += color * pasa * (1.0 - k); lejos += t * pasa * (1.0 - k); peso += pasa * (1.0 - k); pasa *= k;
        if (pasa < 0.02) break;
      }
      float neblina = exp(-lejos / max(peso, 0.001) / 26000.0) * smoothstep(0.0, 0.05, d.y);
      gl_FragColor = vec4(luz * neblina, (1.0 - pasa) * neblina);
    }`, u, { defines: { PASOS: celular ? 48 : 80 }, blending: THREE.NoBlending });
  const franja = (x, ancho) => {
    haciendo.scissorTest = true; haciendo.scissor.set(x, 0, ancho, H);
    pintar(renderer, calcular, haciendo);
  };
  const v = { uA: { value: null }, uB: { value: null }, uMezcla: { value: 1 } };
  const domo = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: v, side: THREE.BackSide, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }',
    fragmentShader: `${LAMINA}varying vec3 vD; uniform sampler2D uA, uB; uniform float uMezcla;
      void main(){
        vec3 d = normalize(vD);
        vec2 p = vec2(0.5 + 0.5 * asinh(atan(d.x, -d.z) / PI * sinh(ABRE)) / ABRE, pow(asin(clamp(d.y, 0.0, 1.0)) / (PI * 0.5), 1.0 / 1.5));
        gl_FragColor = mix(textureLod(uA, p, 0.0), textureLod(uB, p, 0.0), uMezcla);
        float a = gl_FragColor.a; gl_FragColor.rgb /= max(a, 0.001); // el tono se ajusta sobre el color puro, no sobre el ya mezclado
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb *= a;
      }` }));
  domo.frustumCulled = false; domo.renderOrder = -5;
  const cambiar = (t) => { [vieja, actual, haciendo] = [actual, haciendo, vieja]; v.uA.value = vieja.texture; v.uB.value = actual.texture; u.uT.value = t; x = 0; };
  for (const t of rapido ? [3] : [0, 3]) { u.uT.value = t; franja(0, W); cambiar(t + 3); }
  return {
    domo,
    avanzar(ahora) { // al terminar una lámina empieza la siguiente; entre una y otra se funden
      franja(x, FRANJA); x += FRANJA; v.uMezcla.value = x / W;
      if (x >= W) cambiar(ahora + 5);
    },
  };
}

// ---------- Luz global ----------
// Una cámara de seis caras mira alrededor de la moto, una cara por turno. Lo que ve ilumina y se refleja en todo:
// el cielo, los edificios, el asfalto y los neones del túnel.
export function crearSonda(renderer, escena, celular) {
  const N = celular ? 64 : 128, media = { type: THREE.HalfFloatType };
  const cubo = new THREE.WebGLCubeRenderTarget(N, { ...media, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), toma = new THREE.WebGLRenderTarget(N, N, media);
  const seis = new THREE.CubeCamera(0.4, 9000, cubo), pmrem = new THREE.PMREMGenerator(renderer);
  seis.coordinateSystem = renderer.coordinateSystem; seis.updateCoordinateSystem();
  let filtrada = null, cara = 0, espera = 0;
  const u = { uT: { value: toma.texture }, uK: { value: 1 } };
  const fundir = pantalla('varying vec2 vUv; uniform sampler2D uT; uniform float uK; void main(){ gl_FragColor = vec4(min(texture2D(uT, vUv).rgb, vec3(40.0)), uK); }', u, { transparent: true });
  const mirar = (i, k) => { // cada toma se mezcla con la anterior, para que la luz cambie suave
    const antes = renderer.getRenderTarget(), sombra = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(toma); renderer.render(escena, seis.children[i]);
    cubo.texture.generateMipmaps = i === 5; u.uK.value = k;
    renderer.autoClear = false; renderer.setRenderTarget(cubo, i); renderer.render(fundir, camPlana); renderer.autoClear = true;
    renderer.setRenderTarget(antes); renderer.shadowMap.autoUpdate = sombra;
  };
  const filtrar = () => { filtrada = pmrem.fromCubemap(cubo.texture, filtrada); escena.environment = filtrada.texture; };
  return {
    // `preparar(true)` esconde la moto y quita la curva; `preparar(false)` los devuelve
    completa(preparar) {
      preparar(true); seis.position.set(0, 1.1, 0); seis.updateMatrixWorld(true);
      for (let i = 0; i < 6; i++) mirar(i, 1);
      preparar(false); filtrar();
    },
    avanzar(x, preparar) {
      if (--espera > 0) return;
      espera = celular ? 6 : 5;
      if (cara === 6) { filtrar(); cara = 0; return; }
      if (!cara) { seis.position.set(x, 1.1, 0); seis.updateMatrixWorld(true); }
      preparar(true); mirar(cara++, 0.65); preparar(false);
    },
  };
}

// ---------- Reflejos en pantalla (SSR) ----------
// El rayo rebota en el piso y se busca en la profundidad de la misma imagen. `dobla` es la curva de la vía.
export function crearReflejos(renderer, dobla, celular) {
  const cuadro = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthTexture: new THREE.DepthTexture(4, 4) });
  const u = { tColor: { value: cuadro.texture }, tProf: { value: cuadro.depthTexture }, uP: { value: null }, uPi: { value: null }, uV: { value: null }, uVi: { value: null }, uDobla: dobla, uAncho: { value: new THREE.Vector2() }, uFuerza: { value: 1 }, uS: { value: 0 }, uGaraje: { value: 0 } };
  const dibujo = pantalla(`varying vec2 vUv;
    uniform highp sampler2D tProf; uniform sampler2D tColor; uniform mat4 uP, uPi, uV, uVi; uniform vec2 uDobla, uAncho; uniform float uFuerza, uS, uGaraje;
    float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
    vec3 vista(vec2 p, float z){ vec4 v = uPi * vec4(vec3(p, z) * 2.0 - 1.0, 1.0); return v.xyz / v.w; }
    vec2 curva(float z){ float l = clamp(z - uVi[3].z, -520.0, 520.0); return uDobla * l * l * 0.5; }
    vec3 proyecta(vec3 p){ p.xy += curva(p.z); vec4 v = uV * vec4(p, 1.0), c = uP * v; return vec3(c.xy / c.w * 0.5 + 0.5, v.z); }
    float zDe(vec2 p){ float d = textureLod(tProf, p, 0.0).r; return vista(p, d).z; }
    void main(){
      vec3 color = textureLod(tColor, vUv, 0.0).rgb;
      float prof = textureLod(tProf, vUv, 0.0).r;
      if (prof < 1.0) {
        vec3 v = vista(vUv, prof); float lejos = -v.z;
        vec3 p = (uVi * vec4(v, 1.0)).xyz; p.xy -= curva(p.z); vec3 ojo = uVi[3].xyz;
        if (abs(p.y) < 0.015 + lejos * 0.0015 && p.x > uAncho.x && p.x < uAncho.y && lejos < 170.0) {
          vec3 d = normalize(p - ojo); vec2 s = vec2(p.x, p.z - uS);
          float m = ruido(s * vec2(0.42, 0.13)) * 0.6 + ruido(s * vec2(1.3, 0.5)) * 0.28 + ruido(s * 4.1) * 0.12;
          float charco = mix(smoothstep(0.50, 0.66, m), 0.55, uGaraje);
          float fresnel = 0.03 + 0.97 * pow(1.0 - clamp(-d.y, 0.0, 1.0), mix(4.5, 3.2, uGaraje));
          float fuerza = fresnel * mix(0.34, 0.95, charco) * uFuerza * (1.0 - smoothstep(90.0, 170.0, lejos));
          vec2 grano = (vec2(ruido(s * 19.0), ruido(s * 19.0 + 40.0)) - 0.5) * mix(0.05, 0.002, charco);
          vec3 r = normalize(vec3(d.x + grano.x, -d.y + abs(grano.y) * 0.4, d.z));
          float t = 0.12 * mix(1.0, CRECE, azar(gl_FragCoord.xy)), antes = 0.0, vale = 0.0; vec3 q; vec3 reflejo = vec3(0.0);
          for (int i = 0; i < PASOS; i++) {
            q = proyecta(p + r * t);
            if (q.x < 0.0 || q.x > 1.0 || q.y > 1.0 || q.z > -0.1) break;
            float dif = zDe(q.xy) - q.z;
            if (dif > 0.0 && dif < 0.25 + (t - antes) * 1.6) {
              float a = antes, b = t;
              for (int j = 0; j < 5; j++) { float c = (a + b) * 0.5; q = proyecta(p + r * c); if (zDe(q.xy) > q.z) b = c; else a = c; }
              t = b; vale = 1.0; break;
            }
            antes = t; t *= CRECE;
            if (i == PASOS - 1 && textureLod(tProf, q.xy, 0.0).r >= 1.0) vale = 1.0; // no chocó con nada: se ve el cielo
          }
          if (vale > 0.0) {
            vec2 borde = smoothstep(vec2(0.0), vec2(0.10, 0.12), q.xy) * smoothstep(vec2(0.0), vec2(0.10, 0.12), 1.0 - q.xy);
            float nivel = clamp(log2(1.0 + t * mix(1.5, 0.12, charco) * 14.0 / max(1.0, lejos * 0.35)), 1.0, 4.5);
            reflejo = min(textureLod(tColor, q.xy, nivel).rgb, vec3(6.0));
            fuerza *= borde.x * smoothstep(0.0, 0.12, 1.0 - q.y);
            color = mix(color, reflejo, clamp(fuerza, 0.0, 0.85));
          }
        }
      }
      gl_FragColor = vec4(color, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`, u, { defines: { PASOS: celular ? 20 : 34, CRECE: celular ? '1.42' : '1.235' } });
  const tam = new THREE.Vector2(); let revisado = false;
  return {
    sirve: true,
    dibujar(escena, camara, { s, garaje, fuerza }) {
      renderer.getDrawingBufferSize(tam);
      if (cuadro.width !== tam.x || cuadro.height !== tam.y) cuadro.setSize(tam.x, tam.y);
      renderer.setRenderTarget(cuadro); renderer.render(escena, camara); renderer.setRenderTarget(null);
      u.uP.value = camara.projectionMatrix; u.uPi.value = camara.projectionMatrixInverse; u.uV.value = camara.matrixWorldInverse; u.uVi.value = camara.matrixWorld;
      u.uS.value = ((s % 4096) + 4096) % 4096; u.uGaraje.value = garaje ? 1 : 0; u.uFuerza.value = fuerza;
      if (garaje) u.uAncho.value.set(-20, 20); else u.uAncho.value.set(-31.8, 10.3);
      renderer.render(dibujo, camPlana);
      if (!revisado) { // si el equipo no puede con esta imagen, sale negra: se sigue sin reflejos
        revisado = true;
        const gl = renderer.getContext(), px = new Uint8Array(32 * 32 * 4);
        gl.readPixels((tam.x >> 1) - 16, (tam.y >> 1) - 16, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, px);
        if (!px.some((v, i) => i % 4 < 3 && v > 3)) { this.sirve = false; renderer.render(escena, camara); }
      }
    },
  };
}

// ---------- Partículas (solo en computadoras) ----------
// Polvo y polen que flotan en el aire, y humo o agua que levantan las llantas.
export function crearParticulas(escena) {
  const N = 1400, M = 180, r = azar(5), punto = (n, vertexShader, uniforms, atributos, blending) => {
    const g = new THREE.BufferGeometry();
    for (const [k, v, t] of atributos) g.setAttribute(k, new THREE.BufferAttribute(v, t));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, vertexShader, transparent: true, depthWrite: false, blending,
      fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.0, d); gl_FragColor = vec4(vC.rgb, vC.a * a * a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
    p.frustumCulled = false; escena.add(p);
    return p;
  };
  const alto = { value: 720 }, aire = { uS: { value: 0 }, uT: { value: 0 }, uLuz: { value: 1 }, uAlto: alto };
  const polvo = punto(N, `uniform float uS, uT, uAlto, uLuz; attribute float peso; varying vec4 vC;
    void main(){
      vec3 p = position; p.z = mod(p.z + uS, 90.0) - 84.0;
      p.x += sin(uT * 0.7 + peso * 40.0) * 0.7; p.y += sin(uT * 0.9 + peso * 70.0) * 0.35;
      vec4 v = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v;
      gl_PointSize = clamp(uAlto * (0.012 + peso * 0.03) / -v.z, 1.0, 7.0);
      vC = vec4(1.0, 0.72, 0.45, uLuz * (0.25 + 0.5 * peso) * smoothstep(0.6, 3.0, -v.z) * smoothstep(34.0, 12.0, -v.z));
    }`, aire, [['position', Float32Array.from({ length: N * 3 }, (_, i) => [(r() - 0.5) * 46 - 3, 0.2 + r() ** 1.6 * 8, r() * 90][i % 3]), 3], ['peso', Float32Array.from({ length: N }, r), 1]], THREE.AdditiveBlending);
  const pos = new Float32Array(M * 3).fill(-50), dato = new Float32Array(M * 2), vivas = Array.from({ length: M }, () => ({ vida: 0 }));
  const humo = punto(M, `uniform float uAlto; attribute vec2 dato; varying vec4 vC;
    void main(){ vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(uAlto * dato.x / -v.z, 220.0); vC = vec4(0.42, 0.36, 0.36, dato.y); }`, { uAlto: alto }, [['position', pos, 3], ['dato', dato, 2]], THREE.NormalBlending);
  let turno = 0, falta = 0;
  return {
    mover(dt, { s, x, v, rumbo = 0, freno, activa, altura, luz }) {
      const S = Math.sin(rumbo), C = Math.cos(rumbo), atras = C < 0;
      aire.uLuz.value = luz;
      alto.value = altura; aire.uS.value = ((((atras ? -s : s) % 90) + 90) % 90); polvo.rotation.y = atras ? Math.PI : 0; polvo.position.x = x; aire.uT.value += dt;
      polvo.visible = humo.visible = activa;
      falta += activa && v > 12 ? dt * (freno ? 90 : 5 + v * 0.35) : 0;
      for (; falta >= 1; falta--) {
        const k = turno++ % M, l = freno ? 1 : 0.55;
        vivas[k] = { vida: l, total: l, s: s - (0.75 + Math.random() * v * dt) * C, v: v * C * (freno ? 0.35 : 0.55), vx: v * S * 0.4 + (Math.random() - 0.5) * 1.6, vy: 0.5 + Math.random() * 1.1, denso: freno ? 0.3 : 0.1 };
        pos[k * 3] = x - 0.75 * S + (Math.random() - 0.5) * 0.12; pos[k * 3 + 1] = 0.08;
      }
      vivas.forEach((c, k) => {
        if (c.vida <= 0) { dato[k * 2 + 1] = 0; return; }
        c.vida -= dt; c.v *= Math.exp(-2.5 * dt); c.s += c.v * dt;
        pos[k * 3] += c.vx * dt; pos[k * 3 + 1] += c.vy * dt; pos[k * 3 + 2] = s - c.s;
        const f = Math.max(0, c.vida / c.total); dato[k * 2] = 0.25 + (1 - f) * 1.5; dato[k * 2 + 1] = c.denso * f * Math.min(1, (1 - f) * 8);
      });
      humo.geometry.attributes.position.needsUpdate = humo.geometry.attributes.dato.needsUpdate = true;
    },
  };
}
