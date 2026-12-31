// Lo de hoy en la portada: el plan del día según el tiempo, la curiosidad
// del día y el lugar destacado.
//
// POR QUÉ. Era de lo poco que la app tenía y la web no, y es justo lo que le
// faltaba a la portada: un motivo para volver mañana. La portada se lleva 70
// de las 116 páginas vistas del último mes, así que es donde más se nota.
//
// LO MISMO QUE LA APP, Y POR LAS MISMAS REGLAS. Las dos tablas ya eran de
// lectura pública (`efemerides`, `lugar_destacado`), así que esto no pide
// permisos nuevos ni función de servidor; lo que sí había que copiar con
// cuidado es **cómo se elige**, o la web y la app enseñarían cosas distintas
// el mismo día:
//
//  * La curiosidad va por `month_day` de **hoy en Sevilla**, no en la hora
//    del aparato: alguien en América vería la de ayer.
//  * El lugar destacado: si alguno está clavado a la fecha de hoy o a una
//    fiesta que se mueve con la Pascua, ese; si no, el que toca por rotación
//    (`dia del año % total`), con la lista ordenada por id. Es la traducción
//    de `LugarDestacadoService._resolver` y de `fiestas_moviles.dart`.
//
// FOTOS. Ni la del sitio ni la de la curiosidad se publican **si no tienen
// guardado su crédito** (`foto_credito`). Es una regla sola y vale para las
// dos. La de la efeméride no existía hasta el 2-nov-2026: la app la sacaba
// de Wikipedia en caliente y la pintaba sin decir de quién era, y de las 230
// que se pudieron resolver, **131 están bajo CC BY o CC BY-SA**, que obligan
// a nombrar al autor. Se resolvieron en el servidor con
// `tool/fotos_efemerides.mjs` y aquí solo se lee lo guardado. Las que no
// tienen crédito —porque Commons no da autor y su licencia lo exige— se
// quedan sin foto a propósito.
//
// EL PLAN DEL DÍA. La misma frase que la app enseña en su portada, elegida
// igual: primero la condición del tiempo (`fraseDelDia` en
// `weather_widgets.dart`) y dentro de ella la frase que toca por día del año
// y franja horaria (`plan_del_dia.dart`). El tiempo es el del **centro de
// Sevilla**, como el resto de la web: no se pide la ubicación por esto, que
// un aviso del navegador para saber si llueve no se justifica, y la frase es
// de ciudad de todas formas.
//
// VÍDEOS. Si la curiosidad o el sitio tienen vídeo, sale el enlace. **Nunca
// incrustado**: un reproductor de YouTube es un tercero cargando en nuestra
// página, y la política dice que la web no habla con terceros. Un enlace lo
// abre quien quiere, en su pestaña.
(function () {
  'use strict';

  var API = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/';
  var KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

  function pedir(ruta) {
    return fetch(API + ruta, { headers: { apikey: KEY } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; });
  }

  function el(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // --- La fecha, en Sevilla -------------------------------------------------

  function hoyEnSevilla() {
    var f = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Madrid',
      year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date());
    var v = {};
    f.forEach(function (p) { v[p.type] = p.value; });
    return {
      anio: Number(v.year),
      mes: Number(v.month),
      dia: Number(v.day),
      iso: v.year + '-' + v.month + '-' + v.day,
      monthDay: v.month + '-' + v.day,
    };
  }

  /// Días transcurridos desde el 1 de enero, empezando en 0. Igual que
  /// `diaDelAnio` de la app, y en UTC por el mismo motivo: con horas locales
  /// el cambio de hora de marzo descuenta un día.
  function diaDelAnio(h) {
    var hoy = Date.UTC(h.anio, h.mes - 1, h.dia);
    var enero = Date.UTC(h.anio, 0, 1);
    return Math.round((hoy - enero) / 86400000);
  }

  // --- Las fiestas que se mueven con la Pascua ------------------------------
  //
  // Traducción de `lib/utils/fiestas_moviles.dart`. Mismo algoritmo de Gauss.
  // Si se toca allí, hay que tocarlo aquí: son dos copias de lo mismo.

  function domingoDePascua(anio) {
    var a = anio % 19, b = Math.floor(anio / 100), c = anio % 100;
    var d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mes = Math.floor((h + l - 7 * m + 114) / 31);
    var dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(anio, mes - 1, dia));
  }

  function sumarDias(fecha, dias) {
    return new Date(fecha.getTime() + dias * 86400000);
  }

  function martesDeFeria(anio) {
    var d = sumarDias(domingoDePascua(anio), 14);
    while (d.getUTCDay() !== 2) d = sumarDias(d, 1);
    return d;
  }

  function fechaDeFiesta(clave, anio) {
    var p = domingoDePascua(anio);
    switch (clave) {
      case 'domingo_ramos': return sumarDias(p, -7);
      case 'jueves_santo': return sumarDias(p, -3);
      // La madrugá sale la noche del jueves, pero la jornada es la del
      // viernes: es el día en que la ciudad está en la calle.
      case 'viernes_santo': return sumarDias(p, -2);
      case 'domingo_resurreccion': return p;
      case 'martes_feria': return martesDeFeria(anio);
      case 'corpus': return sumarDias(p, 60);
      default: return null;
    }
  }

  function fiestaCaeEn(clave, h) {
    if (!clave) return false;
    var f = fechaDeFiesta(clave, h.anio);
    if (!f) return false;
    return f.getUTCFullYear() === h.anio && f.getUTCMonth() + 1 === h.mes &&
      f.getUTCDate() === h.dia;
  }

  // --- La referencia de una efeméride, para colgarle su vídeo ---------------
  //
  // Traducción de `lib/utils/efemeride_ref.dart`. El vídeo se ancla al HECHO
  // (año + texto) y no a la fecha, porque si no el vídeo de un día saldría en
  // cualquier otra efeméride que cayera ese mismo día.

  function slug(texto) {
    var limpio = (texto || '')
      .toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (limpio.length <= 72) return limpio;
    var recorte = limpio.slice(0, 72);
    var ultimo = recorte.lastIndexOf('-');
    return ultimo > 0 ? recorte.slice(0, ultimo) : recorte;
  }

  function refDeEfemeride(e) {
    if (!e) return null;
    var cuerpo = (e.text || '').trim();
    var titular = (e.wiki_title || '').trim();
    var base = slug(cuerpo || titular);
    if (!base) return null;
    var anio = slug((e.year || '').trim());
    return anio ? anio + '-' + base : base;
  }

  // --- Textos, con las palabras de la app ----------------------------------

  function formatAnio(raw) {
    var n = Number(raw);
    if (!raw || isNaN(n)) return raw || '';
    return n < 0 ? Math.abs(n) + ' a.C.' : 'el año ' + n;
  }

  function titularEfemeride(e) {
    var n = Number(e.year);
    // Sevilla es lo normal y no se dice de otra manera; entre 711 y 1248 la
    // ciudad se llamaba Isbiliya y la app lo respeta.
    var donde = (!isNaN(n) && n >= 711 && n <= 1248) ? 'En Isbiliya' : 'En Sevilla';
    if (!e.year) return donde + ', un día como hoy...';
    return donde + ', tal día como hoy en ' + formatAnio(e.year);
  }

  // --- El plan del día, según el tiempo ------------------------------------
  //
  // Traducción de `fraseDelDia` y `plan_del_dia.dart`. El orden de los casos importa
  // y es el de la app: si se cambia allí, aquí también.

  var SEVILLA = { lat: 37.3891, lon: -5.9845 };

  function horaEnSevilla() {
    var h = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Madrid', hour: '2-digit', hour12: false,
    }).format(new Date());
    return Number(h);
  }

  function condicionDelTiempo(actual) {
    var temp = Number(actual.temperature_2m);
    var sensacion = Number(actual.apparent_temperature);
    var lluvia = Number(actual.precipitation) || 0;
    var code = Number(actual.weather_code);
    // Mismos cortes que `familia()` de `explorar/tiempo.js`.
    var nublado = code === 2 || code === 3 || code === 45 || code === 48;
    var llueve = lluvia > 0 || (code >= 51 && code <= 67) ||
      (code >= 80 && code <= 82) || code >= 95;

    if (llueve) return lluvia >= 15 ? 'lluvia_fuerte' : 'lluvia';
    if (temp >= 35 || sensacion >= 37) return 'calor';
    if (temp <= 12 || sensacion <= 10) return 'frio';
    if (temp > 27) return 'calorcito';
    if (nublado) return 'nublado';
    return temp < 18 ? 'fresco' : 'buen_tiempo';
  }

  function franjaDelPlan(hora) {
    return hora >= 20 || hora <= 6 ? 'noche' : hora < 14 ? 'manana' : 'tarde';
  }

  /// Las frases entre las que se elige: las de ese tiempo a esa hora,
  /// alternadas con las que valen todo el día. De noche, solo las de noche.
  /// Es `opcionesDePlan` de la app (`plan_del_dia.dart`).
  function opcionesDePlan(planes, condicion, franja) {
    function de(clave) { return planes[clave] || []; }
    if (franja === 'noche') {
      var lluvia = condicion.indexOf('lluvia') === 0;
      var suyas = lluvia ? de('lluvia_noche')
        : condicion === 'frio' ? de('frio_noche')
          : condicion === 'calor' || condicion === 'calorcito'
            ? de('calor_noche').concat(de('noche'))
            : de('noche');
      if (suyas.length) return suyas;
      return lluvia ? de(condicion) : de('noche');
    }
    var deLaHora = de(condicion + '_' + franja);
    var deSiempre = de(condicion);
    var mezcla = [];
    for (var i = 0; i < deLaHora.length || i < deSiempre.length; i++) {
      if (i < deLaHora.length) mezcla.push(deLaHora[i]);
      if (i < deSiempre.length) mezcla.push(deSiempre[i]);
    }
    return mezcla.length ? mezcla : de('default');
  }

  /// La frase que toca hoy de las de esa condición. Va por día del año y
  /// franja de ocho horas, no al azar: así dos aparatos enseñan la misma y
  /// la vuelta entera dura un año.
  function planDelDia(opciones, h, hora) {
    if (!opciones || !opciones.length) return '';
    var franja = Math.floor(hora / 8);
    var salto = Math.floor(opciones.length / 3) + 1;
    return opciones[(diaDelAnio(h) + franja * salto) % opciones.length];
  }

  // --- Pintado --------------------------------------------------------------

  /// El vídeo, cuando lo hay, como un botón que se ve.
  ///
  /// Antes era una línea de texto en verde y parecía un pie de foto: nadie
  /// entendía que había un vídeo detrás ni que se podía pulsar. Rojo porque
  /// es el color que la gente asocia a «dale al play», y el nuestro
  /// (#C62828, el mismo que la app usa para lo fuerte), **no el de
  /// YouTube**: su botón es marca suya, como la brújula de Safari.
  function enlaceVideo(v, porDefecto) {
    if (typeof v.youtube_id !== 'string' || !/^[\w-]{11}$/.test(v.youtube_id)) {
      return null;
    }
    var a = el('a', 'diario-video');
    a.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(v.youtube_id);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '18');
    svg.setAttribute('height', '18');
    svg.setAttribute('aria-hidden', 'true');
    var tri = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    tri.setAttribute('d', 'M8 5.6v12.8L19 12z');
    tri.setAttribute('fill', 'currentColor');
    svg.appendChild(tri);

    a.appendChild(svg);
    a.appendChild(el('span', null, v.titulo || porDefecto));
    a.setAttribute('aria-label',
      'Ver el vídeo' + (v.titulo ? ': ' + v.titulo : '') + ' (se abre en otra pestaña)');
    return a;
  }

  // LAS FOTOS, SIN RODEOS NI COOKIES (29-dic-2026). La base guarda
  // `Special:FilePath`, que da dos redirecciones antes de la imagen, y en las
  // tres respuestas Wikimedia deja cookies. La API de Commons dice cuál es la
  // dirección final (también si el original es más pequeño que 960) y, pedida
  // en anónimo, el navegador no guarda nada. Se pregunta mientras se buscan
  // los vídeos, así que no añade espera. Si falla o tarda, la de siempre.
  var ESPERA_COMMONS_MS = 1500;

  function archivoDeCommons(url) {
    var m = /^https:\/\/commons\.wikimedia\.org\/wiki\/Special:FilePath\/([^/?#]+)/i.exec(url || '');
    if (!m) return null;
    try { return decodeURIComponent(m[1]).replace(/_/g, ' '); } catch (e) { return null; }
  }

  function fotosDirectas(filas) {
    var nombres = filas.map(function (f) {
      return f && f.foto_credito ? archivoDeCommons(f.imagen_url) : null;
    }).filter(Boolean);
    if (!nombres.length) return Promise.resolve({});
    var consulta = fetch('https://commons.wikimedia.org/w/api.php?action=query' +
      '&prop=imageinfo&iiprop=url&iiurlwidth=960&format=json&formatversion=2&origin=*' +
      '&titles=' + encodeURIComponent(nombres.map(function (n) { return 'File:' + n; }).join('|')),
      { credentials: 'omit' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) {
        var directas = {};
        ((d.query && d.query.pages) || []).forEach(function (p) {
          var info = p.imageinfo && p.imageinfo[0];
          if (info && /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(info.thumburl || '')) {
            directas[p.title.replace(/^File:/, '')] = info.thumburl;
          }
        });
        return directas;
      })
      .catch(function () { return {}; });
    var tope = new Promise(function (listo) {
      setTimeout(function () { listo({}); }, ESPERA_COMMONS_MS);
    });
    return Promise.race([consulta, tope]);
  }

  function fotoDiario(fila, alt, directas, primera) {
    var img = document.createElement('img');
    img.alt = alt;
    img.className = 'diario-foto';
    // La primera se ve nada más entrar: con `lazy` esperaba a la maquetación.
    if (primera) img.fetchPriority = 'high';
    else img.loading = 'lazy';
    var directa = directas && directas[archivoDeCommons(fila.imagen_url)];
    if (directa) {
      img.crossOrigin = 'anonymous';
      img.addEventListener('error', function () {
        img.removeAttribute('crossorigin');
        img.src = fila.imagen_url;
      }, { once: true });
    }
    img.src = directa || fila.imagen_url;
    return img;
  }

  function tarjetaEfemeride(e, videos, directas) {
    var art = el('article', 'diario-tarjeta');
    if (e.imagen_url && e.foto_credito) {
      art.appendChild(fotoDiario(e,
        e.wiki_title || 'Ilustración de la curiosidad de hoy', directas, true));
    }
    art.appendChild(el('p', 'diario-etiqueta', 'La curiosidad de hoy'));
    art.appendChild(el('h3', null, titularEfemeride(e)));
    art.appendChild(el('p', 'diario-texto', e.text || ''));
    if (e.imagen_url && e.foto_credito) {
      art.appendChild(el('p', 'diario-credito', e.foto_credito));
    }
    videos.forEach(function (v) {
      var a = enlaceVideo(v, 'Ver el vídeo');
      if (a) art.appendChild(a);
    });
    return art;
  }

  function tarjetaDestacado(d, videos, directas, primera) {
    var art = el('article', 'diario-tarjeta');
    // Sin crédito guardado no se publica la foto. Es la regla de la web.
    if (d.imagen_url && d.foto_credito) {
      art.appendChild(fotoDiario(d, d.nombre, directas, primera));
    }
    art.appendChild(el('p', 'diario-etiqueta', 'El sitio de hoy'));
    art.appendChild(el('h3', null, d.nombre));
    art.appendChild(el('p', 'diario-texto', d.descripcion || ''));
    if (d.imagen_url && d.foto_credito) {
      art.appendChild(el('p', 'diario-credito', d.foto_credito));
    }
    videos.forEach(function (v) {
      var a = enlaceVideo(v, 'Ver el vídeo');
      if (a) art.appendChild(a);
    });
    // La ficha, si se reconoce entre los sitios que ya ha bajado Explorar
    // (`explorar/ficha-destacado.js`). Si no, sin enlace: uno que no lleva
    // donde dice es peor que ninguno.
    enlazarFicha(art, d);
    return art;
  }

  // Los sitios los baja `explorar.js` y pueden llegar antes o después que el
  // destacado: se enlaza cuando están los dos.
  var sitios = null;
  var pendiente = null;

  document.addEventListener('sevi:sitios', function (e) {
    sitios = e.detail;
    if (pendiente) pendiente();
  });

  function enlazarFicha(art, d) {
    var F = window.SeviFichaDestacado;
    var L = window.sevitimeLugares;
    if (!F || !L) return;
    pendiente = function () {
      pendiente = null;
      var p = F.buscar(d, sitios, L.metros);
      if (!p) return;
      var a = el('a', 'diario-plan-sitio diario-ficha', 'Ver su ficha');
      a.href = '/lugar/?k=' + encodeURIComponent(L.claveDe(p.lat, p.lon));
      art.appendChild(a);
    };
    if (sitios) pendiente();
  }

  // --- Arranque -------------------------------------------------------------

  function arrancar() {
    var hueco = document.getElementById('hueco-diario');
    if (!hueco) return;
    var h = hoyEnSevilla();

    // El plan del día va por su cuenta y nunca tumba al resto: si Open-Meteo
    // no contesta, la curiosidad y el sitio salen igual, sin frase.
    var plan = Promise.all([
      pedir('planes_clima?select=condicion,texto,place_key&order=id.asc'),
      fetch('https://api.open-meteo.com/v1/forecast?latitude=' + SEVILLA.lat +
        '&longitude=' + SEVILLA.lon +
        '&current=temperature_2m,apparent_temperature,weather_code,precipitation' +
        '&timezone=Europe%2FMadrid')
        .then(function (r) { return r.ok ? r.json() : null; })
        .catch(function () { return null; }),
    ]).then(function (res) {
      var filas = Array.isArray(res[0]) ? res[0] : [];
      var tiempo = res[1];
      if (!filas.length || !tiempo || !tiempo.current) return null;
      var porCondicion = {};
      // La ficha de cada frase, por su texto: 47 de las 164 nombran un sitio
      // que está en el catálogo. Igual que `fichaDelPlan` en la app.
      var fichas = {};
      filas.forEach(function (f) {
        (porCondicion[f.condicion] = porCondicion[f.condicion] || []).push(f.texto);
        if (f.place_key) fichas[f.texto] = f.place_key;
      });
      var hora = horaEnSevilla();
      var texto = planDelDia(opcionesDePlan(porCondicion,
        condicionDelTiempo(tiempo.current), franjaDelPlan(hora)), h, hora);
      return texto ? { texto: texto, clave: fichas[texto] || null } : null;
    }).catch(function () { return null; });

    var contenido = Promise.all([
      pedir('efemerides?select=year,text,wiki_title,imagen_url,foto_credito' +
        '&month_day=eq.' +
        encodeURIComponent(h.monthDay) + '&limit=1'),
      pedir('lugar_destacado?select=nombre,descripcion,lat,lon,imagen_url,foto_credito,' +
        'fecha_forzada,fiesta_movil&activo=eq.true&order=id.asc'),
    ]).then(function (res) {
      var efemeride = Array.isArray(res[0]) && res[0].length ? res[0][0] : null;
      var lista = Array.isArray(res[1]) ? res[1] : [];

      var destacado = null;
      for (var i = 0; i < lista.length; i++) {
        if (lista[i].fecha_forzada === h.iso || fiestaCaeEn(lista[i].fiesta_movil, h)) {
          destacado = lista[i];
          break;
        }
      }
      if (!destacado && lista.length) {
        destacado = lista[diaDelAnio(h) % lista.length];
      }

      var ref = refDeEfemeride(efemeride);
      return Promise.all([
        ref ? pedir('place_videos?select=youtube_id,titulo,es_short&activo=eq.true' +
          '&efemeride_ref=eq.' + encodeURIComponent(ref) + '&order=orden.asc&limit=3') : [],
        destacado ? pedir('place_videos?select=youtube_id,titulo,es_short&activo=eq.true' +
          '&place_name=eq.' + encodeURIComponent(destacado.nombre) +
          '&order=orden.asc&limit=3') : [],
        fotosDirectas([efemeride, destacado]),
      ]).then(function (vids) {
        return {
          efemeride: efemeride, destacado: destacado,
          videosE: vids[0] || [], videosD: vids[1] || [],
          directas: vids[2] || {},
        };
      });
    }).catch(function () { return null; });

    var huecoPlan = document.getElementById('hueco-plan');
    var planHecho = false, contenidoHecho = false;
    var fraseLista = null, contenidoListo = null;
    var planPintado = false;

    function parrafoPlan(frase, suelto) {
      var p = el('p', suelto ? 'diario-plan suelto' : 'diario-plan',
        frase.texto);
      // El sitio que nombra la frase, cuando está en el catálogo (desde el
      // 12-nov-2026). Debajo y discreto, igual que en la app: en la app el
      // botón sale al desplegar la frase, y aquí no hay nada que desplegar
      // porque cabe entera.
      if (frase.clave) {
        var ver = el('a', 'diario-plan-sitio', 'Ver este sitio');
        ver.href = '/lugar/?k=' + encodeURIComponent(frase.clave);
        p.appendChild(document.createTextNode(' '));
        p.appendChild(ver);
      }
      return p;
    }

    // El plan es el elemento LCP de Explorar y no depende de las tarjetas:
    // pintarlo en cuanto llega evita esperar a los vídeos de la curiosidad y
    // del sitio del día (tres vueltas de red más). Lighthouse móvil: LCP
    // 5,6 s → lo que tarde el tiempo.
    function avisarPlan() {
      // Explorar espera a esto para bajar la foto de 423 KB de sitios: el plan
      // es su elemento LCP y no debe competir con ella en red ni en CPU.
      document.dispatchEvent(new CustomEvent('sevi:plan'));
    }

    plan.then(function (frase) {
      planHecho = true;
      fraseLista = frase;
      if (huecoPlan) {
        huecoPlan.textContent = '';
        if (frase) huecoPlan.appendChild(parrafoPlan(frase, true));
        planPintado = true;
      }
      pintarSiListo();
      avisarPlan();
    }).catch(function () {
      planHecho = true;
      pintarSiListo();
      avisarPlan();
    });

    contenido.then(function (c) {
      contenidoHecho = true;
      contenidoListo = c;
      pintarSiListo();
    }).catch(function () {
      contenidoHecho = true;
      pintarSiListo();
    });

    function pintarSiListo() {
      if (!contenidoHecho) return;
      // Sin hueco de plan (otras páginas), la frase va encabezando las
      // tarjetas: hay que esperar a tener las dos cosas.
      if (!huecoPlan && !planHecho) return;
      var frase = fraseLista || null;
      var c = contenidoListo || {};
      // Los huecos traen siluetas en el HTML (ver `explorar/index.html`): se
      // vacían aquí para que no se sumen a lo que se pinta.
      hueco.textContent = '';
      if (!planPintado && huecoPlan) {
        huecoPlan.textContent = '';
        if (frase) {
          huecoPlan.appendChild(parrafoPlan(frase, true));
          planPintado = true;
        }
      }
      if (!frase && !c.efemeride && !c.destacado) {
        if (!planPintado && huecoPlan) huecoPlan.textContent = '';
        return;
      }
      var sec = el('section', 'diario');
      // Sin titular: dentro de Explorar la cabecera verde ya dice dónde
      // estás, y «Hoy en Sevilla» encima del tiempo era un rótulo de más.
      // En la app estas tarjetas tampoco llevan título encima.
      //
      // La frase del plan va en su propio hueco, justo debajo del tiempo,
      // porque **sale del tiempo**: con dos bloques en medio parecía una
      // frase suelta y no la consecuencia de que esté nublado. Si esa página
      // no tiene ese hueco, se queda donde estaba, encabezando las tarjetas.
      if (frase && !huecoPlan) sec.appendChild(parrafoPlan(frase, false));
      var caja = el('div', 'diario-tarjetas');
      if (c.efemeride) caja.appendChild(tarjetaEfemeride(c.efemeride, c.videosE || [], c.directas));
      if (c.destacado) caja.appendChild(tarjetaDestacado(
        c.destacado, c.videosD || [], c.directas, !c.efemeride));
      if (caja.children.length) sec.appendChild(caja);
      if (sec.children.length) hueco.appendChild(sec);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', arrancar);
  } else {
    arrancar();
  }
}());
