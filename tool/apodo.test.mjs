// El editor del apodo en la web (`perfil/apodo.js`): las mismas reglas y
// textos que `lib/utils/nombre_publico.dart` de la app.
//
//   node --test tool/apodo.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

function cargar() {
  const ctx = { window: {}, document: {}, console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync('perfil/apodo.js', 'utf8'), ctx);
  return ctx.window.SeviApodo;
}
const A = cargar();

test('normaliza como la app: sin sobrar espacios fuera ni dentro', () => {
  assert.equal(A.normalizar('  Selu   G.  '), 'Selu G.');
  assert.equal(A.normalizar(undefined), '');
});

test('valida formato y longitud', () => {
  assert.equal(A.validar('Selu G.'), 'ok');
  assert.equal(A.validar('  Selu  '), 'ok');
  assert.equal(A.validar('ab'), 'invalido');
  assert.equal(A.validar('Selu-'), 'invalido');
  assert.equal(A.validar('-Selu'), 'invalido');
  assert.equal(A.validar('Selu_G'), 'ok');
  assert.equal(A.validar('a'.repeat(24)), 'ok');
  assert.equal(A.validar('a'.repeat(25)), 'invalido');
});

test('los nombres reservados no valen, aunque se disfracen', () => {
  for (const n of ['SeviTime', 'admin', 'Moderador', 's.o.p.o.r.t.e', 'UsuariodeSevitime']) {
    assert.equal(A.validar(n), 'reservado', n);
  }
});

test('los textos son los de la app', () => {
  assert.equal(A.mensaje('ok'), 'Disponible');
  assert.equal(A.mensaje('ocupado'), 'Ya lo está usando otra persona');
  assert.equal(A.mensaje('reservado'), 'Ese apodo está reservado, elige otro');
  assert.equal(A.mensaje('ofensivo'), 'Ese apodo no se puede usar, elige otro');
  assert.equal(A.mensaje('espera'),
    'Ya lo cambiaste hace poco; podrás volver a cambiarlo más adelante');
  assert.equal(A.mensaje('invalido'),
    'Entre 3 y 24 caracteres: letras, números, espacio, punto, guion o guion bajo');
});

test('propone el de Google sin escribirlo solo', () => {
  assert.equal(A.sugerencia('Selu Galíndez'), 'Selu G.');
  assert.equal(A.sugerencia('Madonna'), 'Madonna');
  assert.equal(A.sugerencia(''), null);
});

test('el editor se monta donde hace falta y ya no manda a la app', () => {
  for (const f of ['amigos/index.html', 'perfil/index.html', 'plan/crear/index.html', 'tu-perfil/index.html']) {
    assert.match(readFileSync(f, 'utf8'), /\/perfil\/apodo\.js\?v=[0-9a-f]{8}/, f);
  }
  assert.match(readFileSync('amigos/amigos.js', 'utf8'), /SeviApodo\.montar/);
  assert.doesNotMatch(readFileSync('amigos/amigos.js', 'utf8'), /apodo en la app de SeviTime/);
  assert.match(readFileSync('perfil/amistad.js', 'utf8'), /SeviApodo\.montar/);
  assert.doesNotMatch(readFileSync('perfil/amistad.js', 'utf8'), /nombre en la app de SeviTime/);
  assert.match(readFileSync('plan/crear/crear.js', 'utf8'), /SeviApodo\.montar/);
  assert.match(readFileSync('tu-perfil/tu-perfil.js', 'utf8'), /SeviApodo\.montar/);
});
