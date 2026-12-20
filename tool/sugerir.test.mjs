// Lo que la web manda al sugerir un sitio.
//
// Hasta el 5-nov-2026 mandaba menos que la app, y dos campos de menos tenían
// consecuencias: sin `tapas`, un bar sugerido desde la web no entraba nunca
// en «Dónde tapear»; y con `punto_origen` siempre en `'web'`, quien modera no
// sabía si el punto venía del GPS en la puerta o de una chincheta en el mapa,
// que es justo lo que decide si se fía para plantar el nodo en OSM.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

function cargar({ consentir = true, fallaSubida = false } = {}) {
  const enviado = [];
  const subidas = [];
  const lienzos = [];
  const sb = {
    from: () => ({
      insert: (fila) => {
        enviado.push(fila);
        return Promise.resolve({ error: null });
      },
    }),
    storage: {
      from: () => ({
        upload: (ruta, archivo, opciones) => {
          subidas.push({ ruta, archivo, opciones });
          return Promise.resolve({ error: fallaSubida ? new Error('no') : null });
        },
        getPublicUrl: (ruta) => ({ data: { publicUrl: 'https://sevitime.com/fotos/' + ruta } }),
        remove: () => Promise.resolve({ error: null }),
      }),
    },
  };
  const window = {
    SeviFotos: { asegurar: async () => consentir },
  };
  const contexto = vm.createContext({
    window,
    localStorage: { getItem: () => null, setItem: () => {} },
    crypto: { randomUUID: () => 'id-de-prueba' },
    console,
    confirm: () => true,
    createImageBitmap: async () => ({ width: 2000, height: 1000, close() {} }),
    document: {
      createElement: () => {
        const c = {
          width: 0, height: 0,
          getContext: () => ({ drawImage() {} }),
          toBlob: (cb) => cb(new Uint8Array([1, 2, 3])),
        };
        lienzos.push(c);
        return c;
      },
    },
  });
  vm.runInContext(
    readFileSync(new URL('../sugerir.js', import.meta.url), 'utf8'),
    contexto,
  );
  return { S: window.SeviSugerir, sb, enviado, subidas, lienzos };
}

const base = (sb) => ({
  nombre: 'Bar Pepe',
  tipo: 'bar',
  lat: 37.39,
  lon: -5.99,
  deviceId: 'yo',
  cercanos: [],
  sb,
});

test('las tapas viajan cuando el tipo las admite', async () => {
  const { S, sb, enviado } = cargar();
  const r = await S.enviar({ ...base(sb), tapas: true });
  assert.equal(r.ok, true);
  assert.equal(enviado[0].tapas, true);
});

test('en un tipo que no lleva tapas, el campo no se manda', async () => {
  // En una heladería la pregunta sobra, igual que en la app
  // (`tipoConTapas`: solo bar y restaurante).
  const { S, sb, enviado } = cargar();
  await S.enviar({ ...base(sb), tipo: 'ice_cream', tapas: true });
  assert.equal('tapas' in enviado[0], false);
});

test('sin marcar las tapas tampoco se manda', async () => {
  const { S, sb, enviado } = cargar();
  await S.enviar(base(sb));
  assert.equal('tapas' in enviado[0], false);
});

test('el origen del punto distingue el GPS de la chincheta', async () => {
  const { S, sb, enviado } = cargar();
  await S.enviar({ ...base(sb), puntoOrigen: 'gps' });
  assert.equal(enviado[0].punto_origen, 'gps');

  await S.enviar({ ...base(sb), nombre: 'Bar Dos', puntoOrigen: 'mapa' });
  assert.equal(enviado[1].punto_origen, 'mapa');
});

test('un origen que no existe no se inventa: queda en web', async () => {
  const { S, sb, enviado } = cargar();
  await S.enviar({ ...base(sb), puntoOrigen: 'telepatía' });
  assert.equal(enviado[0].punto_origen, 'web');
});

test('la calidad del fix viaja si el navegador la da', async () => {
  const { S, sb, enviado } = cargar();
  await S.enviar({
    ...base(sb),
    puntoOrigen: 'gps',
    precisionM: 12.5,
    tomadoEl: Date.UTC(2026, 10, 5, 10, 30),
  });
  assert.equal(enviado[0].gps_precision_m, 12.5);
  assert.equal(enviado[0].gps_fix_el, '2026-11-05T10:30:00.000Z');
});

test('una chincheta no manda precisión de GPS', async () => {
  // El punto lo puso una persona con el dedo: no hay fix que medir, y decir
  // que lo hay sería mentirle a quien modera.
  const { S, sb, enviado } = cargar();
  await S.enviar({ ...base(sb), puntoOrigen: 'mapa', precisionM: 12.5 });
  assert.equal('gps_precision_m' in enviado[0], false);
});

test('la foto se sube a la carpeta de la cuenta y viaja en la sugerencia', async () => {
  const { S, sb, enviado, subidas, lienzos } = cargar();
  const r = await S.enviar({
    ...base(sb),
    foto: { size: 1000 }, fotoUid: 'cuenta-1', fotoWebAutorizada: true,
  });
  assert.equal(r.ok, true);
  assert.equal(r.fotoFallo, false);
  // Original a 1280 px y miniatura a 640 px, con `_t` antes de la extensión.
  assert.equal(subidas.length, 2);
  assert.match(subidas[0].ruta, /^cuenta-1\/\d+\.jpg$/);
  assert.equal(subidas[1].ruta, subidas[0].ruta.replace(/\.jpg$/, '_t.jpg'));
  assert.equal(subidas[0].opciones.contentType, 'image/jpeg');
  assert.equal(subidas[1].opciones.contentType, 'image/jpeg');
  assert.equal(lienzos[0].width, 1280);
  assert.equal(lienzos[0].height, 640);
  assert.equal(lienzos[1].width, 640);
  assert.equal(lienzos[1].height, 320);
  assert.equal(enviado[0].foto_url, 'https://sevitime.com/fotos/' + subidas[0].ruta);
  assert.equal(enviado[0].foto_web_autorizada, true);
});

test('si la subida de la foto falla, la sugerencia va igual y se dice', async () => {
  const { S, sb, enviado } = cargar({ fallaSubida: true });
  const r = await S.enviar({ ...base(sb), foto: { size: 1000 }, fotoUid: 'cuenta-1' });
  assert.equal(r.ok, true);
  assert.equal(r.fotoFallo, true);
  assert.equal('foto_url' in enviado[0], false);
  assert.equal('foto_web_autorizada' in enviado[0], false);
});

test('si no se acepta el aviso de fotos, no se manda nada', async () => {
  const { S, sb, enviado, subidas } = cargar({ consentir: false });
  const r = await S.enviar({ ...base(sb), foto: { size: 1000 }, fotoUid: 'cuenta-1' });
  assert.equal(r.cancelado, true);
  assert.equal(enviado.length, 0);
  assert.equal(subidas.length, 0);
});

test('sin foto no se manda foto_url ni el permiso de la web', async () => {
  const { S, sb, enviado, subidas } = cargar();
  await S.enviar(base(sb));
  assert.equal(subidas.length, 0);
  assert.equal('foto_url' in enviado[0], false);
  assert.equal('foto_web_autorizada' in enviado[0], false);
});

test('sin sesión no se envía la sugerencia', async () => {
  const { S } = cargar();
  const r = await S.enviar({ ...base(null) });
  assert.match(r.error, /Entra con Google/);
});
