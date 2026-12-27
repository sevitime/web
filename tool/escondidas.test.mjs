// Lo escondido por falta de uso no vuelve a asomar, y es lo mismo que en la app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const leer = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const bloque = leer('nav.js').match(/SeviEscondidas = \{([\s\S]*?)\};/)[1];
const web = Object.fromEntries([...bloque.matchAll(/(\w+): (true|false)/g)].map((m) => [m[1], m[2]]));

test('cada función tiene su interruptor puesto donde sale', () => {
  const usos = {
    listas: ['amigos/amigos.js', 'lugar/guardar.js'], hoyMeApunto: ['amigos/amigos.js'],
    quedarAqui: ['lugar/ficha.js'], comentariosEvento: ['eventos/comunidad.js'],
    meHaServido: ['rutas/rutas.js'], fotosAmigos: ['amigos/amigos.js', 'lugar/ficha.js', 'perfil/perfil.js'],
  };
  assert.deepEqual(Object.keys(web).sort(), Object.keys(usos).sort());
  for (const [clave, ficheros] of Object.entries(usos)) {
    for (const f of ficheros) assert.ok(leer(f).includes('SeviEscondidas.' + clave), clave + ' en ' + f);
  }
  assert.match(leer('evento/_plantilla.html'), /class="evento-comentarios" hidden/);
  assert.match(leer('amigos/index.html'), /\.a-boton\[hidden\]/);
});

const dart = new URL('../../sevitime/lib/utils/escondidas.dart', import.meta.url);
test('los mismos que en la app', { skip: !existsSync(dart) }, () => {
  const app = Object.fromEntries([...readFileSync(dart, 'utf8').matchAll(/static bool (\w+) = (true|false);/g)].map((m) => [m[1], m[2]]));
  assert.deepEqual(web, app);
});
