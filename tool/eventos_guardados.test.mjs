// Los eventos guardados en la cuenta. Mismos casos que `eventosGuardados` en
// la app (eventos_guardados_provider.dart).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leer = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
await import('../eventos/secciones.js');
const js = leer('guardados/guardados.js');
const cuerpo = js.match(/function eventosGuardados[\s\S]*?\n  \}\n/)[0];
const eventosGuardados = new Function('window', cuerpo + 'return eventosGuardados;')({ SeviSecciones: globalThis.SeviSecciones });

test('los marcados que no han terminado, por fecha y sin repetir la obra', () => {
  const ahora = Date.parse('2026-12-27T12:00:00Z');
  const e = (nombre, inicio, fin) => ({ nombre, inicio, fin });
  const r = eventosGuardados([
    e('Obra', '2027-01-20T19:00:00Z'), e('Obra', '2027-01-10T19:00:00Z'), e('Obra', '2026-12-01T19:00:00Z'),
    e('Otro', '2026-12-30T19:00:00Z'), e('Pista de hielo ', '2026-12-01T10:00:00Z', '2027-01-06T20:00:00Z'),
    e('Ya pasó', '2026-12-20T19:00:00Z'),
  ], new Set(['Obra', 'Ya pasó', 'Pista de hielo']), ahora);
  assert.deepEqual(r.map((x) => [x.nombre, x.inicio]), [
    ['Pista de hielo ', '2026-12-01T10:00:00Z'], ['Obra', '2027-01-10T19:00:00Z']]);
});

test('la política de privacidad cuenta que se guardan', () => {
  assert.match(leer('privacidad/index.html'), /Eventos guardados en la web/);
});
