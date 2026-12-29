// La cronología: lo que va pasando en SeviTime, con nombre y apellidos.
//
// Las reseñas de la gente, sus fotos y los sitios que añaden, en orden. Es
// lo mismo que ya se ve repartido por las fichas de cada sitio, junto y por
// fecha: la idea es que al abrirlo se note que esto lo mueve gente.
//
// Lo que decide qué sale está en el servidor (`fn_cronologia`), no aquí:
// solo lo aprobado, solo quien tiene apodo y solo quien no ha pedido salirse
// de las listas públicas. Ver `docs/sql/cronologia.sql` en el repo de la app.
//
// No se puede etiquetar a nadie, y es a propósito: que una persona publique
// dónde estuvo otra es dato de un tercero.
(function () {
  'use strict';

  const lista = document.getElementById('lista');
  const estado = document.getElementById('estado');
  if (!lista) return;

  const C = window.SeviCrono;
  // La última visita de ANTES de entrar: entrar ya lo marca todo como visto.
  const vistoAlEntrar = C.leerVisto();

  function fila(item) {
    const el = C.el;
    const li = el('li', 'crono-item');

    const cabecera = C.el('div', 'crono-cabecera');
    cabecera.appendChild(C.avatar(item));
    const quien = C.el('div', 'crono-quien');
    quien.appendChild(C.linea(item));
    // «hace 2 días · Guillena»: el municipio, de un vistazo. Lo resuelve el
    // servidor por coordenadas, así que lo traen todas las entradas del mapa
    // aunque OSM no tenga `addr:city`.
    const donde = C.donde(item);
    const cuando = C.el('span', 'crono-cuando',
      C.haceCuanto(item.cuando) + (donde ? ' · ' + donde : ''));
    // `municipio` llega resuelto del servidor (`fn_cronologia`), no de
    // `addr:city`: así lo llevan también los pueblos que no lo etiquetan. La
    // app lo pinta igual, en la misma línea de la hora.
    // Publicada desde la última visita: con la lista por la hora real, lo
    // aprobado tarde cae más abajo, y la marca es lo que lo hace encontrable.
    // Lo nuevo desde la última visita, como el «sin leer» del correo: un
    // punto al margen. Antes era una chapa verde maciza que gritaba más que
    // el nombre del sitio, que es lo que hay que tocar, y en la misma fila
    // había ya tres verdes. El texto se queda para el lector de pantalla,
    // porque un color no lo lee nadie. Igual que en la app.
    if (C.esNueva(item, vistoAlEntrar)) {
      li.classList.add('crono-item-nueva');
      const punto = C.el('span', 'crono-punto');
      punto.setAttribute('role', 'img');
      punto.setAttribute('aria-label', 'Nueva');
      li.appendChild(punto);
    }
    quien.appendChild(cuando);
    cabecera.appendChild(quien);
    li.appendChild(cabecera);

    if (item.rating != null) {
      li.appendChild(el('p', 'crono-estrellas', C.estrellas(item.rating)));
    }
    const dicho = C.cita(item);
    if (dicho) li.appendChild(el('p', 'crono-texto', '«' + dicho + '»'));
    // Un dato, no una cita: va sin comillas. Si es el dato nuevo (la
    // dirección que acaba de aparecer), es la noticia; si es un apunte (el
    // pueblo), en gris. Igual que en la app.
    const dato = C.detalle(item);
    if (dato) {
      li.appendChild(el('p',
        C.detalleEsLaNovedad(item) ? 'crono-detalle' : 'crono-detalle crono-apunte',
        dato));
    }
    if (item.foto_url) {
      // La foto se abre sola, como en la ficha del sitio; el enlace al sitio
      // ya está en el nombre. Antes tocarla no hacía nada.
      const enlace = document.createElement('a');
      enlace.className = 'crono-foto-enlace';
      enlace.href = item.foto_url;
      enlace.target = '_blank';
      enlace.rel = 'noopener';
      enlace.setAttribute('aria-label',
        'Ver la foto que puso ' + (item.apodo || 'alguien') + ' en ' + item.sitio);
      const img = document.createElement('img');
      img.className = 'crono-foto';
      img.src = item.foto_url;
      img.alt = '';
      img.loading = 'lazy';
      enlace.appendChild(img);
      li.appendChild(enlace);
    }
    return li;
  }

  // Varias entradas iguales en una línea: «3 sitios nuevos en Umbrete». Se
  // despliega al pulsarla. `abiertos` recuerda cuáles al repintar.
  const abiertos = {};

  function filaGrupo(grupo) {
    const el = C.el;
    const clave = C.claveDeGrupo(grupo);
    const li = el('li', 'crono-item');
    if (grupo.some(function (f) { return C.esNueva(f, vistoAlEntrar); })) {
      li.classList.add('crono-item-nueva');
      const punto = el('span', 'crono-punto');
      punto.setAttribute('role', 'img');
      punto.setAttribute('aria-label', 'Nueva');
      li.appendChild(punto);
    }
    const boton = el('button', 'crono-cabecera crono-grupo');
    boton.type = 'button';
    boton.appendChild(C.avatar(grupo[0]));
    const quien = el('span', 'crono-quien');
    quien.appendChild(el('strong', 'crono-grupo-titulo', C.tituloDeGrupo(grupo)));
    quien.appendChild(el('span', 'crono-cuando',
      C.haceCuanto(grupo[0].cuando) + ' · ' + C.nombresDeGrupo(grupo)));
    boton.appendChild(quien);
    const flecha = el('span', 'crono-grupo-flecha', '⌄');
    flecha.setAttribute('aria-hidden', 'true');
    boton.appendChild(flecha);
    li.appendChild(boton);

    const dentro = el('ul', 'crono-lista crono-dentro');
    grupo.forEach(function (f) { dentro.appendChild(fila(f)); });
    li.appendChild(dentro);

    function poner(abierto) {
      abiertos[clave] = abierto;
      dentro.hidden = !abierto;
      boton.setAttribute('aria-expanded', String(abierto));
    }
    boton.addEventListener('click', function () { poner(dentro.hidden); });
    poner(!!abiertos[clave]);
    return li;
  }

  // --- Filtros ---------------------------------------------------------------
  const CLAVE_CAPITAL = 'sevi-crono-capital';
  const filtros = document.getElementById('filtros');
  const capital = document.getElementById('solo-capital');
  let filtro = 'todo';
  let soloCapital = false;
  // Se recuerda: quien vive en un sitio no cambia de zona cada vez que entra.
  try { soloCapital = localStorage.getItem(CLAVE_CAPITAL) === '1'; } catch (_) { /* sin memoria */ }

  function marcarFiltros() {
    filtros.querySelectorAll('[data-filtro]').forEach(function (b) {
      const puesto = b.dataset.filtro === filtro;
      b.classList.toggle('seleccionado', puesto);
      b.setAttribute('aria-pressed', String(puesto));
    });
    capital.classList.toggle('seleccionado', soloCapital);
    capital.setAttribute('aria-pressed', String(soloCapital));
  }

  filtros.addEventListener('click', function (e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === capital) {
      soloCapital = !soloCapital;
      try { localStorage.setItem(CLAVE_CAPITAL, soloCapital ? '1' : '0'); } catch (_) { /* sin memoria */ }
    } else {
      filtro = b.dataset.filtro;
    }
    marcarFiltros();
    if (todas.length) pintar();
  });

  // De 40 en 40, con botón, como la lista de Explorar. La app hace lo mismo
  // cargando al llegar al final, que es su costumbre; aquí el botón es la de
  // la web.
  const PAGINA = 40;
  // Con un filtro puesto, una página puede dejar dos líneas: se pide la
  // siguiente sola hasta tener estas.
  const MINIMO_A_LA_VISTA = 12;
  const mas = document.getElementById('btn-mas');
  let todas = [];
  let hayMas = false;
  let pidiendo = false;

  function pintar() {
    const grupos = C.agrupar(todas.filter(function (f) {
      return C.pasaFiltro(f, filtro) && (!soloCapital || C.esDeLaCapital(f));
    }));
    lista.replaceChildren.apply(lista, grupos.map(function (g) {
      return g.length > 1 ? filaGrupo(g) : fila(g[0]);
    }));
    mas.hidden = !hayMas;
    estado.hidden = grupos.length > 0;
    if (!grupos.length) {
      estado.textContent = hayMas ? 'Buscando…'
        : soloCapital
          ? 'Nada de esto en Sevilla capital por ahora. Prueba con toda la provincia.'
          : 'Nada de esto por ahora.';
    }
    if (hayMas && grupos.length < MINIMO_A_LA_VISTA) siguiente();
  }

  function siguiente() {
    if (pidiendo) return;
    pidiendo = true;
    mas.textContent = 'Cargando…';
    let llego = false;
    C.pedir(PAGINA, todas.length)
      .then(function (filas) {
        const nuevas = Array.isArray(filas) ? filas : [];
        todas = todas.concat(nuevas);
        // Una página incompleta es el final de la lista.
        hayMas = nuevas.length >= PAGINA;
        llego = true;
      })
      // Sin red no es el final de la lista: el botón se queda para volver a
      // intentarlo.
      .catch(function () {
        if (!estado.hidden) estado.textContent = 'No hemos podido cargar más. Prueba con «Ver más».';
      })
      .finally(function () {
        pidiendo = false;
        mas.textContent = 'Ver más';
        if (llego) pintar();
      });
  }

  mas.addEventListener('click', siguiente);

  function primera(filas) {
    if (!Array.isArray(filas) || !filas.length) {
      estado.textContent = 'Todavía no hay nada que contar. En cuanto alguien ' +
        'reseñe un sitio, añada uno nuevo o corrija algo, saldrá aquí.';
      return;
    }
    // Entrar aquí es haber visto la cronología: al volver a Explorar, el
    // contador de novedades de la tira se apaga.
    C.marcarVisto(C.ultimaPublicacion(filas));
    todas = filas;
    hayMas = filas.length >= PAGINA;
    pintar();
  }

  marcarFiltros();
  C.pedir(PAGINA, 0)
    .then(primera)
    .catch(function () {
      estado.textContent = 'No hemos podido cargarlo. Inténtalo en un momento.';
    });

  // Al volver a la pestaña o a la web instalada pasados 2 minutos, se vuelve
  // a pedir, como la app. Se piden de una vez todas las que ya había en
  // pantalla (el servidor da como mucho 100) y se repinta la lista entera,
  // porque lo aprobado tarde no cae arriba sino en su hora. Lo que ha salido
  // mientras tanto lleva el punto de «Nueva»: se compara con la visita de
  // antes de entrar, no con esta.
  C.refrescarAlVolver(function () {
    if (pidiendo || todas.length > 100) return null;
    const cuantas = Math.max(todas.length, PAGINA);
    pidiendo = true;
    let llegadas = null;
    return C.pedir(cuantas, 0)
      .then(function (filas) {
        if (Array.isArray(filas) && filas.length) llegadas = filas;
      })
      .finally(function () {
        pidiendo = false;
        if (!llegadas) return;
        if (!todas.length) { primera(llegadas); return; }
        C.marcarVisto(C.ultimaPublicacion(llegadas));
        todas = llegadas;
        hayMas = llegadas.length >= cuantas;
        pintar();
      });
  });
}());
