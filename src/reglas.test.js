import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frente, HUESOS } from './muneco.js';
import { abierta, avanzar, BORDE, caer, COMBINACIONES, CARRILES, carrilX, choca, CONTRA, crearTrafico, FICHA, leerEstado, leerJugador, leerPiloto, mediaVuelta, META, MODELOS, MOTOS, nuevaPolicia, nuevoPiloto, pasarRadar, pasoCaida, pasoPolicia, V_TRAFICO } from './reglas.js';

test('misma semilla, mismo tráfico, aunque los jugadores vayan a distinto ritmo', () => {
  const a = crearTrafico(7), b = crearTrafico(7), vistosA = new Map(), vistosB = new Map();
  const anota = (mapa) => ({ fila, carril, sentido, modelo, color, s0 }) => mapa.set([sentido, fila, carril].join(), [modelo, color, s0]);
  for (let t = 0; t < 60; t += 0.1) {
    a.paso({ s: t * 60, x: 0 }, t).forEach(anota(vistosA));
    b.paso({ s: t * 40, x: 0 }, t).forEach(anota(vistosB));
  }
  assert.ok(vistosB.size > 20);
  let iguales = 0;
  for (const [k, c] of vistosB) if (vistosA.has(k)) { assert.deepEqual(vistosA.get(k), c); iguales++; }
  assert.ok(iguales > 20);
});

test('siempre queda un carril libre, también en la calzada de vuelta', () => {
  const filas = {}, trafico = crearTrafico(3);
  for (let s = 0; s < 20000; s += 500) for (const c of trafico.paso({ s, x: 0 }, 0)) (filas[c.sentido + '/' + c.fila] ??= new Set()).add(c.carril);
  assert.ok(Object.keys(filas).length > 200);
  for (const f of Object.values(filas)) assert.ok(f.size < CARRILES);
});

// Piloto automático: busca el carril libre y frena si no alcanza. lento = no pasa de esa velocidad
function manejar(p, carros, lento = 60) {
  const delante = carros.filter((c) => c.sentido > 0 && c.s > p.s - 8), fila = Math.min(...delante.map((c) => c.fila)), usados = delante.filter((c) => c.fila === fila);
  const x = Array.from({ length: CARRILES }, (_, n) => n).filter((n) => !usados.some((c) => Math.abs(c.x - carrilX(n)) < 2)).map(carrilX).sort((m, n) => Math.abs(m - p.x) - Math.abs(n - p.x))[0] ?? p.x;
  const falta = Math.min(...usados.map((c) => c.s)) - p.s, freno = (Math.abs(x - p.x) > 1 && falta < 12 + Math.max(0, p.v - V_TRAFICO) * 2.4) || p.v > lento;
  return { dir: Math.max(-1, Math.min(1, (x - p.x) * 0.7 - p.vx * 0.75)), gas: freno ? 0 : 1, freno };
}

test('todas las motos pueden terminar la carrera sin chocar', () => {
  for (const moto of MOTOS) for (let semilla = 1; semilla <= 15; semilla++) {
    const p = nuevoPiloto(), trafico = crearTrafico(semilla);
    let t = 0;
    for (; p.s < META; t += 1 / 60) {
      assert.ok(t < 260);
      const carros = trafico.paso(p, t, 1 / 60);
      avanzar(p, moto, manejar(p, carros), 1 / 60);
      assert.ok(!choca(p, carros), `${moto.nombre}, semilla ${semilla}, ${Math.round(p.s)} m`);
    }
  }
});

test('la moto no avanza sola, frena hasta parar y sin gas pierde velocidad', () => {
  const p = nuevoPiloto(), anda = (m, seg) => { for (let i = 0; i < seg * 60; i++) avanzar(p, MOTOS[0], m, 1 / 60); };
  anda({}, 5); assert.equal(p.s, 0);
  anda({ gas: 1 }, 5); const v = p.v; assert.ok(v > 25);
  anda({}, 2); assert.ok(p.v < v && p.v > v - 10);
  while (p.v > 0) anda({ freno: true }, 1 / 60);
  assert.equal(p.v, 0);
  anda({ freno: true }, 3); assert.ok(p.v < 0 && p.v >= -3, 'retrocede');
});

