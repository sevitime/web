// Escribe en tiendas-festivos/index.html la lista de días de 2026 y 2027
// (entre las marcas <!-- calendario --> y <!-- /calendario -->), sacada de
// tiendas-festivos/calendario.js. Va escrita en el HTML y no pintada con
// JavaScript para que Google la lea a la primera.
//
//   node tool/generar_tiendas.mjs              reescribe el HTML
//   node tool/generar_tiendas.mjs --comprobar  sale con 1 si no está al día
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

await import('../tiendas-festivos/calendario.js');
const C = globalThis.SeviComercio;

export function bloque() {
  const anios = [...new Set(C.APERTURAS.map((f) => f.slice(0, 4)))];
  const partes = [];
  for (const anio of anios) {
    const aperturas = C.APERTURAS.filter((f) => f.startsWith(anio));
    const festivos = Object.keys(C.FESTIVOS).filter((f) => f.startsWith(anio)).sort();
    const li = (f) => {
      const d = C.diaComercial(f);
      const etiqueta = d.festivo ? ': <span class="tf-festivo">' + d.festivo + '</span>' : '';
      const nombre = C.nombreDia(f);
      return `      <li data-fecha="${f}">${nombre[0].toUpperCase() + nombre.slice(1)}${etiqueta}</li>`;
    };
    partes.push(
      `  <section class="tf-anio" aria-labelledby="tf-${anio}">`,
      `    <h2 id="tf-${anio}">${anio}</h2>`,
      `    <h3>Domingos y festivos en que pueden abrir todas las tiendas</h3>`,
      `    <ul class="tf-lista">`,
      ...aperturas.map(li),
      `    </ul>`,
      `    <h3>Festivos en Sevilla capital</h3>`,
      `    <ul class="tf-lista">`,
      ...festivos.map((f) => {
        const abre = C.diaComercial(f).apertura;
        return li(f).replace('</li>', abre ? ' · abren</li>' : ' · cierran las grandes</li>');
      }),
      `    </ul>`,
      `  </section>`,
    );
  }
  return partes.join('\n');
}

const RUTA = fileURLToPath(new URL('../tiendas-festivos/index.html', import.meta.url));

export function conBloque(html) {
  return html.replace(/<!-- calendario -->[\s\S]*?<!-- \/calendario -->/,
    () => `<!-- calendario -->\n${bloque()}\n<!-- /calendario -->`);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const html = readFileSync(RUTA, 'utf8');
  const nuevo = conBloque(html);
  if (process.argv.includes('--comprobar')) {
    if (nuevo !== html) { console.error('La lista de tiendas-festivos/index.html no está al día: node tool/generar_tiendas.mjs'); process.exit(1); }
    console.log('Lista de tiendas al día.');
  } else if (nuevo !== html) {
    writeFileSync(RUTA, nuevo);
    console.log('Lista de tiendas reescrita.');
  }
}
