// El enlace de alguien para añadirse como amigo: `/amigo/?c=<uuid>`.
//
// Sin sesión se dice de quién es y se ofrece «Aceptar con Google» (entra y
// vuelve aquí) y el enlace a la app. Con sesión se acepta al abrir, como hace
// la app al recibir el enlace: `fn_aceptar_codigo_amigo`. Si ya sois amigos,
// si el enlace es el tuyo o si ya no vale, se dice. Las reglas están en
// `docs/sql/amigos.sql` de la app.
(function () {
  'use strict';

  const RPC = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/rpc/fn_invitacion_amigo';
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';
  const PLAY = 'https://play.google.com/store/apps/details?id=com.selu.sevitime';
  const $ = (id) => document.getElementById(id);
  const ver = (id) => $(id).classList.remove('oculto');
  const sb = () => window.SEVI && window.SEVI.sb;

  let codigo = '';
  let invitacion = null; // {nombre, avatar, estado}
  let usuario = null;
  let ultimoId = false;
  let aceptando = false;
  let aceptada = false;
  let error = '';

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // Los P0001 son frases del servidor escritas para leerse.
  function porQue(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message.charAt(0).toUpperCase() + e.message.slice(1) + '.';
    }
    return 'No se ha podido hacer. Inténtalo de nuevo.';
  }

  function venirDeLaApp() {
    const a = el('a', 'cta cta-suave', 'Conseguir SeviTime');
    a.href = PLAY + (codigo ? '&referrer=' + encodeURIComponent('amigo=' + codigo) : '');
    return a;
  }

  function misAmigos() {
    const a = el('a', 'cta', 'Ver mis amigos');
    a.href = '/amigos/';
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
      options: { redirectTo: window.location.href },
    });
  }

  function aceptable(estado) {
    return estado === 'puedo' || estado === 'me_pide' || estado === 'pedida';
  }

  function pintar() {
    if (!invitacion) return;
    const de = invitacion;
    const estado = aceptada ? 'amigos' : (de.estado || 'puedo');
    const titulo = estado === 'soy_yo'
      ? 'Este enlace es el tuyo'
      : estado === 'amigos'
        ? de.nombre + ' y tú ya sois amigos'
        : de.nombre + ' te quiere añadir a sus amigos';
    $('titulo').textContent = titulo;
    $('explica').textContent = estado === 'soy_yo'
      ? 'Mándaselo a quien quieras añadir: al abrirlo podrá aceptarte. También lo tienes en Amigos.'
      : estado === 'amigos'
        ? 'Ya podéis invitaros a planes desde la app o desde la web.'
        : 'Siendo amigos podéis invitaros a planes: a un bar, a un concierto, a lo que sea. Te llega el aviso al móvil y dices si vas.';

    const est = $('estado');
    est.className = 'amigo-estado' + (error ? ' error' : '');
    est.textContent = error || (aceptando ? 'Aceptando…' : '');

    const acciones = $('acciones');
    acciones.textContent = '';
    if (estado === 'amigos' || estado === 'soy_yo' || error) {
      acciones.appendChild(misAmigos());
      if (estado !== 'soy_yo') acciones.appendChild(venirDeLaApp());
      return;
    }
    if (aceptando) return;
    if (!usuario) {
      const b = el('button', 'cta', 'Aceptar con Google');
      b.type = 'button';
      b.addEventListener('click', entrar);
      acciones.append(b, venirDeLaApp());
      return;
    }
    // Con sesión y un enlace aceptable se acepta solo (lo llama alSesion).
    acciones.append(venirDeLaApp());
  }

  async function cargarPublica() {
    const r = await fetch(RPC, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: KEY,
        Authorization: 'Bearer ' + KEY,
      },
      body: JSON.stringify({ p_codigo: codigo }),
    });
    if (!r.ok) throw new Error('rpc');
    return r.json();
  }

  async function cargarConSesion() {
    const { data, error: e } = await sb().rpc('fn_invitacion_amigo', { p_codigo: codigo });
    if (e) throw e;
    return data;
  }

  async function aceptar() {
    if (aceptando || aceptada || !usuario || !sb()) return;
    aceptando = true;
    error = '';
    pintar();
    try {
      const { error: e } = await sb().rpc('fn_aceptar_codigo_amigo', { p_codigo: codigo });
      if (e) throw e;
      aceptada = true;
    } catch (e) {
      error = porQue(e);
    }
    aceptando = false;
    if (aceptada) {
      try {
        invitacion = await cargarConSesion() || invitacion;
      } catch (_) { /* con `aceptada` ya se pinta como amigos */ }
    }
    ver('invita');
    pintar();
  }

  async function alSesion(user) {
    const id = user ? user.id : null;
    if (id === ultimoId) return;
    ultimoId = id;
    usuario = user;
    if (!usuario) {
      if (invitacion) {
        invitacion.estado = 'puedo';
        pintar();
      }
      return;
    }
    try {
      const con = await cargarConSesion();
      if (con) {
        invitacion = con;
      }
    } catch (_) { /* se queda la pública */ }
    ver('invita');
    if (invitacion && aceptable(invitacion.estado)) {
      aceptar();
    } else {
      pintar();
    }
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

  function vieneDelLogin() {
    return window.location.hash.indexOf('access_token=') !== -1 ||
      window.location.search.indexOf('code=') !== -1;
  }

  async function cargar() {
    codigo = (new URLSearchParams(location.search).get('c') || '').trim().toLowerCase();
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(codigo)) return ver('vacio');
    let de;
    try {
      de = await cargarPublica();
    } catch (_) {
      return ver('sin-red');
    }
    if (!de) return ver('vacio');
    invitacion = de;
    ver('invita');
    pintar();

    if (window.SEVI && window.SEVI.onAuth) {
      window.SEVI.onAuth.push(alSesion);
      const cliente = sb();
      if (cliente) {
        cliente.auth.getSession()
          .then(function (r) {
            alSesion(r && r.data && r.data.session ? r.data.session.user : null);
          })
          .catch(function () {});
      } else if (!haySesionGuardada() && !vieneDelLogin()) {
        alSesion(null);
      }
    }
  }

  cargar();
})();
