// Miniaturas de 640 px en `sugerencias-fotos/<...>_t.jpg`: la original de
// 1280 px se queda para el visor y la miniatura se usa en tiras, reseñas,
// álbumes y tarjetas. El script de Storage las generó todas y cada subida
// nueva (app y web) crea la suya.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const leer = (f) => readFileSync(f, 'utf8');
const galeria = leer('fotos/galeria.js');
const ficha = leer('lugar/ficha.js');
const resena = leer('lugar/resena.js');
const sugerir = leer('sugerir.js');
const comunidad = leer('eventos/comunidad.js');
const perfil = leer('perfil/perfil.js');

test('los que suben fotos crean y suben la miniatura _t.jpg', () => {
  for (const js of [galeria, resena, sugerir, comunidad]) {
    assert.match(js, /function rutaMiniatura\(ruta\)/);
    assert.match(js, /async function crearMiniatura\(archivo, tipo\)/);
    assert.match(js, /upload\(rutaMiniatura\(/);
    assert.match(js, /LADO_MINI = 640/);
  }
});

test('las subidas intentan WebP y caen a JPEG si el navegador no sabe', () => {
  for (const js of [galeria, resena, sugerir, comunidad]) {
    assert.match(js, /image\/webp/);
    assert.match(js, /function tipoDe\(blob\)/);
    assert.match(js, /function extensionDe\(blob\)/);
    assert.match(js, /toBlob\([\s\S]{0,120}'image\/jpeg'/);
  }
});

test('lo que se ve pequeño pide la miniatura y cae a la original si falta', () => {
  assert.match(galeria, /function ponerMiniatura\(img, url\)/);
  assert.match(galeria, /ponerMiniatura\(img, foto\.url\)/);
  assert.match(galeria, /ponerMiniatura\(img, f\.url\)/);
  assert.match(ficha, /img\.src = urlMiniatura\(url\)/);
  assert.match(ficha, /if \(img\.getAttribute\('src'\) !== url\) img\.src = url/);
  assert.match(perfil, /img\.src = urlMiniatura\(f\.url\)/);
  assert.match(perfil, /if \(img\.getAttribute\('src'\) !== f\.url\) img\.src = f\.url/);
  assert.match(resena, /img\.src = f\.nueva \? URL\.createObjectURL\(f\.file\) : urlMiniatura\(f\.url\)/);
});

test('el visor de la galería sigue pidiendo la foto grande', () => {
  assert.match(galeria, /img\.className = 'gf-foto-grande';\s*img\.src = foto\.url;/);
});
