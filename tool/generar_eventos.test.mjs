import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import {
  datosEstructurados, descripcionCorta, elegir, fechaLarga, paginaDe, precioDe, slugDe, xml,
} from './generar_eventos.mjs';

const molde = readFileSync(new URL('../evento/_plantilla.html', import.meta.url), 'utf8');

const ev = (extra = {}) => ({
  nombre: 'Concierto de prueba',
  lugar: 'Sala X',
  inicio: '2026-12-20T20:00:00.000Z',
  fin: '2026-12-20T22:00:00.000Z',
  categoria: 'Concierto',
  icono: '🎸',
  descripcion: 'Una noche de música.\n\nCon invitados.',
  ...extra,
});

test('el nombre de la página', () => {
  assert.equal(slugDe('Feria del Belén de la Catedral'), 'feria-del-belen-de-la-catedral');
  assert.equal(slugDe('Canción del Sur'), 'cancion-del-sur');
});

test('elige los que no han terminado y les pone una página sin repetir', () => {
  const ahora = new Date('2026-12-19T12:00:00Z');
  const lista = elegir([
    ev({ inicio: '2026-12-18T20:00:00Z', fin: '2026-12-22T20:00:00Z' }), // sigue en cartel
    ev({ inicio: '2026-12-01T20:00:00Z', fin: '2026-12-02T22:00:00Z' }), // ya pasó
    ev({ nombre: 'Otro', inicio: '2026-12-20T10:00:00Z', fin: null }),
    ev({ nombre: 'Otro', lugar: 'Sala Y', inicio: '2026-12-20T10:00:00Z', fin: null }),
  ], ahora);
  assert.equal(lista.length, 3);
  assert.ok(lista.every((e) => e.slug && e.clave));
  assert.equal(new Set(lista.map((e) => e.slug)).size, 3);
});

test('la fecha en hora de Madrid y la descripción corta', () => {
  const e = ev({ inicio: '2026-12-20T23:30:00Z' }); // 21 de diciembre, 00:30 en Madrid
  assert.match(fechaLarga(e), /21 de diciembre de 2026/);
  assert.match(fechaLarga(e), /00:30/);
  assert.ok(descripcionCorta(e).length <= 156);
  assert.equal(descripcionCorta({ ...e, descripcion: '' }).includes(e.nombre), true);
});

test('la página de un evento sale del molde con sus datos', () => {
  const [e] = elegir([ev({ ref: 'eventos:99' })], new Date('2026-12-19T12:00:00Z'));
  const html = paginaDe(e, molde);
  assert.match(html, /<title>Concierto de prueba — Eventos en Sevilla — SeviTime<\/title>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/sevitime\.com\/evento\/concierto-de-prueba-2026-12-20\/">/);
  assert.match(html, /property="og:title" content="Concierto de prueba/);
  assert.match(html, /"@type":"Event"/);
  assert.match(html, /id="evento-datos"/);
  assert.match(html, /href="\/eventos\/">Ver más eventos/);
  assert.ok(!html.includes('{{'));
  assert.match(xml([e]), /<loc>https:\/\/sevitime\.com\/evento\/concierto-de-prueba-2026-12-20\/<\/loc>/);
});

test('el HTML se escapa y el JSON no puede cerrar el script', () => {
  const [e] = elegir([ev({
    nombre: '<b>Ojo</b> & "comillas"',
    descripcion: '</script><script>alert(1)</script>',
  })], new Date('2026-12-19T12:00:00Z'));
  const html = paginaDe(e, molde);
  assert.ok(!html.includes('<b>Ojo</b>'));
  assert.ok(!html.includes('</script><script>alert(1)'));
  assert.match(html, /&lt;b&gt;Ojo&lt;\/b&gt;/);
});

test('todas las páginas publicadas tienen su sitemap y el índice apunta a ellas', () => {
  const indice = JSON.parse(readFileSync(new URL('../evento/indice.json', import.meta.url), 'utf8'));
  const claves = Object.keys(indice);
  assert.ok(claves.length > 10);
  const mapa = readFileSync(new URL('../sitemap-eventos.xml', import.meta.url), 'utf8');
  for (const clave of claves) {
    const slug = indice[clave];
    const html = readFileSync(new URL(`../evento/${slug}/index.html`, import.meta.url), 'utf8');
    assert.ok(html.includes(`data-evento-clave="${clave}"`), `${slug} no lleva su clave`);
    assert.ok(html.includes(`https://sevitime.com/evento/${slug}/`), `${slug} no lleva su canonical`);
    assert.ok(mapa.includes(`/evento/${slug}/`), `${slug} falta en sitemap-eventos.xml`);
  }
  assert.match(readFileSync(new URL('../robots.txt', import.meta.url), 'utf8'), /sitemap-eventos\.xml/);
});

test('el precio solo sale cuando la descripción lo dice sin dudas', () => {
  const p = (descripcion) => precioDe({ descripcion });
  assert.deepEqual(p('Gratis, con invitación.\n\nCoro.'), { min: 0, max: 0 });
  assert.deepEqual(p('¡ENTRADA LIBRE! Jam.'), { min: 0, max: 0 });
  assert.deepEqual(p('Teatro.\n\nPrecio: 23€'), { min: 23, max: 23 });
  assert.deepEqual(p('Teatro.\n\nPrecio: 0€'), { min: 0, max: 0 });
  assert.deepEqual(p('De 31,50 a 85 €.'), { min: 31.5, max: 85 });
  assert.deepEqual(p('12 €. Concierto de piano.'), { min: 12, max: 12 });
  for (const duda of ['', 'Casi todos con entrada libre.', 'Precio: 6/10€',
    'Precio: Consultar programación', 'Belén: 2 € adultos y 1 € niños',
    'Un recinto gratuito.\n\nPrecio: 8 €', 'Gratis.\n\nPista: 8 €', 'Gratisfacción',
    '12 €. Los niños, 6 €.', '2 € adultos y 1 € niños']) {
    assert.equal(p(duda), null, duda);
  }
});

test('sin precio conocido no se inventa una oferta', () => {
  const url = 'https://sevitime.com/evento/x/';
  assert.equal(datosEstructurados(ev(), url, 'hoy').offers, undefined);
  const gratis = datosEstructurados(ev({ descripcion: 'Gratis.' }), url, 'hoy');
  assert.equal(gratis.offers.price, 0);
  assert.equal(gratis.isAccessibleForFree, true);
});

test('dice que el evento sigue en pie, salvo si el texto habla de cancelarlo o aplazarlo', () => {
  const estado = (extra) => datosEstructurados(ev(extra), 'https://sevitime.com/evento/x/', 'hoy').eventStatus;
  assert.equal(estado(), 'https://schema.org/EventScheduled');
  assert.equal(estado({ descripcion: '' }), 'https://schema.org/EventScheduled');
  assert.equal(estado({ nombre: 'CANCELADO: Concierto de prueba' }), undefined);
  assert.equal(estado({ descripcion: 'El concierto se ha aplazado.' }), undefined);
});

test('un evento sin hora sigue el día que toca y no se le inventa ninguna', () => {
  const sinHora = ev({ inicio: '2026-12-19T23:00:00Z', fin: null }); // el 20, aquí
  assert.equal(elegir([sinHora], new Date('2026-12-20T18:00:00Z')).length, 1);
  assert.equal(elegir([sinHora], new Date('2026-12-21T05:00:00Z')).length, 0);
  assert.doesNotMatch(fechaLarga(sinHora), /\d\d:\d\d/);
  assert.equal(datosEstructurados(sinHora, 'https://x/', 'f').startDate, '2026-12-20');
});
