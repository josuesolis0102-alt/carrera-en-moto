# Piloto por partes: blender --background --factory-startup --python blender/piloto.py -- brazos|piernas|torso|ropa|calle|duras|casco
import sys, os, math; sys.path.insert(0, os.path.dirname(__file__))
from comun import *
limpiar(); A = Archivo(); PARTE = sys.argv[-1]
suave = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))

# ---------- Mangas y piernas: cuelgan desde la articulación (y = 0) ----------
def pesos(codo, hombro):  # [torso, parte de arriba, parte de abajo]
    def w(p):
        t = suave(-hombro * 0.35, hombro, p.y); b = 1 - suave(codo - 0.045, codo + 0.045, p.y)
        return (t * 0.85, 1 - t * 0.85 - b, b)
    return w
def uv_largo(y0, alto):
    def uv(ps):
        u = [math.atan2(-p.z, p.x) / (2 * math.pi) % 1 for p in ps]
        if max(u) - min(u) > .5: u = [x - 1 if x > .5 else x for x in u]
        return [(a, (p.y - y0) / alto) for a, p in zip(u, ps)]
    return uv
UV_BRAZO, UV_PIERNA = uv_largo(-.60, .70), uv_largo(-.92, 1.02)
def doblez(o, y):  # la prenda termina con un borde doblado hacia adentro
    aplicar(o, 'SOLIDIFY', thickness=0.004, offset=-1, use_rim=True)
    return o
BRAZO, PIERNA = pesos(-0.29, 0.06), pesos(-0.44, 0.09)
brazo = [[-0.60, .026, .021, 0, 2.2], [-0.565, .027, .021, 0, 2.2], [-0.50, .031, .027, 0, 2.1], [-0.40, .042, .041, -.002, 2], [-0.34, .043, .042, 0, 2], [-0.29, .037, .04, .003, 2], [-0.22, .043, .046, 0, 2], [-0.13, .050, .056, -.004, 2], [-0.05, .058, .061, 0, 2], [0, .057, .058, 0, 2], [.035, .042, .043, 0, 2], [.055, .012, .012, 0, 2]]
pierna = [[-0.90, .036, .036, .004, 2], [-0.84, .034, .037, .006, 2], [-0.74, .041, .046, .014, 2], [-0.60, .054, .061, .018, 2], [-0.52, .052, .055, .006, 2], [-0.44, .053, .056, -.002, 2.1], [-0.36, .058, .062, 0, 2], [-0.2, .076, .081, -.002, 2], [-0.05, .088, .092, 0, 2], [.02, .088, .092, 0, 2], [.07, .07, .075, 0, 2]]
if PARTE == 'brazos': A.guardar('brazoPiel', funda('b', brazo, 60, 22), 0.03, pesos=BRAZO)
if PARTE == 'piernas': A.guardar('piernaPiel', funda('p', pierna, 70, 24), 0.03, pesos=PIERNA)
def prenda(nombre, base, holgura, corte, encoge, rigidez, caras, pes, fijo, extra=None, presion=0):
    """La prenda nace más larga que el cuerpo; al acortarse salen las arrugas."""
    p = [[y] + [r + holgura(y) for r in (a, b)] + [c, q] for y, a, b, c, q in base if y >= corte]
    if p[0][0] > corte + 1e-6: a, b, c, q = [float(x[0]) for x in curva(base, np.array([corte]))]; p.insert(0, [corte, a + holgura(corte), b + holgura(corte), c, q])
    top = p[-1][0]; largo = [[top + (f[0]-top) / (1-encoge)] + f[1:] for f in p]
    dentro = funda('dentro', [[y, a + .0015, b + .0015, c, q] for y, a, b, c, q in base], 60, 32)
    o = funda(nombre, largo, 150, 72, extra); o = arrugar(o, dentro, fijo, encoge, rigidez, presion=presion)
    aplicar(o, 'SMOOTH', factor=0.5, iterations=2); doblez(o, corte); reducir(o, caras); A.guardar(nombre, o, 0.03, uv=UV_BRAZO if pes is BRAZO else UV_PIERNA, pesos=pes)
orillas = lambda a, b: (lambda t: 1 if t < a or t > b else 0)
if PARTE == 'brazos': prenda('mangaCuero', brazo, lambda y: .0085 + .005 * math.exp(-((y + .3) / .06) ** 2), -0.535, .07, 1.6, 5200, BRAZO, orillas(.03, .86), presion=1.2)
if PARTE == 'brazos': prenda('mangaBuzo', brazo, lambda y: .017 - .010 * suave(-.47, -.54, y), -0.555, .13, .12, 5600, BRAZO, orillas(.05, .86), presion=.9)
if PARTE == 'brazos': prenda('mangaCorta', brazo, lambda y: .011 + .017 * suave(-.02, -.20, y), -0.232, .06, .08, 2600, BRAZO, orillas(.0, .6), presion=.5)
if PARTE == 'piernas': prenda('piernaCuero', pierna, lambda y: .0085 + .004 * math.exp(-((y + .45) / .07) ** 2), -0.70, .06, 1.8, 6000, PIERNA, orillas(.03, .88), presion=1.4)
if PARTE == 'piernas': prenda('piernaJean', pierna, lambda y: .012 + .014 * suave(-.5, -.86, y), -0.895, .10, .5, 6800, PIERNA, orillas(.012, .88), presion=1.0)
if PARTE == 'piernas': prenda('piernaBermuda', pierna, lambda y: .010 + .026 * suave(-.06, -.33, y), -0.362, .05, .12, 4000, PIERNA, orillas(.0, .70), presion=.6)
if PARTE == 'piernas': prenda('piernaSuelta', pierna, lambda y: .010 + .016 * suave(-.06, -.3, y) + .010 * suave(-.5, -.75, y) - .026 * suave(-.83, -.875, y), -0.885, .11, .22, 6800, PIERNA, orillas(.03, .88), presion=.9)

