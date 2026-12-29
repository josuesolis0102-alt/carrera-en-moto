import assert from 'node:assert/strict';
import { test } from 'node:test';
import { frente, HUESOS } from './muneco.js';
import { abierta, avanzar, BORDE, caer, COMBINACIONES, CARRILES, carrilX, choca, CONTRA, crearTrafico, FICHA, leerEstado, leerJugador, leerPiloto, META, MODELOS, MOTOS, nuevaPolicia, nuevoPiloto, pasarRadar, pasoCaida, pasoPolicia, V_TRAFICO } from './reglas.js';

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
  anda({ freno: true }, 3); assert.ok(p.v < 0 && p.v >= -1.4, 'retrocede con los pies');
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
  const p = { ...nuevoPiloto(), v: 40, vs: 40 }, trafico = crearTrafico(semilla), pol = { ...nuevaPolicia(), nivel: nivel - 1 };
  let t = 0, fin = null;
  pasarRadar(pol, { ...p, s: 2000 }, 1999);
  pol.unidades.forEach((u) => (u.s -= 2000));
  assert.equal(pol.unidades.length, nivel);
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
      if (perseguir(MOTOS[0], semilla, nivel, 70) === 'escapaste') escapa++;
    }
    assert.ok(escapa >= 7, `nivel ${nivel}: solo escapa ${escapa} de 12`);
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
