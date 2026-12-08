// Escribe en la web los datos de la Cabalgata desde la app:
//  - el bloque DATOS de cabalgata/recorrido.js, y
//  - la lista de calles y horas de cabalgata/index.html (entre
//    <!-- recorrido --> y <!-- /recorrido -->), escrita en el HTML para que
//    Google la lea sin JavaScript.
// La fuente es test/fixtures/cabalgata_2027.json del repo de la app, el mismo
// JSON que va en app_config. RUTA_CABALGATA cambia la ruta.
//
//   node tool/generar_cabalgata.mjs              reescribe
//   node tool/generar_cabalgata.mjs --comprobar  sale con 1 si no está al día
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const RAIZ = resolve(fileURLToPath(import.meta.url), '../..');
export const RUTA_APP = process.env.RUTA_CABALGATA ||
  resolve(RAIZ, '../sevitime/test/fixtures/cabalgata_2027.json');

const escapar = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const horaTexto = (h) => h.replace(/^0/, '');

export function lista(datos) {
  const n = datos.tramos.length;
  return datos.tramos.map((t, i) => {
    const nombre = i === 0 ? 'Sale de ' + t.n : i === n - 1 ? t.n + ' (termina)' : t.n;
    const clase = t.o ? ' class="cb-oficial"' : '';
    return `    <li data-i="${i}"${clase}><span class="cb-hora">${horaTexto(t.h)}</span> <span class="cb-calle">${escapar(nombre)}</span></li>`;
  }).join('\n');
}

export function generar(datos, js, html) {
  const js2 = js.replace(/\/\/ datos\n[\s\S]*?\/\/ \/datos/,
    () => `// datos\n  const DATOS = ${JSON.stringify(datos)};\n  // /datos`);
  const html2 = html.replace(/<!-- recorrido -->[\s\S]*?<!-- \/recorrido -->/,
    () => `<!-- recorrido -->\n  <ol class="cb-lista" id="cb-lista">\n${lista(datos)}\n  </ol>\n` +
      (datos.nota ? `  <p class="cb-nota">${escapar(datos.nota)}</p>\n` : '') +
      `  <!-- /recorrido -->`);
  return { js: js2, html: html2 };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const datos = JSON.parse(readFileSync(RUTA_APP, 'utf8'));
  const rjs = resolve(RAIZ, 'cabalgata/recorrido.js');
  const rhtml = resolve(RAIZ, 'cabalgata/index.html');
  const js = readFileSync(rjs, 'utf8'), html = readFileSync(rhtml, 'utf8');
  const nuevo = generar(datos, js, html);
  if (process.argv.includes('--comprobar')) {
    if (nuevo.js !== js || nuevo.html !== html) {
      console.error('La Cabalgata no está al día: node tool/generar_cabalgata.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(rjs, nuevo.js);
    writeFileSync(rhtml, nuevo.html);
  }
}