# ---------- Torso ----------
torso = [[-0.10, .150, .108, 0, 2.3], [-0.03, .153, .106, 0, 2.3], [.05, .139, .099, 0, 2.3], [.12, .140, .101, 0, 2.35], [.2, .158, .113, -.002, 2.4], [.28, .179, .123, -.003, 2.4], [.35, .189, .119, 0, 2.3], [.40, .181, .104, .003, 2.2], [.44, .148, .085, .006, 2.1], [.468, .100, .066, .006, 2], [.49, .064, .056, .004, 2], [.512, .056, .052, .002, 2]]
def musculo(y, g):
    f, l = math.sin(g), abs(math.cos(g)); k = 1.0
    if f > 0: k += .045 * math.exp(-((y - .30) / .06) ** 2) * math.exp(-((l - .5) / .3) ** 2) - .018 * math.exp(-(l / .12) ** 2) * suave(.1, .25, y)
    else: k += .035 * math.exp(-((y - .33) / .08) ** 2) * math.exp(-((l - .55) / .3) ** 2) - .035 * math.exp(-(l / .13) ** 2) * suave(-.05, .1, y) * (1 - suave(.38, .46, y))
    return k
def uv_torso(ps):  # vuelta completa en u; se cuida el corte del costado
    u = [math.atan2(-p.z, p.x) / (2 * math.pi) % 1 for p in ps]
    if max(u) - min(u) > .5: u = [x - 1 if x > .5 else x for x in u]
    return [(a, (p.y + .06) / .555) for a, p in zip(u, ps)]
for nombre, h, encoge, rig, corte, caras in {'torso': [('torsoCuero', .010, .035, 2.2, -.075, 7000)], 'ropa': [('torsoBuzo', .020, .085, .2, -.062, 7600), ('torsoCamiseta', .015, .05, .1, -.10, 6400)]}.get(PARTE, []):
    suelto = PARTE == 'ropa'; recto = lambda y, r, m: max(r, m) if suelto and y < .30 else r
    p = [[y, recto(y, a, .160) + h * (1 - suave(.42, .5, y) * .7), recto(y, b, .110) + h * (1 - suave(.42, .5, y) * .7), c, q] for y, a, b, c, q in torso if y >= corte]
    if suelto and p[0][0] > corte + 1e-6: p.insert(0, [corte] + p[0][1:])
    if nombre == 'torsoCamiseta': p = [f for f in p if f[0] < .48] + [[.482, .080, .066, .004, 2]]  # cuello abierto
    top = p[-1][0]; largo = [[top + (f[0]-top)/(1-encoge)] + f[1:] for f in p]
    dentro = funda('dentro', [[y, a + .002, b + .002, c, q] for y, a, b, c, q in torso], 60, 48, musculo)
    o = arrugar(funda(nombre, largo, 120, 128, musculo), dentro, orillas(.05, .74), encoge, rig, presion=.8)
    aplicar(o, 'SMOOTH', factor=0.5, iterations=2); doblez(o, corte)
    if suelto:  # el borde se abre para caer por fuera de las piernas y sube un poco adelante
        for v in o.data.vertices:
            k = suave(.09, corte, v.co.y); v.co.x *= 1 + .15 * k; v.co.z *= 1 + .13 * k; v.co.y += .022 * k * max(0, -v.co.z / .13)
    reducir(o, caras); A.guardar(nombre, o, 0.045, uv=uv_torso)
