# Carrocería de las MT-09: blender --background --factory-startup --python blender/moto.py
# Solo el lado derecho (x positivo); el juego pone el espejo para el izquierdo.
import sys, os, math; sys.path.insert(0, os.path.dirname(__file__))
from comun import *
limpiar(); A = Archivo()
S = lambda a, b, x: (lambda t: t*t*(3-2*t))(min(1, max(0, (x-a)/(b-a))))
G = lambda x, c, w: math.exp(-((x-c)/w)**2)

def redondear(p, r=.012, n=5):  # esquinas del contorno con radio
    s = []
    for i in range(len(p)):
        a, b, c = (Vector((*p[(i+k) % len(p)], 0)) for k in (-1, 0, 1)); q = min(r, (a-b).length*.42, (c-b).length*.42)
        u, w = b + (a-b).normalized()*q, b + (c-b).normalized()*q
        s += [tuple((u*(1-t)**2 + b*2*t*(1-t) + w*t*t)[:2]) for t in np.linspace(0, 1, n)]
    return s
def distancia(z, y, seg):
    (a, b), (c, d) = seg; L = (c-a)**2 + (d-b)**2; t = min(1, max(0, ((z-a)*(c-a) + (y-b)*(d-b)) / L)) if L else 0
    return math.hypot(z-a-t*(c-a), y-b-t*(d-b))
