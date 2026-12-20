// Agenda de eventos de Sevilla en el navegador.
//
// Los eventos NO se piden a cada fuente: se leen de la «foto diaria» que
// prepara tool/snapshot_eventos.mjs en el repositorio de la app y guarda en
// Storage. El navegador no puede llamar a sevilla.org ni a los RSS por CORS,
// así que esa agregación se hace en el servidor una vez al día.
(function () {
  'use strict';

  const SNAPSHOT_URL =
    'https://kdqiwhvtovafugpcrumf.supabase.co/storage/v1/object/public/snapshots/eventos-sevilla.json';

  const CUANDO = [
    { id: 'todo', etiqueta: 'Todo' },
    { id: '7', etiqueta: 'Próximos 7 días' },
    { id: '30', etiqueta: 'Este mes' },
    { id: '90', etiqueta: 'Próximos 3 meses' },
  ];

  const estado = { eventos: [], cuando: 'todo', categoria: 'todas', ninos: false };

  const chipsCuando = document.getElementById('chips-cuando');
  const chipsCat = document.getElementById('chips-cat');
  const cuenta = document.getElementById('cuenta');
  const lista = document.getElementById('lista');

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  function mismoDia(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  // "12 oct" o "12–15 oct" o "28 oct – 3 nov", con la hora si el evento es de
  // un solo día con hora.
  function rango(e) {
    const inicio = new Date(e.inicio);
    const fin = e.fin ? new Date(e.fin) : null;
    const hora = inicio.getHours() || inicio.getMinutes()
      ? inicio.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
      : '';
    if (!fin || mismoDia(inicio, fin)) {
      return inicio.getDate() + ' ' + MESES_CORTOS[inicio.getMonth()] + (hora ? ' · ' + hora : '');
    }
    if (inicio.getMonth() === fin.getMonth()) {
      return inicio.getDate() + '–' + fin.getDate() + ' ' + MESES_CORTOS[inicio.getMonth()];
    }
    return inicio.getDate() + ' ' + MESES_CORTOS[inicio.getMonth()] + ' – ' + fin.getDate() + ' ' + MESES_CORTOS[fin.getMonth()];
  }

  function claveMes(e) {
    const d = new Date(e.inicio);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  }

  function tituloMes(clave) {
    const [anio, mes] = clave.split('-').map(Number);
    const nombre = MESES[mes - 1];
    return nombre.charAt(0).toUpperCase() + nombre.slice(1) + ' ' + anio;
  }

  function enRango(e, dias) {
    const inicio = new Date(e.inicio);
    const limite = new Date();
    limite.setHours(23, 59, 59, 999);
    limite.setDate(limite.getDate() + dias);
    return inicio <= limite;
  }

  function filtrar() {
    let r = estado.eventos;
    if (estado.cuando !== 'todo') r = r.filter((e) => enRango(e, Number(estado.cuando)));
    if (estado.categoria !== 'todas') r = r.filter((e) => (e.categoria || 'Otros') === estado.categoria);
    // «Con niños» (8-dic-2026), la misma regla que la app (para_ninos.js).
    if (estado.ninos) r = r.filter((e) => window.SeviNinos.esParaNinos(e));
    return r;
  }

  function pintar() {
    const r = filtrar();
    cuenta.textContent = r.length === 0
      ? 'No hay eventos con esos filtros.'
      : r.length.toLocaleString('es-ES') + (r.length === 1 ? ' evento' : ' eventos');

    lista.textContent = '';
    if (!r.length) {
      const vacio = document.createElement('p');
      vacio.className = 'vacio';
      vacio.textContent = 'Prueba con otro filtro.';
      lista.appendChild(vacio);
      return;
    }

    let mesActual = null;
    let rejilla = null;
    for (const e of r) {
      const clave = claveMes(e);
      if (clave !== mesActual) {
        mesActual = clave;
        const h = document.createElement('h2');
        h.className = 'mes';
        h.textContent = tituloMes(clave);
        lista.appendChild(h);
        rejilla = document.createElement('div');
        rejilla.className = 'rejilla';
        lista.appendChild(rejilla);
      }
      rejilla.appendChild(ficha(e));
    }
  }

  function ficha(e) {
    const art = document.createElement('article');
    art.className = 'evento';

    // Abre la ficha (quién va, comentarios y el enlace de entradas), no la
    // web de la fuente: el enlace externo está dentro. Ver comunidad.js.
    const enlace = document.createElement('button');
    enlace.type = 'button';
    enlace.className = 'evento-enlace';
    enlace.setAttribute('aria-haspopup', 'dialog');
    enlace.addEventListener('click', () => window.SeviComunidad.abrir(e));

    const img = e.imagenCard || e.imagen;
    if (img) {
      // Dos veces la misma imagen: el navegador la descarga una. La de
      // atrás va desenfocada para rellenar lo que `contain` deja libre en
      // un cartel vertical (ver `.evento-img-marco`), y no la lee nadie.
      const marco = document.createElement('div');
      marco.className = 'evento-img-marco';

      const fondo = document.createElement('img');
      fondo.className = 'evento-img-fondo';
      fondo.loading = 'lazy';
      fondo.src = img;
      fondo.alt = '';
      fondo.setAttribute('aria-hidden', 'true');

      const im = document.createElement('img');
      im.className = 'evento-img';
      im.loading = 'lazy';
      im.src = img;
      im.alt = '';
      im.addEventListener('error', () => {
        marco.replaceWith(imagenVacia(e));
      });

      marco.append(fondo, im);
      enlace.appendChild(marco);
    } else {
      enlace.appendChild(imagenVacia(e));
    }

    const cuerpo = document.createElement('div');
    cuerpo.className = 'evento-cuerpo';

    const fecha = document.createElement('div');
    fecha.className = 'evento-fecha';
    fecha.textContent = rango(e);

    const nombre = document.createElement('h3');
    nombre.className = 'evento-nombre';
    nombre.textContent = e.nombre;

    const lugar = document.createElement('p');
    lugar.className = 'evento-lugar';
    lugar.textContent = e.lugar || 'Sevilla';

    const desc = document.createElement('p');
    desc.className = 'evento-desc';
    desc.textContent = e.descripcion || '';

    const cat = document.createElement('span');
    cat.className = 'evento-cat';
    cat.textContent = (e.icono ? e.icono + ' ' : '') + (e.categoria || 'Otros');

    cuerpo.append(fecha, nombre, lugar);
    if (e.descripcion) cuerpo.appendChild(desc);
    cuerpo.appendChild(cat);
    enlace.appendChild(cuerpo);
    art.appendChild(enlace);
    return art;
  }

  function imagenVacia(e) {
    const categoria = (e.categoria || 'Otros').toLocaleLowerCase('es-ES')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let tema = 'otros';
    let icono = '📍';
    if (/concierto|musica|flamenco/.test(categoria)) { tema = 'musica'; icono = '♫'; }
    else if (/festival|fiesta/.test(categoria)) { tema = 'fiesta'; icono = '✦'; }
    else if (/deporte/.test(categoria)) { tema = 'deporte'; icono = '●'; }
    else if (/cultura|espectaculo|teatro|cine/.test(categoria)) { tema = 'cultura'; icono = '◆'; }
    else if (/tradicion/.test(categoria)) { tema = 'tradicion'; icono = '✺'; }
    // La agenda cofrade (16-dic-2026): el tema de tradición, como el fondo de
    // arcos que le da la app, con una cruz.
    else if (/cofrade/.test(categoria)) { tema = 'tradicion'; icono = '✝'; }

    const caja = document.createElement('div');
    caja.className = 'evento-img-vacia ' + tema;
    caja.setAttribute('aria-hidden', 'true');
    const simbolo = document.createElement('span');
    simbolo.className = 'evento-img-vacia-icono';
    simbolo.textContent = icono;
    const tipo = document.createElement('span');
    tipo.className = 'evento-img-vacia-tipo';
    tipo.textContent = e.categoria || 'Evento';
    caja.append(simbolo, tipo);
    return caja;
  }

  function pintarChips(contenedor, opciones, valorActual, alElegir) {
    contenedor.textContent = '';
    opciones.forEach((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (o.id === valorActual ? ' seleccionado' : '');
      b.dataset.id = o.id;
      b.textContent = o.etiqueta;
      b.addEventListener('click', () => {
        contenedor.querySelectorAll('.chip').forEach((c) => c.classList.toggle('seleccionado', c.dataset.id === o.id));
        alElegir(o.id);
      });
      contenedor.appendChild(b);
    });
  }

  function categorias() {
    const cuenta = new Map();
    for (const e of estado.eventos) {
      const c = e.categoria || 'Otros';
      cuenta.set(c, (cuenta.get(c) || 0) + 1);
    }
    return [...cuenta.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([c, n]) => ({ id: c, etiqueta: c }));
  }

  function montarFiltros() {
    pintarChips(chipsCuando, CUANDO, estado.cuando, (id) => { estado.cuando = id; pintar(); });
    // «Con niños» va aparte de los de cuándo: se suma a ellos, no los cambia.
    const sep = document.createElement('span');
    sep.className = 'sep';
    sep.setAttribute('aria-hidden', 'true');
    const ninos = document.createElement('button');
    ninos.type = 'button';
    ninos.className = 'chip' + (estado.ninos ? ' seleccionado' : '');
    ninos.textContent = 'Con niños';
    ninos.setAttribute('aria-pressed', String(estado.ninos));
    ninos.addEventListener('click', () => {
      estado.ninos = !estado.ninos;
      ninos.classList.toggle('seleccionado', estado.ninos);
      ninos.setAttribute('aria-pressed', String(estado.ninos));
      pintar();
    });
    chipsCuando.append(sep, ninos);
    const cats = [{ id: 'todas', etiqueta: 'Todas' }, ...categorias()];
    pintarChips(chipsCat, cats, estado.categoria, (id) => { estado.categoria = id; pintar(); });
  }

  /// Los eventos, descritos en el formato que entienden los buscadores
  /// (schema.org/Event), para que puedan enseñarlos con su fecha y su sitio.
  ///
  /// Solo lo que ya está a la vista en las tarjetas: nombre, cuándo, dónde
  /// y, si los hay, la descripción, el cartel y el enlace de la fuente. Se
  /// describen los que hay sin filtrar, una vez, al cargar: lo que elija
  /// ver cada visitante no cambia lo que hay en la agenda.
  ///
  /// La dirección es solo «provincia de Sevilla, España»: del sitio se sabe
  /// el nombre («Sala Pandora»), no la calle, y no se inventa.
  ///
  /// Límite conocido: Google prefiere que cada evento tenga su propia
  /// página, y aquí van todos en una. Puede que los entienda y no los
  /// destaque.
  function paraBuscadores(eventos) {
    const datos = eventos.slice(0, 60).map((e) => {
      const ev = {
        '@type': 'Event',
        name: e.nombre,
        startDate: e.inicio,
        eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        location: {
          '@type': 'Place',
          name: e.lugar || 'Sevilla',
          address: {
            '@type': 'PostalAddress',
            addressRegion: 'Sevilla',
            addressCountry: 'ES',
          },
        },
      };
      if (e.fin) ev.endDate = e.fin;
      if (e.descripcion) ev.description = e.descripcion;
      if (e.imagen || e.imagenCard) ev.image = e.imagen || e.imagenCard;
      if (e.url) ev.url = e.url;
      return ev;
    });
    if (!datos.length) return;
    const ld = document.createElement('script');
    ld.type = 'application/ld+json';
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@graph': datos });
    document.head.appendChild(ld);
  }

  fetch(SNAPSHOT_URL)
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d || !Array.isArray(d.events)) {
        cuenta.textContent = 'La agenda se actualiza cada madrugada. Vuelve en un rato.';
        chipsCat.textContent = '';
        lista.textContent = '';
        lista.removeAttribute('aria-busy');
        return;
      }
      const ahora = Date.now();
      estado.eventos = d.events
        .filter((e) => e.inicio && new Date(e.inicio).getTime() > ahora - 3600 * 1000)
        .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
      montarFiltros();
      pintar();
      if (window.SeviLlegada) window.SeviLlegada(lista);
      paraBuscadores(estado.eventos);
      window.SeviComunidad.conEventos(estado.eventos);
    })
    .catch(() => {
      cuenta.textContent = 'No se pudieron cargar los eventos. Recarga en un momento.';
      chipsCat.textContent = '';
      lista.textContent = '';
      lista.removeAttribute('aria-busy');
    });
})();
