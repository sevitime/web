// Un plan entre conocidos: `/plan/?p=<uuid>`. Quien recibe el enlace dice si
// va y vota el sitio sin cuenta y sin la app. Gemela de `plan_screen.dart`;
// crear un plan es en `/plan/crear/` y organizarlo (decidir, quitar, invitar y
// cancelar) ya también desde aquí, con sesión.
//
// Las reglas están en el servidor (docs/sql/planes.sql de la app). Aquí solo
// se guarda, en este navegador, el token que deja cambiar la respuesta.
(function () {
  'use strict';

  // Por REST y sin supabase-js mientras no haya sesión, como /encuentro/: son
  // 216 KB menos para alguien que abre esto con el móvil en la calle.
  const RPC = 'https://kdqiwhvtovafugpcrumf.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_sBgKboeZMNaMLZWDekEW6A_1kG8JH8l';

  const VIENE = [['si', 'Voy'], ['quiza', 'Quizá'], ['no', 'No puedo']];
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio',
    'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  const $ = (id) => document.getElementById(id);

  // Todo lo que llega lo ha escrito una persona: siempre `textContent`.
  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  // «Hoy, 21:00», «Sábado 19 de diciembre, 21:00». Igual que `fechaPlan`.
  function fecha(d, ahora) {
    const dia = (x) => Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
    const faltan = (dia(d) - dia(ahora)) / 86400000;
    let texto;
    if (faltan === 0) texto = 'Hoy';
    else if (faltan === 1) texto = 'Mañana';
    else {
      const s = DIAS[d.getDay()];
      texto = s[0].toUpperCase() + s.slice(1) + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()];
    }
    const dos = (n) => String(n).padStart(2, '0');
    return texto + ', ' + dos(d.getHours()) + ':' + dos(d.getMinutes());
  }

  function resumen(gente) {
    const n = gente.filter((g) => g.viene === 'si').length;
    if (n === 0) return 'Todavía no va nadie';
    return n === 1 ? 'Va 1 persona' : 'Van ' + n + ' personas';
  }

  // Para las pruebas de `tool/plan.test.mjs`, que no tienen página.
  if (typeof document === 'undefined') {
    globalThis.SeviPlan = { fecha, resumen };
    return;
  }

  const id = (new URLSearchParams(location.search).get('p') || '').trim().toLowerCase();
  const CLAVE = 'sevi-plan-' + id;
  let plan = null;
  let ocupado = false;
  // Lo que ha tocado quien aún no ha dicho cómo se llama. Se manda al poner el
  // nombre: antes salía un error y había que volver a tocar «Voy».
  let sinNombre = null;
  let usuario = null;
  let ultimoUsuario = null;
  let amigos = null;
  const seleccion = new Set();

  const sb = () => window.SEVI && window.SEVI.sb;

  function token() {
    try { return localStorage.getItem(CLAVE); } catch (_) { return null; }
  }

  function guardarToken(t) {
    try { localStorage.setItem(CLAVE, t); } catch (_) { /* navegación privada */ }
  }

  function borrarToken() {
    try { localStorage.removeItem(CLAVE); } catch (_) { /* nada */ }
  }

  function errorLegible(e) {
    if (e && e.code === 'P0001' && e.message) {
      return e.message[0].toUpperCase() + e.message.slice(1) + '.';
    }
    return null;
  }

  async function rpc(nombre, datos) {
    const cliente = sb();
    if (cliente) {
      const { data, error } = await cliente.rpc(nombre, datos);
      if (error) throw error;
      return data;
    }
    const r = await fetch(RPC + nombre, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY },
      body: JSON.stringify(datos),
    });
    const cuerpo = await r.json().catch(() => null);
    if (!r.ok) {
      const e = new Error(cuerpo && cuerpo.message ? cuerpo.message : 'rpc');
      if (cuerpo && cuerpo.code) e.code = cuerpo.code;
      throw e;
    }
    return cuerpo;
  }

  let tokenAdoptado = false;
  async function leer() {
    // Si contestó sin cuenta y ahora ha entrado, su respuesta pasa a ser suya.
    if (usuario && sb() && token() && !tokenAdoptado) {
      tokenAdoptado = true;
      try {
        const { error } = await sb().rpc('fn_adoptar_respuesta', { p_id: id, p_token: token() });
        if (!error) borrarToken();
      } catch (_) { /* se queda con el token */ }
    }
    const p = await rpc('fn_plan', { p_id: id, p_token: token() });
    if (p && p.me_invitan && usuario && sb()) {
      try { await sb().rpc('fn_plan_visto', { p_id: id }); } catch (_) { /* no es asunto de quien mira */ }
    }
    return p;
  }

  function avisar(texto) {
    const caja = $('aviso-general');
    if (caja) caja.textContent = texto;
  }

  let peticion = 0;
  async function recargar(avisarFallo) {
    const mia = ++peticion;
    try {
      const p = await leer();
      if (mia !== peticion) return;
      if (!p) { plan = null; $('plan').classList.add('oculto'); $('vacio').classList.remove('oculto'); return; }
      plan = p;
      pintar();
    } catch (_) {
      if (mia !== peticion) return;
      if (avisarFallo) {
        $('sin-red').classList.remove('oculto');
      }
    }
  }

  async function accion(nombre, datos, textoOk) {
    if (ocupado) return;
    ocupado = true;
    avisar('Guardando…');
    try {
      await rpc(nombre, datos);
      const nuevo = await leer();
      if (nuevo) { plan = nuevo; pintar(); }
      if (textoOk) avisar(textoOk);
    } catch (e) {
      avisar(errorLegible(e) || 'No se ha podido hacer. Inténtalo de nuevo.');
    } finally {
      ocupado = false;
    }
  }

  async function responder(cambio) {
    if (ocupado) return;
    const yo = plan.gente.find((g) => g.soy_yo);
    const nombre = yo ? yo.nombre : $('nombre').value.trim();
    const antes = yo || sinNombre || {};
    // Votar un sitio sin haber contestado es decir que vas.
    const viene = cambio.viene || antes.viene || 'si';
    const opcion = cambio.opcion || antes.opcion || null;
    if (!nombre) {
      sinNombre = { viene, opcion };
      pintar();
      $('nombre').focus({ preventScroll: true });
      // En medio de la pantalla: abajo lo taparía la barra de navegación.
      $('caja-nombre').scrollIntoView({ block: 'center' });
      return;
    }
    ocupado = true;
    $('aviso').textContent = 'Guardando…';
    try {
      const t = await rpc('fn_responder_plan', {
        p_id: id,
        p_nombre: nombre,
        p_viene: viene,
        p_opcion: opcion,
        p_token: token(),
      });
      if (!usuario) guardarToken(t);
      const nuevo = await leer();
      if (nuevo) { plan = nuevo; pintar(); }
      $('aviso').textContent = 'Guardado. Puedes cambiarlo cuando quieras.';
    } catch (e) {
      $('aviso').textContent = errorLegible(e) || 'No se ha podido guardar. Inténtalo de nuevo.';
    } finally {
      ocupado = false;
    }
  }

  async function cargarAmigos() {
    amigos = null;
    if (!usuario || !sb()) return;
    try {
      const { data, error } = await sb().rpc('fn_mis_amigos');
      if (error) throw error;
      amigos = (data || []).filter((a) => a && a.estado === 'amigos');
    } catch (_) { amigos = null; }
  }

  function urlPlan() {
    return 'https://sevitime.com/plan/?p=' + encodeURIComponent(id);
  }

  function mensajePlan() {
    const cuando = new Date(plan.cuando);
    const fechaTexto = fecha(cuando, new Date(cuando.getFullYear() - 1));
    const sitio = plan.opciones.find((o) => o.orden === plan.elegida);
    const donde = sitio ? 'En ' + sitio.nombre + '. ¿Te vienes?' : 'Vota dónde vamos';
    return plan.titulo + '\n' + fechaTexto + '\n' + donde + '\n' + urlPlan();
  }

  async function compartirPlan() {
    if (!plan) return;
    const texto = mensajePlan();
    if (navigator.share) {
      try {
        await navigator.share({ title: plan.titulo, text: texto });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(texto);
      avisar('Mensaje copiado. Pégalo donde quieras.');
    } catch (_) {
      window.prompt('Copia el mensaje:', texto);
    }
  }

  function cancelarPlan() {
    if (!plan || ocupado) return;
    if (!window.confirm('¿Cancelar el plan? Quien abra el enlace verá que se ha cancelado. '
      + 'SeviTime no les avisa: después podrás decírselo al grupo.')) return;
    accion('fn_cancelar_plan', { p_id: id }, 'Plan cancelado. Avisa al grupo.');
  }

  async function invitar() {
    if (ocupado || !seleccion.size) return;
    ocupado = true;
    avisar('Invitando…');
    try {
      const n = await rpc('fn_invitar_a_plan', { p_id: id, p_amigos: [...seleccion] });
      seleccion.clear();
      const nuevo = await leer();
      if (nuevo) { plan = nuevo; pintar(); }
      avisar(n > 0 ? 'Invitación enviada.' : 'Ya estaban invitados o han contestado.');
    } catch (e) {
      avisar(errorLegible(e) || 'No se ha podido invitar. Inténtalo de nuevo.');
    } finally {
      ocupado = false;
    }
  }

  function comoLlegar(o) {
    const a = el('a', 'cta-sec', 'Cómo llegar');
    a.href = 'https://www.google.com/maps/dir/?api=1&destination=' + o.lat + ',' + o.lon;
    a.target = '_blank';
    a.rel = 'noopener';
    return a;
  }

  function pintarInvitadosYAmigos(abierto) {
    const invitados = plan.invitados || [];
    const cajaInv = $('invitados-caja');
    const listaInv = $('invitados');
    listaInv.textContent = '';
    if (invitados.length && plan.es_mio) {
      cajaInv.classList.remove('oculto');
      invitados.forEach((i) => {
        const li = el('li');
        const fila = el('div', 'gente-fila');
        fila.appendChild(el('span', null, i.nombre));
        if (abierto && i.recordable) {
          const b = el('button', 'recordar', 'Recordar');
          b.type = 'button';
          b.setAttribute('aria-label', 'Recordar a ' + i.nombre);
          b.addEventListener('click', () => accion('fn_recordar_plan',
            { p_id: id, p_amigo: i.amigo_id }, 'Aviso enviado.'));
          fila.appendChild(b);
        }
        li.appendChild(fila);
        li.appendChild(el('small', null, i.recordable ? 'Le ha llegado la invitación' : 'Le ha llegado hace poco'));
        listaInv.appendChild(li);
      });
    } else {
      cajaInv.classList.add('oculto');
    }

    const caja = $('invitar');
    const lista = $('amigos-lista');
    const boton = $('btn-invitar');
    const ocupan = new Set([
      ...(plan.gente || []).map((g) => g.amigo_id),
      ...invitados.map((i) => i.amigo_id),
    ].filter(Boolean));
    const disponibles = (amigos || []).filter((a) => !ocupan.has(a.id));
    if (!(plan.es_mio && abierto && disponibles.length)) {
      caja.classList.add('oculto');
      lista.textContent = '';
      boton.hidden = true;
      return;
    }
    caja.classList.remove('oculto');
    lista.textContent = '';
    disponibles.forEach((a) => {
      const etiqueta = el('label', 'amigo-opcion');
      const casilla = el('input');
      casilla.type = 'checkbox';
      casilla.value = String(a.id);
      casilla.checked = seleccion.has(a.id);
      casilla.addEventListener('change', () => {
        if (casilla.checked) seleccion.add(a.id); else seleccion.delete(a.id);
        boton.hidden = seleccion.size === 0;
      });
      etiqueta.append(casilla, document.createTextNode(a.nombre));
      lista.appendChild(etiqueta);
    });
    boton.hidden = seleccion.size === 0;
    boton.onclick = invitar;
  }

  function pintar() {
    const cuando = new Date(plan.cuando);
    const abierto = !plan.cancelado && Date.now() < cuando.getTime() + 6 * 3600000;
    const yo = plan.gente.find((g) => g.soy_yo);
    const mia = yo || sinNombre || {};
    const elegida = plan.opciones.find((o) => o.orden === plan.elegida);

    document.title = plan.titulo + ' — SeviTime';
    $('titulo').textContent = plan.titulo;
    $('cuando').textContent = fecha(cuando, new Date());
    $('quien').textContent = plan.es_mio ? 'Lo organizas tú' : (plan.de ? plan.de + ' te invita' : '');
    $('quien').classList.toggle('oculto', !$('quien').textContent);
    $('nota').textContent = plan.nota ? '«' + plan.nota + '»' : '';
    $('nota').classList.toggle('oculto', !plan.nota);
    $('cancelado').classList.toggle('oculto', !plan.cancelado);

    // Al repintar se pierde el botón enfocado: se vuelve a él después.
    const foco = document.activeElement && document.activeElement.dataset.foco;

    const donde = $('donde');
    donde.textContent = '';
    $('donde-titulo').textContent = elegida ? 'Dónde' : 'Vota dónde vamos';
    if (elegida) {
      donde.appendChild(el('p', 'cuando', elegida.nombre));
      const acciones = el('div', 'acciones');
      acciones.appendChild(comoLlegar(elegida));
      if (plan.es_mio && abierto && plan.opciones.length > 1) {
        const volver = el('button', 'cta-sec', 'Volver a votar');
        volver.type = 'button';
        volver.addEventListener('click', () => accion('fn_decidir_plan',
          { p_id: id, p_opcion: null }, 'Se vuelve a votar.'));
        acciones.appendChild(volver);
      }
      donde.appendChild(acciones);
    } else {
      plan.opciones.forEach((o) => {
        const fila = el('div', 'opcion-fila');
        const b = el('button', 'opcion');
        b.type = 'button';
        b.dataset.foco = 'o' + o.orden;
        b.disabled = !abierto;
        b.setAttribute('aria-pressed', String(mia.opcion === o.orden));
        b.append(el('span', null, o.nombre),
          el('span', 'votos', o.votos === 1 ? '1 voto' : o.votos + ' votos'));
        b.addEventListener('click', () => responder({ opcion: o.orden }));
        fila.appendChild(b);
        if (plan.es_mio && abierto) {
          const decidir = el('button', 'decidir', 'Vamos aquí');
          decidir.type = 'button';
          decidir.setAttribute('aria-label', 'Vamos a ' + o.nombre);
          decidir.addEventListener('click', () => accion('fn_decidir_plan',
            { p_id: id, p_opcion: o.orden }, 'Sitio decidido. Avisa al grupo.'));
          fila.appendChild(decidir);
        }
        donde.appendChild(fila);
      });
    }

    $('responder').classList.toggle('oculto', !abierto);
    $('caja-nombre').classList.toggle('oculto', !!yo || !sinNombre);
    const vienes = $('vienes');
    vienes.textContent = '';
    VIENE.forEach(([clave, texto]) => {
      const b = el('button', 'viene', texto);
      b.type = 'button';
      b.dataset.foco = clave;
      b.disabled = !abierto;
      b.setAttribute('aria-pressed', String(mia.viene === clave));
      b.addEventListener('click', () => responder({ viene: clave }));
      vienes.appendChild(b);
    });
    if (foco) {
      const antes = document.querySelector('[data-foco="' + foco + '"]');
      if (antes) antes.focus();
    }

    $('cuantos').textContent = resumen(plan.gente);
    const gente = $('gente');
    gente.textContent = '';
    plan.gente.forEach((g) => {
      const li = el('li');
      const fila = el('div', 'gente-fila');
      fila.appendChild(el('span', null, g.nombre + (g.soy_yo ? ' (tú)' : '')));
      if (plan.es_mio && abierto && !g.organiza) {
        const quitar = el('button', 'quitar', '✕');
        quitar.type = 'button';
        quitar.setAttribute('aria-label', 'Quitar a ' + g.nombre);
        quitar.addEventListener('click', () => {
          if (!window.confirm('¿Quitar a ' + g.nombre + ' del plan?')) return;
          accion('fn_quitar_de_plan', { p_id: id, p_respuesta: g.id }, 'Quitado del plan.');
        });
        fila.appendChild(quitar);
      }
      li.appendChild(fila);
      const voto = !elegida && g.viene !== 'no' &&
        plan.opciones.find((o) => o.orden === g.opcion);
      const detalle = [
        g.organiza ? 'Organiza' : null,
        VIENE.find((v) => v[0] === g.viene)[1],
        voto ? voto.nombre : null,
      ].filter(Boolean).join(' · ');
      li.appendChild(el('small', null, detalle));
      gente.appendChild(li);
    });

    pintarInvitadosYAmigos(abierto);
    $('cancelar-plan').hidden = !(plan.es_mio && abierto);
    $('vacio').classList.add('oculto');
    $('sin-red').classList.add('oculto');
    $('plan').classList.remove('oculto');
  }

  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    $('vacio').classList.remove('oculto');
    return;
  }

  $('caja-nombre').addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!$('nombre').value.trim()) { $('nombre').focus(); return; }
    responder({});
  });
  $('compartir').addEventListener('click', compartirPlan);
  $('cancelar-plan').addEventListener('click', cancelarPlan);

  // Mensaje que viene de crear un plan o de invitar desde él.
  const params = new URLSearchParams(location.search);
  if (params.get('nuevo') === '1') {
    params.delete('nuevo');
    const resto = params.toString();
    history.replaceState(null, '', location.pathname + (resto ? '?' + resto : ''));
    avisar('Plan creado. Ya puedes mandar el enlace al grupo.');
  }
  try {
    const guardado = sessionStorage.getItem('sevi-plan-aviso');
    if (guardado) { sessionStorage.removeItem('sevi-plan-aviso'); avisar(guardado); }
  } catch (_) { /* sin almacenamiento */ }

  async function actualizarSesion(user) {
    const uid = user ? user.id : null;
    if (uid === ultimoUsuario) return;
    ultimoUsuario = uid;
    usuario = user || null;
    if (usuario) await cargarAmigos(); else amigos = null;
    await recargar(false);
  }

  if (window.SEVI) {
    window.SEVI.onAuth.push(actualizarSesion);
    if (window.SEVI.sb) {
      window.SEVI.sb.auth.getSession()
        .then((r) => actualizarSesion(r && r.data && r.data.session ? r.data.session.user : null))
        .catch(() => {});
    }
  }

  recargar(true);

  // Quien deja la página abierta ve lo nuevo al volver a ella.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !plan || ocupado) return;
    recargar(false);
  });
})();
