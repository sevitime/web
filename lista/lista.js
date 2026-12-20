// Una lista a medias con amigos: `/lista/?id=…`.
//
// Gemela de `ListaScreen` en la app y con las mismas funciones del servidor
// (`docs/sql/listas_con_amigos.sql`): `fn_lista`, `fn_lista_poner`,
// `fn_lista_quitar`, `fn_lista_tachar`, `fn_invitar_a_lista`,
// `fn_salir_de_lista`. No se lee ninguna tabla a mano.
//
// La lista no tiene dueño: todos los que están dentro ponen, tachan e
// invitan. De cada sitio se puede quedar para hacer un plan, subir una foto
// o quitarlo. Al salir el último se borra sola (lo hace el servidor).
(function () {
  'use strict';

  const sb = () => window.SEVI && window.SEVI.sb;
  const $ = (id) => document.getElementById(id);
  const parametros = new URLSearchParams(window.location.search);
  const idLista = Number(parametros.get('id'));
  const idValido = Number.isInteger(idLista) && idLista > 0;

  let usuario = null;
  let ultimoId = false;
  let lista = null;
  let amigos = [];
  let catalogo = null;
  let cargandoCatalogo = false;
  let ocupado = false;

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function boton(texto, clase, alPulsar) {
    const b = el('button', clase || 'gf-btn', texto);
    b.type = 'button';
    b.addEventListener('click', alPulsar);
    return b;
  }

  function avisar(texto) {
    const p = $('aviso');
    if (p) p.textContent = texto || '';
  }

  function porQue(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message.charAt(0).toUpperCase() + e.message.slice(1) + '.';
    }
    return 'No se ha podido hacer. Inténtalo de nuevo.';
  }

  async function rpc(funcion, datos) {
    const { data, error } = await sb().rpc(funcion, datos);
    if (error) throw error;
    return data;
  }

  function entrar() {
    const cliente = sb();
    if (!cliente) {
      if (window.SEVI && window.SEVI.conSupabase) window.SEVI.conSupabase(entrar);
      return;
    }
    cliente.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin + window.location.pathname + window.location.search,
      },
    });
  }

  function enumerar(nombres) {
    if (nombres.length < 2) return nombres.join('');
    if (nombres.length > 3) return nombres[0] + ', ' + nombres[1] + ' y ' + (nombres.length - 2) + ' más';
    return nombres.slice(0, -1).join(', ') + ' y ' + nombres[nombres.length - 1];
  }

  function cuentaDeLista(total, hechos) {
    if (total === 0) return 'Sin sitios todavía';
    if (hechos > 0) return 'Habéis ido a ' + hechos + ' de ' + total;
    if (total === 1) return '1 sitio';
    return total + ' sitios';
  }

  function fechaHecho(texto) {
    if (!texto) return 'Ya habéis ido';
    const d = new Date(texto);
    if (isNaN(d)) return 'Ya habéis ido';
    return 'Ya habéis ido · ' + d.toLocaleDateString('es-ES', {
      day: 'numeric', month: 'long', year: 'numeric',
    });
  }

  function avatarPersona(g, tamano) {
    if (window.SeviGaleria && window.SeviGaleria.pintarAvatar) {
      return window.SeviGaleria.pintarAvatar({ avatar: g.avatar, nombre: g.nombre }, tamano || 24);
    }
    const s = el('span', 'gf-avatar', (g.nombre || '?').charAt(0).toUpperCase());
    s.style.width = s.style.height = (tamano || 24) + 'px';
    return s;
  }

  async function asegurarNormas() {
    if (window.SeviNormas) return await window.SeviNormas.asegurar();
    return true;
  }

  async function cargar() {
    if (!idValido) {
      $('cargando').hidden = true;
      $('contenido-lista').hidden = false;
      $('contenido-lista').appendChild(el('p', 'l-vacio', 'Este enlace de lista está incompleto.'));
      return;
    }
    $('cargando').hidden = false;
    $('contenido-lista').hidden = true;
    avisar('');
    try {
      const res = await Promise.all([
        rpc('fn_lista', { p_id: idLista }),
        rpc('fn_mis_amigos').catch(function () { return []; }),
      ]);
      lista = res[0] || null;
      amigos = Array.isArray(res[1]) ? res[1].filter(function (a) { return a.estado === 'amigos'; }) : [];
      $('cargando').hidden = true;
      $('contenido-lista').hidden = false;
      pintar();
    } catch (_) {
      $('cargando').hidden = true;
      $('contenido-lista').hidden = false;
      $('contenido-lista').textContent = '';
      $('contenido-lista').appendChild(el('p', 'l-vacio',
        'No se ha podido cargar la lista. Comprueba la conexión.'));
    }
  }

  function hayGenteDentro() {
    return lista && lista.gente.some(function (g) { return g.dentro; });
  }

  function amigosDentro() {
    return lista && lista.gente
      ? lista.gente.filter(function (g) { return g.dentro && g.amigo_id != null; })
          .map(function (g) { return g.amigo_id; })
      : [];
  }

  function urlPlan(sitio) {
    const ids = amigosDentro().join(',');
    return '/plan/crear/?k=' + encodeURIComponent(sitio.place_key) +
      '&titulo=' + encodeURIComponent(sitio.nombre || 'Un plan') +
      (ids ? '&amigos=' + encodeURIComponent(ids) : '');
  }

  function pintar() {
    const caja = $('contenido-lista');
    caja.textContent = '';
    const titulo = $('titulo');
    if (!lista) {
      titulo.textContent = 'Lista';
      $('subtitulo').textContent = '';
      caja.appendChild(el('p', 'l-vacio', 'Ya no estás en esta lista.'));
      const volver = el('a', 'gf-btn gf-btn-suave', 'Volver a Amigos');
      volver.href = '/amigos/';
      volver.style.marginTop = '12px';
      caja.appendChild(volver);
      return;
    }
    const hechos = lista.sitios.filter(function (s) { return s.hecho != null; }).length;
    titulo.textContent = lista.nombre;
    $('subtitulo').textContent = cuentaDeLista(lista.sitios.length, hechos);
    document.title = lista.nombre + ' — SeviTime';

    // La gente y «Invitar».
    const bloqueGente = el('section', 'l-bloque');
    bloqueGente.setAttribute('aria-label', 'Quién está en la lista');
    const gente = el('div', 'l-gente');
    (lista.gente || []).forEach(function (g) {
      const chip = el('span', 'l-persona');
      chip.appendChild(avatarPersona(g, 24));
      chip.appendChild(document.createTextNode(g.nombre + (g.dentro ? '' : ' · sin contestar')));
      gente.appendChild(chip);
    });
    const invitar = boton('Invitar', 'l-persona l-chip-btn', abrirInvitar);
    gente.appendChild(invitar);
    bloqueGente.appendChild(gente);
    caja.appendChild(bloqueGente);

    // Añadir un sitio.
    const bloqueAnadir = el('section', 'l-bloque');
    const anadir = boton('Añadir un sitio', 'gf-btn', function () {
      const cajaBuscar = $('caja-buscar');
      cajaBuscar.hidden = !cajaBuscar.hidden;
      if (!cajaBuscar.hidden) {
        $('buscar').focus();
        asegurarCatalogo();
      }
    });
    bloqueAnadir.appendChild(anadir);
    const cajaBuscar = el('div');
    cajaBuscar.id = 'caja-buscar';
    cajaBuscar.hidden = true;
    const campo = document.createElement('input');
    campo.type = 'search';
    campo.id = 'buscar';
    campo.className = 'l-buscar';
    campo.placeholder = 'Busca un bar, restaurante, parque…';
    campo.setAttribute('aria-label', 'Buscar un sitio para añadir a la lista');
    cajaBuscar.appendChild(campo);
    const resultados = el('ul', 'l-resultados');
    resultados.id = 'resultados';
    cajaBuscar.appendChild(resultados);
    bloqueAnadir.appendChild(cajaBuscar);
    caja.appendChild(bloqueAnadir);

    const campoBuscar = campo;
    fieldBuscar(campoBuscar, resultados);

    function fieldBuscar(input, ul) {
      input.addEventListener('input', function () {
        if (!catalogo) {
          asegurarCatalogo().then(function () { input.dispatchEvent(new Event('input')); });
          return;
        }
        const q = window.sevitimeLugares
          ? window.sevitimeLugares.normalizar(input.value.trim()) : input.value.trim().toLowerCase();
        ul.textContent = '';
        if (q.length < 2) return;
        const norm = window.sevitimeLugares.normalizar;
        const claveDe = window.sevitimeLugares.claveDe;
        const ya = new Set((lista.sitios || []).map(function (s) { return s.place_key; }));
        const vistos = new Set();
        const encontrados = catalogo.filter(function (p) {
          if (norm(p.nombre).indexOf(q) === -1) return false;
          const clave = claveDe(p.lat, p.lon);
          if (ya.has(clave) || vistos.has(clave)) return false;
          vistos.add(clave);
          return true;
        }).slice(0, 10);
        encontrados.forEach(function (p) {
          const li = el('li');
          const b = el('button', 'l-resultado');
          b.type = 'button';
          const mp = p.municipio || '';
          b.appendChild(el('span', 'l-nombre', p.nombre));
          b.appendChild(el('span', 'l-sub', [p.label || '', mp].filter(Boolean).join(' · ')));
          b.addEventListener('click', async function () {
            if (ocupado) return;
            ocupado = true;
            b.disabled = true;
            try {
              await rpc('fn_lista_poner', {
                p_id: idLista,
                p_place_key: claveDe(p.lat, p.lon),
                p_nombre: p.nombre,
                p_lat: p.lat,
                p_lon: p.lon,
              });
              ocupado = false;
              await cargar();
            } catch (e) {
              ocupado = false;
              b.disabled = false;
              avisar(porQue(e));
            }
          });
          li.appendChild(b);
          ul.appendChild(li);
        });
      });
    }

    const aviso = $('aviso');

    // Los sitios: los que faltan delante, los tachados detrás.
    const faltan = (lista.sitios || []).filter(function (s) { return s.hecho == null; });
    const idos = (lista.sitios || []).filter(function (s) { return s.hecho != null; });
    if (!lista.sitios.length) {
      caja.appendChild(el('p', 'l-vacio',
        'Poned el primero: ese sitio del que habláis siempre. También podéis ' +
        'hacerlo desde la ficha de cualquiera, en «Guardar».'));
    }
    if (faltan.length) {
      const ul = el('ul', 'l-sitios');
      faltan.forEach(function (s) { ul.appendChild(filaSitio(s)); });
      caja.appendChild(ul);
    }
    if (idos.length) {
      const titulo2 = el('h2', 'l-etiqueta', 'Ya habéis ido');
      caja.appendChild(titulo2);
      const ul = el('ul', 'l-sitios');
      idos.forEach(function (s) { ul.appendChild(filaSitio(s)); });
      caja.appendChild(ul);
    }

    const salir = boton('Salir de la lista', 'gf-btn gf-btn-suave l-salir', function () {
      abrirSalir(salir);
    });
    caja.appendChild(salir);

    function filaSitio(s) {
      const hecho = s.hecho != null;
      const li = el('li', 'l-sitio' + (hecho ? ' hecho' : ''));

      const check = el('button', 'l-check' + (hecho ? ' hecho' : ''), hecho ? '✓' : '○');
      check.type = 'button';
      check.setAttribute('aria-label', hecho
        ? 'Quitar la marca de visitado en ' + s.nombre
        : 'Marcar ' + s.nombre + ' como visitado');
      check.setAttribute('aria-pressed', hecho ? 'true' : 'false');
      check.addEventListener('click', async function () {
        if (ocupado) return;
        ocupado = true;
        check.disabled = true;
        avisar('');
        try {
          await rpc('fn_lista_tachar', {
            p_id: idLista, p_place_key: s.place_key, p_si: !hecho,
          });
          ocupado = false;
          await cargar();
          if (!hecho) avisar('¡Uno menos!');
        } catch (e) {
          ocupado = false;
          check.disabled = false;
          avisar(porQue(e));
        }
      });
      li.appendChild(check);

      const txt = el('div', 'l-txt');
      const enlace = el('a', 'l-nombre', s.nombre);
      enlace.href = '/lugar/?k=' + encodeURIComponent(s.place_key);
      txt.appendChild(enlace);
      const detalle = hecho
        ? fechaHecho(s.hecho)
        : s.mio ? 'Lo has puesto tú' : s.de ? 'Lo ha puesto ' + s.de : '';
      if (detalle) txt.appendChild(el('span', 'l-sub', detalle));
      li.appendChild(txt);

      const menu = el('details', 'l-menu');
      const resumen = el('summary', null, '⋯');
      resumen.setAttribute('aria-label', 'Más sobre ' + s.nombre);
      menu.appendChild(resumen);
      const cajaMenu = el('div', 'l-menu-caja');
      if (!hecho) {
        const quedar = el('a', null, 'Quedar aquí');
        quedar.href = urlPlan(s);
        cajaMenu.appendChild(quedar);
      }
      const foto = boton('Subir una foto', null, function () {
        menu.open = false;
        if (!window.SeviGaleria) return;
        window.SeviGaleria.subir({
          clave: s.place_key, nombre: s.nombre, lat: s.lat, lon: s.lon,
          alSubir: function () {
            avisar('Foto subida. Te avisamos cuando esté publicada.');
            cargar();
          },
        });
      });
      cajaMenu.appendChild(foto);
      const quitar = boton('Quitar de la lista', null, async function () {
        if (ocupado) return;
        ocupado = true;
        quitar.disabled = true;
        avisar('');
        try {
          await rpc('fn_lista_quitar', { p_id: idLista, p_place_key: s.place_key });
          ocupado = false;
          await cargar();
        } catch (e) {
          ocupado = false;
          quitar.disabled = false;
          avisar(porQue(e));
        }
      });
      cajaMenu.appendChild(quitar);
      menu.appendChild(cajaMenu);
      li.appendChild(menu);
      return li;
    }
  }

  async function asegurarCatalogo() {
    if (catalogo || cargandoCatalogo) return;
    cargandoCatalogo = true;
    try {
      catalogo = window.sevitimeLugares ? await window.sevitimeLugares.cargar() : null;
    } catch (_) { catalogo = null; } finally { cargandoCatalogo = false; }
  }

  function abrirInvitar() {
    const ya = new Set();
    (lista.gente || []).forEach(function (g) {
      if (g.amigo_id != null) ya.add(g.amigo_id);
    });
    const disponibles = amigos.filter(function (a) { return !ya.has(a.id); });
    const dlg = el('dialog', 'gf-dialog');
    dlg.setAttribute('aria-label', 'Invitar a la lista');
    const cuerpo = el('div', 'gf-dialog-cuerpo');
    dlg.appendChild(cuerpo);
    function cerrar() { if (dlg.open) dlg.close(); dlg.remove(); }
    dlg.addEventListener('close', function () { dlg.remove(); });
    dlg.addEventListener('click', function (ev) { if (ev.target === dlg) cerrar(); });
    const cab = el('div', 'gf-detalle-cab');
    cab.appendChild(el('h2', null, 'Invitar a la lista'));
    cab.appendChild(boton('Cerrar', 'gf-btn gf-btn-suave gf-btn-pequeno', cerrar));
    cuerpo.appendChild(cab);
    if (!disponibles.length) {
      cuerpo.appendChild(el('p', 'gf-nota',
        'Ya están todos tus amigos. Para añadir a alguien más, ve a «Amigos».'));
      document.body.appendChild(dlg);
      dlg.showModal();
      return;
    }
    const elegidos = new Set();
    disponibles.forEach(function (a) {
      const lab = el('label', 'a-lista-check');
      lab.style.display = 'flex';
      lab.style.alignItems = 'flex-start';
      lab.style.gap = '10px';
      lab.style.padding = '10px 0';
      lab.style.cursor = 'pointer';
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      casilla.style.width = '20px';
      casilla.style.height = '20px';
      casilla.style.accentColor = 'var(--verde)';
      casilla.addEventListener('change', function () {
        if (casilla.checked) elegidos.add(a.id); else elegidos.delete(a.id);
        enviar.disabled = elegidos.size === 0;
      });
      const txt = el('span');
      txt.appendChild(el('strong', null, a.nombre));
      lab.append(casilla, txt);
      cuerpo.appendChild(lab);
    });
    cuerpo.appendChild(el('p', 'gf-nota',
      'Entran cuando acepten, y verán quién más está.'));
    const aviso = el('p', 'gf-aviso', '');
    aviso.setAttribute('role', 'status');
    cuerpo.appendChild(aviso);
    const enviar = boton('Invitar', 'gf-btn', async function () {
      if (!elegidos.size) return;
      enviar.disabled = true;
      aviso.textContent = 'Invitando…';
      try {
        await rpc('fn_invitar_a_lista', { p_id: idLista, p_amigos: Array.from(elegidos) });
        cerrar();
        avisar('Ya les ha llegado la invitación');
        await cargar();
      } catch (e) {
        enviar.disabled = false;
        aviso.textContent = porQue(e);
      }
    });
    enviar.disabled = true;
    cuerpo.appendChild(enviar);
    document.body.appendChild(dlg);
    dlg.showModal();
  }

  function abrirSalir(origen) {
    const solo = !hayGenteDentro();
    if (!window.confirm((solo ? '¿Borrar esta lista?' : '¿Salir de esta lista?') + '\n\n' +
      (solo ? 'No hay nadie más dentro, así que se borra con sus sitios.'
        : 'Los demás la conservan, con los sitios que has puesto.'))) return;
    origen.disabled = true;
    (async function () {
      try {
        await rpc('fn_salir_de_lista', { p_id: idLista });
        window.location.href = '/amigos/';
      } catch (e) {
        origen.disabled = false;
        avisar(porQue(e));
      }
    })();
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
    await cargar();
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
      cambioDeSesion(null);
    }
  } else {
    cambioDeSesion(null);
  }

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