if PARTE == 'duras':
    pelvis = [[-0.205, .05, .05, .01, 2.2], [-0.185, .098, .086, .012, 2.3], [-0.14, .146, .108, .016, 2.4], [-0.08, .168, .116, .014, 2.4], [-0.02, .162, .113, .004, 2.35], [.02, .156, .110, 0, 2.3]]
    A.guardar('pelvis', funda('pelvis', pelvis, 26, 48, lambda y, g: 1 + (.06 * math.exp(-((y+.11)/.05)**2) * math.exp(-((abs(math.cos(g))-.5)/.3)**2) if math.sin(g) < 0 else 0), (True, False)), 0.04)
    o = unir('hb', [capsulas('a', [(-.026, -.022, -.121), (.026, -.022, -.121)], [.0055]*2), capsulas('b', [(-.026, .001, -.121), (.026, .001, -.121)], [.0055]*2), capsulas('d', [(-.026, -.022, -.121), (-.026, .001, -.121)], [.0055]*2), capsulas('e', [(.026, -.022, -.121), (.026, .001, -.121)], [.0055]*2)], .002, 2, 600); A.guardar('hebillaCinto', o, .01)
    A.guardar('cinturon', funda('cinturon', [[-.03, .160, .114, .002, 2.35], [-.026, .166, .120, .002, 2.35], [.004, .166, .120, .001, 2.35], [.008, .160, .114, .001, 2.35]], 8, 48), 0.02, filo=50)
    A.guardar('cuello', funda('cuello', [[.462, .064, .060, .006, 2], [.470, .074, .068, .005, 2], [.495, .068, .063, .003, 2], [.514, .064, .060, .001, 2], [.519, .058, .054, .001, 2]], 18, 36), 0.03)
    o = unir('joroba', [capsulas('j', [(0, .175, .112), (0, .27, .128), (0, .37, .136), (0, .452, .102)], [.012, .030, .044, .034]), bulto('j2', (0, .385, .104), (.082, .068, .034))] + [capsulas(f'l{s}', [(s*.012, .185, .117), (s*.040, .29, .128), (s*.066, .40, .118), (s*.058, .455, .092)], [.007, .012, .015, .012]) for s in (-1, 1)], .0045, 6, 2200)
    A.guardar('joroba', o, 0.04)
    aro = lambda y, a, b, sube: [(math.sin(t)*a, y - sube*math.cos(t), .004 - math.cos(t)*b) for t in np.linspace(0, 2*math.pi, 33)]
    A.guardar('soporte', unir('soporte', [capsulas('s1', aro(.490, .079, .074, .012), [.0155]*33, 12), capsulas('s2', aro(.510, .073, .068, .014), [.0125]*33, 12)], .004, 3, 2600), .02)
    A.guardar('soporteCintas', unir('sc', [capsulas(f'c{s}', [(s*.030, .476, -.081), (s*.056, .487, -.066), (s*.078, .497, -.036)], [.0070]*3, 10) for s in (-1, 1)], .0022, 2, 700), .01)
    o = unir('capucha', [capsulas('c', [(-.105, .465, .0), (-.10, .455, .075), (0, .435, .135), (.10, .455, .075), (.105, .465, .0)], [.030, .042, .05, .042, .030]), bulto('c2', (0, .385, .12), (.10, .085, .035))], .006, 6, 2200)
    A.guardar('capucha', o, 0.05)

    # ---------- Guante cerrado sobre el puño (mano derecha; la izquierda es su espejo) ----------
    piezas = [bulto('palma', (0, .012, .012), (.043, .026, .042)), capsulas('dorso', [(-.026, .024, .004), (.03, .024, .004)], [.019, .017]), capsulas('muneca', [(0, .006, .03), (0, -.002, .062)], [.031, .029])]
    for i in range(4):
        x = -.031 + i * .0205; l = [.95, 1.04, 1, .86][i]
        piezas.append(capsulas(f'dedo{i}', [(x, .026, .004), (x, .025, -.033*l), (x, -.006, -.046*l), (x, -.028, -.022*l)], [.0118, .0112, .0106, .0092]))
    piezas.append(capsulas('pulgar', [(-.03, .010, .022), (-.047, -.006, .0), (-.038, -.027, -.018), (-.014, -.032, -.022)], [.0155, .0135, .0118, .0098]))
    A.guardar('guante', unir('guante', piezas, .0024, 5, 3000), 0.025)
    o = unir('nudillos', [capsulas('n', [(-.032, .038, -.012), (0, .043, -.014), (.032, .037, -.012)], [.009, .011, .009])], .0024, 3, 420); A.guardar('nudillos', o, 0.02)

    # Mano suelta, colgando de la muñeca (y = 0), con los dedos hacia abajo y la palma hacia el cuerpo (-x es afuera)
    def dedo(n, z, l, r, abre): return capsulas(n, [(-.004, -.078, z), (-.006, -.078 - l*.42, z + abre*.4), (.006, -.078 - l*.78, z + abre*.8), (.022, -.078 - l, z + abre)], [r*1.12, r*1.06, r, r*.84], 12)
    piezas = [capsulas('p1', [(0, .004, 0), (0, -.030, -.002), (-.002, -.070, -.004)], [.030, .034, .030]), bulto('p2', (-.002, -.050, -.002), (.021, .044, .043))]
    piezas += [dedo('d1', -.031, .078, .0112, -.008), dedo('d2', -.0105, .088, .0116, -.002), dedo('d3', .010, .082, .0112, .003), dedo('d4', .029, .064, .0100, .009), capsulas('d5', [(.004, -.026, -.032), (.012, -.058, -.054), (.018, -.088, -.058)], [.0165, .0135, .0105], 12)]
    A.guardar('manoSuelta', unir('manoSuelta', piezas, .0022, 4, 4200), .02)
    A.guardar('nudillosSueltos', unir('ns', [capsulas('n', [(-.020, -.074, -.030), (-.025, -.076, -.008), (-.024, -.074, .014), (-.018, -.066, .030)], [.0085, .0105, .010, .0075]), *[capsulas(f'f{i}', [(-.0165, -.092 - .004*(i == 1), z), (-.0185, -.108 - .004*(i == 1), z)], [.0062, .0052], 10) for i, z in enumerate((-.032, -.011, .010))]], .0018, 2, 1400), .015)
    # Puño del guante: abraza la muñeca por encima de la manga (mismo eje que el antebrazo, y = 0 en la muñeca)
    o = funda('puno', [[-.012, .034, .031, 0, 2.2], [.002, .037, .033, 0, 2.2], [.020, .038, .035, 0, 2.2], [.045, .044, .041, 0, 2.2], [.078, .050, .047, .001, 2.2], [.084, .050, .047, .001, 2.2]], 40, 40, lambda y, g: 1 + .022 * abs(math.sin(y * 230)) * suave(.03, .045, y))
    aplicar(o, 'SOLIDIFY', thickness=.004, offset=-1); A.guardar('puno', reducir(o, 2200), .02)
    o = funda('correa', [[.006, .037, .034, 0, 2.2], [.009, .041, .038, 0, 2.2], [.022, .042, .039, 0, 2.2], [.025, .039, .036, 0, 2.2]], 8, 40); A.guardar('correa', o, .01, filo=40)

    # ---------- Protecciones de cuero: hombrera, codera y rodillera ----------
    def placa(nombre, c, r, estrias, caras):
        o = bulto(nombre, (0, 0, 0), (1, 1, 1), 40)
        for v in o.data.vertices:
            p = v.co.copy(); k = 1 + .035 * (abs(math.sin(p.y * estrias)) if estrias and abs(p.y) < .75 else 0); q = 2.6
            n = (abs(p.x)**q + abs(p.y)**q + abs(p.z)**q) ** (1/q); v.co = Vector((p.x/n*r[0]*k + c[0], p.y/n*r[1] + c[1], p.z/n*r[2]*k + c[2]))
        reducir(o, caras); A.guardar(nombre, o, 0.02)
    def escudo(nombre, alto, ancho, radio, eje, centro, punta, nervio, grueso=.0065, caras=1500, y0=0, giro=0):
        """Placa curva que rodea el brazo o la pierna. centro: ángulo donde queda (g como en funda); punta: qué tanto se afina abajo."""
        N, M = 34, 34; vs = []
        for j in range(M):
            t = j/(M-1)*2 - 1
            for i in range(N):
                s = i/(N-1)*2 - 1; q = (abs(s)**3.2 + abs(t)**3.2) ** (1/3.2); m = max(abs(s), abs(t)); s1, t1 = (s*m/q, t*m/q) if q else (0, 0)  # cuadro a óvalo
                w = ancho * (1 - punta * max(0, -t1) - .12 * max(0, t1)); a = centro + s1 * w / radio[0]; e = max(abs(s1), abs(t1)) if q else 0
                alza = grueso * (1 - max(0, (math.hypot(s1, t1) - .55) / .5) ** 2.2) + nervio * math.exp(-(s1/.16)**2) * (1 - t1*t1) - .0022 * math.exp(-((abs(s1) - .52)/.07)**2) * (1 - t1*t1)
                r = 1; vs.append((math.cos(a) * (radio[0] + alza) + eje[0], y0 + t1 * alto + giro * s1, -math.sin(a) * (radio[1] + alza) + eje[1]))
        o = objeto(nombre, vs, [(j*N+i, j*N+i+1, (j+1)*N+i+1, (j+1)*N+i) for j in range(M-1) for i in range(N-1)])
        c = Vector((eje[0], y0, eje[1]))
        if sum((p.center - c).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
        aplicar(o, 'SOLIDIFY', thickness=.012, offset=-1); A.guardar(nombre, reducir(o, caras), .02, filo=45)
    PI = math.pi
    escudo('hombrera', .062, .068, (.064, .066), (0, 0), PI, .15, .003, .006, 1900, -.040)
    escudo('hombreraMetal', .036, .040, (.071, .073), (0, 0), PI, .30, .003, .0055, 1500, -.024)
    escudo('codera', .056, .040, (.052, .056), (0, 0), -PI/2, .25, .004, .006, 1500, -.006)
    escudo('coderaMetal', .036, .030, (.0600, .064), (0, 0), -PI/2, .2, .002, .004, 900, .004)
    escudo('rodillera', .074, .058, (.066, .070), (0, 0), PI/2, .28, .003, .008, 2200, -.022)
    escudo('rodilleraMetal', .024, .044, (.070, .073), (0, 0), PI/2, -.1, .002, .006, 1300, .058)
    escudo('deslizador', .034, .028, (.071, .072), (0, -.002), PI*.70, .1, .0, .014, 1100, -.030)

    # ---------- Botas y zapatos: el tobillo es el origen ----------
    pie = [[-.200, .012, .012, -.070, 2.2], [-.190, .030, .020, -.068, 2.4], [-.165, .041, .028, -.062, 2.6], [-.12, .049, .036, -.054, 2.6], [-.075, .049, .046, -.044, 2.6], [-.03, .043, .060, -.030, 2.4], [.01, .040, .068, -.022, 2.3], [.045, .039, .062, -.028, 2.4], [.068, .033, .048, -.042, 2.4], [.082, .014, .016, -.055, 2.2]]
    def horma(nombre, sec, filas=60, lados=40):  # como funda, pero a lo largo de z: [z, medio ancho, medio alto, centro y, cuadratura]
        o = funda(nombre, [[z, a, b, c, q] for z, a, b, c, q in sec], filas, lados, None, (True, True))
        for v in o.data.vertices: v.co = Vector((v.co.x, v.co.z, v.co.y))
        return hacia_afuera(o)
    bota = [horma('b', pie), capsulas('t', [(0, -.02, .012), (0, .05, .008), (0, .10, .008)], [.046, .044, .046])]
    bota += [capsulas('correa', [(-.047, -.045, -.05), (-.03, -.004, -.055), (.03, -.004, -.055), (.047, -.045, -.05)], [.010] * 4), bulto('puntera', (0, -.072, -.158), (.043, .032, .042)), bulto('talon', (0, -.055, .058), (.036, .04, .026)), bulto('tob1', (.036, -.005, .005), (.016, .024, .022)), bulto('tob2', (-.036, -.005, .005), (.016, .024, .022))]
    bota += [capsulas(f'fuelle{i}', [(-.037, -.006 + .017*i, -.020 + .004*i), (0, .004 + .017*i, -.046 + .006*i), (.037, -.006 + .017*i, -.020 + .004*i)], [.0075]*3, 10) for i in range(4)]
    A.guardar('bota', unir('bota', bota, .0030, 4, 5200), 0.03)
    A.guardar('punteraMetal', unir('pm', [capsulas('q', [(-.043, -.078, -.112), (-.040, -.074, -.158), (-.018, -.070, -.190), (.012, -.070, -.194), (.036, -.074, -.166)], [.007, .0095, .0095, .0085, .006])], .0022, 3, 900), .02)
    A.guardar('tobilloMetal', unir('tm', [bulto('a', (-.046, .000, .008), (.0085, .026, .024)), capsulas('b', [(-.046, .020, .012), (-.050, .055, .014)], [.0085, .006])], .0020, 3, 900), .02)
    suela = [[-.206, .014, .010, -.092, 3], [-.196, .034, .014, -.093, 4], [-.16, .047, .015, -.094, 5], [-.09, .053, .015, -.094, 5], [-.01, .045, .016, -.093, 5], [.05, .045, .018, -.091, 5], [.080, .036, .018, -.091, 4], [.090, .016, .012, -.091, 3]]
    A.guardar('suela', horma('suela', suela, 40, 28), 0.02, filo=50)
    o = funda('cana', [[-.45, .046, .050, .006, 2.1], [-.37, .049, .054, .010, 2.1], [-.27, .058, .066, .017, 2.1], [-.19, .063, .072, .016, 2.1], [-.17, .065, .073, .014, 2.1], [-.155, .061, .069, .014, 2.1]], 44, 36, lambda y, g: 1 + .03 * max(0, math.sin(g))**6 * (1 if y < -.17 else 0) )
    # espinillera y cierre de la bota
    escudo('espinillera', .088, .044, (.0635, .066), (0, .008), PI/2, .30, .004, .008, 2200, -.262)
    escudo('hebilla', .012, .040, (.063, .068), (0, .012), PI, 0, 0, .006, 900, -.205)
    aplicar(o, 'SOLIDIFY', thickness=.006, offset=-1); A.guardar('cana', reducir(o, 2600), 0.03)

if PARTE == 'calle':
    from mathutils.bvhtree import BVHTree
    PI = math.pi
    # ---------- Correas que rodean el torso ya vestido ----------
    cuerpo = funda('cuerpo', [[y, (max(a, .160) if y < .30 else a) + .027 * (1 - suave(.42, .5, y) * .6), (max(b, .110) if y < .30 else b) + .027 * (1 - suave(.42, .5, y) * .6), c, q] for y, a, b, c, q in torso], 90, 96, musculo, (True, True))
    bvh = BVHTree.FromPolygons([v.co for v in cuerpo.data.vertices], [tuple(p.vertices) for p in cuerpo.data.polygons])
    def tira(nombre, centro, e1, e2, ancho, grueso=.004, desde=0, hasta=2*PI, n=110):
        centro, e1, e2 = Vector(centro), Vector(e1).normalized(), Vector(e2).normalized(); lado = e1.cross(e2).normalized(); rs = []
        for i in range(n):
            t = desde + (hasta - desde) * i / (n - 1); d = e1 * math.cos(t) + e2 * math.sin(t); f = []
            for w in (-1, 1):
                p = bvh.ray_cast(centro + lado * (w * ancho/2) + d * 1.2, -d)[0]; f.append((p - centro - lado * (w * ancho/2)).length if p else .12)
            rs.append((d, f))
        vs = []
        for i, (d, f) in enumerate(rs):
            for k, w in ((0, -1), (1, 1)):
                r = sum(rs[min(n-1, max(0, i+j))][1][k] for j in range(-3, 4)) / 7; vs.append(centro + lado * (w * ancho/2) + d * (r + .002))
        o = objeto(nombre, vs, [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n-1)])
        if sum((p.center - centro).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
        aplicar(o, 'SOLIDIFY', thickness=grueso, offset=1); return o
    def caja_suave(nombre, centro, r, giro=0, q=5, curva_z=0):
        o = bulto(nombre, (0, 0, 0), (1, 1, 1), 26)
        for v in o.data.vertices:
            p = v.co; n = (abs(p.x)**q + abs(p.y)**q + abs(p.z)**q) ** (1/q); x, y, z = p.x/n*r[0], p.y/n*r[1], p.z/n*r[2]; z += curva_z * x * x
            v.co = Vector((x*math.cos(giro) - y*math.sin(giro) + centro[0], x*math.sin(giro) + y*math.cos(giro) + centro[1], z + centro[2]))
        return o
    A.guardar('correaBolso', tira('cb', (-.035, .265, 0), (.250, .41, 0), (0, 0, 1), .030), .02, filo=40)
    A.guardar('bolso', reducir(caja_suave('b1', (-.045, .185, -.166), (.088, .052, .027), -.42, 4, 3), 1500), .03)
    A.guardar('bolsoFrente', unir('b2', [caja_suave('f', (-.048, .176, -.188), (.066, .032, .013), -.42, 5, 3)], .0026, 2, 900), .02)
    cierre = [(-.045 + x*math.cos(-.42) - .026*math.sin(.42), .185 + x*math.sin(-.42) + .026*math.cos(.42), -.1925 + 3*x*x) for x in np.linspace(-.066, .066, 9)]
    A.guardar('bolsoCierre', capsulas('b3', cierre, [.0028]*9, 8), .01)
    for i, x in enumerate((-.095, .095)): A.guardar(f'chalecoTirante{i}', tira(f'ct{i}', (x, .24, 0), (0, 1, 0), (0, 0, 1), .040, .006), .02, filo=40)
    A.guardar('chalecoBanda', tira('cbn', (0, .175, 0), (1, 0, 0), (0, 0, 1), .046, .006), .02, filo=40)
    A.guardar('chalecoPecho', unir('cp', [caja_suave('a', (0, .235, -.158), (.092, .072, .020), 0, 5, 4), caja_suave('b', (-.045, .215, -.180), (.040, .044, .014), 0, 5, 2), caja_suave('c', (.045, .215, -.180), (.040, .044, .014), 0, 5, 2), caja_suave('d', (0, .283, -.178), (.082, .010, .010), 0, 4, 4)], .003, 2, 3000), .03)
    A.guardar('cuelloPiel', funda('cp', [[.40, .150, .084, .004, 2.2], [.44, .120, .072, .006, 2.1], [.465, .080, .062, .006, 2], [.49, .058, .056, .005, 2], [.60, .052, .052, .002, 2]], 24, 40), .04)
    # ---------- Cordones de la capucha ----------
    A.guardar('cordones', unir('co', [capsulas(f'k{s}', [(s*.040, .452, -.092), (s*.046, .40, -.139), (s*.043, .33, -.156), (s*.047, .29, -.155)], [.0036, .0036, .0036, .0050], 8) for s in (-1, 1)], .0018, 2, 900), .01)
    # ---------- Rodilleras, coderas y bolsillos ----------
    def escudo(nombre, alto, ancho, radio, centro, grueso, caras, y0, q=6, borde=.75):
        N, M = 30, 30; vs = []
        for j in range(M):
            for i in range(N):
                s, t = i/(N-1)*2 - 1, j/(M-1)*2 - 1; n = (abs(s)**q + abs(t)**q) ** (1/q); m = max(abs(s), abs(t)); s, t = (s*m/n, t*m/n) if n else (0, 0)
                a = centro + s*ancho/radio[0]; r = grueso * (1 - max(0, (max(abs(s), abs(t)) - borde)/(1 - borde))**2); vs.append((math.cos(a)*(radio[0]+r), y0 + t*alto, -math.sin(a)*(radio[1]+r)))
        o = objeto(nombre, vs, [(j*N+i, j*N+i+1, (j+1)*N+i+1, (j+1)*N+i) for j in range(M-1) for i in range(N-1)]); c = Vector((0, y0, 0))
        if sum((p.center - c).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
        aplicar(o, 'SOLIDIFY', thickness=.012, offset=-1); A.guardar(nombre, reducir(o, caras), .02, filo=45)
    escudo('bolsillo', .066, .060, (.086, .092), PI, .012, 800, -.285, 8, .8); escudo('bolsilloTapa', .019, .064, (.092, .098), PI, .011, 600, -.222, 8, .7)
    o = funda('bandaRodilla', [[-.135, .056, .064, .010, 2], [-.128, .061, .068, .009, 2], [-.05, .062, .065, .002, 2], [.05, .066, .069, -.001, 2], [.085, .070, .074, 0, 2], [.092, .065, .069, 0, 2]], 40, 44, lambda y, g: 1 + .010 * math.sin(y * 420) * (1 - suave(-.09, -.06, y) + suave(.04, .07, y))); A.guardar('bandaRodilla', reducir(o, 2200), .02)
    o = funda('bandaCodo', [[-.085, .044, .043, 0, 2], [-.080, .048, .047, 0, 2], [0, .046, .047, .002, 2], [.062, .050, .053, 0, 2], [.068, .045, .048, 0, 2]], 30, 40, lambda y, g: 1 + .012 * math.sin(y * 420) * (1 - suave(-.055, -.035, y) + suave(.03, .045, y))); A.guardar('bandaCodo', reducir(o, 1600), .02)
    # ---------- Pie: zapatilla, media y sandalia (el tobillo es el origen; -x es afuera) ----------
    def horma(nombre, sec, filas=60, lados=40):
        o = funda(nombre, sec, filas, lados, None, (True, True))
        for v in o.data.vertices: v.co = Vector((v.co.x, v.co.z, v.co.y))
        return hacia_afuera(o)
    def uv_pie(ps):  # de perfil: mitad izquierda del dibujo para un lado, mitad derecha para el otro
        d = .5 if sum(p.x for p in ps) > 0 else 0; return [(d + (p.z + .22) / .32 * .5, (p.y + .12) / .20) for p in ps]
    pie = [[-.197, .012, .009, -.080, 2.2], [-.188, .028, .016, -.077, 2.4], [-.162, .040, .023, -.071, 2.5], [-.12, .046, .031, -.062, 2.4], [-.08, .045, .041, -.051, 2.3], [-.04, .040, .053, -.038, 2.2], [0, .037, .062, -.028, 2.2], [.035, .036, .060, -.030, 2.3], [.060, .031, .049, -.040, 2.3], [.076, .013, .018, -.055, 2.2]]
    aro = [(math.sin(t)*.037, .026 + .008*math.cos(t), .012 + math.cos(t)*.043) for t in np.linspace(0, 2*PI, 21)]
    zapato = [horma('z', pie), capsulas('cu', [(0, -.02, .012), (0, .018, .012)], [.040, .040]), capsulas('aro', aro, [.0085]*21, 10), capsulas('le', [(-.0, -.022, -.080), (0, .012, -.052), (0, .046, -.036)], [.018, .021, .015])]
    A.guardar('zapatilla', unir('zapatilla', zapato, .0028, 3, 4600), .025, uv=uv_pie)
    lazos = [capsulas(f'l{i}', [(-.026, -.034 + .0135*i, -.094 + .0125*i), (-.012, -.0105 + .0125*i, -.103 + .0125*i), (.012, -.0105 + .0125*i, -.103 + .0125*i), (.026, -.034 + .0135*i, -.094 + .0125*i)], [.0034]*4, 8) for i in range(5)]
    lazos += [capsulas(f'm{s}', [(0, .040, -.054), (s*.018, .044, -.060), (s*.030, .030, -.066), (s*.012, .034, -.058)], [.0026]*4, 8) for s in (-1, 1)]
    A.guardar('lazos', unir('lazos', lazos, .0019, 1, 2200), .008)
    suela = [[-.206, .012, .010, -.088, 3], [-.198, .032, .014, -.091, 4], [-.165, .045, .016, -.093, 5], [-.10, .051, .017, -.093, 5], [-.02, .043, .020, -.090, 5], [.045, .043, .022, -.088, 5], [.078, .035, .021, -.088, 4], [.090, .015, .013, -.088, 3]]
    A.guardar('suelaZapatilla', horma('sz', suela, 44, 30), .02, uv=uv_pie, filo=50)
    planta = [[z*.95, a*.93, b*.93, c - .002, q] for z, a, b, c, q in pie]
    A.guardar('mediaPie', unir('mediaPie', [horma('m', planta), capsulas('t', [(0, -.02, .012), (0, .03, .010)], [.037, .038])], .003, 5, 2600), .025)
    frente = [[-.150, .020, .010, -.080, 2.2], [-.142, .036, .017, -.076, 2.4]] + [f for f in planta if f[0] > -.13]
    dedos = [capsulas(f'd{i}', [(x*.95, -.074, z + .045), (x, -.074, z + .018), (x, -.080, z)], [r*1.05, r*1.08, r]) for i, (x, z, r) in enumerate([(.026, -.176, .0118), (.0075, -.173, .0092), (-.0085, -.166, .0087), (-.0225, -.156, .0083), (-.034, -.144, .0078)])]
    tob = [bulto('t1', (.034, -.004, .008), (.010, .013, .012)), bulto('t2', (-.034, -.010, .012), (.010, .013, .012))]
    A.guardar('pieDescalzo', unir('pd', [horma('m', frente), capsulas('t', [(0, -.02, .012), (0, .03, .010)], [.034, .035])] + dedos + tob, .0024, 3, 3600), .02)
    # tira ancha de la sandalia, sobre el empeine
    N, M = 40, 14; vs = []
    for j in range(M):
        for i in range(N):
            g = -.45 + (PI + .9) * i/(N-1); z = -.140 + .078*j/(M-1) + .012 * math.sin(g)*(1 if j > M/2 else -1); a, b, c, q = [float(x[0]) for x in curva(planta, np.array([z]))]; h = .0035 + .0018 * math.sin(PI*j/(M-1)) + .004 * max(0, math.sin(g))
            vs.append((math.copysign(abs(math.cos(g))**(2/q), math.cos(g))*(a+h), c + math.copysign(abs(math.sin(g))**(2/q), math.sin(g))*(b+h), z))
    o = objeto('ts', vs, [(j*N+i, j*N+i+1, (j+1)*N+i+1, (j+1)*N+i) for j in range(M-1) for i in range(N-1)]); m = Vector((0, -.07, -.10))
    if sum((p.center - m).dot(p.normal) for p in o.data.polygons) < 0: o.data.flip_normals()
    aplicar(o, 'SOLIDIFY', thickness=.007, offset=1); aplicar(o, 'BEVEL', width=.0018, segments=2); A.guardar('tiraSandalia', o, .02, uv=uv_pie, filo=50)
    base = [[z*1.01, a*1.06, .015, -.0955, q] for z, a, b, c, q in suela]; base[0][2] = .008; base[-1][2] = .010; A.guardar('suelaSandalia', horma('ss', base, 44, 30), .02, uv=uv_pie, filo=50)
    def media(nombre, abajo, arriba, borde):
        ys = [abajo + (arriba - abajo)*i/14 for i in range(15)]; f = [[float(x[0]) for x in curva(pierna, np.array([y - .44]))] for y in ys]
        p = [[y, a + .0045, b + .0045, c, 2] for y, (a, b, c, q) in zip(ys, f)]; p.append([arriba + .002, f[-1][0] - .001, f[-1][1] - .001, f[-1][2], 2])
        o = funda(nombre, p, 90, 56, lambda y, g: 1 + .016 * math.sin(g * 28) * suave(arriba - borde - .004, arriba - borde, y) + .010 * math.sin(y * 210 + 1.5 * math.sin(g)) * (1 - suave(abajo + .05, abajo + .09, y))); A.guardar(nombre, reducir(o, 3000), .02, uv=lambda ps: [(p.x * 4, (p.y - abajo) / (arriba - abajo)) for p in ps])
    media('mediaAlta', -.455, -.205, .045); media('mediaBaja', -.455, -.335, .035)

if PARTE == 'casco':
    # ---------- Casco integral ----------
    def casco(d, extra=0):  # radio del casco en cada dirección
        x, y, z = d; f = suave(.35, .98, -z)
        r = .1440 + extra
        r += .044 * f * suave(.02, -.45, y) * (1 - .55 * suave(-.66, -.95, y))           # mentonera
        r -= .016 * suave(-.05, -.7, y) * suave(.25, .85, abs(x))                         # mejillas metidas
        r += .0045 * math.exp(-((y + .30 - .25 * abs(x)) / .05) ** 2) * f                 # pliegue bajo el visor
        r += .010 * suave(.35, .95, z) * suave(-.35, .25, y)                              # nuca
        r -= .010 * suave(.55, 1, abs(x)) + .006 * suave(-.35, -.8, y) * suave(.2, .8, z)
        r += .0045 * math.exp(-((abs(x) - .34) / .06) ** 2) * suave(.15, .6, y)           # nervios de arriba
        return Vector((x * r * .92, y * r * 1.05, z * r * 1.12))
    def direccion(u, v): return (math.sin(u) * math.cos(v), math.sin(v), -math.cos(u) * math.cos(v))  # u = 0 mira al frente
    NU, NV = 180, 100
    # Ventana del visor: se quitan las caras de adentro y el borde se acomoda exacto sobre la curva
    def curvo(u): return .05 * (1 - min(1, (u/1.13)**2))
    def fuera(u, v, k=1.0):  # menor que 1 = dentro de la ventana
        V = v - .085; V += curvo(u) * (1 if V < 0 else .2); return (abs(u)/(1.13*k))**4.2 + (abs(V)/(.315*k))**3.2
    uv = [((2*math.pi*i/NU + math.pi) % (2*math.pi) - math.pi, -1.02 + (math.pi/2 - .02 + 1.02) * j/(NV-1)) for j in range(NV) for i in range(NU)]
    fs = [(j*NU+i, j*NU+(i+1) % NU, (j+1)*NU+(i+1) % NU, (j+1)*NU+i) for j in range(NV-1) for i in range(NU)]
    adentro = [fuera(*p) < 1 for p in uv]; fs = [f for f in fs if not all(adentro[i] for i in f)]
    for i in {i for f in fs for i in f if adentro[i]}:
        u, v = uv[i]; a, b = 1.0, 8.0
        for _ in range(40):
            k = (a+b)/2
            if fuera(u*k, .085 + (v-.085)*k) < 1: a = k
            else: b = k
        uv[i] = (u*a, .085 + (v-.085)*a)
    fs.append(tuple(range((NV-1)*NU, NV*NU)))
    def ventana(k=1.0, n=96):
        s = []
        for i in range(n):
            a = 2*math.pi*i/n; C, S = math.cos(a), math.sin(a); u = 1.13*k*math.copysign(abs(C)**(2/4.2), C); V = .315*k*math.copysign(abs(S)**(2/3.2), S)
            s.append((u, .085 + V - curvo(u) * (1 if V < 0 else .2)))
        return s
    o = objeto('casco', [casco(direccion(*p)) for p in uv], fs); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(o.data); bm.free()
    hacia_afuera(o); aplicar(o, 'SOLIDIFY', thickness=.011, offset=-1); reducir(o, 9000)
    def uv_casco(ps):
        u = [math.atan2(p.z, -p.x) / (2*math.pi) % 1 for p in ps]
        if max(u) - min(u) > .5: u = [x - 1 if x > .5 else x for x in u]
        return [(a, 1 - math.acos(max(-1, min(1, p.y / 1.05 / max(1e-6, Vector((p.x/.92, p.y/1.05, p.z/1.12)).length))))/math.pi) for a, p in zip(u, ps)]
    def uv_seguro(ps): return uv_casco([Vector((p.x, p.y, p.z)) for p in ps])
    A.guardar('casco', o, 0.03, uv=lambda ps: [(u, 1 - math.acos(max(-1, min(1, (p.y/1.05) / Vector((p.x/.92, p.y/1.05, p.z/1.12)).length)))/math.pi) for (u, _), p in zip(uv_seguro(ps), ps)], filo=38)
    o = objeto('visor', [casco(direccion(-1.22 + 2.44*i/47, -.30 + .74*j/19 - .04*(1-((i-23.5)/23.5)**2)), .0025) for j in range(20) for i in range(48)], [(j*48+i, j*48+i+1, (j+1)*48+i+1, (j+1)*48+i) for j in range(19) for i in range(47)])
    hacia_afuera(o); A.guardar('visor', o, 0.001)
    goma = [casco(direccion(u, v), .001) for u, v in ventana(1.02)]; goma.append(goma[0])
    o = capsulas('goma', goma[::4] + [goma[0]], [.0027] * (len(goma[::4]) + 1), 8); reducir(o, 1400); A.guardar('gomaVisor', o, 0.02)
    piezas = [capsulas('ala', [(-.056, .088, .112), (-.028, .098, .140), (.028, .098, .140), (.056, .088, .112)], [.007, .009, .009, .007]), bulto('ala2', (0, .094, .132), (.052, .010, .040))]
    pivote = [bulto(f'pv{s}', (s*.1262, .010, -.030), (.0070, .021, .021)) for s in (-1, 1)] + [bulto(f'pw{s}', (s*.1315, .010, -.030), (.0040, .010, .010)) for s in (-1, 1)]
    A.guardar('pivotes', unir('pivotes', pivote, .0024, 2, 1100), .02)
    A.guardar('aleron', unir('aleron', piezas, .003, 4, 1100), 0.03)
    toma = lambda s: [capsulas('t', [(s*.030, .143, -.062), (s*.036, .152, -.02), (s*.034, .150, .03)], [.007, .010, .006]), capsulas('t2', [(s*.046, -.082, -.186), (s*.066, -.070, -.172)], [.0075, .0065])]
    A.guardar('tomas', unir('tomas', toma(1) + toma(-1), .0026, 3, 1300), 0.02)
    piezas = [capsulas('b', [(-.018, -.078, -.197), (.018, -.078, -.197)], [.010, .010])]; A.guardar('boca', unir('boca', piezas, .0024, 2, 300), 0.02)
    a = [(math.sin(t)*.066, -.121 - .008*math.cos(t), -math.cos(t)*.088 + .002) for t in np.linspace(0, 2*math.pi, 25)]
    A.guardar('acolchado', reducir(capsulas('acolchado', a, [.012] * 25, 10), 1400), 0.03)
A.escribir(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'partes', f'piloto-{PARTE}.bin'))
