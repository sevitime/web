// Los pines del mapa salían solo si la lista de sitios ganaba la carrera al
// mapa: si no, la capa se montaba vacía o no se montaba (29-dic-2026).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const html = readFileSync('mapa/index.html', 'utf8');
const trozo = html.slice(html.indexOf('  function montarCapaSitios()'), html.indexOf('  function quitarCapaSitios()'));

function montar({ lista, listo }) {
  const e = { fuente: false, pintado: 0, idle: [], listo };
  const map = {
    getSource: () => e.fuente, isStyleLoaded: () => e.listo,
    addSource() { e.fuente = true; }, addLayer() {}, once: (_, f) => e.idle.push(f),
  };
  const f = new Function('map', 'e', 'lista', `let lugaresCargados = lista, sitiosVisibles = true, esperandoMapa = false;
    const prefiereOscuro = {}, COLECCION_VACIA = {}; const pintarSitios = () => { e.pintado++; };
    ${trozo}; return { montarCapaSitios, llega: (l) => { lugaresCargados = l; } };`)(map, e, lista);
  return { e, ...f };
}

test('el mapa listo antes que los sitios: no se monta vacía y luego sí se pinta', () => {
  const m = montar({ lista: null, listo: true });
  m.montarCapaSitios();
  assert.equal(m.e.fuente, false);
  m.llega([{}]); m.montarCapaSitios();
  assert.equal(m.e.pintado, 1);
});

test('los sitios antes que el mapa: se espera una sola vez a que termine', () => {
  const m = montar({ lista: [{}], listo: false });
  m.montarCapaSitios(); m.montarCapaSitios();
  assert.equal(m.e.idle.length, 1);
  m.e.listo = true; m.e.idle[0]();
  assert.equal(m.e.pintado, 1);
});
