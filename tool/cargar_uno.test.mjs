// `cargarUno(clave)` es el camino de la ficha: mismo resultado que `cargar`
// para un sitio, sin convertir ni juntar los 8.900 de la foto. Lo que se
// prueba aquí es el camino de `lugares.js`, sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function montar({ elements = [], manuales = [], ocultos = [], datos = [] } = {}) {
  const ctx = {
    console,
    window: {},
    AbortController,
    setTimeout,
    clearTimeout,
    localStorage: { getItem: () => null, setItem: () => {} },
    fetch: async function (url) {
      const u = String(url);
      if (u.includes('lugares-sevilla.json')) {
        return { ok: true, json: async () => ({ generada: '2026-12-20', elements }) };
      }
      if (u.includes('fn_mapa_al_dia')) return { ok: true, json: async () => [] };
      if (u.includes('lugares_manuales?activo')) return { ok: true, json: async () => manuales };
      if (u.includes('lugares_ocultos')) return { ok: true, json: async () => ocultos };
      if (u.includes('place_ratings')) return { ok: true, json: async () => [] };
      if (u.includes('fusiones_lugares')) return { ok: true, json: async () => [] };
      if (u.includes('datos_lugares')) return { ok: true, json: async () => datos };
      if (u.includes('lugares_manuales?select=id')) return { ok: true, json: async () => [] };
      return { ok: true, json: async () => [] };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync('lugares.js', 'utf8'), ctx);
  return ctx.window.sevitimeLugares;
}

const rinconcillo = {
  type: 'node', id: 10, lat: 37.39334, lon: -5.98829,
  tags: { name: 'El Rinconcillo', amenity: 'bar', phone: '+34 954 223 183' },
};
const lejano = {
  type: 'node', id: 11, lat: 37.50000, lon: -5.80000,
  tags: { name: 'Bar Lejano', amenity: 'bar' },
};

test('cargarUno devuelve el sitio pedido y aplica los datos propios', async () => {
  const api = montar({
    elements: [rinconcillo, lejano],
    datos: [{ alta_id: null, nombre: 'El Rinconcillo', tipo: 'bar', lat: 37.39334, lon: -5.98829,
      osm_type: 'node', osm_id: 10, telefono: '', web: 'https://rinconcillo.es',
      horario: '', descripcion: 'Bar histórico', imagen_url: null, sin_imagen: false }],
  });
  const p = await api.cargarUno('37.39334_-5.98829');
  assert.equal(p.nombre, 'El Rinconcillo');
  assert.equal(p.web, 'https://rinconcillo.es');
  assert.equal(p.descripcion, 'Bar histórico');
});

test('cargarUno no devuelve un sitio que no cae en la clave pedida', async () => {
  const api = montar({ elements: [rinconcillo, lejano] });
  assert.equal(await api.cargarUno('37.39335_-5.98829'), null);
});

test('cargarUno respeta los ocultos', async () => {
  const api = montar({
    elements: [rinconcillo],
    ocultos: [{ nombre_lugar: 'El Rinconcillo', lat: 37.39334, lon: -5.98829,
      osm_type: 'node', osm_id: 10 }],
  });
  assert.equal(await api.cargarUno('37.39334_-5.98829'), null);
});

test('cargarUno encuentra un alta manual sin ficha en OSM', async () => {
  const api = montar({
    manuales: [{ nombre: 'Bar Nuevo', tipo: 'bar', lat: 37.40001, lon: -5.99001,
      telefono: '', web: '', horario: '' }],
  });
  const p = await api.cargarUno('37.40001_-5.99001');
  assert.equal(p.nombre, 'Bar Nuevo');
  assert.equal(p.tipo, 'bar');
});

test('cargarUno con una clave que no es clave no pide nada', async () => {
  const api = montar({ elements: [rinconcillo] });
  assert.equal(await api.cargarUno('no-es-una-clave'), null);
});