test('a menos de 100 km/h casi no se acuesta y al soltar queda recta', () => {
  const p = { ...nuevoPiloto(), v: 25 }; let maxima = 0;
  for (let i = 0; i < 60; i++) { avanzar(p, MOTOS[0], { dir: 1, gas: 0.3 }, 1 / 60); maxima = Math.max(maxima, p.incl); }
  assert.ok(p.x > 0.8 && maxima < 0.28, `x ${p.x}, inclinación ${maxima}`);
  for (let i = 0; i < 150; i++) avanzar(p, MOTOS[0], { gas: 0.3 }, 1 / 60);
  assert.ok(Math.abs(p.rumbo) < 0.02 && Math.abs(p.incl) < 0.12);
});

test('despacio se puede dar la vuelta y volver; a la otra calzada solo se pasa por un retorno', () => {
  const p = { ...nuevoPiloto(), s: 50, x: -8, v: 5 };
  for (let i = 0; i < 900 && Math.cos(p.rumbo) > -0.99; i++) avanzar(p, MOTOS[0], { dir: 1, gas: p.v < 5 ? 0.4 : 0 }, 1 / 60);
  assert.ok(Math.cos(p.rumbo) < -0.98 && p.vs < -3, 'quedó mirando hacia atrás');
  assert.ok(!abierta(50));
  const cruza = (s) => { const q = { ...nuevoPiloto(), s, x: -9, v: 5, rumbo: -1.5 }; for (let i = 0; i < 180; i++) avanzar(q, MOTOS[0], { dir: 0, gas: q.v < 5 ? 0.4 : 0 }, 1 / 60); return q.x; };
  let n = 0; while (!abierta(n * FICHA + 120)) n++;
  assert.ok(cruza(n * FICHA + 118) < CONTRA + BORDE, 'pasa por la abertura');
  assert.ok(cruza(n * FICHA + 20) >= -BORDE, 'la barrera no deja pasar');
});

test('si te detienes, los carros frenan o te rodean, pero no te chocan', () => {
  for (let semilla = 1; semilla <= 12; semilla++) for (const x of [0, CONTRA]) {
    const p = { ...nuevoPiloto(), x }, trafico = crearTrafico(semilla); let pasaron = 0;
    for (let t = 0; t < 60; t += 1 / 60) {
      const antes = new Map(trafico.carros.map((c) => [c, c.s])), carros = trafico.paso(p, t, 1 / 60);
      for (const c of carros) if (antes.has(c) && (antes.get(c) - p.s) * (c.s - p.s) < 0) pasaron++;
      assert.ok(!choca(p, carros), `semilla ${semilla}, x ${x}, ${t.toFixed(1)} s`);
    }
    assert.ok(pasaron > 15, 'la vía queda tapada: ' + pasaron);
  }
});

function perseguir(moto, semilla, nivel, lento) {
  const p = { ...nuevoPiloto(), v: 40, vs: 40 }, trafico = crearTrafico(semilla), pol = { ...nuevaPolicia(), escapes: nivel - 1 };
  let t = 0, fin = null;
  pasarRadar(pol, { ...p, s: 2000 }, 1999);
  pol.unidades.forEach((u) => (u.s -= 2000));
  assert.equal(pol.nivel, nivel);
  for (; !fin && t < 150; t += 1 / 60) {
    const carros = trafico.paso(p, t, 1 / 60);
    avanzar(p, moto, manejar(p, carros, lento), 1 / 60);
    fin = pasoPolicia(pol, p, carros, moto.vmax, 1 / 60);
    for (const u of pol.unidades) {
      assert.ok(Number.isFinite(u.s + u.x + u.v) && u.x < BORDE + 0.5 && u.x > CONTRA - BORDE - 0.5);
      for (const c of carros) assert.ok(Math.abs(c.x - u.x) > MODELOS[c.modelo].ancho / 2 || Math.abs(c.s - u.s) > MODELOS[c.modelo].largo / 2, 'patrulla dentro de un carro');
    }
  }
  return fin;
}

