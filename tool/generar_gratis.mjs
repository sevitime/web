// Escribe en gratis-hoy/index.html las listas de «Gratis en Sevilla» (entre
// las marcas <!-- gratis --> y <!-- /gratis -->), sacadas de
// gratis-hoy/gratis.json. Van escritas en el HTML y no pintadas con
// JavaScript para que Google las lea a la primera; lo de hoy lo pone
// gratis-hoy/gratis.js encima.
//
//   node tool/generar_gratis.mjs              reescribe el HTML
//   node tool/generar_gratis.mjs --comprobar  sale con 1 si no está al día
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const DATOS = JSON.parse(readFileSync(new URL('../gratis-hoy/gratis.json', import.meta.url), 'utf8'));
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
  'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const horas = (f) => f.horaTexto || 'de ' + f.desde + ' a ' + f.hasta;
const enlace = (nombre, web) => web
  ? `<a href="${esc(web)}" rel="noopener">${esc(nombre)}</a>`
  : esc(nombre);

// Lo de un sitio un día de la semana: junta verano e invierno.
function cuando(franjas) {
  const partes = franjas.map((f) => horas(f) + (f.temporada ? ' en ' + f.temporada : ''));
  const sin = [...new Set(franjas.flatMap((f) => f.sinMeses || []))].sort((a, b) => a - b);
  let texto = partes.join(' y ');
  if (sin.length) texto += ' (no en ' + sin.map((m) => MESES[m - 1]).join(' ni ') + ')';
  return texto;
}

export function bloque(datos = DATOS) {
  const filas = DIAS.map((nombre, i) => {
    const delDia = datos.franjas.filter((f) => f.dias.includes(i + 1));
    const porSitio = new Map();
    for (const f of delDia) porSitio.set(f.id, [...(porSitio.get(f.id) || []), f]);
    const items = [...porSitio.values()]
      .sort((a, b) => a[0].desde.localeCompare(b[0].desde))
      .map((fs) => {
        const f = fs[0];
        const condicion = f.condicion ? ` <span class="gr-condicion">${esc(f.condicion)}</span>` : '';
        return `        <li>${enlace(f.nombre, f.web)}, ${esc(cuando(fs))}.${condicion}</li>`;
      });
    return [
      `    <li class="gr-dia" data-dia="${i + 1}">`,
      `      <h3>${nombre}</h3>`,
      `      <ul>`,
      ...items,
      `      </ul>`,
      `    </li>`,
    ].join('\n');
  });
  const sitios = (lista) => lista.map((s) => {
    // Los de la UE solo traen nota: el requisito ya está en la cabecera.
    const texto = s.horario || s.quien;
    const nota = s.nota ? ` <span class="gr-condicion">${esc(s.nota)}</span>` : '';
    return `    <li>${enlace(s.nombre, s.web)}.${texto ? ' ' + esc(texto) : ''}${nota}</li>`;
  });
  return [
    `  <section class="gr-seccion" aria-labelledby="gr-semana">`,
    `    <h2 id="gr-semana">Cada semana, gratis para todos</h2>`,
    `    <p class="gr-nota">Salvo los festivos, que cambian. «Verano» e «invierno» son los del cambio de hora.</p>`,
    `    <ul class="gr-semana">`,
    ...filas,
    `    </ul>`,
    `  </section>`,
    `  <section class="gr-seccion" aria-labelledby="gr-siempre">`,
    `    <h2 id="gr-siempre">Siempre gratis</h2>`,
    `    <ul class="gr-lista">`,
    ...sitios(datos.siempre),
    `    </ul>`,
    `  </section>`,
    `  <section class="gr-seccion" aria-labelledby="gr-sevilla">`,
    `    <h2 id="gr-sevilla">Si eres de Sevilla</h2>`,
    `    <p class="gr-nota">Lleva algo que lo acredite, como el DNI.</p>`,
    `    <ul class="gr-lista">`,
    ...sitios(datos.deSevilla),
    `    </ul>`,
    `  </section>`,
    `  <section class="gr-seccion" aria-labelledby="gr-ue">`,
    `    <h2 id="gr-ue">Si eres de la Unión Europea</h2>`,
    `    <p class="gr-nota">Enseñando el DNI o el pasaporte.</p>`,
    `    <ul class="gr-lista">`,
    ...sitios(datos.ue),
    `    </ul>`,
    `  </section>`,
  ].join('\n');
}

const RUTA = fileURLToPath(new URL('../gratis-hoy/index.html', import.meta.url));

export function conBloque(html, datos = DATOS) {
  return html.replace(/<!-- gratis -->[\s\S]*?<!-- \/gratis -->/,
    () => `<!-- gratis -->\n${bloque(datos)}\n<!-- /gratis -->`);
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  const html = readFileSync(RUTA, 'utf8');
  const nuevo = conBloque(html);
  if (process.argv.includes('--comprobar')) {
    if (nuevo !== html) {
      console.error('gratis-hoy/index.html no está al día: node tool/generar_gratis.mjs');
      process.exit(1);
    }
  } else {
    writeFileSync(RUTA, nuevo);
  }
}
