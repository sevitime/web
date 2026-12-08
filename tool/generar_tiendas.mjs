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

const mayuscula = (t) => t[0].toUpperCase() + t.slice(1);
// «8 de diciembre», sin el día de la semana: para la tabla de pueblos.
const corta = (f) => C.nombreDia(f).replace(/^\S+ /, '');

export function bloque() {
  const anios = [...new Set(C.APERTURAS_JUNTA.map((f) => f.slice(0, 4)))];
  const partes = [];
  for (const anio of anios) {
    const aperturas = C.APERTURAS_JUNTA.filter((f) => f.startsWith(anio));
    const festivos = Object.keys(C.FESTIVOS_COMUNES).filter((f) => f.startsWith(anio)).sort();
    // Los de la Junta, sin las permutas de nadie: lo común.
    const li = (f, festivo) => {
      const etiqueta = festivo ? ': <span class="tf-festivo">' + festivo + '</span>' : '';
      return `      <li data-fecha="${f}">${mayuscula(C.nombreDia(f))}${etiqueta}</li>`;
    };
    const filas = C.MUNICIPIOS.map((m) => {
      const locales = (C.FIESTAS_LOCALES[anio] || {})[m];
      const fiestas = locales
        ? locales.map((f) => corta(f) + (C.NOMBRES_LOCALES_CAPITAL[f] ? ' (' + C.NOMBRES_LOCALES_CAPITAL[f] + ')' : '')).join(' y ')
        : 'Sin publicar todavía';
      const cambios = Object.entries(C.PERMUTAS[m] || {})
        .filter(([quita]) => quita.startsWith(anio))
        .map(([quita, pone]) => 'abre el ' + corta(pone) + ' en vez del ' + corta(quita))
        .join('; ');
      return `      <tr data-pueblo="${m}"><th scope="row">${C.nombreDeLugar(m)}</th><td>${fiestas}</td><td>${cambios || '—'}</td></tr>`;
    });
    partes.push(
      `  <section class="tf-anio" aria-labelledby="tf-${anio}">`,
      `    <h2 id="tf-${anio}">${anio}</h2>`,
      `    <h3>Domingos y festivos de apertura de la Junta</h3>`,
      `    <p class="tf-nota">Los mismos en toda Andalucía; cada pueblo puede cambiar hasta dos (abajo).</p>`,
      `    <ul class="tf-lista">`,
      ...aperturas.map((f) => li(f, C.FESTIVOS_COMUNES[f])),
      `    </ul>`,
      `    <h3>Festivos de toda la provincia</h3>`,
      `    <ul class="tf-lista">`,
      ...festivos.map((f) => li(f, C.FESTIVOS_COMUNES[f])
        .replace('</li>', aperturas.includes(f) ? ' · abren</li>' : ' · cierran las grandes</li>')),
      `    </ul>`,
      `    <h3>Fiestas locales y cambios de cada pueblo</h3>`,
      `    <p class="tf-nota">En sus fiestas locales cierran los centros comerciales y las tiendas grandes, salvo que el pueblo lo haya cambiado.</p>`,
      `    <div class="tf-tabla-caja">`,
      `    <table class="tf-tabla">`,
      `      <thead><tr><th scope="col">Pueblo</th><th scope="col">Fiestas locales</th><th scope="col">Cambios de apertura</th></tr></thead>`,
      `      <tbody>`,
      ...filas,
      `      </tbody>`,
      `    </table>`,
      `    </div>`,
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