test('la policía atrapa a quien va lento y se puede escapar yendo rápido', () => {
  for (let nivel = 1; nivel <= 3; nivel++) {
    let escapa = 0;
    for (let semilla = 1; semilla <= 12; semilla++) {
      assert.equal(perseguir(MOTOS[0], semilla, nivel, 27), 'atrapado');
      if (perseguir(MOTOS[0], semilla, nivel, 90) === 'escapaste') escapa++;
    }
    assert.ok(escapa >= [9, 6, 2][nivel - 1], `nivel ${nivel}: solo escapa ${escapa} de 12`);
  }
});

test('el radar solo multa por encima del límite y una vez cada dos kilómetros', () => {
  const pol = nuevaPolicia();
  assert.equal(pasarRadar(pol, { s: 1900, v: 60 }, 1890), null);
  assert.equal(pasarRadar(pol, { s: 2001, v: 30 }, 1999).rapido, false);
  assert.equal(pol.unidades.length, 0);
  assert.equal(pasarRadar(pol, { s: 4001, v: 60, x: 0 }, 3999).rapido, true);
  assert.equal(pol.unidades.length, 1);
  assert.equal(pasarRadar(pol, { s: 4003, v: 60, x: 0 }, 4001), null);
});

test('si das la vuelta, la policía también regresa y te alcanza', () => {
  const p = { ...nuevoPiloto(), s: 4200, x: 0, v: 15, vs: -15, rumbo: Math.PI }, pol = { ...nuevaPolicia(), nivel: 1, resta: 25, unidades: [{ tipo: 'moto', s: 4150, x: 2, v: 30, vx: 0, lado: 1 }] };
  let fin = null;
  for (let i = 0; i < 60 * 25 && !fin; i++) { avanzar(p, MOTOS[0], { gas: p.v < 15 ? 0.4 : 0 }, 1 / 60); fin = pasoPolicia(pol, p, [], MOTOS[0].vmax, 1 / 60); }
  assert.equal(fin, 'atrapado'); assert.ok(pol.unidades[0].v < -5);
});

test('en una caída, moto y piloto se detienen, dentro de la vía y sin quedar metidos en un carro', () => {
  for (let semilla = 1; semilla <= 200; semilla++) {
    const vuelta = semilla % 4 === 0, p = { ...nuevoPiloto(), v: 26 + (semilla % 50), rumbo: vuelta ? Math.PI : 0 }, trafico = crearTrafico(semilla);
    p.vs = vuelta ? -p.v : p.v;
    let t = 0;
    while (!choca(p, trafico.paso(p, t, 1 / 90))) { p.s += p.vs / 90; p.x = (vuelta ? CONTRA : 0) + carrilX(semilla % CARRILES); t += 1 / 90; assert.ok(t < 400); }
    const c = caer(p, semilla % 2 ? 1 : -1);
    for (let i = 0; i < 900; i++) {
      const f = Math.max(0, 1 - c.edad / 2);
      t += f / 90;
      pasoCaida(c, trafico.paso({ ...c.piloto, v: 0, vs: 0 }, t, 1 / 90, { ritmo: f }), 1 / 90);
      assert.ok(c.piloto.y < 7, `semilla ${semilla}: salió volando a ${c.piloto.y}`);
    }
    for (const b of [c.moto, c.piloto]) {
      assert.ok(c.muneco.puntos.every((p) => Number.isFinite(p.x + p.y + p.s)));
      assert.ok(Object.values(b).every((n) => typeof n === 'boolean' || Number.isFinite(n)));
      assert.ok(Math.abs(b.v) < 0.01 && b.x <= BORDE && b.x >= CONTRA - BORDE && b.piso, `semilla ${semilla}: ${JSON.stringify(b)}`);
      for (const k of trafico.carros) {
        const m = MODELOS[k.modelo];
        assert.ok(Math.abs(k.x - b.x) > m.ancho / 2 || Math.abs(k.s - b.s) > m.largo / 2, `semilla ${semilla}: dentro de un carro`);
      }
    }
  }
});

