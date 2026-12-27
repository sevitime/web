// Escribe /cabalgata/pueblos/ con los datos de cabalgata/pueblos/datos.json y
// la cabecera, el menú y los estilos de cabalgata/index.html.
//
//   node tool/generar_cabalgatas_pueblos.mjs && node tool/versionar.mjs
//
// Regla: solo entra lo que diga el ayuntamiento, Turismo de la Provincia o
// quien la organiza, con su enlace. Sin hora oficial, `hora` va vacía y la
// página lo dice; no se copia de otras webs.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = new URL('../', import.meta.url);
const lee = (r) => readFileSync(new URL(r, raiz), 'utf8');
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function pagina(molde, { revisado, cabalgatas }) {
  const orden = [...cabalgatas].sort((a, b) => a.pueblo.localeCompare(b.pueblo, 'es'));
  const conHora = orden.filter((c) => c.hora);
  const [, mes, dia] = revisado.split('-').map(Number);
  const fila = (c) => {
    const donde = [c.salida && `Sale de: ${c.salida}.`, c.nota].filter(Boolean).join(' ');
    return `    <li>
      <span class="cb-hora">${c.hora || '—'}</span>
      <div><strong>${esc(c.pueblo)}</strong>${donde ? `<p>${esc(donde)}</p>` : ''}
      <a href="${esc(c.fuente)}" rel="noopener" target="_blank" aria-label="Programa oficial de ${esc(c.pueblo)}">Programa oficial</a></div>
    </li>`;
  };
  const lista = (cs) => `<ul class="cp-lista">\n${cs.map(fila).join('\n')}\n  </ul>`;
  const titulo = 'Cabalgatas de Reyes 2027 en los pueblos de Sevilla: día, hora y salida';
  const desc = `A qué hora sale la Cabalgata de Reyes en ${conHora.length} localidades de la provincia de Sevilla el 5 y el 6 de enero de 2027, con el programa oficial de cada una.`;
  const main = `<main class="cabalgata" id="contenido" tabindex="-1">
  <p class="cb-resumen"><strong>Martes 5 y miércoles 6 de enero de 2027.</strong> Horas de salida según el programa de cada pueblo, revisadas el ${dia} de ${MESES[mes - 1]}. Si amenaza lluvia pueden cambiar: mira antes las redes de tu ayuntamiento.</p>
  <p class="cb-resumen">¿Buscas la de la capital? <a href="/cabalgata/">Recorrido y hora de paso por cada calle de Sevilla</a>.</p>
  <section class="cb-seccion" aria-labelledby="t-5">
    <h2 id="t-5">Martes 5 de enero</h2>
  ${lista(conHora.filter((c) => c.dia === 5))}
  </section>
  <section class="cb-seccion" aria-labelledby="t-6">
    <h2 id="t-6">Miércoles 6 de enero</h2>
  ${lista(conHora.filter((c) => c.dia === 6))}
  </section>
  <section class="cb-seccion" aria-labelledby="t-sin">
    <h2 id="t-sin">Confirmadas, pero sin hora publicada</h2>
  ${lista(orden.filter((c) => !c.hora).map((c) => ({ ...c, nota: `${c.dia} de enero. ${c.nota || ''}`.trim() })))}
  </section>
  <p class="cb-pie">Faltan pueblos: solo están los que tienen programa oficial publicado. ¿El tuyo ya lo tiene? <a href="mailto:sevitimeapp@gmail.com?subject=Cabalgata%20de%20mi%20pueblo">Mándanoslo</a> y lo ponemos. Fuentes: ayuntamientos, organizadores y <a href="https://www.turismosevilla.org/es/eventos-y-fiestas" rel="noopener" target="_blank">Turismo de la Provincia de Sevilla</a>.</p>
</main>`;
  const cambia = (s, de, a) => {
    if (!de.test(s)) throw new Error(`El molde ha cambiado: no encuentro ${de}`);
    return s.replace(de, () => a);
  };
  let h = molde;
  h = cambia(h, /<title>[^<]*<\/title>/, `<title>${titulo} — SeviTime</title>`);
  h = cambia(h, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${desc}">`);
  h = cambia(h, /<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://sevitime.com/cabalgata/pueblos/">');
  h = cambia(h, /<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Cabalgatas de Reyes en los pueblos de Sevilla">');
  h = cambia(h, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${desc}">`);
  h = cambia(h, /<meta property="og:url" content="[^"]*">/, '<meta property="og:url" content="https://sevitime.com/cabalgata/pueblos/">');
  h = cambia(h, /<meta property="og:image" content[\s\S]*?<meta name="twitter:card"[^>]*>/, '<meta property="og:image" content="https://sevitime.com/social.jpg">');
  h = cambia(h, /<h1>[^<]*<\/h1>\s*<p>[^<]*<\/p>/, '<h1>Cabalgatas en los pueblos</h1>\n    <p>Día, hora y de dónde sale</p>');
  h = cambia(h, /<noscript>[\s\S]*?<\/noscript>\n*/, '');
  h = cambia(h, /<main[\s\S]*<\/main>/, main);
  // Esta página no lleva mapa: fuera sus librerías, sus datos y su marcado.
  h = h.replace(/^\s*<(?:script[^>]*src|link[^>]*href)="\/(?:libs|cabalgata|mapa)\/[^>]*>(?:<\/script>)?\n/gm, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\n?/g, '');
  return cambia(h, /<\/style>/, `  .cb-resumen a { color: var(--verde-claro); }
  .cabalgata .cp-lista { list-style: none; margin: 0; padding: 0; }
  .cabalgata .cp-lista li { display: flex; gap: 14px; margin: 0; padding: 12px 0; border-bottom: 1px solid var(--borde); }
  .cp-lista .cb-hora { flex: none; font-weight: 700; }
  .cb-seccion .cp-lista p { margin: 2px 0 0; }
  .cp-lista a { display: block; width: fit-content; padding: 10px 0; font-size: var(--t-etiqueta); }
</style>`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = pagina(lee('cabalgata/index.html'), JSON.parse(lee('cabalgata/pueblos/datos.json')));
  writeFileSync(new URL('cabalgata/pueblos/index.html', raiz), html);
  console.log('cabalgata/pueblos/index.html');
}