def panel(nombre, puntos, x, grosor, forma=None, bombeo=.006, orilla=.03, filos=(), radio=.012, grano=.0036, caras=2600, guardar=True):
    """Lámina esculpida: contorno redondeado, abombada hacia el centro y con filos marcados [(p, q, alto, ancho)]."""
    c = redondear(puntos, radio); n = len(c); lados = [(c[i], c[(i+1) % n]) for i in range(n)]
    o = hacia_afuera(objeto(nombre, [(x + k, y, z) for k in (0, grosor) for z, y in c], [tuple(range(n)), tuple(range(n, 2*n))] + [(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]))
    aplicar(o, 'TRIANGULATE'); aplicar(o, 'REMESH', mode='VOXEL', voxel_size=grano); aplicar(o, 'SMOOTH', factor=.5, iterations=5)
    for v in o.data.vertices:
        X, y, z = v.co; d = min(distancia(z, y, l) for l in lados); fuera = min(1, max(0, (X - x) / grosor))
        X += bombeo * (1 - math.exp(-d / orilla)) * fuera
        for p, q, alto, ancho in filos: X += alto * max(0, 1 - distancia(z, y, (p, q)) / ancho) * fuera
        if forma: X += forma(z, y)
        v.co.x = X
    reducir(o, caras)
    return o
def lofteado(nombre, sec, filas, lados, k=None):  # [z, medio ancho, abajo, arriba, cuadratura]
    o = funda(nombre, [[z, w, (t-b)/2, (b+t)/2, e] for z, w, b, t, e in sec], filas, lados, None, (True, True))
    for v in o.data.vertices:
        X, z, y = v.co; v.co = Vector((X * (k(z, y) if k else 1), y, z))
    return hacia_afuera(o)

# Tanque: hombros anchos arriba y hueco para las rodillas
tanque = lofteado('tanque', [[-.425, .035, .915, .975, 2.6], [-.405, .085, .88, 1.02, 2.8], [-.35, .135, .835, 1.066, 2.9], [-.27, .170, .815, 1.096, 3], [-.17, .181, .80, 1.104, 3], [-.06, .172, .79, 1.076, 2.9], [.03, .142, .79, 1.012, 2.8], [.09, .112, .79, .945, 2.7], [.125, .07, .80, .90, 2.5]], 110, 88,
    lambda z, y: 1 - .20 * G(z, .02, .10) * G(y, .90, .065) + .035 * G(y, 1.035, .018) * S(.06, -.02, z) * S(-.4, -.33, z))
for v in tanque.data.vertices:  # lomo central suave
    if v.co.y > .95: v.co.y += .006 * G(v.co.x, 0, .035) * S(.08, .0, v.co.z) * S(-.40, -.34, v.co.z)
reducir(tanque, 7000)
panza = lambda z, y: .045 * G(z, -.3, .16) - .05 * max(0, (y - .93) / .1)
lado = panel('panel', [[-.47, .93], [-.42, .985], [-.3, 1.0], [-.13, .94], [.02, .865], [.06, .81], [-.05, .815], [-.17, .84], [-.28, .79], [-.35, .72], [-.41, .77], [-.45, .85]], .156, .018, panza, .008, .022, [((-.44, .90), (-.25, .905), .007, .05), ((-.25, .905), (.03, .835), .007, .045)], .014, .0034, 5200)
toma = panel('toma', [[-.505, .9], [-.46, .945], [-.37, .93], [-.31, .85], [-.35, .735], [-.41, .68], [-.45, .77], [-.49, .84]], .170, .016, lambda z, y: .04 * G(z, -.33, .15) - .012 * G(z, -.415, .045) * G(y, .83, .06), .006, .016, [((-.485, .90), (-.44, .77), .006, .022), ((-.44, .77), (-.41, .70), .006, .022)], .012, .003, 3200)
colin = panel('colin', [[.2, .795], [.34, .845], [.56, .925], [.82, .985], [.862, .972], [.8, .925], [.58, .86], [.36, .785], [.24, .765]], .075, .030, lambda z, y: .03 - .07 * max(0, (z - .25) / .6), .006, .016, [((.27, .79), (.83, .967), .005, .02)], .009, .0036, 2800)
tapa = panel('tapa', [[.03, .8], [.14, .815], [.26, .8], [.2, .72], [.1, .66], [.05, .72]], .106, .022, None, .010, .03, (), .016, .0036, 1300)
guarda = panel('guarda', [[-.8, .6], [-.66, .645], [-.585, .6], [-.6, .5], [-.655, .52], [-.72, .585]], .070, .014, None, .005, .014, [((-.77, .602), (-.61, .59), .004, .02)], .010, .003, 1700)
cara2 = panel('caraDoble', [[-.68, .9], [-.6, .985], [-.49, 1.03], [-.47, .96], [-.54, .87], [-.62, .84]], .108, .016, lambda z, y: -.16 * max(0, -.56 - z) - .10 * max(0, y - .97), .007, .02, [((-.665, .90), (-.48, .995), .005, .03)], .014, .003, 1900)
cara1 = panel('caraOjo', [[-.67, .93], [-.58, 1.03], [-.48, 1.04], [-.5, .92], [-.58, .86]], .086, .016, lambda z, y: -.16 * max(0, -.58 - z) - .12 * max(0, y - .98), .007, .02, [((-.655, .93), (-.49, .985), .005, .03)], .014, .003, 1700)
# Asiento de dos puestos en una sola pieza tapizada
asiento = unir('asiento', [lofteado('a1', [[-.01, .055, .83, .915, 2.8], [.07, .098, .81, .884, 3], [.2, .137, .80, .870, 3.3], [.36, .140, .82, .886, 3.3], [.435, .118, .84, .932, 3], [.47, .09, .86, .93, 3]], 50, 40), lofteado('a2', [[.40, .09, .86, .935, 3], [.44, .108, .87, .958, 3], [.55, .102, .90, .987, 3], [.70, .078, .93, 1.0, 2.8], [.775, .045, .95, .995, 2.6]], 50, 40)], .0055, 5, 3600)
for v in asiento.data.vertices:  # costuras hundidas
    if v.normal.y > .3:
        for z in (.12, .20, .28, .36, .54, .63): v.co.y -= .0028 * G(v.co.z, z + .25 * abs(v.co.x), .006)

arbol = lambda o: BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get())
def pegado(nombre, o, celda, n, m):  # calcomanía apoyada sobre el panel. celda(u, v) -> (z, y)
    b = arbol(o); vs = []
    for j in range(m+1):
        for i in range(n+1):
            z, y = celda(i/n, j/m); h = b.ray_cast(Vector((.5, y, z)), Vector((-1, 0, 0)))
            if h[0] is None: raise RuntimeError(f'{nombre}: fuera del panel en {z:.3f}, {y:.3f}')
            vs.append(h[0] + Vector((.0012, 0, 0)))
    q = hacia_afuera(objeto(nombre, vs, [(j*(n+1)+i, j*(n+1)+i+1, (j+1)*(n+1)+i+1, (j+1)*(n+1)+i) for j in range(m) for i in range(n)]))
    if q.data.polygons[0].normal.x < 0: q.data.flip_normals()
    ys = {tuple(round(c, 5) for c in v): ((k % (n+1))/n, (k // (n+1))/m) for k, v in enumerate(vs)}
    A.guardar(nombre, q, .001, uv=lambda ps: [ys[tuple(round(c, 5) for c in p)] for p in ps])
def rotulo(zc, yc, giro, w=.2, h=.05): return lambda u, v: (zc - (u-.5)*w*math.cos(giro) - (v-.5)*h*-math.sin(giro), yc + (u-.5)*w*math.sin(giro) + (v-.5)*h*math.cos(giro))
def cinta(a, b, c, d): return lambda u, v: tuple((a[k]*(1-u) + b[k]*u)*(1-v) + (d[k]*(1-u) + c[k]*u)*v for k in (0, 1))  # a b arriba, d c abajo
pegado('rotuloA', lado, rotulo(-.2, .888, .3), 24, 8); pegado('rotuloB', lado, rotulo(-.105, .878, .42, .165, .036), 24, 8)
pegado('cintaA', lado, cinta((-.055, .893), (-.028, .885), (.018, .840), (-.012, .836)), 8, 8)
pegado('cintaB', lado, cinta((-.35, .965), (-.315, .968), (-.205, .872), (-.238, .868)), 8, 14); pegado('cintaC', lado, cinta((-.305, .968), (-.283, .966), (-.176, .872), (-.198, .872)), 8, 14)

grupo = [tanque, lado, toma, colin, tapa, asiento]
for n, o in zip(['tanque', 'panel', 'toma', 'colin', 'tapa', 'asiento'], grupo): A.guardar(n, o, .07, otros=[x for x in grupo if x is not o])
for n, o in [('guarda', guarda), ('caraDoble', cara2), ('caraOjo', cara1)]: A.guardar(n, o, .03)
A.escribir(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'partes', 'moto.bin'))
