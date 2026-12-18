#!/usr/bin/env python3
"""Las vías de Cercanías Sevilla y la dársena del Guadalquivir, para que en
«En vivo» (mapa/en-vivo.js) los trenes sigan la vía y los barcos el río.

Salen del OpenStreetMap que ya se guarda para fabricar el mapa (ODbL, citado
en el propio mapa). Escribe mapa/vias.json. Solo hay que volver a ejecutarlo
si cambia la red (una línea o una estación nueva):

    python3 -m venv /tmp/v && /tmp/v/bin/pip install osmium
    /tmp/v/bin/python tool/generar_vias.py ../sevitime/mapa-propio/andalucia.osm.pbf
"""
import heapq
import json
import math
import sys
from pathlib import Path

import osmium

PBF = sys.argv[1]
SALIDA = Path(__file__).resolve().parent.parent / 'mapa' / 'vias.json'
# Un sentido de cada línea en OSM: la ida y la vuelta van por la misma
# plataforma y a la escala del mapa no se distinguen.
RELACIONES = {11378448: 'C1', 11378341: 'C2', 11382022: 'C3', 11382118: 'C4', 11384991: 'C5'}
# Hay trenes C1 que siguen hasta Lebrija por la vía de Cádiz, y en OSM la
# línea acaba en Utrera: se prolonga por el camino más corto sobre raíles.
LEBRIJA = (-6.09515, 36.91168)
# «Canal de Alfonso XIII»: la dársena, de la Cartuja a la esclusa. Los barcos
# van solo por el tramo del centro.
DARSENA, BARCOS = 1155616642, (37.362, 37.4)

KX = 111320 * math.cos(math.radians(37.4))
KY = 110950


def metros(a, b):
    return math.hypot((a[0] - b[0]) * KX, (a[1] - b[1]) * KY)


def simplificar(p, tol):
    """Douglas-Peucker en metros."""
    if len(p) < 3:
        return p
    a, b = p[0], p[-1]
    dx, dy = (b[0] - a[0]) * KX, (b[1] - a[1]) * KY
    largo = dx * dx + dy * dy
    peor, donde = 0, 0
    for i in range(1, len(p) - 1):
        x, y = (p[i][0] - a[0]) * KX, (p[i][1] - a[1]) * KY
        t = max(0, min(1, (x * dx + y * dy) / largo)) if largo else 0
        d = math.hypot(x - t * dx, y - t * dy)
        if d > peor:
            peor, donde = d, i
    if peor <= tol:
        return [a, b]
    return simplificar(p[:donde + 1], tol)[:-1] + simplificar(p[donde:], tol)


class Relaciones(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.vias, self.rio = {}, []

    def relation(self, r):
        if r.id in RELACIONES:
            self.vias[RELACIONES[r.id]] = [m.ref for m in r.members if m.type == 'w' and 'platform' not in m.role]


class Vias(osmium.SimpleHandler):
    def __init__(self, ids):
        super().__init__()
        self.ids, self.geo, self.darsena, self.grafo = ids, {}, [], {}

    def way(self, w):
        tren = w.tags.get('railway')
        if w.id not in self.ids and w.id != DARSENA and tren != 'rail':
            return
        p = [(round(n.lon, 6), round(n.lat, 6)) for n in w.nodes if n.location.valid()]
        if w.id == DARSENA:
            self.darsena = p
        if w.id in self.ids and tren not in ('platform', None):
            self.geo[w.id] = p
        if tren == 'rail':
            for a, b in zip(p, p[1:]):
                d = metros(a, b)
                self.grafo.setdefault(a, []).append((b, d))
                self.grafo.setdefault(b, []).append((a, d))


def camino(grafo, desde, hasta):
    """Dijkstra entre los nudos de vía más cercanos a cada punto."""
    a = min(grafo, key=lambda n: metros(n, desde))
    b = min(grafo, key=lambda n: metros(n, hasta))
    cola, previo, hecho = [(0, a, None)], {}, set()
    while cola:
        d, n, de = heapq.heappop(cola)
        if n in hecho:
            continue
        hecho.add(n)
        previo[n] = de
        if n == b:
            break
        for m, largo in grafo[n]:
            if m not in hecho:
                heapq.heappush(cola, (d + largo, m, n))
    if b not in previo:
        raise SystemExit('No hay vía hasta ' + str(hasta))
    salida = [b]
    while previo[salida[-1]]:
        salida.append(previo[salida[-1]])
    return salida


def encadenar(trozos):
    """Une los tramos en orden, dándoles la vuelta si hace falta."""
    linea = list(trozos[0])
    if len(trozos) > 1:
        sig = trozos[1]
        if min(metros(linea[0], sig[0]), metros(linea[0], sig[-1])) < min(metros(linea[-1], sig[0]), metros(linea[-1], sig[-1])):
            linea.reverse()
    for t in trozos[1:]:
        if metros(linea[-1], t[-1]) < metros(linea[-1], t[0]):
            t = t[::-1]
        hueco = metros(linea[-1], t[0])
        if hueco > 60:
            print('  hueco de', round(hueco), 'm en', t[0])
        linea += t[1:] if hueco < 1 else t
    return linea


r = Relaciones()
r.apply_file(PBF)
v = Vias({i for ids in r.vias.values() for i in ids})
v.apply_file(PBF, locations=True)

lineas = {}
for nombre, ids in sorted(r.vias.items()):
    linea = encadenar([v.geo[i] for i in ids if i in v.geo])
    if nombre == 'C1':
        # La relación va de Utrera a Lora: Lebrija queda delante.
        linea = camino(v.grafo, linea[0], LEBRIJA) + linea[1:]
    corta = simplificar(linea, 4)
    km = sum(metros(a, b) for a, b in zip(linea, linea[1:])) / 1000
    print(nombre, len(linea), '->', len(corta), 'puntos,', round(km, 1), 'km')
    lineas[nombre] = [[round(x, 5), round(y, 5)] for x, y in corta]

rio = [[round(x, 5), round(y, 5)] for x, y in simplificar(v.darsena, 4) if BARCOS[0] < y < BARCOS[1]]
print('río', len(rio), 'puntos')
SALIDA.write_text(json.dumps({'lineas': lineas, 'rio': rio}, separators=(',', ':')) + '\n')
print(SALIDA, SALIDA.stat().st_size, 'bytes')
