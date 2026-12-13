// El botón de amistad de /perfil/: qué enseña en cada caso y a qué función
// llama. Con un documento de mentira, sin navegador.
import assert from 'node:assert/strict';
import { test } from 'node:test';

class Nodo {
  constructor(tag) { this.tag = tag; this.hijos = []; this.oyentes = {}; this.className = ''; this._t = ''; }
  set textContent(t) { this._t = t; this.hijos = []; }
  get textContent() { return this._t + this.hijos.map((h) => h.textContent ?? h).join(''); }
  append(...n) { this.hijos.push(...n); }
  setAttribute() {}
  focus() {}
  addEventListener(que, f) { this.oyentes[que] = f; }
  todos() { return this.hijos.flatMap((h) => (h instanceof Nodo ? [h, ...h.todos()] : [])); }
  querySelector(c) { return this.todos().find((n) => ('.' + n.className).includes(c)); }
  boton() { return this.todos().find((n) => n.tag === 'button'); }
}
globalThis.window = globalThis;
globalThis.document = { createElement: (t) => new Nodo(t) };
await import('../perfil/amistad.js');

const pausa = () => new Promise((r) => setTimeout(r, 5));

async function abrir({ amigos = [], normas = true, yo = 'Ana', fallo } = {}) {
  const llamadas = [];
  const rpc = async (f, datos) => {
    llamadas.push([f, datos]);
    if (f === 'fn_mi_perfil') return { data: yo ? [{ nombre_publico: yo }] : [] };
    if (f === 'fn_mis_amigos') return { data: amigos };
    if (f === 'fn_normas_aceptadas') return { data: normas };
    if (f === 'fn_pedir_amistad_por_apodo') return fallo ? { error: fallo } : { data: 'pedida' };
    return { data: true };
  };
  globalThis.SEVI = {
    onAuth: [],
    sb: { rpc, auth: { getSession: async () => ({ data: { session: { user: { id: yo } } } }) } },
  };
  const caja = new Nodo('div');
  globalThis.SeviAmistad.iniciar({ nombre: 'Curro' }, caja);
  await pausa();
  return { caja, llamadas, pulsar: async () => { caja.boton().oyentes.click(); await pausa(); } };
}

test('a quien no es amigo se le pide', async () => {
  const { caja, llamadas, pulsar } = await abrir();
  assert.equal(caja.boton().textContent, 'Añadir amigo');
  await pulsar();
  assert.deepEqual(llamadas.at(-1), ['fn_pedir_amistad_por_apodo', { p_nombre: 'Curro' }]);
  assert.equal(caja.textContent, 'Solicitud enviada');
});

test('si me lo ha pedido, se acepta', async () => {
  const { caja, llamadas, pulsar } = await abrir({ amigos: [{ id: 7, nombre: 'curro', estado: 'me_pide' }] });
  assert.equal(caja.boton().textContent, 'Aceptar amistad');
  await pulsar();
  assert.deepEqual(llamadas.at(-1), ['fn_responder_amistad', { p_id: 7, p_si: true }]);
  assert.equal(caja.textContent, 'Sois amigos');
});

test('amigos: ningún botón; y en mi perfil, nada', async () => {
  const a = await abrir({ amigos: [{ id: 7, nombre: 'Curro', estado: 'amigos' }] });
  assert.equal(a.caja.textContent, 'Sois amigos');
  assert.equal(a.caja.boton(), undefined);
  assert.equal((await abrir({ yo: 'Curro' })).caja.textContent, '');
});

test('sin las normas aceptadas, primero la casilla', async () => {
  const { caja, llamadas, pulsar } = await abrir({ normas: false });
  await pulsar();
  assert.equal(caja.boton().textContent, 'Empezar');
  assert.equal(caja.boton().disabled, true);
  assert.ok(!llamadas.some(([f]) => f === 'fn_pedir_amistad_por_apodo'));
  const casilla = caja.todos().find((n) => n.tag === 'input');
  casilla.checked = true;
  casilla.oyentes.change();
  assert.equal(caja.boton().disabled, false);
  await pulsar();
  assert.deepEqual(llamadas.slice(-2).map(([f]) => f), ['fn_aceptar_normas', 'fn_pedir_amistad_por_apodo']);
  assert.equal(caja.textContent, 'Solicitud enviada');
});

test('el porqué del servidor se enseña', async () => {
  const { caja, pulsar } = await abrir({ fallo: { code: 'P0001', message: 'no se puede' } });
  await pulsar();
  assert.equal(caja.querySelector('.perfil-aviso').textContent, 'No se puede.');
  assert.equal(caja.boton().textContent, 'Añadir amigo');
});
