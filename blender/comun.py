# Herramientas para modelar con Blender y guardar las piezas en un archivo compacto para el juego.
# Se usan los ejes del juego: x a la derecha, y hacia arriba, -z hacia adelante.
import bpy, bmesh, json, math, struct
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.gravity = (0, 0, 0)

def objeto(nombre, verts, caras):
    m = bpy.data.meshes.new(nombre); m.from_pydata([tuple(map(float, v)) for v in verts], [], caras); m.update()
    o = bpy.data.objects.new(nombre, m); bpy.context.scene.collection.objects.link(o)
    return o

def activar(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def aplicar(o, tipo, **k):
    activar(o); m = o.modifiers.new(tipo, tipo)
    for a, v in k.items(): setattr(m, a, v)
    bpy.ops.object.modifier_apply(modifier=m.name)
    return o

def hacia_afuera(o):
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free()
    return o

def curva(puntos, t):
    """Curva suave (Catmull-Rom monótona) por filas [t, a, b, ...]."""
    p = np.array(puntos, float); x = p[:, 0]; t = np.clip(t, x[0], x[-1]); sale = []
    for c in range(1, p.shape[1]):
        y = p[:, c]; h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x)); m[0], m[-1] = d[0], d[-1]
        for i in range(1, len(x) - 1): m[i] = 0 if d[i - 1] * d[i] <= 0 else 2 / (1 / d[i - 1] + 1 / d[i])
        i = np.clip(np.searchsorted(x, t) - 1, 0, len(h) - 1); s = (t - x[i]) / h[i]
        sale.append((2*s**3-3*s**2+1)*y[i] + (s**3-2*s**2+s)*h[i]*m[i] + (-2*s**3+3*s**2)*y[i+1] + (s**3-s**2)*h[i]*m[i+1])
    return sale

def funda(nombre, perfil, filas, lados, forma=None, tapas=(False, False)):
    """Tubo vertical: perfil = [y, radio x, radio z, centro z, cuadratura]. forma(y, ángulo) agranda o achica."""
    perfil = sorted(perfil); y0, y1 = perfil[0][0], perfil[-1][0]
    ys = y0 + (y1 - y0) * np.linspace(0, 1, filas); rx, rz, cz, e = curva(perfil, ys); v = []
    for y, a, b, c, q in zip(ys, rx, rz, cz, e):
        for i in range(lados):
            g = 2 * math.pi * i / lados; k = forma(y, g) if forma else 1; C, S = math.cos(g), math.sin(g)
            v.append((a * k * math.copysign(abs(C) ** (2 / q), C), y, c - b * k * math.copysign(abs(S) ** (2 / q), S)))  # g = 90° mira al frente
    f = [(j*lados+i, j*lados+(i+1) % lados, (j+1)*lados+(i+1) % lados, (j+1)*lados+i) for j in range(filas-1) for i in range(lados)]
    if tapas[0]: f.append(tuple(range(lados)))
    if tapas[1]: f.append(tuple(range((filas-1)*lados, filas*lados)))
    return hacia_afuera(objeto(nombre, v, f))

def arrugar(o, dentro, fijo, encoge, rigidez, cuadros=34, presion=0.0):
    """Simula la tela: se acorta la prenda y se arruga sola alrededor del cuerpo de adentro."""
    activar(o); y = np.array([v.co.y for v in o.data.vertices]); y0, y1 = y.min(), y.max()
    o.shape_key_add(name='base'); k = o.shape_key_add(name='corta')
    for i, v in enumerate(o.data.vertices): k.data[i].co.y = y1 + (v.co.y - y1) * (1 - encoge)
    k.value = 0; k.keyframe_insert('value', frame=1); k.value = 1; k.keyframe_insert('value', frame=int(cuadros * 0.7))
    g = o.vertex_groups.new(name='fijo')
    for i, yy in enumerate(y):
        w = fijo((yy - y0) / (y1 - y0))
        if w > 0: g.add([i], float(min(1, w)), 'REPLACE')
    if dentro:
        activar(dentro); dentro.modifiers.new('c', 'COLLISION'); dentro.collision.thickness_outer = 0.002; dentro.collision.cloth_friction = 12
    activar(o); c = o.modifiers.new('tela', 'CLOTH'); s = c.settings
    s.quality = 6; s.mass = 0.25; s.tension_stiffness = s.compression_stiffness = 25; s.shear_stiffness = 8; s.bending_stiffness = rigidez; s.air_damping = 4
    s.vertex_group_mass = 'fijo'; s.pin_stiffness = 1
    if presion: s.use_pressure = True; s.uniform_pressure_force = presion
    c.collision_settings.use_collision = True; c.collision_settings.distance_min = 0.002; c.collision_settings.use_self_collision = False
    c.point_cache.frame_start = 1; c.point_cache.frame_end = cuadros
    for f in range(1, cuadros + 1): bpy.context.scene.frame_set(f)
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = bpy.data.meshes.new_from_object(ev)
    n = bpy.data.objects.new(o.name, m); bpy.context.scene.collection.objects.link(n)
    bpy.data.objects.remove(o); bpy.context.scene.frame_set(1)
    if dentro: bpy.data.objects.remove(dentro)
    return n

