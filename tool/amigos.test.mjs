// Amigos en la web (20-dic-2026): `/amigos/` y aceptar un enlace en
// `/amigo/?c=…`. Aquí se comprueba lo que no se ve sin sesión: que las
// páginas existen, que usan las mismas funciones del servidor que la app y
// que `/amigo/` ya trae `auth.js` para poder aceptar con cuenta.
//
//   node --test tool/amigos.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const leer = (f) => readFileSync(f, 'utf8');
const html = leer('amigos/index.html');
const js = leer('amigos/amigos.js');
const amigoHtml = leer('amigo/index.html');
const amigoJs = leer('amigo/amigo.js');

test('/amigos/ existe, no se indexa y trae sesión', () => {
  assert.match(html, /<title>Amigos — SeviTime<\/title>/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /src="\/auth\.js\?v=[0-9a-f]{8}"/);
  assert.match(html, /src="\/amigos\/amigos\.js\?v=[0-9a-f]{8}"/);
  for (const id of ['sin-sesion', 'con-sesion', 'solicitudes', 'amigos-lista', 'pedidas', 'buscar', 'enlace', 'por-apodo']) {
    assert.match(html, new RegExp('id="' + id + '"'), id);
  }
});

test('usa las mismas funciones del servidor que la app', () => {
  for (const fn of ['fn_mis_amigos', 'fn_responder_amistad', 'fn_quitar_amigo',
    'fn_buscar_amigos', 'fn_pedir_amistad_por_apodo', 'fn_mi_codigo_amigo',
    'fn_por_apodo', 'fn_normas_aceptadas', 'fn_aceptar_normas']) {
    assert.ok(js.includes("'" + fn + "'"), fn);
  }
  // Nunca nombres de usuario con innerHTML.
  assert.doesNotMatch(js, /innerHTML/);
});

test('/amigo/ acepta el enlace en la web, con o sin sesión', () => {
  assert.match(amigoHtml, /src="\/auth\.js\?v=[0-9a-f]{8}"/);
  assert.match(amigoHtml, /id="acciones"/);
  assert.match(amigoJs, /fn_aceptar_codigo_amigo/);
  assert.match(amigoJs, /Aceptar con Google/);
  assert.match(amigoJs, /signInWithOAuth/);
});

test('se llega desde el menú, la cabecera con sesión y Tu perfil', () => {
  assert.match(leer('nav.js'), /'\/amigos\/', 'Amigos'/);
  assert.match(leer('auth.js'), /amigos\.href = '\/amigos\/'/);
  assert.match(leer('tu-perfil/index.html'), /href="\/amigos\/"/);
});