test('los datos raros de otros jugadores se descartan o se corrigen', () => {
  assert.equal(leerEstado({ s: 'x', x: 0, v: 1 }), null);
  assert.equal(leerEstado(null), null);
  assert.equal(leerEstado({ s: 1e9, x: 99, v: 1 }).x, BORDE);
  assert.equal(leerPiloto({ casco: 99, piel: 'x', numero: 46 }).numero, 46);
  assert.deepEqual(leerPiloto({ casco: 99, piel: 'x' }), leerPiloto(null));
  for (const [nombre, d] of COMBINACIONES) for (const [k, v] of Object.entries(d)) assert.equal(leerPiloto(d)[k], v, `${nombre}: ${k}`);
  assert.deepEqual(leerJugador({ nombre: ' ', moto: 99 }), { nombre: 'Piloto', moto: 0, escape: 0, piloto: leerPiloto(null), corriendo: false });
});

test('al caer, los huesos no se estiran, nada se hunde en el piso y las rodillas no se doblan al revés', () => {
  const largo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.s - b.s);
  for (let v = 8; v < 78; v += 5) for (const lado of [-1, 1]) for (const rumbo of [0, 0.4, Math.PI]) {
    const c = caer({ ...nuevoPiloto(), s: 700, v, vs: v * Math.cos(rumbo), vx: v * Math.sin(rumbo), rumbo, x: rumbo > 1 ? CONTRA : 0 }, lado);
    for (let i = 0; i < 90 * 10; i++) {
      pasoCaida(c, [], 1 / 90);
      const q = c.muneco.puntos;
      for (const l of [0, 1]) for (const [a, b, d] of [[1, 3, HUESOS.brazo], [3, 5, HUESOS.ante], [7, 9, HUESOS.muslo], [9, 11, HUESOS.canilla]]) assert.ok(Math.abs(largo(q[a + l], q[b + l]) - d) < 0.09, `v=${v} hueso ${a}: ${largo(q[a + l], q[b + l])}`);
      assert.ok(q.every((p) => p.y > 0.03));
    }
    const q = c.muneco.puntos, f = frente(q);
    for (const l of [7, 8]) assert.ok((q[l + 2].x - (q[l].x + q[l + 4].x) / 2) * f[0] + (q[l + 2].y - (q[l].y + q[l + 4].y) / 2) * f[1] + (q[l + 2].s - (q[l].s + q[l + 4].s) / 2) * f[2] > -0.08, `v=${v} rodilla`);
    assert.ok(c.piloto.y < 0.45 && Math.abs(c.piloto.v) < 0.01, `v=${v} y=${c.piloto.y} v=${c.piloto.v}`);
  }
});

test('sin girar va derecha y parada aunque la autopista tenga curvas', () => {
  for (const moto of MOTOS) {
    const p = nuevoPiloto();
    for (let i = 0; i < 90 * 60; i++) { avanzar(p, moto, { gas: 1 }, 1 / 90); assert.ok(p.x === 0 && p.incl === 0); }
    assert.ok(p.s > 2500);
  }
});

test('la moto entra y sale de la curva de a poco, sin saltos ni oscilar', () => {
  for (const moto of MOTOS) for (const v of [8, 20, 35, 60]) {
    const p = { ...nuevoPiloto(), v }; let antes = 0, cruces = 0, signo = 1;
    for (let i = 0; i < 90 * 4; i++) {
      avanzar(p, moto, { dir: i < 60 ? 1 : 0, gas: 0.3 }, 1 / 90);
      assert.ok(Math.abs(p.incl - antes) * 90 < 3, `v ${v}: se acuesta a ${(p.incl - antes) * 90} rad/s`); antes = p.incl;
      if (Math.abs(p.incl) > 0.02 && Math.sign(p.incl) !== signo) { signo = -signo; cruces++; }
    }
    assert.ok(cruces <= 1 && Math.abs(p.incl) < 0.02 && Math.abs(p.rumbo) < 0.03, `v ${v}: cruces ${cruces}, incl ${p.incl}, rumbo ${p.rumbo}`);
  }
});

test('contra la barrera: de refilón rebota y sigue, con fuerza bota, y nunca la atraviesa', () => {
  const pega = (v, rumbo, x = BORDE - 0.5) => { const p = { ...nuevoPiloto(), s: 1330, x, v, rumbo }; let cae = false; for (let i = 0; i < 90 && !cae; i++) { avanzar(p, MOTOS[0], { dir: 0.0 }, 1 / 90); if (p.golpe) cae = choca(p, []); assert.ok(Math.abs(p.x) <= BORDE); } return { cae, p }; };
  const suave = pega(30, 0.06); assert.ok(!suave.cae && suave.p.v > 22 && suave.p.v < 30 && suave.p.x < BORDE);
  assert.ok(pega(40, 0.19, BORDE - 0.1).cae); assert.ok(pega(40, -0.19, -BORDE + 0.1).cae);
  const lento = pega(4, 1.4); assert.ok(!lento.cae && lento.p.v < 1.5);
});