def unir(nombre, objs, grano, suave=6, caras=None):
    """Funde varias piezas en una sola superficie continua."""
    activar(objs[0])
    for o in objs: o.select_set(True)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = nombre
    aplicar(o, 'REMESH', mode='VOXEL', voxel_size=grano, adaptivity=0)
    aplicar(o, 'SMOOTH', factor=0.5, iterations=suave)
    if caras: reducir(o, caras)
    return o

def reducir(o, caras):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > caras: aplicar(o, 'DECIMATE', ratio=caras / n)
    return o

def capsulas(nombre, puntos, radios, lados=14):
    """Tubo por puntos 3D con radio variable y puntas redondas."""
    P = [Vector(p) for p in puntos]; v = []; f = []; anillos = []
    muestras = []
    for i in range(len(P) - 1):
        for s in np.linspace(0, 1, 7)[: 7 if i == len(P) - 2 else 6]:
            a, b, c, d = P[max(0, i-1)], P[i], P[i+1], P[min(len(P)-1, i+2)]
            q = 0.5 * ((2*b) + (c-a)*s + (2*a-5*b+4*c-d)*s*s + (3*b-a-3*c+d)*s**3)
            muestras.append((q, radios[i] + (radios[i+1] - radios[i]) * s))
    d0 = (muestras[0][0] - muestras[1][0]).normalized(); d1 = (muestras[-1][0] - muestras[-2][0]).normalized()
    ini = [(muestras[0][0] + d0 * muestras[0][1] * k, muestras[0][1] * math.sqrt(1 - k*k)) for k in (0.96, 0.75, 0.4)]
    fin = [(muestras[-1][0] + d1 * muestras[-1][1] * k, muestras[-1][1] * math.sqrt(1 - k*k)) for k in (0.4, 0.75, 0.96)]
    muestras = ini + muestras + fin
    for i, (q, r) in enumerate(muestras):
        d = (muestras[min(i+1, len(muestras)-1)][0] - muestras[max(i-1, 0)][0]).normalized()
        u = d.orthogonal().normalized() if i == 0 else (u - d * u.dot(d)).normalized(); w = d.cross(u)
        for j in range(lados): g = 2*math.pi*j/lados; v.append(q + (u*math.cos(g) + w*math.sin(g)) * r)
    n = len(muestras); f = [(j*lados+i, j*lados+(i+1) % lados, (j+1)*lados+(i+1) % lados, (j+1)*lados+i) for j in range(n-1) for i in range(lados)]
    f += [tuple(range(lados)), tuple(range((n-1)*lados, n*lados))]
    return hacia_afuera(objeto(nombre, v, f))

def bulto(nombre, centro, radios, n=20):
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=n, v_segments=n, radius=1); m = bpy.data.meshes.new(nombre); b.to_mesh(m); b.free()
    o = bpy.data.objects.new(nombre, m); bpy.context.scene.collection.objects.link(o)
    for v in m.vertices: v.co = Vector((v.co.x*radios[0]+centro[0], v.co.y*radios[1]+centro[1], v.co.z*radios[2]+centro[2]))
    return o

