// Ficha de un evento (quién va y comentarios) y formulario para proponer
// uno. Lo mismo que hace la app en EventoAccionesPrincipales,
// EventoComentariosSection y ProponerEventoScreen, contra las mismas funciones de Supabase
// (docs/sql/eventos_comunidad.sql en el repo de la app).
//
// - Ir es privado por defecto: el apodo solo sale si se activa en ESE evento.
//   Ir a según qué evento dice cosas que el RGPD protege aparte (art. 9).
// - Los comentarios pasan todos por moderación antes de verse; se moderan en
//   el panel de administrador de la app.
// - Todo el texto de usuarios se pinta con textContent, nunca como HTML.
(function () {
  'use strict';

  const { claveEvento, instanteDesdeMadrid } = window.SeviClave;
  const RECORDAR = 'sevi-evento-abierto';

  const sb = () => window.SEVI && window.SEVI.sb;
  // El cliente, bajando antes la librería si aún no está. Quien solo mira la
  // agenda o un evento no se descarga sus 213 KB: se piden al entrar.
  // Rechaza si no llega, y cada lectura ya sabe qué hacer cuando falla.
  function conSb() {
    if (sb()) return Promise.resolve(sb());
    return new Promise((ok, mal) => {
      const reloj = setTimeout(() => mal(new Error('sin librería')), 15000);
      window.SEVI.conSupabase(() => { clearTimeout(reloj); ok(sb()); });
    });
  }
  let usuario = null;
  let miApodo = null;

  // --- Utilidades -----------------------------------------------------------

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function fechaCorta(iso) {
    const d = new Date(iso);
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Madrid' });
  }

  function fechaLarga(e) {
    const opciones = { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' };
    const inicio = new Date(e.inicio);
    let s = inicio.toLocaleDateString('es-ES', opciones);
    const hora = inicio.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
    if (hora !== '00:00') s += ' · ' + hora;
    if (e.fin) {
      const fin = new Date(e.fin);
      if (window.SeviClave.diaEnMadrid(fin) !== window.SeviClave.diaEnMadrid(inicio)) s += ' – ' + fin.toLocaleDateString('es-ES', opciones);
    }
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function yaPaso(e) {
    const fin = e.fin ? new Date(e.fin) : new Date(new Date(e.inicio).getTime() + 86400000);
    return Date.now() > fin.getTime();
  }

  // Entra con Google y, al volver, reabre este evento.
  function entrar(clave) {
    try { if (clave) sessionStorage.setItem(RECORDAR, clave); } catch (_) { /* sin almacenamiento */ }
    conSb().then((cliente) => cliente.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    })).catch(() => alertaSuave('No se ha podido entrar. Comprueba la conexión.'));
  }

  async function cargarMiApodo() {
    miApodo = null;
    if (!usuario) return;
    try {
      const { data } = await sb().rpc('fn_mi_perfil');
      miApodo = (data && data[0] && data[0].nombre_publico) || null;
    } catch (_) { /* sin apodo */ }
  }

  // --- Ficha del evento -----------------------------------------------------
  //
  // Orden (revisado el 25-sep-2026, igual que la app): qué es, cuándo y
  // dónde; justo debajo la decisión —quién va, «Voy» y entradas—; luego la
  // descripción, y al final los comentarios, que es lo único que crece sin
  // límite. Solo «Entradas» va relleno: una acción principal por pantalla.

  // Gemela de urlEsDeEntradas (lib/utils/evento_url.dart en la app): el
  // botón dice «Entradas» solo si el enlace es de una taquilla. Si cambia la
  // lista allí, cámbiala aquí.
  const DOMINIOS_ENTRADAS = ['ticketmaster', 'ticket', 'entrada', 'taquilla', 'eventbrite',
    'wegow', 'giglon', 'feverup', 'dice.fm', 'atrapalo', 'elcorteingles'];
  function urlEsDeEntradas(url) {
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (_) { return false; }
    return DOMINIOS_ENTRADAS.some((d) => host.includes(d));
  }

  // Gemela de `urlEsDelLocal` y `etiquetaDelEnlace` (app). Contado el
  // 12-nov-2026: NINGUNO de los eventos que hay enlaza una taquilla de
  // terceros —todos van a la web del local (salamalandar.com, fibes.es,
  // teatrodelamaestranza.es, cartujacenter.com, assejazz.com)—, así que el
  // botón decía siempre «Más información» incluso cuando el enlace es la
  // página del espectáculo, que es donde está el botón de comprar. No se
  // arregla metiendo esos dominios en DOMINIOS_ENTRADAS: «Entradas» tiene que
  // seguir significando taquilla. Se arregla diciendo adónde lleva.
  function limpio(v) {
    return String(v || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
  function urlEsDelLocal(url, lugar) {
    if (!url || !lugar) return false;
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (_) { return false; }
    const partes = host.split('.').filter((p) => p !== 'www');
    if (partes.length > 1) partes.pop();
    const dominio = limpio(partes.join(''));
    const nombre = limpio(lugar);
    if (dominio.length < 5 || nombre.length < 5) return false;
    return dominio.indexOf(nombre) !== -1 || nombre.indexOf(dominio) !== -1;
  }
  function etiquetaDelEnlace(url, lugar, estrecho) {
    if (urlEsDeEntradas(url)) return 'Entradas';
    if (urlEsDelLocal(url, lugar)) return 'Ver en su web';
    return estrecho ? 'Más info' : 'Más información';
  }

  const EN_LA_FICHA = 3;

  const dlg = document.getElementById('ficha');
  const cuerpo = document.getElementById('ficha-cuerpo');
  let abierto = null;
  // En la lista se abre la ficha en un diálogo; en `/evento/<nombre>/` la
  // misma ficha ya está pintada en la página y solo se le añade lo vivo
  // («Voy», avisos y comentarios). Ver `montarEnPagina` más abajo.
  let enPagina = false;

  if (dlg && cuerpo) {
    document.getElementById('ficha-cerrar').addEventListener('click', () => dlg.close());
    dlg.addEventListener('click', (ev) => { if (ev.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => {
      abierto = null;
      ponerClaveEnUrl(null);
    });
  }

  // `/eventos/?e=<clave>`: el enlace que manda la app al compartir un evento
  // (`enlaceEvento` en lib/data/enlaces.dart). Al abrir una ficha desde la
  // lista también se deja en la barra de direcciones para poder compartirla
  // o recargarla; al cerrarla se quita.
  function ponerClaveEnUrl(clave) {
    try {
      const u = new URL(location.href);
      if (clave) u.searchParams.set('e', clave);
      else u.searchParams.delete('e');
      history.replaceState(null, '', u.pathname + u.search + u.hash);
    } catch (_) { /* sin history */ }
  }

  let indicePaginas = null;

  /// `evento/indice.json` (clave → página) que genera `tool/generar_eventos.mjs`.
  /// Si todavía no existe, el enlace de siempre (`/eventos/?e=`) sigue valiendo.
  function cargarIndicePaginas() {
    if (!indicePaginas) {
      indicePaginas = fetch('/evento/indice.json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({}));
    }
    return indicePaginas;
  }

  async function enlaceDeEvento(e) {
    const clave = claveEvento(e);
    let slug = enPagina ? (document.documentElement.dataset.eventoSlug || null) : null;
    if (!slug) {
      const idx = await cargarIndicePaginas();
      if (idx && idx[clave]) slug = idx[clave];
    }
    if (slug) return 'https://sevitime.com/evento/' + encodeURIComponent(slug) + '/';
    return 'https://sevitime.com/eventos/?e=' + encodeURIComponent(clave);
  }

  function textoCompartir(e) {
    return e.nombre + '\n📅 ' + fechaLarga(e) + '\n📍 ' + (e.lugar || 'Sevilla');
  }

  async function compartirEvento(e) {
    const url = await enlaceDeEvento(e);
    const datos = { title: e.nombre, text: textoCompartir(e), url };
    if (navigator.share) {
      try {
        await navigator.share(datos);
        return;
      } catch (err) {
        // Cerrar la hoja de compartir no es un fallo: no se copia nada.
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      alertaSuave('Enlace copiado.');
    } catch (_) {
      alertaSuave(url);
    }
  }

  function abrir(e) {
    abierto = e;
    pintarFicha(e);
    ponerClaveEnUrl(claveEvento(e));
    if (dlg && !dlg.open) dlg.showModal();
  }

  function pintarFicha(e) {
    cuerpo.textContent = '';

    // Aquí al revés que en la tarjeta: primero el cartel grande y la
    // miniatura solo como respaldo. La miniatura está recortada para una
    // lista y en la ficha hay sitio de sobra para el cartel entero.
    const img = e.imagen || e.imagenCard;
    if (img) {
      const marco = el('div', 'ficha-img-marco');

      const fondo = el('img', 'ficha-img-fondo');
      fondo.src = img;
      fondo.alt = '';
      fondo.setAttribute('aria-hidden', 'true');

      const im = el('img', 'ficha-img');
      im.src = img;
      im.alt = '';
      im.addEventListener('error', () => marco.remove());

      marco.append(fondo, im);
      cuerpo.appendChild(marco);
    }

    const cab = el('div', 'ficha-cab');
    const filaCab = el('div', 'ficha-cab-fila');
    filaCab.appendChild(el('div', 'evento-fecha', fechaLarga(e)));
    const compartir = el('button', 'ficha-compartir', 'Compartir');
    compartir.type = 'button';
    compartir.setAttribute('aria-label', 'Compartir este evento');
    compartir.addEventListener('click', () => compartirEvento(e));
    filaCab.appendChild(compartir);
    cab.appendChild(filaCab);
    const h = el('h2', 'ficha-titulo', e.nombre);
    h.id = 'ficha-titulo';
    cab.appendChild(h);
    cab.appendChild(el('p', 'evento-lugar', e.lugar || 'Sevilla'));

    const accion = el('div', 'accion');
    cab.appendChild(accion);
    cuerpo.appendChild(cab);
    pintarAccion(e, accion, null);
    cargarAsistencia(e, accion);

    if (e.descripcion) {
      const sobre = el('section', 'ficha-seccion');
      sobre.appendChild(el('h3', null, 'Sobre el evento'));
      sobre.appendChild(el('p', 'ficha-desc', e.descripcion));
      cuerpo.appendChild(sobre);
    }

    if (!window.SeviEscondidas.comentariosEvento) return;
    const com = el('section', 'ficha-seccion');
    const tit = el('h3', null, 'Comentarios');
    com.appendChild(tit);
    const lista = el('div');
    com.appendChild(lista);
    const form = el('div');
    com.appendChild(form);
    cuerpo.appendChild(com);
    cargarComentarios(e, tit, lista);
    pintarFormComentario(e, form);
  }

  /// Lo vivo de la ficha cuando ya está pintada en su propia página
  /// (`/evento/<nombre>/`, molde `evento/_plantilla.html`). Usa los mismos
  /// contenedores y las mismas funciones que el diálogo de la lista.
  function pintarPagina(e) {
    const accion = document.getElementById('evento-accion');
    if (!accion) return;
    accion.textContent = '';
    const caja = el('div', 'accion');
    accion.appendChild(caja);
    pintarAccion(e, caja, null);
    cargarAsistencia(e, caja);

    const titulo = document.getElementById('evento-comentarios-titulo');
    const lista = document.getElementById('evento-comentarios-lista');
    const form = document.getElementById('evento-comentarios-form');
    if (titulo && lista && form && window.SeviEscondidas.comentariosEvento) {
      titulo.parentNode.hidden = false;
      titulo.textContent = 'Comentarios';
      lista.textContent = '';
      form.textContent = '';
      cargarComentarios(e, titulo, lista);
      pintarFormComentario(e, form);
    }
  }

  function montarEnPagina(e) {
    enPagina = true;
    abierto = e;
    pintarPagina(e);
  }

  function resumenAsistencia(e, a) {
    const n = a.total || 0;
    if (yaPaso(e)) return n === 0 ? 'Nadie dijo que iba' : n === 1 ? 'Fue 1 persona' : 'Fueron ' + n + ' personas';
    if (n === 0) return 'Sé la primera persona en apuntarte';
    if (a.voy) return n === 1 ? 'Vas tú' : n === 2 ? 'Vas tú y 1 persona más' : 'Vas tú y ' + (n - 1) + ' personas más';
    return n === 1 ? 'Va 1 persona' : 'Van ' + n + ' personas';
  }

  function avatar(v) {
    const av = el('span', 'persona-avatar');
    if (v.avatar) {
      const im = el('img');
      im.src = v.avatar;
      im.alt = '';
      av.appendChild(im);
    } else {
      av.textContent = (v.nombre_publico || '?').charAt(0).toUpperCase();
    }
    return av;
  }

  // La tarjeta de acción. `a` es null mientras carga.
  function pintarAccion(e, caja, a) {
    caja.textContent = '';
    const clave = claveEvento(e);
    const puedeIr = !yaPaso(e);
    const hayUrl = !!e.url;
    const est = a || { total: 0, voy: false, publico_mio: false, visibles: [] };
    const visibles = est.visibles || [];

    // Quién va
    const fila = el(visibles.length ? 'button' : 'div', 'accion-quien');
    if (visibles.length) {
      fila.type = 'button';
      fila.setAttribute('aria-expanded', 'false');
      const pila = el('span', 'avatares');
      visibles.slice(0, 4).forEach((v) => pila.appendChild(avatar(v)));
      fila.appendChild(pila);
    } else {
      fila.appendChild(el('span', 'accion-icono', '👥'));
    }
    fila.appendChild(el('span', 'accion-resumen', a ? resumenAsistencia(e, est) : ' '));
    caja.appendChild(fila);

    if (visibles.length) {
      const nombres = el('div', 'personas');
      nombres.hidden = true;
      visibles.forEach((v) => {
        const p = el('span', 'persona');
        p.appendChild(avatar(v));
        p.appendChild(el('span', null, v.nombre_publico));
        nombres.appendChild(p);
      });
      nombres.appendChild(el('small', 'ficha-nota', 'Solo salen quienes han elegido que se vea su apodo en este evento.'));
      fila.addEventListener('click', () => {
        nombres.hidden = !nombres.hidden;
        fila.setAttribute('aria-expanded', String(!nombres.hidden));
      });
      caja.appendChild(nombres);
    }

    // Botones: «Voy» tonal y el enlace relleno. Sin enlace, «Voy» es la
    // única acción y va relleno.
    const botones = el('div', 'accion-botones');
    if (puedeIr) {
      const voy = el('button', hayUrl || est.voy ? 'boton-tonal' : 'boton-primario', (est.voy ? '✓ ' : '') + 'Voy');
      voy.type = 'button';
      voy.setAttribute('aria-pressed', String(!!est.voy));
      if (est.voy) voy.classList.add('marcado');
      voy.disabled = !a;
      voy.addEventListener('click', async () => {
        if (!usuario) { entrar(clave); return; }
        voy.disabled = true;
        await asistir(e, !est.voy, false);
        cargarAsistencia(e, caja);
      });
      botones.appendChild(voy);
    }
    if (puedeIr && avisosListos !== false) {
      const clave = claveEvento(e);
      const puesto = misAvisos[clave];
      const avisar = el('button', 'boton-tonal',
        puesto != null ? '🔔 Te aviso ' + etiquetaAviso(puesto, e.inicio) : 'Avísame antes');
      avisar.type = 'button';
      avisar.setAttribute('aria-pressed', String(puesto != null));
      avisar.addEventListener('click', async function () {
        if (!usuario) { entrar(claveEvento(e)); return; }
        if (puesto != null) {
          avisar.disabled = true;
          try { await sb().rpc('fn_quitar_aviso_evento', { p_clave: clave, p_device_id: null }); } catch (_) {}
          delete misAvisos[clave];
          cargarAsistencia(e, caja);
          return;
        }
        elegirAviso(e, async function (minutos) {
          try {
            const { data } = await sb().rpc('fn_poner_aviso_evento', {
              p_clave: clave, p_nombre: e.nombre, p_inicio: new Date(e.inicio).toISOString(),
              p_minutos: minutos, p_lugar: e.lugar || null, p_device_id: null,
            });
            if (!data) { alertaSuave('Ya no da tiempo a ponerle un aviso.'); return; }
            misAvisos[clave] = minutos;
            cargarAsistencia(e, caja);
          } catch (_) {
            alertaSuave('No se ha podido guardar el aviso.');
          }
        });
      });
      botones.appendChild(avisar);
    }
    if (puedeIr && misGuardados) {
      const nombre = e.nombre.trim();
      const esta = misGuardados.has(nombre);
      const guardar = el('button', 'boton-tonal' + (esta ? ' marcado' : ''), esta ? '✓ Guardado' : 'Guardar');
      guardar.type = 'button';
      guardar.setAttribute('aria-pressed', String(esta));
      guardar.disabled = !a;
      guardar.addEventListener('click', async () => {
        if (!usuario) { entrar(clave); return; }
        guardar.disabled = true;
        if (await guardarEvento(nombre, !esta)) {
          alertaSuave(esta ? 'Quitado de tus guardados.' : 'Guardado. Lo tienes en Guardados → Eventos.');
        } else alertaSuave('No se ha podido guardar. Comprueba la conexión.');
        if (abierto === e) pintarAccion(e, caja, a);
      });
      botones.appendChild(guardar);
    }
    if (hayUrl) {
      const link = el('a', 'boton-primario',
        etiquetaDelEnlace(e.url, e.lugar, puedeIr));
      link.href = e.url;
      link.target = '_blank';
      link.rel = 'noopener';
      botones.appendChild(link);
    }
    if (botones.childNodes.length === 1) botones.classList.add('uno');
    if (botones.childNodes.length) caja.appendChild(botones);

    if (puedeIr && est.voy) {
      const et = el('label', 'interruptor');
      const cb = el('input');
      cb.type = 'checkbox';
      cb.checked = !!est.publico_mio;
      cb.addEventListener('change', async () => {
        cb.disabled = true;
        await asistir(e, true, cb.checked);
        cargarAsistencia(e, caja);
      });
      et.appendChild(cb);
      const txt = el('span');
      txt.appendChild(el('strong', null, 'Que se vea mi apodo en este evento'));
      txt.appendChild(el('small', null, miApodo
        ? 'Saldrá como «' + miApodo + '». Si no, solo cuentas en el total.'
        : 'Aún no tienes apodo: elígelo en la app de SeviTime para poder aparecer.'));
      et.appendChild(txt);
      caja.appendChild(et);
    }
  }

  async function cargarAsistencia(e, caja) {
    let a = { total: 0, voy: false, publico_mio: false, visibles: [] };
    try {
      // Las dos a la vez: quién va y si tengo aviso puesto. El botón se
      // pinta con las dos cosas, así que esperar en serie sería pintar dos
      // veces por nada.
      const [asistencia] = await Promise.all([
        window.SEVI.leer('fn_evento_asistencia', { p_clave: claveEvento(e) }),
        cargarMisAvisos(),
        cargarMisGuardados(),
      ]);
      if (asistencia && !asistencia.error && asistencia.data) a = asistencia.data;
    } catch (_) { /* se queda en cero */ }
    if (abierto !== e) return;
    pintarAccion(e, caja, a);
  }


  // --- Guardar (27-dic-2026) --------------------------------------------------
  //
  // `user_eventos` guarda solo el nombre, como la app (`evento_interes`), y
  // cada cuenta ve únicamente lo suyo. La lista sale en `/guardados/?t=eventos`.
  // `null` = no se ha podido leer: entonces no hay botón, que sin saber si está
  // guardado diría una cosa por otra.
  let misGuardados = new Set();

  async function cargarMisGuardados() {
    if (!usuario || !sb()) { misGuardados = new Set(); return; }
    try {
      const { data, error } = await sb().from('user_eventos').select('nombre');
      if (error) throw error;
      misGuardados = new Set((data || []).map((f) => f.nombre));
    } catch (_) { misGuardados = null; }
  }

  async function guardarEvento(nombre, si) {
    try {
      const tabla = sb().from('user_eventos');
      const { error } = si ? await tabla.insert({ nombre })
        : await tabla.delete().eq('user_id', usuario.id).eq('nombre', nombre);
      // 23505: ya estaba (guardado en otra pestaña). Es lo que se quería.
      if (error && error.code !== '23505') throw error;
      if (si) misGuardados.add(nombre); else misGuardados.delete(nombre);
      return true;
    } catch (_) { return false; }
  }

  // --- «Avísame antes» ------------------------------------------------------
  //
  // En la app el recordatorio es una alarma del propio móvil. Un navegador no
  // puede programar alarmas que sobrevivan a cerrar la pestaña, así que aquí
  // se guarda en el servidor y lo manda él por push cuando toca
  // (`docs/sql/avisos_evento.sql` y la función `avisar-eventos`).
  //
  // Por eso **pide cuenta**, aunque en la app no haga falta: sin cuenta no
  // hay a dónde mandar el aviso. Es la misma regla del resto de la web.

  const AVISOS_CON_HORA = [30, 60, 120, 1440];
  const AVISOS_SIN_HORA = [1440, 0];
  let misAvisos = {};
  // Si el servidor todavía no tiene las funciones de avisos, el botón no se
  // pinta: es mejor que no esté a que esté y dé error al pulsarlo. Se
  // enciende solo en cuanto la primera llamada funcione, sin publicar nada.
  // `null` es «aún no se sabe», y entonces sí se enseña: sin sesión no se
  // llega a preguntar y no hay motivo para esconderlo.
  let avisosListos = null;

  function sinHora(inicio) {
    const d = new Date(inicio);
    return d.toLocaleString('en-GB', {
      timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false,
    }) === '00:00';
  }

  /// Cuándo sonaría, o null si ya pasó. Mismas reglas que
  /// `lib/utils/aviso_evento.dart` y que `fn_momento_aviso_evento`.
  function momentoAviso(inicio, minutos) {
    const d = new Date(inicio);
    let momento;
    if (sinHora(inicio)) {
      const dia = new Date(d);
      dia.setHours(0, 0, 0, 0);
      momento = new Date(dia);
      if (minutos >= 1440) {
        momento.setDate(momento.getDate() - 1);
        momento.setHours(10, 0, 0, 0);
      } else {
        momento.setHours(9, 0, 0, 0);
      }
    } else {
      momento = new Date(d.getTime() - minutos * 60000);
    }
    return momento.getTime() > Date.now() ? momento : null;
  }

  function etiquetaAviso(minutos, inicio) {
    if (sinHora(inicio)) return minutos >= 1440 ? 'el día antes' : 'ese día por la mañana';
    if (minutos >= 1440) return '1 día antes';
    if (minutos >= 120) return Math.floor(minutos / 60) + ' horas antes';
    if (minutos === 60) return '1 hora antes';
    return minutos + ' min antes';
  }

  async function cargarMisAvisos() {
    if (!usuario || !sb()) { misAvisos = {}; return; }
    try {
      const { data, error } = await sb().rpc('fn_mis_avisos_evento', { p_device_id: null });
      if (error) throw error;
      avisosListos = true;
      misAvisos = {};
      (data || []).forEach(function (a) { misAvisos[a.clave] = a.minutos; });
    } catch (_) {
      avisosListos = false;
      misAvisos = {};
    }
  }

  function elegirAviso(e, alGuardar) {
    const opciones = (sinHora(e.inicio) ? AVISOS_SIN_HORA : AVISOS_CON_HORA)
      .filter(function (m) { return momentoAviso(e.inicio, m); });
    if (!opciones.length) {
      alertaSuave('Ya no da tiempo a ponerle un aviso.');
      return;
    }
    const fondo = el('div', 'hoja-fondo');
    const hoja = el('div', 'hoja');
    hoja.setAttribute('role', 'dialog');
    hoja.setAttribute('aria-modal', 'true');
    hoja.appendChild(el('h2', null, '¿Cuándo te avisamos?'));
    hoja.appendChild(el('p', null, e.nombre));

    function cerrar() { fondo.remove(); document.removeEventListener('keydown', tecla); }
    function tecla(ev) { if (ev.key === 'Escape') cerrar(); }

    opciones.forEach(function (m) {
      const b = el('button', 'hoja-opcion');
      b.type = 'button';
      b.appendChild(el('strong', null, etiquetaAviso(m, e.inicio)));
      const cuando = momentoAviso(e.inicio, m);
      b.appendChild(el('span', null, cuando.toLocaleString('es-ES', {
        weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
      })));
      b.addEventListener('click', function () { cerrar(); alGuardar(m); });
      hoja.appendChild(b);
    });

    const no = el('button', 'hoja-cancelar', 'Ahora no');
    no.type = 'button';
    no.addEventListener('click', cerrar);
    hoja.appendChild(no);

    fondo.appendChild(hoja);
    fondo.addEventListener('click', function (ev) { if (ev.target === fondo) cerrar(); });
    document.addEventListener('keydown', tecla);
    document.body.appendChild(fondo);
    hoja.querySelector('.hoja-opcion').focus();
  }

  async function asistir(e, voy, publico) {
    // Las normas, la primera vez que se dice «Voy» (en la app, igual: van
    // con la sesión del evento). Quitarse no las pide.
    if (voy && window.SeviNormas && !(await window.SeviNormas.asegurar())) return;
    try {
      const { error } = await sb().rpc('fn_evento_asistir', {
        p_clave: claveEvento(e), p_nombre: e.nombre, p_lugar: e.lugar || null,
        p_inicio: new Date(e.inicio).toISOString(), p_voy: voy, p_publico: publico,
      });
      if (error) throw error;
    } catch (_) {
      alertaSuave('No se ha podido guardar. Inténtalo de nuevo.');
    }
  }

  function tarjetaComentario(c, alCambiar) {
    const art = el('article', 'comentario');
    art.appendChild(el('div', 'comentario-meta', (c.nombre_publico || 'Usuario de SeviTime') + ' · ' + fechaCorta(c.created_at)));
    art.appendChild(el('p', null, c.texto));
    if (c.es_mio) {
      const borrar = el('button', 'enlace-discreto', 'Borrar');
      borrar.type = 'button';
      borrar.addEventListener('click', async () => {
        if (!window.confirm('¿Borrar tu comentario? No se puede recuperar.')) return;
        const { error } = await sb().from('evento_comentarios').delete().eq('id', c.id);
        if (error) alertaSuave('No se ha podido borrar.');
        else art.remove();
      });
      art.appendChild(borrar);
    } else if (c.id != null && window.SeviBloqueo) {
      // Bloquear a quien comentó, con la misma función que la app
      // (`fn_bloquear('comentario', id)`). Deja de salir lo suyo y lo mío
      // para esa persona.
      const bloquear = el('button', 'enlace-discreto', 'Bloquear');
      bloquear.type = 'button';
      bloquear.style.marginLeft = '10px';
      bloquear.addEventListener('click', async () => {
        if (!usuario) { entrar(null); return; }
        bloquear.disabled = true;
        const quien = (c.nombre_publico || '').trim();
        const nombre = quien && quien !== 'Usuario de SeviTime' ? quien : null;
        const hecho = await window.SeviBloqueo.bloquear('comentario', String(c.id), nombre);
        if (hecho) {
          if (alCambiar) alCambiar();
          else art.remove();
        } else {
          bloquear.disabled = false;
        }
      });
      art.appendChild(bloquear);
    }
    return art;
  }

  async function cargarComentarios(e, titulo, caja) {
    let filas = [];
    try {
      const { data, error } = await window.SEVI.leer('fn_evento_comentarios', { p_clave: claveEvento(e) });
      if (!error && data) filas = data;
    } catch (_) { /* sin comentarios */ }
    if (abierto !== e) return;
    caja.textContent = '';
    if (filas.length) titulo.appendChild(el('span', 'ficha-cuenta', ' ' + filas.length));
    if (!filas.length) {
      caja.appendChild(el('p', 'ficha-apagado', '¿Vas a ir o ya has estado? Cuenta qué tal.'));
      return;
    }
    // En la ficha, los más recientes primero; «Ver todos» los pone en orden.
    const pintar = (todos) => {
      caja.textContent = '';
      const lista = todos ? filas : filas.slice(-EN_LA_FICHA).reverse();
      lista.forEach((c) => caja.appendChild(tarjetaComentario(c, () => {
        cargarComentarios(e, titulo, caja);
      })));
      if (!todos && filas.length > EN_LA_FICHA) {
        const mas = el('button', 'enlace-discreto', 'Ver los ' + filas.length + ' comentarios');
        mas.type = 'button';
        mas.addEventListener('click', () => pintar(true));
        caja.appendChild(mas);
      }
    };
    pintar(false);
  }

  async function pintarFormComentario(e, caja) {
    caja.textContent = '';
    if (!usuario) {
      const b = el('button', 'boton-secundario ancho', 'Inicia sesión para comentar');
      b.type = 'button';
      b.addEventListener('click', () => entrar(claveEvento(e)));
      caja.appendChild(b);
      return;
    }

    try {
      const { data } = await sb().from('evento_comentarios')
        .select('id, evento_ref!inner(clave)')
        .eq('user_id', usuario.id).eq('estado', 'pendiente')
        .eq('evento_ref.clave', claveEvento(e));
      const n = (data || []).length;
      if (n) caja.appendChild(el('p', 'ficha-apagado', n === 1 ? '⏳ Tienes 1 comentario esperando revisión.' : '⏳ Tienes ' + n + ' comentarios esperando revisión.'));
    } catch (_) { /* nada que avisar */ }

    // El campo no se abre hasta que se pide: con él siempre abierto, la
    // ficha parecía un formulario.
    const abrirForm = el('button', 'boton-secundario ancho', 'Escribir un comentario');
    abrirForm.type = 'button';
    const form = el('div', 'comentar');
    form.hidden = true;
    const area = el('textarea');
    area.maxLength = 1000;
    area.rows = 3;
    area.placeholder = 'Escribe tu comentario';
    area.setAttribute('aria-label', 'Escribe un comentario');
    const enviar = el('button', 'boton-primario', 'Enviar');
    enviar.type = 'button';
    form.appendChild(area);
    form.appendChild(enviar);
    form.appendChild(el('p', 'ficha-nota', 'Normalmente se publican al momento; si no, los revisamos antes.'));
    abrirForm.addEventListener('click', () => {
      abrirForm.hidden = true;
      form.hidden = false;
      area.focus();
    });
    enviar.addEventListener('click', async () => {
      const texto = area.value.trim();
      if (!texto) return;
      enviar.disabled = true;
      // Las normas y la edad, la primera vez: como en la app.
      if (window.SeviNormas && !(await window.SeviNormas.asegurar())) {
        enviar.disabled = false;
        return;
      }
      let msg = 'Enviado. Se publicará cuando lo revisemos.';
      try {
        const { data, error } = await sb().rpc('fn_evento_comentar', {
          p_clave: claveEvento(e), p_nombre: e.nombre, p_lugar: e.lugar || null,
          p_inicio: new Date(e.inicio).toISOString(), p_texto: texto,
        });
        if (error) throw error;
        if (data && data.error === 'tope diario') msg = 'Has llegado al máximo de comentarios de hoy. Vuelve mañana.';
        // Desde el 15-nov-2026 lo que pasa el filtro sale al momento, como
        // en la app (docs/sql/comentarios_al_momento.sql en su repo).
        else if (data && data.estado === 'aprobado') msg = 'Publicado.';
      } catch (_) {
        msg = 'No se ha podido enviar. Inténtalo de nuevo.';
      }
      enviar.disabled = false;
      alertaSuave(msg);
      // Si ya se ve, la lista de encima se vuelve a pedir.
      if (msg === 'Publicado.' && caja.previousElementSibling && caja.parentNode) {
        cargarComentarios(e, caja.parentNode.querySelector('h3'), caja.previousElementSibling);
      }
      pintarFormComentario(e, caja);
    });
    caja.appendChild(abrirForm);
    caja.appendChild(form);
  }

  // Aviso breve dentro del diálogo abierto (o de la página), sin alert().
  function alertaSuave(texto) {
    const dentro = document.querySelector('dialog[open]');
    const t = el('div', 'tostada', texto);
    t.setAttribute('role', 'status');
    (dentro || document.body).appendChild(t);
    setTimeout(() => t.remove(), 3500);
  }

  // --- Proponer un evento ---------------------------------------------------

  const dlgProp = document.getElementById('proponer');
  const formProp = document.getElementById('proponer-form');
  const msgProp = document.getElementById('proponer-msg');
  const botonProponer = document.getElementById('boton-proponer');
  const cerrarProponer = document.getElementById('proponer-cerrar');

  if (dlgProp && formProp && msgProp && botonProponer && cerrarProponer) {
  botonProponer.addEventListener('click', () => {
    if (!usuario) { entrar('proponer'); return; }
    msgProp.textContent = '';
    dlgProp.showModal();
  });
  cerrarProponer.addEventListener('click', () => dlgProp.close());
  dlgProp.addEventListener('click', (ev) => { if (ev.target === dlgProp) dlgProp.close(); });

  formProp.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = new FormData(formProp);
    const dia = String(f.get('dia') || '');
    const hora = String(f.get('hora') || '');
    const horaFin = String(f.get('hora_fin') || '');
    if (!dia || !hora) { msgProp.textContent = 'Falta el día y la hora de inicio.'; return; }
    const [y, m, d] = dia.split('-').map(Number);
    const [hh, mm] = hora.split(':').map(Number);
    const inicio = instanteDesdeMadrid(y, m, d, hh, mm);
    if (inicio.getTime() < Date.now()) { msgProp.textContent = 'Ese evento ya ha empezado.'; return; }
    let fin = null;
    if (horaFin) {
      const [fh, fm] = horaFin.split(':').map(Number);
      fin = instanteDesdeMadrid(y, m, d, fh, fm);
      // Un concierto de 22:00 a 02:00 acaba al día siguiente.
      if (fin <= inicio) fin = new Date(fin.getTime() + 86400000);
    }
    const opcional = (k) => { const v = String(f.get(k) || '').trim(); return v || null; };

    const boton = formProp.querySelector('button[type=submit]');
    boton.disabled = true;
    msgProp.textContent = 'Enviando…';

    // La foto, si la hay, primero: si no sube, la propuesta va igual (el
    // evento vale sin cartel) pero se dice. Mismo criterio que la app
    // (envio_con_foto.dart).
    const archivo = f.get('foto');
    if (archivo && archivo.size && window.SeviFotos) {
      const puede = await window.SeviFotos.asegurar();
      if (!puede) {
        boton.disabled = false;
        msgProp.textContent = '';
        return;
      }
    }
    let rutaFoto = null;
    let fotoUrl = null;
    let fotoFallo = false;
    if (archivo && archivo.size) {
      try {
        const jpeg = await reducirFoto(archivo);
        const tipo = tipoDe(jpeg);
        rutaFoto = usuario.id + '/' + Date.now() + '.' + extensionDe(jpeg);
        const { error: errSubida } = await sb().storage.from('sugerencias-fotos')
          .upload(rutaFoto, jpeg, { contentType: tipo });
        if (errSubida) throw errSubida;
        const mini = await crearMiniatura(archivo, tipo);
        if (mini && (!mini.type || mini.type === tipo)) {
          try {
            await sb().storage.from('sugerencias-fotos')
              .upload(rutaMiniatura(rutaFoto), mini, { contentType: tipoDe(mini) });
          } catch (_) { /* la original sigue valiendo */ }
        }
        fotoUrl = sb().storage.from('sugerencias-fotos').getPublicUrl(rutaFoto).data.publicUrl;
      } catch (_) {
        rutaFoto = null;
        fotoFallo = true;
      }
    }

    const { error } = await sb().from('eventos_solicitados').insert({
      user_id: usuario.id,
      nombre: String(f.get('nombre')).trim(),
      lugar: String(f.get('lugar')).trim(),
      inicio: inicio.toISOString(),
      fin: fin ? fin.toISOString() : null,
      categoria: opcional('categoria'),
      descripcion: opcional('descripcion'),
      url: opcional('url'),
      notas: opcional('notas'),
      foto_url: fotoUrl,
    });
    boton.disabled = false;
    if (error) {
      // La foto subió pero la propuesta no entró: que no quede suelta.
      if (rutaFoto) sb().storage.from('sugerencias-fotos').remove([rutaFoto, rutaMiniatura(rutaFoto)]);
      const m2 = error.message || '';
      msgProp.textContent = m2.includes('demasiadas solicitudes')
        ? 'Ya tienes 5 propuestas esperando revisión. Espera a que las veamos.'
        : m2.includes('ya ha empezado') ? 'Ese evento ya ha empezado.'
          : 'No se ha podido enviar. Revisa los datos e inténtalo de nuevo.';
      return;
    }
    formProp.reset();
    dlgProp.close();
    alertaSuave(fotoFallo
      ? 'Recibido, pero la foto no se ha podido subir. Lo revisamos y te avisamos en el buzón de la app.'
      : 'Recibido. Lo revisamos y te avisamos en el buzón de la app.');
  });
  }

  const LADO_MINI = 640;
  const CALIDAD_MINI = 0.76;
  function rutaMiniatura(ruta) {
    return ruta.replace(/(\.[a-zA-Z0-9]+)$/, '_t$1');
  }
  function tipoDe(blob) {
    return blob && blob.type === 'image/webp' ? 'image/webp' : 'image/jpeg';
  }
  function extensionDe(blob) {
    return tipoDe(blob) === 'image/webp' ? 'webp' : 'jpg';
  }
  async function codificar(archivo, lado, calidad, tipo) {
    let bitmap;
    try { bitmap = await createImageBitmap(archivo); } catch (_) { return null; }
    const escala = Math.min(1, lado / Math.max(bitmap.width, bitmap.height));
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.max(1, Math.round(bitmap.width * escala));
    lienzo.height = Math.max(1, Math.round(bitmap.height * escala));
    lienzo.getContext('2d').drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
    if (bitmap.close) bitmap.close();
    const blob = await new Promise(function (ok) {
      lienzo.toBlob(function (b) { ok(b || null); }, tipo, calidad);
    });
    if (blob && blob.type === tipo) return blob;
    if (tipo === 'image/webp') {
      return await new Promise(function (ok) {
        lienzo.toBlob(function (b) { ok(b || null); }, 'image/jpeg', calidad);
      });
    }
    return blob;
  }
  async function crearMiniatura(archivo, tipo) {
    return codificar(archivo, LADO_MINI, CALIDAD_MINI, tipo || 'image/webp');
  }

  // Como la app (`ladoMaximoFoto`, `calidadFoto`): 1280 px de lado y WebP al
  // 80 % (o JPEG si el navegador no sabe codificar WebP).
  async function reducirFoto(archivo) {
    const blob = await codificar(archivo, 1280, 0.8, 'image/webp');
    if (!blob) throw new Error('sin imagen');
    return blob;
  }

  // --- Sesión ---------------------------------------------------------------

  let eventos = [];

  // eventos.js avisa cuando ya tiene la lista, para poder reabrir lo que
  // estaba abierto antes de ir a Google.
  function reabrirTrasLogin() {
    if (enPagina) return;
    let clave = null;
    try { clave = sessionStorage.getItem(RECORDAR); } catch (_) { /* nada */ }
    if (!clave || !usuario) return;
    try { sessionStorage.removeItem(RECORDAR); } catch (_) { /* nada */ }
    if (clave === 'proponer') { if (dlgProp) dlgProp.showModal(); return; }
    const e = eventos.find((x) => claveEvento(x) === clave);
    if (e) abrir(e);
  }

  async function alCambiarSesion(user) {
    const cambio = (user && user.id) !== (usuario && usuario.id);
    usuario = user;
    if (!cambio) return;
    await cargarMiApodo();
    if (abierto) {
      if (enPagina) pintarPagina(abierto);
      else if (dlg && cuerpo) pintarFicha(abierto);
    }
    reabrirTrasLogin();
  }

  window.SEVI.onAuth.push(alCambiarSesion);
  // auth.js puede haber resuelto la sesión antes de que este script se
  // apuntara a onAuth: se pregunta también ahora.
  if (sb()) {
    sb().auth.getSession().then((r) => {
      const s = r.data && r.data.session;
      alCambiarSesion(s ? s.user : null);
    });
  }

  // `/eventos/?e=<clave>`: el enlace que manda la app al compartir un evento
  // (`enlaceEvento` en lib/data/enlaces.dart). Hasta el 18-nov-2026 la app
  // compartía solo el nombre, la fecha y el sitio, sin nada que pulsar. Con
  // la app instalada en Android el enlace lo abre la app; aquí llega quien
  // no la tiene, o quien está en un iPhone.
  let enlaceAtendido = false;
  function abrirDelEnlace() {
    if (enlaceAtendido) return;
    enlaceAtendido = true;
    let clave = null;
    try { clave = new URLSearchParams(location.search).get('e'); } catch (_) { /* nada */ }
    // `?nombre=`: lo manda el aviso de un evento, que solo sabe cómo se llama.
    let nombre = null;
    try { nombre = new URLSearchParams(location.search).get('nombre'); } catch (_) { /* nada */ }
    if (!clave && !nombre) return;
    const e = eventos.find((x) => (clave ? claveEvento(x) === clave : x.nombre === nombre));
    if (e) { abrir(e); return; }
    // Ya pasó o se retiró: la lista solo trae lo que está por venir. Decirlo
    // en vez de dejar la lista como si el enlace no hubiera hecho nada.
    alertaSuave('Ese evento ya ha pasado o no está en la agenda. Estos son los próximos.');
  }

  window.SeviComunidad = {
    abrir,
    montarEnPagina,
    compartir: compartirEvento,
    conEventos(lista) { eventos = lista; reabrirTrasLogin(); abrirDelEnlace(); },
  };
})();
