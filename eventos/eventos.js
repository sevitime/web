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
    { id: 'hoy', etiqueta: 'Hoy' },
    { id: 'finde', etiqueta: 'Este finde' },
    { id: 'semana', etiqueta: '7 días' },
  ];

  const S = window.SeviSecciones;

  const estado = { eventos: [], cuando: 'todo', categoria: 'todas', ninos: false, cerca: null };

  const chipsCuando = document.getElementById('chips-cuando');
  const chipsCat = document.getElementById('chips-cat');
  const cuenta = document.getElementById('cuenta');
  const lista = document.getElementById('lista');

  const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  // «12 oct», «12–15 oct» o «28 oct – 3 nov», con la hora si es de un solo
  // día. Lo de hoy enseña solo la hora, que es lo que importa. Siempre en
  // hora de Sevilla, como la ficha (`fechaLarga`).
  function rango(e, ahora) {
    const inicio = S.enSevilla(e.inicio);
    const fin = e.fin ? S.ultimoDia(e) : null;
    const dia = (d) => d.toISOString().slice(0, 10);
    const hora = inicio.getUTCHours() || inicio.getUTCMinutes()
      ? inicio.toISOString().slice(11, 16) : '';
    const diaMes = (d) => d.getUTCDate() + ' ' + MESES_CORTOS[d.getUTCMonth()];
    if (!fin || dia(inicio) === dia(fin)) {
      if (hora && dia(inicio) === dia(S.enSevilla(ahora))) return 'Hoy · ' + hora;
      return diaMes(inicio) + (hora ? ' · ' + hora : '');
    }
    if (inicio.getUTCMonth() === fin.getUTCMonth()) {
      return inicio.getUTCDate() + '–' + diaMes(fin);
    }
    return diaMes(inicio) + ' – ' + diaMes(fin);
  }

  function pintar() {
    const ahora = Date.now();
    const secciones = S.seccionar(estado.eventos, {
      ahora,
      filtro: estado.cuando,
      categoria: estado.categoria === 'todas' ? null : estado.categoria,
      ninos: estado.ninos,
      cercaDe: estado.cerca,
    });
    const total = secciones.reduce((n, s) => n + s.total, 0);
    cuenta.textContent = total === 0
      ? 'No hay eventos con esos filtros.'
      : total.toLocaleString('es-ES') + (total === 1 ? ' evento' : ' eventos');

    lista.textContent = '';
    if (!total) {
      lista.appendChild(parrafo('Prueba con otro filtro.'));
      return;
    }

    // La primera foto es lo que más tarda en verse: se pide ya y con
    // prioridad. Las demás, conforme se baja.
    let faltaPrimera = true;
    for (const s of secciones) {
      const h = document.createElement('h2');
      h.className = 'mes';
      h.textContent = s.titulo;
      const n = document.createElement('span');
      n.className = 'mes-cuantos';
      n.textContent = ' · ' + s.total;
      h.appendChild(n);
      lista.appendChild(h);
      if (!s.total) {
        lista.appendChild(parrafo('Hoy no hay planes en el catálogo.'));
        continue;
      }
      const rejilla = document.createElement('div');
      rejilla.className = 'rejilla';
      for (const x of s.elementos) {
        if (!x.evento) { rejilla.appendChild(sala(x, ahora)); continue; }
        const e = x.evento;
        const primera = faltaPrimera && Boolean(e.imagenCard || e.imagen);
        if (primera) faltaPrimera = false;
        rejilla.appendChild(ficha(e, primera, ahora));
      }
      lista.appendChild(rejilla);
    }
  }

  function parrafo(texto) {
    const p = document.createElement('p');
    p.className = 'vacio';
    p.textContent = texto;
    return p;
  }

  // Una sala con tres o más eventos, plegada: las funciones de la Maestranza
  // enterraban todo lo demás. Sus tarjetas se hacen al abrirla.
  function sala(grupo, ahora) {
    const caja = document.createElement('details');
    caja.className = 'sala';
    const cabecera = document.createElement('summary');
    const nombre = document.createElement('strong');
    nombre.textContent = grupo.lugar;
    const resumen = document.createElement('span');
    resumen.textContent = grupo.eventos.length + ' eventos · el primero, ' + rango(grupo.eventos[0], ahora);
    cabecera.append(nombre, resumen);
    caja.appendChild(cabecera);
    caja.addEventListener('toggle', () => {
      const dentro = document.createElement('div');
      dentro.className = 'rejilla';
      grupo.eventos.forEach((e) => dentro.appendChild(ficha(e, false, ahora)));
      caja.appendChild(dentro);
    }, { once: true });
    return caja;
  }

  function ficha(e, primera, ahora) {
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
      if (!primera) fondo.loading = 'lazy';
      fondo.src = img;
      fondo.alt = '';
      fondo.setAttribute('aria-hidden', 'true');

      const im = document.createElement('img');
      im.className = 'evento-img';
      if (primera) im.fetchPriority = 'high'; else im.loading = 'lazy';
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
    // «Hasta el 5 ene» sustituye a «27 nov – 5 ene»: las dos juntas repiten.
    const etiqueta = S.etiquetaAhora(e, ahora);
    const enCurso = etiqueta === 'En curso';
    fecha.textContent = enCurso || !etiqueta ? rango(e, ahora) : etiqueta;
    if (enCurso) {
      const ya = document.createElement('span');
      ya.className = 'evento-ya';
      ya.textContent = etiqueta;
      fecha.append(' ', ya);
    }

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

  // Metros de error a partir de los cuales la posición no sirve: un PC sin GPS
  // da la del proveedor, a kilómetros.
  const ERROR_MAXIMO = 1000;

  // «Cerca de mí», a 5 km como en la app. La ubicación solo se pide al pulsar
  // y no sale del navegador.
  function chipCerca() {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = 'Cerca de mí';
    const marcar = () => {
      b.classList.toggle('seleccionado', Boolean(estado.cerca));
      b.setAttribute('aria-pressed', String(Boolean(estado.cerca)));
    };
    marcar();
    b.addEventListener('click', () => {
      if (estado.cerca) { estado.cerca = null; marcar(); pintar(); return; }
      if (!navigator.geolocation) { cuenta.textContent = 'Este navegador no sabe decir dónde estás.'; return; }
      b.disabled = true;
      cuenta.textContent = 'Mirando dónde estás…';
      const acabar = (aviso) => {
        b.disabled = false;
        marcar();
        pintar();
        if (aviso) cuenta.textContent = aviso;
      };
      navigator.geolocation.getCurrentPosition((pos) => {
        if (!(pos.coords.accuracy <= ERROR_MAXIMO)) {
          acabar('Tu navegador no sabe bien dónde estás. Prueba con un móvil con GPS.');
          return;
        }
        estado.cerca = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        acabar();
      }, (err) => acabar(err && err.code === 1
        ? 'Sin tu ubicación no se puede saber qué tienes cerca. Puedes activarla en los ajustes del navegador.'
        : 'No se ha podido saber dónde estás. Prueba otra vez en un momento.'),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    });
    return b;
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
    chipsCuando.append(sep, ninos, chipCerca());
    const cats = [{ id: 'todas', etiqueta: 'Todas' }, ...categorias()];
    pintarChips(chipsCat, cats, estado.categoria, (id) => { estado.categoria = id; pintar(); });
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
      // Fuera solo lo que ya ha terminado. Hasta el 27-dic-2026 se quitaba
      // todo lo empezado hacía más de una hora, y con ello lo de varios días:
      // en plena Navidad no salían ni el alumbrado ni la pista de hielo.
      const ahora = Date.now();
      estado.eventos = d.events
        .filter((e) => e.inicio && !S.terminado(e, ahora))
        .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
      montarFiltros();
      pintar();
      if (window.SeviLlegada) window.SeviLlegada(lista);
      // Los datos para Google van en la página de cada evento
      // (`tool/generar_eventos.mjs`), no aquí: los pide uno por página.
      window.SeviComunidad.conEventos(estado.eventos);
    })
    .catch(() => {
      cuenta.textContent = 'No se pudieron cargar los eventos. Recarga en un momento.';
      chipsCat.textContent = '';
      lista.textContent = '';
      lista.removeAttribute('aria-busy');
    });
})();
