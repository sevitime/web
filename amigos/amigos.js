// Amigos en la web: lo mismo que la pestaña «Amigos» de la app.
//
// Pide cuenta (lo social pide cuenta en los dos sitios), apodo y las normas:
// la lista, las solicitudes, añadir por apodo, el enlace y el QR, «Hoy me
// apunto a algo», las listas a medias, las fotos de tus amigos, «Los dos
// queréis ir» y bloquear. Son las mismas funciones del servidor que usa la
// app (`docs/sql/amigos.sql`, `amigos_por_apodo.sql`, `listas_con_amigos.sql`,
// `hoy_me_apunto.sql`, `los_dos_quereis_ir.sql`, `fotos_de_sitios.sql` y
// `bloquear_personas.sql`). Aquí no se lee ninguna tabla a mano.
//
// Lo único propio de la web es pintar el QR con `libs/qrcode.js` (MIT, sin
// pedirlo a nadie) y subir las fotos reducidas como en el resto de la web.
(function () {
  'use strict';

  const sb = () => window.SEVI && window.SEVI.sb;
  const $ = (id) => document.getElementById(id);
  const MIN_BUSCAR = 3;

  let usuario = null;
  let ultimoId = false;
  let miNombre = null;
  let hayNormas = false;
  let trabajando = false;
  let peticionBuscar = 0;
  let temporizador = null;
  let resultados = [];
  let textoBuscado = '';
  let lista = [];
  let misAmigos = [];
  let codigo = null;
  let misListas = { listas: [], invitaciones: [], nombres: [] };
  let apuntados = null;
  let coincidencias = null;
  let fotos = [];
  let fotosTodas = false;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function boton(texto, clase, alPulsar) {
    const b = el('button', clase || 'a-boton', texto);
    b.type = 'button';
    b.addEventListener('click', alPulsar);
    return b;
  }

  function avisar(texto) {
    $('aviso').textContent = texto || '';
  }

  function inicial(nombre) {
    return ((nombre || '').trim().charAt(0) || '?').toUpperCase();
  }

  function avatarDe(p) {
    const a = el('a', 'a-avatar');
    a.href = '/perfil/?n=' + encodeURIComponent(p.nombre || '');
    a.setAttribute('aria-hidden', 'true');
    a.tabIndex = -1;
    if (window.SeviGaleria && window.SeviGaleria.pintarAvatar) {
      const av = window.SeviGaleria.pintarAvatar(p, 40);
      av.style.width = '100%';
      av.style.height = '100%';
      a.appendChild(av);
    } else if (p.avatar) {
      const img = document.createElement('img');
      img.src = p.avatar;
      img.alt = '';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';
      a.appendChild(img);
    } else {
      a.textContent = inicial(p.nombre);
    }
    return a;
  }

  function enlacePerfil(nombre) {
    const a = el('a', 'a-quien', nombre);
    a.href = '/perfil/?n=' + encodeURIComponent(nombre || '');
    return a;
  }

  function enumerar(nombres) {
    if (nombres.length < 2) return nombres.join('');
    if (nombres.length > 3) return nombres[0] + ', ' + nombres[1] + ' y ' + (nombres.length - 2) + ' más';
    return nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1];
  }

  function nombresDe(amigos) {
    return enumerar(amigos.map(function (a) { return a.nombre; }));
  }

  function seApuntanHoy(amigos) {
    return nombresDe(amigos) + ' se ' + (amigos.length === 1 ? 'apunta' : 'apuntan') + ' hoy a algo';
  }

  function cuentaDeLista(total, hechos) {
    if (total === 0) return 'Sin sitios todavía';
    if (hechos > 0) return 'Habéis ido a ' + hechos + ' de ' + total;
    if (total === 1) return '1 sitio';
    return total + ' sitios';
  }

  function conQuien(listaGente) {
    if (!listaGente || !listaGente.length) return 'Solo tú, de momento';
    return 'Con ' + enumerar(listaGente);
  }

  function iconoLista(clave) {
    const iconos = {
      bares: '🍻', comer: '🍽️', noche: '🌙', finde: '🏖️',
      excursiones: '🥾', monumentos: '🏛️', parques: '🌳', ninos: '🧒',
    };
    return iconos[clave] || '📝';
  }

  function entrar() {
    const cliente = sb();
    if (!cliente) {
      if (window.SEVI && window.SEVI.conSupabase) window.SEVI.conSupabase(entrar);
      return;
    }
    cliente.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin + window.location.pathname },
    });
  }

  async function rpc(funcion, datos) {
    const { data, error } = await sb().rpc(funcion, datos);
    if (error) throw error;
    return data;
  }

  // Los P0001 son frases del servidor escritas para leerse.
  function porQue(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message.charAt(0).toUpperCase() + e.message.slice(1) + '.';
    }
    return 'No se ha podido hacer. Inténtalo de nuevo.';
  }

  async function asegurarNormas() {
    if (window.SeviNormas) {
      const ok = await window.SeviNormas.asegurar();
      if (ok) hayNormas = true;
      return ok;
    }
    if (hayNormas) return true;
    return false;
  }

  // --- Listas de amigos -----------------------------------------------------

  function filaAmigo(a) {
    const li = el('li', 'a-fila');
    li.appendChild(avatarDe(a));
    li.appendChild(enlacePerfil(a.nombre));
    const acciones = el('span', 'a-acciones');
    const quitar = boton('Quitar', 'a-boton a-boton-suave a-boton-pequeno', function () {
      if (quitar.dataset.confirmando !== '1') {
        quitar.dataset.confirmando = '1';
        quitar.textContent = '¿Seguro?';
        const no = boton('No', 'a-boton a-boton-suave a-boton-pequeno', function () { cargarTodo(); });
        acciones.insertBefore(no, quitar);
        return;
      }
      quitar.disabled = true;
      avisar('');
      rpc('fn_quitar_amigo', { p_id: a.id })
        .then(cargarTodo)
        .catch(function (e) { quitar.disabled = false; avisar(porQue(e)); });
    });
    acciones.appendChild(quitar);
    li.appendChild(acciones);
    return li;
  }

  function filaSolicitud(a, texto, si, no, alResponder) {
    const li = el('li', 'a-fila');
    li.appendChild(avatarDe(a));
    li.appendChild(enlacePerfil(a.nombre));
    if (texto) {
      li.appendChild(el('span', 'a-estado', texto));
    }
    const acciones = el('span', 'a-acciones');
    const aceptar = boton(si, 'a-boton a-boton-pequeno', function () { alResponder(a, true, li); });
    const rechazar = boton(no, 'a-boton a-boton-suave a-boton-pequeno', function () { alResponder(a, false, li); });
    acciones.append(aceptar, rechazar);
    li.appendChild(acciones);
    return li;
  }

  function responder(a, si, li) {
    if (trabajando) return;
    trabajando = true;
    li.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    avisar('');
    (async function () {
      if (si && !(await asegurarNormas())) {
        trabajando = false;
        li.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        return;
      }
      try {
        await rpc('fn_responder_amistad', { p_id: a.id, p_si: si });
        trabajando = false;
        await cargarTodo();
      } catch (e) {
        trabajando = false;
        li.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        avisar(porQue(e));
      }
    })();
  }

  function pintarGente() {
    const amigos = lista.filter(function (a) { return a.estado === 'amigos'; });
    misAmigos = amigos;
    const piden = lista.filter(function (a) { return a.estado === 'me_pide'; });
    const pedidas = lista.filter(function (a) { return a.estado === 'pedida'; });

    $('cuantos').textContent = amigos.length ? '(' + amigos.length + ')' : '';
    const ulAmigos = $('amigos-lista');
    ulAmigos.textContent = '';
    amigos.forEach(function (a) { ulAmigos.appendChild(filaAmigo(a)); });
    $('sin-amigos').hidden = amigos.length > 0;

    const secPiden = $('sec-solicitudes');
    const ulPiden = $('solicitudes');
    ulPiden.textContent = '';
    piden.forEach(function (a) {
      ulPiden.appendChild(filaSolicitud(a, null, 'Aceptar', 'No, gracias', responder));
    });
    secPiden.hidden = piden.length === 0;

    const secPedidas = $('sec-pedidas');
    const ulPedidas = $('pedidas');
    ulPedidas.textContent = '';
    pedidas.forEach(function (a) {
      const li = el('li', 'a-fila');
      li.appendChild(avatarDe(a));
      li.appendChild(enlacePerfil(a.nombre));
      li.appendChild(el('span', 'a-estado', 'Sin contestar'));
      ulPedidas.appendChild(li);
    });
    secPedidas.hidden = pedidas.length === 0;
  }

  // --- Invitaciones a listas y tus listas -----------------------------------

  function responderLista(i, si, li) {
    if (trabajando) return;
    trabajando = true;
    li.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    avisar('');
    (async function () {
      if (si && !(await asegurarNormas())) {
        trabajando = false;
        li.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        return;
      }
      try {
        await rpc('fn_responder_lista', { p_id: i.id, p_si: si });
        trabajando = false;
        if (si) {
          window.location.href = '/lista/?id=' + encodeURIComponent(i.id);
          return;
        }
        await cargarTodo();
      } catch (e) {
        trabajando = false;
        li.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        avisar(porQue(e));
      }
    })();
  }

  function pintarInvitacionesListas() {
    const sec = $('sec-invitaciones-listas');
    const ul = $('invitaciones-listas');
    if (!sec || !ul) return;
    ul.textContent = '';
    const inv = misListas.invitaciones || [];
    inv.forEach(function (i) {
      const li = el('li', 'a-comun');
      const fila = el('div', 'a-fila-persona');
      fila.appendChild(avatarDe({ nombre: i.de, avatar: i.avatar }));
      const txt = el('div', 'a-txt');
      txt.appendChild(el('strong', null, i.de + ' te invita a «' + i.nombre + '»'));
      txt.appendChild(el('span', 'a-sub',
        i.sitios === 1 ? '1 sitio' : i.sitios ? i.sitios + ' sitios' : 'Sin sitios todavía'));
      fila.appendChild(txt);
      li.appendChild(fila);
      const acciones = el('div', 'a-acciones');
      acciones.append(
        boton('Aceptar', 'a-boton a-boton-pequeno', function () { responderLista(i, true, li); }),
        boton('No, gracias', 'a-boton a-boton-suave a-boton-pequeno', function () { responderLista(i, false, li); })
      );
      li.appendChild(acciones);
      ul.appendChild(li);
    });
    sec.hidden = inv.length === 0;
  }

  function pintarListas() {
    const sec = $('sec-listas');
    const ul = $('listas');
    const vacio = $('listas-vacio');
    const crear = $('btn-crear-lista');
    if (!sec || !ul) return;
    const conAmigos = misAmigos.length > 0;
    const listas = misListas.listas || [];
    const crearlas = conAmigos && window.SeviEscondidas.listas;
    sec.hidden = !(listas.length || crearlas);
    ul.textContent = '';
    listas.forEach(function (l) {
      const li = el('li');
      const a = el('a', 'a-fila a-lista-fila');
      a.href = '/lista/?id=' + encodeURIComponent(l.id);
      const ico = el('span', 'a-avatar', iconoLista(l.clave));
      ico.setAttribute('aria-hidden', 'true');
      a.appendChild(ico);
      const txt = el('span', 'a-txt');
      txt.appendChild(el('strong', null, l.nombre));
      const claves = Array.isArray(l.claves) ? l.claves : [];
      txt.appendChild(el('span', 'a-sub',
        conQuien(l.gente) + ' · ' + cuentaDeLista(claves.length, l.hechos || 0)));
      a.appendChild(txt);
      li.appendChild(a);
      ul.appendChild(li);
    });
    vacio.hidden = listas.length > 0 || !crearlas;
    crear.hidden = !crearlas;
  }

  function abrirCrearLista() {
    const dlg = el('dialog', 'gf-dialog');
    dlg.setAttribute('aria-label', 'Hacer una lista con amigos');
    const cuerpo = el('div', 'gf-dialog-cuerpo');
    dlg.appendChild(cuerpo);
    function cerrar() { if (dlg.open) dlg.close(); dlg.remove(); }
    dlg.addEventListener('close', function () { dlg.remove(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) cerrar(); });

    const cab = el('div', 'gf-detalle-cab');
    cab.appendChild(el('h2', null, 'Una lista a medias'));
    cab.appendChild(boton('Cerrar', 'gf-btn gf-btn-suave gf-btn-pequeno', cerrar));
    cuerpo.appendChild(cab);

    const nombres = misListas.nombres || [];
    let nombre = nombres.length ? nombres[0].clave : null;
    cuerpo.appendChild(el('h3', 'gf-subtitulo', 'De qué'));
    const chips = el('div', 'a-chips');
    nombres.forEach(function (n) {
      const b = boton(n.texto, 'chip a-chip-btn' + (n.clave === nombre ? ' seleccionado' : ''), function () {
        nombre = n.clave;
        Array.from(chips.children).forEach(function (c) { c.classList.remove('seleccionado'); });
        b.classList.add('seleccionado');
      });
      b.setAttribute('aria-pressed', n.clave === nombre ? 'true' : 'false');
      chips.appendChild(b);
    });
    cuerpo.appendChild(chips);

    cuerpo.appendChild(el('h3', 'gf-subtitulo', 'Con quién'));
    const elegidos = new Set();
    const amigosCaja = el('div');
    misAmigos.forEach(function (a) {
      const lab = el('label', 'a-lista-check');
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.value = String(a.id);
      casilla.addEventListener('change', function () {
        if (casilla.checked) elegidos.add(a.id); else elegidos.delete(a.id);
      });
      lab.append(casilla, avatarDe(a), el('span', null, a.nombre));
      amigosCaja.appendChild(lab);
    });
    cuerpo.appendChild(amigosCaja);
    cuerpo.appendChild(el('p', 'gf-nota',
      'Les llega una invitación. Cuando acepten, todos podéis poner sitios, ' +
      'tacharlos e invitar a vuestros amigos.'));

    const aviso = el('p', 'gf-aviso', '');
    aviso.setAttribute('role', 'status');
    cuerpo.appendChild(aviso);
    const enviar = boton('Hacer la lista', 'gf-btn', async function () {
      if (!nombre) { aviso.textContent = 'Elige de qué es la lista.'; aviso.classList.add('malo'); return; }
      enviar.disabled = true;
      aviso.classList.remove('malo');
      aviso.textContent = 'Creando…';
      if (!(await asegurarNormas())) { enviar.disabled = false; aviso.textContent = ''; return; }
      try {
        const id = await rpc('fn_crear_lista', { p_nombre: nombre, p_amigos: Array.from(elegidos) });
        window.location.href = '/lista/?id=' + encodeURIComponent(id);
      } catch (e) {
        enviar.disabled = false;
        aviso.textContent = porQue(e);
        aviso.classList.add('malo');
      }
    });
    cuerpo.appendChild(enviar);
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  // --- «Hoy me apunto a algo» -----------------------------------------------

  function pintarHoy() {
    const sec = $('sec-hoy');
    const caja = $('hoy');
    if (!sec || !caja) return;
    if (!window.SeviEscondidas.hoyMeApunto || !apuntados || !misAmigos.length) { sec.hidden = true; return; }
    sec.hidden = false;
    caja.textContent = '';
    const amigos = apuntados.amigos || [];
    if (amigos.length) {
      const card = el('div', 'a-hoy-caja');
      const fila = el('div', 'a-fila-persona');
      fila.appendChild(avatarDe(amigos[0]));
      fila.appendChild(el('strong', 'a-quien', seApuntanHoy(amigos)));
      card.appendChild(fila);
      const acciones = el('div', 'a-acciones');
      const ids = amigos.map(function (a) { return a.id; }).join(',');
      const quedar = el('a', 'a-boton a-boton-pequeno', 'Quedar');
      quedar.href = '/plan/crear/?hoy=1&titulo=' + encodeURIComponent('Quedamos hoy') +
        '&amigos=' + encodeURIComponent(ids);
      acciones.appendChild(quedar);
      card.appendChild(acciones);
      caja.appendChild(card);
    }
    const casilla = el('label', 'a-casilla a-casilla-bloque');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = apuntados.yo === true;
    input.addEventListener('change', async function () {
      input.disabled = true;
      avisar('');
      try {
        await rpc('fn_hoy_me_apunto', { p_si: input.checked });
        apuntados = await rpc('fn_apuntados_hoy');
        pintarHoy();
      } catch (e) {
        input.checked = !input.checked;
        input.disabled = false;
        avisar(porQue(e));
      }
    });
    const txt = el('span');
    txt.appendChild(el('strong', null, 'Hoy me apunto a algo'));
    txt.appendChild(el('span', 'a-nota', apuntados.yo
      ? 'Tus amigos ya lo saben. Se quita solo esta noche.'
      : 'Se lo decimos a tus amigos, y se quita solo esta noche.'));
    casilla.append(input, txt);
    caja.appendChild(casilla);
  }

  // --- «Los dos queréis ir» -------------------------------------------------

  async function clavesQuieroIr() {
    const res = await sb().from('user_pendientes').select('place_key')
      .eq('device_id', usuario.id);
    if (res.error) throw res.error;
    return new Set((res.data || []).map(function (f) { return f.place_key; }));
  }

  async function ponerQuieroIr(p, si) {
    const clave = Number(p.lat).toFixed(5) + '_' + Number(p.lon).toFixed(5);
    if (!si) {
      const { error } = await sb().from('user_pendientes').delete()
        .eq('device_id', usuario.id).eq('place_key', clave);
      if (error) throw error;
      return;
    }
    const fila = {
      device_id: usuario.id,
      place_name: clave,
      place_key: clave,
      place_json: {
        name: p.name || p.nombre || 'Un sitio',
        lat: Number(p.lat), lon: Number(p.lon),
        tipo: p.tipo || 'otro',
        telefono: p.telefono || '', web: p.web || '', horario: p.horario || '',
      },
      updated_at: new Date().toISOString(),
    };
    if (p.municipio) fila.place_json.municipio = p.municipio;
    if (p.osmType && p.osmId != null) {
      fila.place_json.osmType = p.osmType;
      fila.place_json.osmId = p.osmId;
    }
    const { error } = await sb().from('user_pendientes')
      .upsert(fila, { onConflict: 'device_id,place_name' });
    if (error) throw error;
  }

  async function abrirElegirSitios() {
    const propuestas = (coincidencias && coincidencias.propuestas) || [];
    const dlg = el('dialog', 'gf-dialog');
    dlg.setAttribute('aria-label', '¿Dónde te apetece ir?');
    const cuerpo = el('div', 'gf-dialog-cuerpo');
    dlg.appendChild(cuerpo);
    function cerrar() {
      if (dlg.open) dlg.close();
      dlg.remove();
      cargarCoincidencias().then(pintarCoincidencias);
    }
    dlg.addEventListener('close', function () { dlg.remove(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) cerrar(); });
    const cab = el('div', 'gf-detalle-cab');
    cab.appendChild(el('h2', null, '¿Dónde te apetece ir?'));
    cab.appendChild(boton('Listo', 'gf-btn gf-btn-pequeno', cerrar));
    cuerpo.appendChild(cab);
    cuerpo.appendChild(el('p', 'gf-nota',
      'Se guardan en tu lista «Quiero ir». Para añadir un bar o cualquier otro ' +
      'sitio, abre su ficha y toca «Guardar».'));
    let claves;
    try { claves = await clavesQuieroIr(); } catch (_) { claves = new Set(); }
    const L = window.sevitimeLugares;
    propuestas.forEach(function (p) {
      const clave = Number(p.lat).toFixed(5) + '_' + Number(p.lon).toFixed(5);
      const lab = el('label', 'a-lista-check');
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.checked = claves.has(clave);
      const txt = el('span');
      txt.appendChild(el('strong', null, p.name || p.nombre || 'Un sitio'));
      const meta = [L && L.labelFor ? L.labelFor(p.tipo) : (p.tipo || ''), p.municipio || '']
        .filter(Boolean).join(' · ');
      if (meta) txt.appendChild(el('span', 'gf-nota', meta));
      lab.append(casilla, txt);
      casilla.addEventListener('change', async function () {
        casilla.disabled = true;
        const querer = casilla.checked;
        try {
          await ponerQuieroIr(p, querer);
          if (querer) claves.add(clave); else claves.delete(clave);
        } catch (_) {
          casilla.checked = !querer;
          window.alert('No se ha podido guardar. Inténtalo más tarde.');
        }
        casilla.disabled = false;
      });
      cuerpo.appendChild(lab);
    });
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  async function cargarCoincidencias() {
    try { coincidencias = await rpc('fn_coincidencias'); } catch (_) { coincidencias = null; }
  }

  function pintarCoincidencias() {
    const sec = $('sec-coincidencias');
    const caja = $('coincidencias');
    if (!sec || !caja) return;
    if (!coincidencias || !misAmigos.length) { sec.hidden = true; return; }
    sec.hidden = false;
    caja.textContent = '';
    const c = coincidencias;
    (c.sitios || []).forEach(function (s) {
      const card = el('div', 'a-comun');
      const fila = el('div', 'a-fila-persona');
      if (s.amigos && s.amigos.length) fila.appendChild(avatarDe(s.amigos[0]));
      const txt = el('div', 'a-txt');
      const nombre = el('a', 'a-quien', s.nombre);
      nombre.href = '/lugar/?k=' + encodeURIComponent(s.place_key);
      nombre.style.display = 'block';
      txt.appendChild(nombre);
      txt.appendChild(el('span', 'a-sub', 'Con ' + nombresDe(s.amigos || [])));
      fila.appendChild(txt);
      card.appendChild(fila);
      const acciones = el('div', 'a-acciones');
      const ids = (s.amigos || []).map(function (a) { return a.id; }).join(',');
      const quedar = el('a', 'a-boton a-boton-pequeno', 'Quedar');
      quedar.href = '/plan/crear/?k=' + encodeURIComponent(s.place_key) +
        '&titulo=' + encodeURIComponent(s.nombre) +
        (ids ? '&amigos=' + encodeURIComponent(ids) : '');
      acciones.appendChild(quedar);
      card.appendChild(acciones);
      caja.appendChild(card);
    });

    const casilla = el('label', 'a-casilla a-casilla-bloque');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = c.activo === true;
    input.addEventListener('change', async function () {
      input.disabled = true;
      avisar('');
      try {
        await rpc('fn_compartir_quiero_ir', { p_si: input.checked });
        await cargarCoincidencias();
        pintarCoincidencias();
        if (input.checked && coincidencias && coincidencias.activo &&
            (coincidencias.sitios || []).length === 0) {
          abrirElegirSitios();
        }
      } catch (e) {
        input.checked = !input.checked;
        input.disabled = false;
        avisar(porQue(e));
      }
    });
    const txt = el('span');
    txt.appendChild(el('strong', null, 'Avisarnos si coincidimos'));
    txt.appendChild(el('span', 'a-nota', !c.activo
      ? 'Si un amigo y tú guardáis el mismo sitio en «Quiero ir», os lo decimos. ' +
        'Tenéis que activarlo los dos, y lo que no coincide no lo ve nadie.'
      : (c.sitios || []).length === 0
        ? 'Aún no coincidís en ninguno. Elige sitios y diles que lo activen también.'
        : 'Solo veis los sitios en los que coincidís.'));
    casilla.append(input, txt);
    caja.appendChild(casilla);

    if (c.activo) {
      const elegir = boton('Elegir sitios', 'a-boton a-boton-suave a-boton-pequeno', abrirElegirSitios);
      caja.appendChild(elegir);
    }
  }

  // --- Lo último de tu gente ------------------------------------------------

  function pintarFotos() {
    const caja = $('lo-ultimo');
    const vacio = $('lo-ultimo-vacio');
    if (!caja) return;
    caja.textContent = '';
    const listaFotos = fotos || [];
    if (!listaFotos.length) {
      if (vacio) vacio.hidden = false;
      return;
    }
    if (vacio) vacio.hidden = true;
    const visibles = fotosTodas ? listaFotos : listaFotos.slice(0, 5);
    visibles.forEach(function (f) {
      if (!window.SeviGaleria) return;
      caja.appendChild(window.SeviGaleria.tarjetaFoto(f, {
        alCambiar: function () { recargarFotos(); },
        alBloquear: function () { recargarFotos(); },
      }));
    });
    if (!fotosTodas && listaFotos.length > 5) {
      const mas = boton('Ver más', 'a-boton a-boton-suave a-boton-pequeno', function () {
        fotosTodas = true;
        pintarFotos();
      });
      caja.appendChild(mas);
    }
  }

  async function recargarFotos() {
    try {
      const filas = await rpc('fn_fotos_de_mi_gente');
      fotos = Array.isArray(filas) ? filas : [];
    } catch (_) { fotos = []; }
    pintarFotos();
  }

  // --- Buscar y pedir ------------------------------------------------------

  function pintarResultados() {
    const caja = $('resultados-caja');
    const ul = $('resultados');
    ul.textContent = '';
    $('normas-caja').textContent = '';

    if (!resultados.length) {
      caja.hidden = true;
      if (textoBuscado.length >= MIN_BUSCAR &&
          $('buscar-aviso').textContent.indexOf('No se ha podido') !== 0) {
        $('buscar-aviso').textContent =
          'No sale nadie con ese apodo. Puede que haya elegido no aparecer al buscar.';
      }
      return;
    }
    caja.hidden = false;
    $('buscar-aviso').textContent = '';

    const exactos = resultados.filter(function (r) { return !r.parecido; });
    const parecidos = resultados.filter(function (r) { return r.parecido; });
    exactos.forEach(function (r) { ul.appendChild(filaResultado(r)); });
    if (parecidos.length) {
      const rotulo = el('li', 'a-nota', exactos.length ? '¿Buscabas a…?' : '¿Buscabas a…?');
      rotulo.style.listStyle = 'none';
      rotulo.style.margin = exactos.length ? '10px 0 6px' : '0 0 6px';
      ul.appendChild(rotulo);
      parecidos.forEach(function (r) { ul.appendChild(filaResultado(r)); });
    }
  }

  function filaResultado(r) {
    const li = el('li', 'a-fila');
    li.appendChild(avatarDe(r));
    li.appendChild(enlacePerfil(r.nombre));
    const acciones = el('span', 'a-acciones');
    if (r.estado === 'puedo' || r.estado === 'me_pide') {
      const texto = r.estado === 'me_pide' ? 'Aceptar' : 'Añadir';
      const b = boton(texto, 'a-boton a-boton-pequeno', function () { pedir(r, b); });
      acciones.appendChild(b);
    } else if (r.estado === 'amigos') {
      acciones.appendChild(el('span', 'a-estado', 'Ya sois amigos'));
    } else if (r.estado === 'soy_yo') {
      acciones.appendChild(el('span', 'a-estado', 'Tú'));
    } else {
      acciones.appendChild(el('span', 'a-estado', 'Solicitud enviada'));
    }
    li.appendChild(acciones);
    return li;
  }

  function pedir(r, b) {
    if (trabajando) return;
    if (!miNombre) {
      avisar('Elige antes tu apodo en Tu perfil para poder añadir amigos.');
      return;
    }
    if (!hayNormas) {
      pedirNormas(r);
      return;
    }
    hacerPedido(r, b);
  }

  async function hacerPedido(r, b) {
    if (trabajando) return;
    trabajando = true;
    if (b) b.disabled = true;
    try {
      avisar('');
      const estado = await rpc('fn_pedir_amistad_por_apodo', { p_nombre: r.nombre });
      trabajando = false;
      r.estado = estado || 'pedida';
      pintarResultados();
      await cargarTodo();
      avisar(r.estado === 'amigos' ? 'Ya sois amigos.' : 'Solicitud enviada a ' + r.nombre + '.');
    } catch (e) {
      trabajando = false;
      if (b) b.disabled = false;
      avisar(porQue(e));
    }
  }

  // La misma casilla que la app y `/perfil/` enseñan la primera vez.
  function pedirNormas(r) {
    const caja = $('normas-caja');
    caja.textContent = '';
    const envolt = el('div', 'a-normas');
    const etiqueta = el('label');
    const casilla = document.createElement('input');
    casilla.type = 'checkbox';
    etiqueta.append(casilla, el('span', null,
      'Tengo 14 años o más y acepto las normas de SeviTime.'));
    const leer = el('a', null, 'Leer las normas enteras');
    leer.href = '/normas/';
    leer.target = '_blank';
    leer.rel = 'noopener';
    const p = el('p', 'a-nota');
    p.appendChild(leer);
    const seguir = boton('Aceptar y añadir', 'a-boton a-boton-pequeno', async function () {
      if (seguir.disabled) return;
      seguir.disabled = true;
      try {
        await rpc('fn_aceptar_normas');
        hayNormas = true;
        caja.textContent = '';
        await hacerPedido(r, null);
      } catch (e) {
        seguir.disabled = false;
        avisar(porQue(e));
      }
    });
    seguir.disabled = true;
    casilla.addEventListener('change', function () {
      seguir.disabled = !casilla.checked;
    });
    envolt.append(etiqueta, p, seguir);
    caja.appendChild(envolt);
    casilla.focus();
  }

  function buscar(texto) {
    const n = ++peticionBuscar;
    textoBuscado = texto;
    if (texto.length < MIN_BUSCAR) {
      resultados = [];
      $('buscar-aviso').textContent = texto.length ? 'Escribe al menos tres letras.' : '';
      pintarResultados();
      return;
    }
    $('buscar-aviso').textContent = 'Buscando…';
    rpc('fn_buscar_amigos', { p_texto: texto })
      .then(function (filas) {
        if (n !== peticionBuscar) return;
        resultados = Array.isArray(filas) ? filas : [];
        pintarResultados();
      })
      .catch(function () {
        if (n !== peticionBuscar) return;
        resultados = [];
        pintarResultados();
        $('buscar-aviso').textContent = 'No se ha podido buscar. Comprueba la conexión.';
      });
  }

  $('buscar').addEventListener('input', function () {
    clearTimeout(temporizador);
    const texto = $('buscar').value.trim();
    temporizador = setTimeout(function () { buscar(texto); }, 300);
  });

  // --- Tu enlace y el QR ----------------------------------------------------

  function copiarEnlace() {
    const campo = $('enlace');
    const valor = campo.value;
    if (!valor) return;
    function hecho(ok) {
      $('enlace-aviso').textContent = ok
        ? 'Enlace copiado.'
        : 'No se ha podido copiar. Selecciónalo y cópialo a mano.';
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(valor)
        .then(function () { hecho(true); })
        .catch(function () {
          campo.select();
          let ok = false;
          try { ok = document.execCommand('copy'); } catch (_) {}
          hecho(ok);
        });
    } else {
      campo.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (_) {}
      hecho(ok);
    }
  }

  function pintarQr(texto) {
    const caja = $('qr-caja');
    if (!caja) return;
    caja.textContent = '';
    if (!window.qrcode) {
      caja.appendChild(el('p', 'a-nota', 'No se ha podido cargar el generador del QR.'));
      return;
    }
    const q = window.qrcode(0, 'M');
    q.addData(texto);
    q.make();
    const n = q.getModuleCount();
    const margen = 4;
    const total = n + margen * 2;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + total + ' ' + total);
    svg.setAttribute('width', String(total * 6));
    svg.setAttribute('height', String(total * 6));
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Código QR con tu enlace para añadirte');
    const fondo = document.createElementNS(NS, 'rect');
    fondo.setAttribute('width', String(total));
    fondo.setAttribute('height', String(total));
    fondo.setAttribute('fill', '#ffffff');
    svg.appendChild(fondo);
    let d = '';
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!q.isDark(r, c)) { c++; continue; }
        const inicio = c;
        while (c < n && q.isDark(r, c)) c++;
        d += 'M' + (inicio + margen) + ' ' + (r + margen) + 'h' + (c - inicio) + 'v1h-' + (c - inicio) + 'z';
      }
    }
    const camino = document.createElementNS(NS, 'path');
    camino.setAttribute('d', d);
    camino.setAttribute('fill', '#000000');
    svg.appendChild(camino);
    const marco = el('div', 'a-qr-caja');
    marco.appendChild(svg);
    caja.appendChild(marco);
  }

  $('btn-copiar').addEventListener('click', copiarEnlace);
  if (navigator.share) {
    $('btn-compartir').hidden = false;
    $('btn-compartir').addEventListener('click', function () {
      navigator.share({
        title: 'SeviTime',
        text: 'Añádeme en SeviTime y nos invitamos a planes',
        url: $('enlace').value,
      }).catch(function () {});
    });
  }

  $('btn-qr').addEventListener('click', function () {
    const caja = $('qr-caja');
    const nota = $('qr-nota');
    const botonQr = $('btn-qr');
    if (!codigo) return;
    const abrir = caja.hidden;
    if (abrir) pintarQr($('enlace').value || ('https://sevitime.com/amigo/?c=' + encodeURIComponent(codigo)));
    caja.hidden = !abrir;
    if (nota) nota.hidden = !abrir;
    botonQr.textContent = abrir ? 'Ocultar QR' : 'Ver mi QR';
    botonQr.setAttribute('aria-expanded', abrir ? 'true' : 'false');
  });

  $('por-apodo').addEventListener('change', async function () {
    const casilla = $('por-apodo');
    const querer = casilla.checked;
    casilla.disabled = true;
    try {
      const r = await rpc('fn_por_apodo', { p_si: querer });
      casilla.checked = r === true;
    } catch (_) {
      casilla.checked = !querer;
      avisar('No se ha podido guardar. Inténtalo de nuevo.');
    }
    casilla.disabled = false;
  });

  $('btn-crear-lista').addEventListener('click', abrirCrearLista);

  $('btn-subir-foto').addEventListener('click', function () {
    if (!window.SeviGaleria) return;
    window.SeviGaleria.subir({
      alSubir: function () {
        avisar('Foto subida. Te avisamos cuando esté publicada.');
        recargarFotos();
      },
    });
  });

  // --- Arranque -------------------------------------------------------------

  function ocultarTodoSocial() {
    ['sec-solicitudes', 'sec-invitaciones-listas', 'sec-acciones', 'sec-hoy',
      'sec-tus-amigos', 'sec-pedidas', 'sec-listas', 'sec-lo-ultimo',
      'sec-coincidencias', 'sec-buscar', 'sec-enlace'].forEach(function (id) {
      const n = $(id);
      if (n) n.hidden = true;
    });
  }

  async function cargarTodo() {
    avisar('');
    try {
      // Sin perfil (nunca ha usado lo social en la app), el resto de
      // funciones del servidor dicen «elige antes tu nombre»: se explica en
      // vez de enseñar un error.
      const perfil = (await rpc('fn_mi_perfil') || [])[0];
      miNombre = (perfil && perfil.nombre_publico) || null;
      if (!miNombre) {
        lista = [];
        misAmigos = [];
        misListas = { listas: [], invitaciones: [], nombres: [] };
        apuntados = null;
        coincidencias = null;
        fotos = [];
        ocultarTodoSocial();
        sincronizarBotonQr();
        const caja = $('sin-perfil');
        caja.hidden = false;
        if (window.SeviApodo) {
          const meta = (usuario && usuario.user_metadata) || {};
          window.SeviApodo.montar(caja, {
            intro: 'Para tener amigos en SeviTime elige antes tu apodo: con él te encuentran y te pueden añadir.',
            nombreGoogle: meta.full_name || meta.name || null,
            alGuardar: function (nombre) {
              miNombre = nombre;
              cargarTodo();
            },
          });
        } else {
          caja.textContent = 'Elige antes tu apodo en Tu perfil: con él te encuentran y te pueden añadir.';
        }
        return;
      }
      $('sin-perfil').hidden = true;
      const res = await Promise.all([
        rpc('fn_mis_amigos'),
        rpc('fn_mi_codigo_amigo'),
        rpc('fn_por_apodo'),
        rpc('fn_normas_aceptadas'),
        rpc('fn_mis_listas').catch(function () { return null; }),
        window.SeviEscondidas.hoyMeApunto ? rpc('fn_apuntados_hoy').catch(function () { return null; }) : null,
        rpc('fn_coincidencias').catch(function () { return null; }),
        window.SeviEscondidas.fotosAmigos ? rpc('fn_fotos_de_mi_gente').catch(function () { return null; }) : null,
      ]);
      lista = Array.isArray(res[0]) ? res[0] : [];
      codigo = res[1] || null;
      hayNormas = res[3] === true;
      misListas = res[4] || { listas: [], invitaciones: [], nombres: [] };
      if (!Array.isArray(misListas.listas)) misListas.listas = [];
      if (!Array.isArray(misListas.invitaciones)) misListas.invitaciones = [];
      if (!Array.isArray(misListas.nombres)) misListas.nombres = [];
      apuntados = res[5] || null;
      coincidencias = res[6] || null;
      fotos = Array.isArray(res[7]) ? res[7] : [];
      fotosTodas = false;

      $('por-apodo').checked = res[2] === true;
      if (codigo) {
        $('enlace').value = 'https://sevitime.com/amigo/?c=' + encodeURIComponent(codigo);
      }
      sincronizarBotonQr();
      $('sec-buscar').hidden = false;
      $('sec-enlace').hidden = false;
      $('sec-acciones').hidden = false;
      $('sec-lo-ultimo').hidden = !window.SeviEscondidas.fotosAmigos;
      $('btn-subir-foto').hidden = !window.SeviEscondidas.fotosAmigos;
      $('sin-amigos').textContent =
        'Aún no tienes amigos. Busca a alguien por su apodo o mándale tu enlace.';
      $('sin-amigos').hidden = true;
      $('buscar-aviso').textContent = '';
      $('resultados-caja').hidden = true;
      $('resultados').textContent = '';
      $('normas-caja').textContent = '';
      resultados = [];
      textoBuscado = '';
      $('buscar').value = '';
      pintarGente();
      pintarInvitacionesListas();
      pintarListas();
      pintarHoy();
      pintarCoincidencias();
      pintarFotos();
    } catch (_) {
      avisar('No se ha podido cargar. Comprueba la conexión y vuelve a intentarlo.');
    }
  }

  function sincronizarBotonQr() {
    const b = $('btn-qr');
    const caja = $('qr-caja');
    const nota = $('qr-nota');
    if (!b) return;
    if (!codigo) {
      b.hidden = true;
      if (caja) caja.hidden = true;
      if (nota) nota.hidden = true;
      return;
    }
    b.hidden = false;
    b.textContent = 'Ver mi QR';
    b.setAttribute('aria-expanded', 'false');
    if (caja) { caja.hidden = true; caja.textContent = ''; }
    if (nota) nota.hidden = true;
  }

  async function cambioDeSesion(user) {
    const id = user ? user.id : null;
    if (id === ultimoId) return;
    ultimoId = id;
    usuario = user;
    if (!usuario) {
      $('con-sesion').hidden = true;
      $('sin-sesion').hidden = false;
      return;
    }
    $('sin-sesion').hidden = true;
    $('con-sesion').hidden = false;
    await cargarTodo();
  }

  $('btn-entrar').addEventListener('click', entrar);

  if (window.SEVI && window.SEVI.onAuth) {
    window.SEVI.onAuth.push(cambioDeSesion);
    const cliente = sb();
    if (cliente) {
      cliente.auth.getSession()
        .then(function (r) {
          cambioDeSesion(r && r.data && r.data.session ? r.data.session.user : null);
        })
        .catch(function () {});
    } else if (!haySesionGuardada()) {
      // Sin sesión guardada `auth.js` ni carga Supabase ni avisa de nada.
      cambioDeSesion(null);
    }
  } else {
    cambioDeSesion(null);
  }

  // La misma comprobación que hace `auth.js`.
  function haySesionGuardada() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const clave = localStorage.key(i);
        if (clave && clave.indexOf('sb-') === 0 && clave.indexOf('-auth-token') !== -1) {
          return true;
        }
      }
    } catch (_) { /* almacenamiento bloqueado */ }
    return false;
  }
})();
