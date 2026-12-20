// Lo social que llegó a la web el 20-dic-2026: el QR de Amigos, las fotos
// entre amigos, las listas a medias, «Hoy me apunto a algo», «Los dos queréis
// ir» y bloquear a alguien. Comprueba que las páginas cargan los scripts y que
// usan las mismas funciones del servidor que la app.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const leer = (f) => readFileSync(f, 'utf8');

test('Amigos trae QR, fotos, listas, hoy y coincidencias con las funciones de la app', () => {
  const html = leer('amigos/index.html');
  const js = leer('amigos/amigos.js');
  assert.match(html, /src="\/libs\/qrcode\.js"/);
  assert.match(html, /src="\/fotos\/galeria\.js\?v=[0-9a-f]{8}"/);
  assert.match(html, /src="\/lugares\.js\?v=[0-9a-f]{8}"/);
  for (const id of ['qr-caja', 'btn-qr', 'sec-hoy', 'sec-listas',
    'sec-lo-ultimo', 'sec-coincidencias', 'btn-subir-foto']) {
    assert.match(html, new RegExp('id="' + id + '"'), id);
  }
  for (const fn of ['fn_mis_listas', 'fn_crear_lista', 'fn_responder_lista',
    'fn_hoy_me_apunto', 'fn_apuntados_hoy', 'fn_compartir_quiero_ir',
    'fn_coincidencias', 'fn_fotos_de_mi_gente']) {
    assert.ok(js.includes("'" + fn + "'"), fn);
  }
  assert.match(js, /window\.qrcode/);
  assert.match(js, /sevitime\.com\/amigo\/\?c=/);
  assert.doesNotMatch(js, /innerHTML/);
});

test('el QR se genera con la librería propia, sin pedirle nada a un tercero', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(leer('libs/qrcode.js'), ctx);
  const q = ctx.qrcode(0, 'M');
  q.addData('https://sevitime.com/amigo/?c=123e4567-e89b-12d3-a456-426614174000');
  q.make();
  assert.ok(q.getModuleCount() >= 21);
  let oscuros = 0;
  for (let r = 0; r < q.getModuleCount(); r++) {
    for (let c = 0; c < q.getModuleCount(); c++) if (q.isDark(r, c)) oscuros++;
  }
  assert.ok(oscuros > 100);
});

test('la galería de fotos usa las funciones de la app y pide aviso y normas', () => {
  const js = leer('fotos/galeria.js');
  for (const fn of ['fn_fotos_de_sitio', 'fn_foto', 'fn_comentar_foto',
    'fn_subir_foto_sitio', 'fn_borrar_foto_sitio']) {
    assert.ok(js.includes("'" + fn + "'"), fn);
  }
  assert.match(js, /sugerencias-fotos/);
  assert.match(js, /SeviFotos\.asegurar/);
  assert.match(js, /SeviNormas\.asegurar/);
  assert.match(js, /1280/);
  assert.doesNotMatch(js, /innerHTML/);
});

test('/lista/ existe, no se indexa y hace lo mismo que ListaScreen', () => {
  const html = leer('lista/index.html');
  const js = leer('lista/lista.js');
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /src="\/auth\.js\?v=[0-9a-f]{8}"/);
  assert.match(html, /src="\/lugares\.js\?v=[0-9a-f]{8}"/);
  assert.match(html, /src="\/fotos\/galeria\.js\?v=[0-9a-f]{8}"/);
  for (const fn of ['fn_lista', 'fn_lista_poner', 'fn_lista_quitar',
    'fn_lista_tachar', 'fn_invitar_a_lista', 'fn_salir_de_lista']) {
    assert.ok(js.includes("'" + fn + "'"), fn);
  }
  assert.match(js, /Ya habéis ido/);
  assert.match(js, /Sin sitios todavía/);
  assert.doesNotMatch(js, /innerHTML/);
});

test('perfil, tu perfil y ajustes: fotos, quién ve el perfil y bloqueo', () => {
  const perfilHtml = leer('perfil/index.html');
  const perfilJs = leer('perfil/perfil.js');
  assert.match(perfilHtml, /src="\/fotos\/galeria\.js\?v=[0-9a-f]{8}"/);
  assert.match(perfilHtml, /id="fotos-seccion"/);
  assert.match(perfilHtml, /id="hueco-bloquear"/);
  assert.match(perfilJs, /'fn_fotos_de_perfil'/);
  assert.match(perfilJs, /SeviBloqueo\.bloquear\('perfil'/);

  const tuyoHtml = leer('tu-perfil/index.html');
  const tuyoJs = leer('tu-perfil/tu-perfil.js');
  assert.match(tuyoHtml, /id="sec-privacidad"/);
  for (const fn of ['fn_quien_ve_mi_perfil', 'fn_por_apodo']) {
    assert.ok(tuyoJs.includes("'" + fn + "'"), fn);
  }
  assert.match(tuyoJs, /Solo yo/);

  const ajustesHtml = leer('ajustes/index.html');
  const ajustesJs = leer('ajustes/ajustes.js');
  assert.match(ajustesHtml, /id="sec-bloqueados"/);
  for (const fn of ['fn_mis_bloqueados', 'fn_desbloquear']) {
    assert.ok(ajustesJs.includes("'" + fn + "'"), fn);
  }
});

test('bloquear está en la ficha, las reseñas, los comentarios y las fotos', () => {
  const auth = leer('auth.js');
  assert.match(auth, /window\.SeviBloqueo/);
  assert.ok(auth.includes("'fn_bloquear'"));
  const resena = leer('lugar/resena.js');
  assert.match(resena, /SeviBloqueo\.bloquear\('resena'/);
  const ficha = leer('lugar/ficha.js');
  assert.match(ficha, /botonBloquear/);
  assert.match(ficha, /montarEnSitio/);
  assert.match(ficha, /Subir foto/);
  const comunidad = leer('eventos/comunidad.js');
  assert.match(comunidad, /SeviBloqueo\.bloquear\('comentario'/);
  const galeria = leer('fotos/galeria.js');
  assert.match(galeria, /bloquear\('foto'|\? 'foto' : 'resena'/);
});

test('la ficha de un sitio carga la galería y Guardar tiene las listas', () => {
  assert.match(leer('lugar/index.html'), /src="\/fotos\/galeria\.js\?v=[0-9a-f]{8}"/);
  assert.match(leer('sitio/el-rinconcillo/index.html'), /src="\/fotos\/galeria\.js\?v=[0-9a-f]{8}"/);
  const guardar = leer('lugar/guardar.js');
  for (const fn of ['fn_mis_listas', 'fn_lista_poner', 'fn_lista_quitar']) {
    assert.ok(guardar.includes("'" + fn + "'"), fn);
  }
});

test('crear plan acepta el título, el día de hoy y los amigos ya marcados', () => {
  const js = leer('plan/crear/crear.js');
  assert.match(js, /params\.get\('titulo'\)/);
  assert.match(js, /params\.get\('amigos'\)/);
  assert.match(js, /params\.get\('hoy'\)/);
});
