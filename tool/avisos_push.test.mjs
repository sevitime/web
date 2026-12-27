// Los avisos push de la web los recibe `sw.js` y llevan adonde en la app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const leer = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

function worker(ventanas = []) {
  const oyentes = {};
  const vistos = [];
  const abiertas = [];
  const self = {
    addEventListener: (n, f) => { oyentes[n] = f; },
    location: { origin: 'https://sevitime.com' },
    registration: { showNotification: async (t, o) => { vistos.push([t, o]); } },
    clients: { matchAll: async () => ventanas, openWindow: async (u) => { abiertas.push(u); } },
  };
  new Function('self', 'caches', 'fetch', leer('sw.js'))(self, {}, () => {});
  const lanzar = async (n, e) => { let p; oyentes[n]({ ...e, waitUntil: (x) => { p = x; } }); await p; };
  const tocar = (payload) => lanzar('notificationclick', { notification: { close() {}, data: { payload } } });
  return { vistos, abiertas, lanzar, tocar };
}

test('enseña el aviso que manda Firebase, y siempre enseña algo', async () => {
  const w = worker();
  await w.lanzar('push', { data: { json: () => ({ notification: { title: 'A', body: 'B' }, data: { payload: 'buzon' } }) } });
  assert.equal(w.vistos[0][0], 'A');
  assert.equal(w.vistos[0][1].body, 'B');
  assert.equal(w.vistos[0][1].data.payload, 'buzon');
  await w.lanzar('push', { data: { json() { throw new Error('roto'); } } });
  await w.lanzar('push', { data: null });
  assert.equal(w.vistos.length, 3);
});

test('cada aviso abre su página, y lo desconocido, Explorar', async () => {
  for (const [payload, url] of [
    ['planes_finde', '/eventos/'], ['transporte', '/transporte/'], ['novedades_semana', '/cronologia/'],
    ['evento:Día & noche', '/eventos/?nombre=D%C3%ADa%20%26%20noche'], ['ruta:12', '/rutas/?id=12'],
    ['plan:ab-1', '/plan/?p=ab-1'], ['foto:3', '/amigos/'], ['', '/explorar/'], ['https://malo.example', '/explorar/'],
    ['constructor', '/explorar/'],
  ]) {
    const w = worker();
    await w.tocar(payload);
    assert.deepEqual(w.abiertas, [url], payload);
  }
});

test('las páginas adonde llevan existen', () => {
  for (const [, ruta] of leer('sw.js').matchAll(/: '(\/[a-z-]+\/)[^']*'/g)) {
    assert.ok(existsSync(new URL('..' + ruta + 'index.html', import.meta.url)), ruta);
  }
});

test('reutiliza la ventana abierta y, si no se deja, abre otra', async () => {
  const idas = [];
  const buena = { url: 'https://sevitime.com/', navigate: async (u) => { idas.push(u); return buena; }, focus: async () => {} };
  const w = worker([buena]);
  await w.tocar('buzon');
  assert.deepEqual([idas, w.abiertas], [['/buzon/'], []]);
  const ajena = { url: 'https://sevitime.com/', navigate: async () => { throw new TypeError(); }, focus: async () => {} };
  const w2 = worker([ajena]);
  await w2.tocar('buzon');
  assert.deepEqual(w2.abiertas, ['/buzon/']);
});

test('solo un worker en la raíz', () => {
  for (const f of ['avisos.js', 'nav.js']) {
    for (const [, sw] of leer(f).matchAll(/serviceWorker\.register\('([^']+)'/g)) assert.equal(sw, '/sw.js', f);
  }
});
