// La campana de la web: mismo orden y mismos destinos que la app
// (`avisosParaCampana` y `DestinoDeTarjeta`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

await import('../ahora/campana.js');
const { ordenar, destino } = globalThis.SeviCampana;

test('los avisos delante de lo de temporada, y sin caducados', () => {
  const filas = [
    { id: 1, icono: '👑', hasta: '2027-01-05T22:30:00+01:00' },
    { id: 2, icono: null, hasta: '2027-01-03T10:00:00+01:00' },
    { id: 3, icono: null, hasta: '2027-01-01T10:00:00+01:00' },
    { id: 4, icono: ' ', hasta: '2027-01-04T10:00:00+01:00' },
  ];
  assert.deepEqual(ordenar(filas, new Date('2027-01-02T09:00:00+01:00')).map((a) => a.id), [2, 4, 1]);
});

test('lleva a la página de la web que toca, y a nada raro', () => {
  assert.equal(destino('/cabalgata'), '/cabalgata/');
  assert.equal(destino('/especial/nino-2027'), '/loteria-nino/');
  assert.equal(destino('https://sevitime.com/loteria/'), '/loteria/');
  assert.equal(destino('https://www.aemet.es/x'), 'https://www.aemet.es/x');
  for (const malo of ['javascript:alert(1)', 'http://x.es', '/admin', '/semana-santa', 'constructor', '', null]) {
    assert.equal(destino(malo), null, String(malo));
  }
  for (const r of ['/transporte', '/eventos', '/noticias', '/rutas', '/cabalgata', '/cronologia',
    '/farmacias-guardia', '/gasolineras', '/en-vivo', '/gratis', '/tiendas-festivos', '/especial/nino-2027']) {
    assert.ok(existsSync(new URL('..' + destino(r) + 'index.html', import.meta.url)), r);
  }
});
