// Añadir a alguien como amigo desde su perfil en la web.
//
// Lo mismo que la app (`perfil_publico_screen.dart`) y con las mismas
// funciones: `fn_mis_amigos`, `fn_pedir_amistad_por_apodo` y
// `fn_responder_amistad`. Hasta el 13-dic-2026 aquí se podía «Seguir»; con los
// amigos ya hechos eran dos botones para lo mismo.
//
// Pide cuenta, apodo y las normas, como en la app: lo exige el servidor.
(function () {
  'use strict';

  const sb = () => window.SEVI && window.SEVI.sb;

  let nombre = null;
  let usuario = null;
  let caja = null;
  // La fila de `fn_mis_amigos`, o null si no somos nada.
  let relacion = null;
  let miNombre = null;
  let cargado = false;
  let trabajando = false;

  const igual = (a, b) => Boolean(a && b) && a.toLowerCase() === b.toLowerCase();

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function boton(texto, alPulsar) {
    const b = el('button', 'perfil-amistad', texto);
    b.type = 'button';
    b.disabled = trabajando;
    b.addEventListener('click', alPulsar);
    return b;
  }

  function entrar() {
    const cliente = sb();
    if (!cliente) {
      if (window.SEVI && window.SEVI.conSupabase) {
        window.SEVI.conSupabase(entrar);
      }
      return;
    }
    cliente.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.href },
    });
  }

  async function rpc(funcion, datos) {
    const { data, error } = await sb().rpc(funcion, datos);
    if (error) throw error;
    return data;
  }

  async function cargar() {
    relacion = null;
    miNombre = null;
    cargado = false;
    if (!usuario || !sb()) return;
    try {
      const fila = (await rpc('fn_mi_perfil') || [])[0];
      if (fila) miNombre = fila.nombre_publico || null;
      relacion = (await rpc('fn_mis_amigos') || [])
        .find((a) => igual(a.nombre, nombre)) || null;
      cargado = true;
    } catch (_) { /* sin saber qué sois no se enseña el botón */ }
  }

  // Los P0001 son frases del servidor escritas para leerse.
  function porQue(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message[0].toUpperCase() + e.message.slice(1) + '.';
    }
    return 'No se ha podido hacer. Inténtalo de nuevo.';
  }

  // Sin apodo todavía: se elige aquí mismo en vez de mandar a la app (un
  // iPhone no la tiene). Mismo editor que en el resto de la web.
  function pintarApodo() {
    caja.textContent = '';
    const nota = el('p', 'perfil-nota', 'Para añadir a ' + nombre + ', elige antes tu apodo.');
    caja.appendChild(nota);
    const donde = el('div');
    caja.appendChild(donde);
    if (!window.SeviApodo) {
      nota.textContent = 'Elige antes tu apodo en Tu perfil y vuelve a intentarlo.';
      return;
    }
    const meta = (usuario && usuario.user_metadata) || {};
    window.SeviApodo.montar(donde, {
      nombreGoogle: meta.full_name || meta.name || null,
      alGuardar: async function (nuevo) {
        miNombre = nuevo;
        caja.textContent = '';
        await anadir(false);
      },
    });
  }

  async function anadir(conNormas) {
    if (trabajando || !sb()) return;
    if (!miNombre) { pintarApodo(); return; }
    trabajando = true;
    pintar();
    let fallo = null;
    let faltanNormas = false;
    try {
      if (!conNormas && !(await rpc('fn_normas_aceptadas'))) {
        faltanNormas = true;
      } else {
        if (conNormas) await rpc('fn_aceptar_normas');
        if (relacion && relacion.estado === 'me_pide') {
          await rpc('fn_responder_amistad', { p_id: relacion.id, p_si: true });
          relacion = { ...relacion, estado: 'amigos' };
        } else {
          const estado = await rpc('fn_pedir_amistad_por_apodo', { p_nombre: nombre });
          relacion = { nombre: nombre, estado: estado };
        }
      }
    } catch (e) {
      fallo = porQue(e);
    }
    trabajando = false;
    pintar();
    if (faltanNormas) pedirNormas();
    if (fallo) caja.querySelector('.perfil-aviso').textContent = fallo;
  }

  // La misma casilla que la app enseña la primera vez (`normas_sheet.dart`).
  function pedirNormas() {
    caja.textContent = '';
    const etiqueta = el('label', 'perfil-normas');
    const casilla = el('input');
    casilla.type = 'checkbox';
    etiqueta.append(casilla,
      ' Tengo 14 años o más y acepto las normas de SeviTime.');
    const leer = el('a', null, 'Leer las normas enteras');
    leer.href = '/normas/';
    leer.target = '_blank';
    leer.rel = 'noopener';
    const seguir = boton('Empezar', () => anadir(true));
    seguir.disabled = true;
    casilla.addEventListener('change', () => { seguir.disabled = !casilla.checked; });
    const enlace = el('p', 'perfil-nota');
    enlace.append(leer);
    caja.append(etiqueta, enlace, seguir);
    casilla.focus();
  }

  function pintar() {
    if (!caja) return;
    caja.textContent = '';
    if (!usuario) {
      caja.append(boton('Añadir amigo', entrar),
        el('p', 'perfil-nota', 'Entra con Google para añadir a tus amigos.'));
      return;
    }
    if (!cargado || igual(miNombre, nombre)) return;

    const estado = relacion && relacion.estado;
    const aviso = el('p', 'perfil-aviso', '');
    aviso.setAttribute('role', 'status');
    if (estado === 'amigos' || estado === 'pedida') {
      aviso.className = 'perfil-aviso perfil-amigos';
      aviso.textContent = estado === 'amigos' ? 'Sois amigos' : 'Solicitud enviada';
      caja.append(aviso);
      return;
    }
    caja.append(
      boton(estado === 'me_pide' ? 'Aceptar amistad' : 'Añadir amigo',
        () => anadir(false)),
      aviso);
  }

  window.SeviAmistad = {
    iniciar(datos, donde) {
      if (!donde || !datos || !datos.nombre) return;
      nombre = datos.nombre;
      caja = donde;
      pintar();

      let ultimoId = false;
      async function cambioDeSesion(user) {
        const id = user ? user.id : null;
        if (id === ultimoId) return;
        ultimoId = id;
        usuario = user;
        await cargar();
        pintar();
      }
      if (window.SEVI) {
        window.SEVI.onAuth.push(cambioDeSesion);
        const cliente = sb();
        if (cliente) {
          cliente.auth.getSession()
            .then((r) => cambioDeSesion(r && r.data && r.data.session ? r.data.session.user : null))
            .catch(() => {});
        }
      }
    },
  };
})();