test('un toque corto casi no acuesta la moto; mantener el giro, sí, y nunca demasiado', () => {
  for (const moto of MOTOS) for (const v of [15, 28, 45, 65]) {
    const prueba = (n) => { const p = { ...nuevoPiloto(), v }; let max = 0; for (let i = 0; i < 90 * 3; i++) { avanzar(p, moto, { dir: i < n ? 1 : 0, gas: 0.3 }, 1 / 90); max = Math.max(max, Math.abs(p.incl)); } return [max, p.x]; };
    const [toque, x] = prueba(27), [largo] = prueba(150);
    assert.ok(toque < 0.24 && x > 0.15, `v ${v}: toque ${toque}, x ${x}`); assert.ok(largo < 0.62, `v ${v}: ${largo}`);
  }
});

test('la media vuelta termina mirando al otro lado, desde cualquier carril y velocidad', () => {
  for (const moto of MOTOS) for (const centro of [0, CONTRA]) for (let n = 0; n < CARRILES; n++) for (const v of [0, 20, 60]) {
    const ida = centro ? Math.PI : 0, p = { ...nuevoPiloto(), s: 60, x: centro + carrilX(n), v, rumbo: ida }; let m, t = 0;
    while ((m = mediaVuelta(p, ida + Math.PI)) && t < 15) { avanzar(p, moto, m, 1 / 90); assert.ok(!choca(p, []), 'se cae'); t += 1 / 90; }
    assert.ok(t < 14, `${moto.nombre} carril ${n} v ${v}`); assert.ok(Math.abs(p.x - centro) <= BORDE + 1e-6);
  }
});

test('mientras más tiempo te siguen, más nivel, más patrullas y más rápidas; si te pierden, termina', () => {
  const p = { ...nuevoPiloto(), s: 2001, v: 50, vs: 50 }, pol = nuevaPolicia(), tope = [];
  pasarRadar(pol, p, 1999); assert.equal(pol.nivel, 1);
  for (let i = 0; i < 60 * 130; i++) { p.s = pol.unidades[0].s + 40; p.vs = p.v = 90; assert.equal(pasoPolicia(pol, p, [], 78, 1 / 60), null); tope[pol.nivel] = pol.unidades[0].v; }
  assert.equal(pol.nivel, 5); assert.equal(pol.unidades.length, 3); assert.ok(tope[1] > 50 && tope[5] > tope[3] && tope[3] > tope[1] && tope[5] < 78 * 0.95);
  let fin = null, t = 0; while (!fin && t < 30) { p.s = pol.unidades[0].s + 200; fin = pasoPolicia(pol, p, [], 78, 1 / 60); t += 1 / 60; }
  assert.equal(fin, 'escapaste'); assert.ok(t > 8); assert.equal(pol.unidades.length, 0);
});

test('el juego activa el modo sin internet', () => {
  assert.match(readFileSync(new URL('./juego.js', import.meta.url), 'utf8'), /serviceWorker\?\.register\('sw\.js'\)/);
});

test('cada moto tiene su motor: suena, no se satura y la grabación se repite sin golpe', async () => {
  globalThis.document ??= { addEventListener() {} };
  const { capasDe, grabar } = await import('./sonido.js'), { VOCES } = await import('./voces.js');
  for (const { nombre, voz } of MOTOS) for (const [rpm, huella] of capasDe(VOCES[voz])) {
    const d = grabar(VOCES[voz], huella, rpm, 22050), salto = Math.max(...d.map((x, i) => Math.abs(x - d.at(i - 1))));
    assert.ok(huella.length === 27 && d.every((x) => Math.abs(x) < 1.6), `${nombre} ${rpm}`);
    assert.ok(Math.abs(d[0] - d.at(-1)) <= salto && d.some((x) => Math.abs(x) > 0.3), `${nombre} ${rpm}`);
  }
});