def sombra_contacto(o, alcance, otros=(), rayos=72, fuerza=0.85):
    """Qué tan tapado está cada vértice por lo que tiene cerca (0 a 1)."""
    dg = bpy.context.evaluated_depsgraph_get(); arboles = [BVHTree.FromObject(x, dg) for x in (o, *otros)]; sale = []
    dirs = []
    for i in range(rayos): z = 1 - (i + 0.5) / rayos; a = i * 2.399963; r = math.sqrt(1 - z*z); dirs.append((math.cos(a)*r, math.sin(a)*r, z))
    for v in o.data.vertices:
        n = v.normal; t = n.orthogonal().normalized(); b = n.cross(t); p = v.co + n * 0.0012; tapa = peso = 0
        for x, y, z in dirs:
            d = t*x + b*y + n*z; cerca = min((h[3] for h in (a.ray_cast(p, d, alcance) for a in arboles) if h[3] is not None), default=None)
            peso += z
            if cerca is not None: tapa += z * (1 - cerca / alcance)
        sale.append(max(0.12, 1 - fuerza * tapa / peso))
    return sale

class Archivo:
    """JSON con el índice y detrás los números: posición de 16 bits, normal de 8, sombra de 8, uv y pesos si hay."""
    def __init__(s, ligera=True): s.idx = {}; s.datos = bytearray(); s.ligera = Archivo(False) if ligera else None
    def guardar(s, nombre, o, alcance=0.05, uv=None, pesos=None, otros=(), filo=None):
        s.una(nombre, o, alcance, uv, pesos, otros, filo)
        if s.ligera:  # la misma pieza con menos triángulos, para celulares; las chicas quedan igual
            c = o.copy(); c.data = o.data.copy(); bpy.context.scene.collection.objects.link(c); n = len(o.data.loop_triangles); (n > 600 and reducir(c, max(400, int(n * .3)))); s.ligera.una(nombre, c, alcance, uv, pesos, otros, filo); bpy.data.objects.remove(c)
    def una(s, nombre, o, alcance=0.05, uv=None, pesos=None, otros=(), filo=None):
        m = o.data
        if filo is not None: activar(o); bpy.ops.object.shade_auto_smooth(angle=math.radians(filo)); aplicar_todo(o); m = o.data
        else: m.shade_smooth()
        m.calc_loop_triangles(); ao = sombra_contacto(o, alcance, otros); normales = m.corner_normals; vistos = {}; V = []; I = []
        for t in m.loop_triangles:
            u = uv([m.vertices[i].co for i in t.vertices]) if uv else (None,)*3
            for l, i, w in zip(t.loops, t.vertices, u):
                n = normales[l].vector; k = (i, round(n.x*60), round(n.y*60), round(n.z*60), w and (round(w[0], 4), round(w[1], 4)))
                if k not in vistos: vistos[k] = len(V); V.append((m.vertices[i].co, n, ao[i], w, pesos(m.vertices[i].co) if pesos else None))
                I.append(vistos[k])
        P = np.array([v[0] for v in V]); a, b = P.min(0), P.max(0); r = np.maximum(b - a, 1e-6); e = dict(v=len(V), i=len(I), min=[round(float(x), 6) for x in a], tam=[round(float(x), 6) for x in r])
        def pon(clave, arr):
            while len(s.datos) % 4: s.datos.append(0)
            e[clave] = len(s.datos); s.datos.extend(arr.tobytes())
        pon('p', np.round((P - a) / r * 65535).astype('<u2')); pon('n', np.round(np.array([v[1] for v in V]) * 127).astype('i1')); pon('s', np.round(np.array([v[2] for v in V]) * 255).astype('u1'))
        if uv: pon('u', np.round(np.clip(np.array([v[3] for v in V]) * 0.5 + 0.25, 0, 1) * 65535).astype('<u2'))
        if pesos: w = np.round(np.array([v[4] for v in V]) * 255).astype(int); w[:, 1] = 255 - w[:, 0] - w[:, 2]; pon('w', w.astype('u1'))
        pon('t', np.array(I, '<u2' if len(V) < 65536 else '<u4')); e['ancho'] = 2 if len(V) < 65536 else 4
        s.idx[nombre] = e; print(f'PIEZA {nombre}: {len(V)} vértices, {len(I)//3} triángulos')
    def escribir(s, ruta):
        j = json.dumps(s.idx, separators=(',', ':')).encode()
        while len(j) % 4: j += b' '
        import os; os.makedirs(os.path.dirname(ruta), exist_ok=True); open(ruta, 'wb').write(struct.pack('<I', len(j)) + j + bytes(s.datos)); print('ESCRITO', ruta, 4 + len(j) + len(s.datos))
        if s.ligera: s.ligera.escribir(ruta.replace('.bin', '-ligera.bin'))

def aplicar_todo(o):
    activar(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
