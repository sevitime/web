// La ficha de un sitio carga primero los datos y pide MapLibre después del
// primer pintado. Antes el CSS y los dos scripts del mapa iban en el <head>
// (270 KB) y los datos esperaban al `load`. Lighthouse móvil: 75 → ~95.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const molde = readFileSync('lugar/index.html', 'utf8');
const ficha = readFileSync('lugar/ficha.js', 'utf8');
const css = readFileSync('lugar/ficha.css', 'utf8');
const generada = readFileSync('sitio/el-rinconcillo/index.html', 'utf8');

test('el mapa no va en el HTML de la ficha (ni en las páginas generadas)', () => {
  for (const html of [molde, generada]) {
    assert.doesNotMatch(html, /maplibre-gl\.css/);
    assert.doesNotMatch(html, /maplibre-gl\.js/);
    assert.doesNotMatch(html, /pmtiles\.js/);
    assert.match(html, /src="\/mapa\/estilo-mapa\.js\?v=[0-9a-f]{8}"/);
  }
  assert.match(molde, /rel="preconnect" href="https:\/\/kdqiwhvtovafugpcrumf\.supabase\.co" crossorigin/);
});

test('ficha.js pide el mapa después del primer pintado y no espera al load para los datos', () => {
  assert.match(ficha, /const MAPA_JS = \['\/libs\/maplibre-gl\.js', '\/libs\/pmtiles\.js'\];/);
  assert.match(ficha, /css\.href = '\/libs\/maplibre-gl\.css';/);
  assert.match(ficha, /s\.async = false;/);
  assert.match(ficha, /requestIdleCallback\(cargarMapa, \{ timeout: 2500 \}\)/);
  assert.match(ficha, /function cargarDeLaFoto\(\) \{[\s\S]*?window\.sevitimeLugares\.cargarUno\(clave\)/);
  assert.match(ficha, /function arrancar\(\) \{[\s\S]*?pintar\(p\); pedirMapa\(\); \} else noEncontrado\(true\);/);
  assert.doesNotMatch(ficha, /window\.addEventListener\('load', function \(\) \{\s*pintarMapa\(\);/);
});

test('la ficha lee los eventos por REST sin cargar supabase-js (216 KB)', () => {
  assert.match(ficha, /pedir\('eventos\?select=\*'/);
  assert.doesNotMatch(ficha, /conSupabase\(function \(\) \{ pintarEventos\(p\); \}\)/);
  assert.doesNotMatch(ficha, /cliente\.from\('eventos'\)/);
});

test('las páginas generadas traen el sitio en data-sitio y la ficha lo pinta sin cargar()', () => {
  assert.match(generada, /<html lang="es" data-k="[^"]+" data-sitio="/);
  assert.match(ficha, /function sitioIncrustado\(\)/);
  assert.match(ficha, /const incrustado = sitioIncrustado\(\);[\s\S]*?pintar\(incrustado\);\s*pedirMapa\(\);/);
});

test('/lugar/?k=… lee data-sitio de su página generada antes de bajar la foto', () => {
  assert.match(ficha, /function leerIndice\(\)/);
  assert.match(ficha, /function cargarDePaginaGenerada\(\)/);
  assert.match(ficha, /return dePagina \|\| cargarDeLaFoto\(\);/);
  assert.match(ficha, /fetch\('\/sitio\/' \+ encodeURIComponent\(slug\) \+ '\/'\)/);
});

test('el hueco del mapa reserva su alto mientras carga la librería', () => {
  assert.match(css, /#mapa-sitio \{[^}]*height: 260px;[^}]*background: var\(--superficie\);/);
});

test('/lugar/?k=… no enseña la ficha vacía antes de tiempo (CLS)', () => {
  assert.match(css, /html:not\(\[data-k\]\) #ficha \{ display: none; \}/);
  assert.match(ficha, /function pintar\(p\) \{[\s\S]{0,220}?ficha\.style\.display = 'block';/);
});
