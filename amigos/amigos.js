// Amigos en la web: lo mismo que la pestaña «Amigos» de la app.
//
// Pide cuenta (lo social pide cuenta en los dos sitios), apodo y las normas:
// la lista, las solicitudes, añadir por apodo, el enlace para que te añadan y
// «Que me encuentren por mi apodo» son las mismas funciones del servidor que
// usa la app (`docs/sql/amigos.sql` y `docs/sql/amigos_por_apodo.sql`):
// `fn_mis_amigos`, `fn_responder_amistad`, `fn_quitar_amigo`,
// `fn_buscar_amigos`, `fn_pedir_amistad_por_apodo`, `fn_mi_codigo_amigo` y
// `fn_por_apodo`. Aquí no se lee ninguna tabla a mano.
//
// Lo que de momento solo está en la app: el QR, las fotos de los sitios que
// comparten los amigos, las listas a medias, «Los dos queréis ir», «Hoy me
// apunto a algo» y bloquear a alguien.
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
    if (p.avatar) {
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

  // --- Listas --------------------------------------------------------------

  function filaAmigo(a) {
    const li = el('li', 'a-fila');
    li.appendChild(avatarDe(a));
    li.appendChild(enlacePerfil(a.nombre));
    const acciones = el('span', 'a-acciones');
    const quitar = boton('Quitar', 'a-boton a-boton-suave a-boton-pequeno', function () {
      if (quitar.dataset.confirmando !== '1') {
        quitar.dataset.confirmando = '1';
        quitar.textContent = '¿Seguro?';
        const no = boton('No', 'a-boton a-boton-suave a-boton-pequeno', pintarGente);
        acciones.insertBefore(no, quitar);
        return;
      }
      quitar.disabled = true;
      avisar('');
      rpc('fn_quitar_amigo', { p_id: a.id })
        .then(cargarListas)
        .catch(function (e) { quitar.disabled = false; avisar(porQue(e)); });
    });
    acciones.appendChild(quitar);
    li.appendChild(acciones);
    return li;
  }

  function filaSolicitud(a) {
    const li = el('li', 'a-fila');
    li.appendChild(avatarDe(a));
    li.appendChild(enlacePerfil(a.nombre));
    const acciones = el('span', 'a-acciones');
    const aceptar = boton('Aceptar', 'a-boton a-boton-pequeno', function () {
      responder(a, true, li);
    });
    const no = boton('No, gracias', 'a-boton a-boton-suave a-boton-pequeno', function () {
      responder(a, false, li);
    });
    acciones.append(aceptar, no);
    li.appendChild(acciones);
    return li;
  }

  function responder(a, si, li) {
    if (trabajando) return;
    trabajando = true;
    li.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    avisar('');
    rpc('fn_responder_amistad', { p_id: a.id, p_si: si })
      .then(function () {
        trabajando = false;
        cargarListas();
      })
      .catch(function (e) {
        trabajando = false;
        li.querySelectorAll('button').forEach(function (b) { b.disabled = false; });
        avisar(porQue(e));
      });
  }

  function pintarGente() {
    const amigos = lista.filter(function (a) { return a.estado === 'amigos'; });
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
    piden.forEach(function (a) { ulPiden.appendChild(filaSolicitud(a)); });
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

  async function cargarListas() {
    try {
      const filas = await rpc('fn_mis_amigos');
      lista = Array.isArray(filas) ? filas : [];
      pintarGente();
    } catch (_) {
      avisar('No se han podido cargar tus amigos. Comprueba la conexión y vuelve a intentarlo.');
    }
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
      cargarListas();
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

  // --- Tu enlace ------------------------------------------------------------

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

  // --- Arranque -------------------------------------------------------------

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
        pintarGente();
        $('sec-solicitudes').hidden = true;
        $('sec-pedidas').hidden = true;
        $('sec-tus-amigos').hidden = true;
        $('sec-buscar').hidden = true;
        $('sec-enlace').hidden = true;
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
      $('sec-tus-amigos').hidden = false;
      const res = await Promise.all([
        rpc('fn_mis_amigos'),
        rpc('fn_mi_codigo_amigo'),
        rpc('fn_por_apodo'),
        rpc('fn_normas_aceptadas'),
      ]);
      lista = Array.isArray(res[0]) ? res[0] : [];
      const codigo = res[1];
      hayNormas = res[3] === true;
      $('por-apodo').checked = res[2] === true;
      if (codigo) {
        $('enlace').value = 'https://sevitime.com/amigo/?c=' + encodeURIComponent(codigo);
      }
      $('sec-buscar').hidden = false;
      $('sec-enlace').hidden = false;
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
    } catch (_) {
      avisar('No se ha podido cargar. Comprueba la conexión y vuelve a intentarlo.');
    }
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
