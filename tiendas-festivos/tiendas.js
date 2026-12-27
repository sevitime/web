// La parte viva de /tiendas-festivos/: la respuesta de hoy para el pueblo
// elegido, el calendario por meses y los centros comerciales del día que se
// toca. Las listas de abajo van escritas en el HTML (tool/generar_tiendas.mjs).
(function () {
  'use strict';
  const C = window.SeviComercio;
  const CLAVE = 'sevitime_pueblo';
  const ENLACE = 'https://sevitime.com/tiendas-festivos/';
  const $ = (id) => document.getElementById(id);
  const select = $('tf-pueblo');

  let mes = null;      // «2026-12», el que se ve
  let elegido = null;  // el día tocado; null: el que toca por defecto

  function leer() {
    try { return localStorage.getItem(CLAVE) || ''; } catch (e) { return ''; }
  }
  function guardar(m) {
    try { if (m) localStorage.setItem(CLAVE, m); else localStorage.removeItem(CLAVE); } catch (e) { /* sin almacenamiento */ }
  }
  function nodo(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto) n.textContent = texto;
    return n;
  }

  const hoy = () => C.hoyEnSevilla(new Date());
  const estado = (f) => (select.value ? C.estado(f, select.value) : C.estadoProvincia(f));
  const especial = (e) => e.tipo !== 'normal';
  const nombrado = (e) => C.nombreDia(e.fecha) + (e.festivo ? ' (' + e.festivo + ')' : '');
  const lugar = () => (select.value ? C.nombreDeLugar(select.value) : 'la provincia de Sevilla');

  // «No es así en Sevilla capital», cuando no hay pueblo elegido.
  function excepcion(e) {
    const otros = e.otros || [];
    if (!otros.length) return '';
    return ' No es así en ' + (otros.length === 1 ? otros[0]
      : otros.length <= 3 ? otros.slice(0, -1).join(', ') + ' y ' + otros[otros.length - 1]
        : otros.length + ' municipios') + ': elige el tuyo para verlo.';
  }

  const TITULO = { normal: 'Abren', abre: 'Sí, pueden abrir', cierra: 'Cierran las grandes' };
  function explicacion(e) {
    const texto = {
      normal: /-12-(24|31)$/.test(e.fecha) ? 'Muchas cierran antes: mira la hora.' : 'Es día laborable.',
      abre: 'También los centros comerciales y las tiendas grandes.',
      cierra: 'Las tiendas pequeñas pueden abrir.',
    }[e.tipo];
    return (e.festivo ? 'Festivo: ' + e.festivo + '. ' : '') + texto + excepcion(e);
  }

  // Lo que se pregunta después: el próximo domingo o festivo y, si cierran,
  // cuándo se puede ir.
  function luego(desde) {
    const e = C.siguiente(desde, select.value, especial);
    if (!e) return null;
    const apertura = e.tipo === 'abre' ? null : C.siguiente(desde, select.value, (x) => x.tipo === 'abre');
    return { e, apertura };
  }

  function pintarRespuesta() {
    const e = estado(hoy());
    const sig = luego(hoy());
    $('tf-hoy').classList.toggle('abre', e.tipo !== 'cierra');
    $('tf-dia').textContent = 'Hoy, ' + nombrado({ fecha: e.fecha });
    $('tf-titulo').textContent = TITULO[e.tipo];
    $('tf-texto').textContent = explicacion(e);
    const p = $('tf-luego');
    p.textContent = '';
    p.hidden = !sig;
    if (!sig) return;
    p.append('El ' + nombrado(sig.e) + ' ');
    p.append(nodo('strong', '', sig.e.tipo === 'abre' ? 'sí pueden abrir' : 'cierran las grandes'));
    p.append(sig.apertura ? '. La próxima apertura, el ' + nombrado(sig.apertura) + '.' : '.');
  }

  // El día que sale abierto: hoy si es domingo o festivo; si no, el próximo.
  function porDefecto() {
    const e = estado(hoy());
    if (especial(e)) return hoy();
    const sig = C.siguiente(hoy(), select.value, especial);
    return sig ? sig.fecha : hoy();
  }

  function moverMes(n) {
    const d = new Date(mes + '-01T12:00:00Z');
    d.setUTCMonth(d.getUTCMonth() + n);
    return d.toISOString().slice(0, 7);
  }

  function pintarMes() {
    const dia = elegido || porDefecto();
    if (!mes) mes = dia.slice(0, 7);
    $('tf-mes').textContent = C.nombreDia(mes + '-01').split(' de ')[1] + ' de ' + mes.slice(0, 4);
    $('tf-antes').disabled = mes <= '2026-01';
    $('tf-despues').disabled = mes >= C.HASTA.slice(0, 7);
    const caja = $('tf-dias');
    // Se conserva el foco de quien va con teclado al repintar.
    const foco = caja.contains(document.activeElement) ? document.activeElement.dataset.fecha : null;
    caja.textContent = '';
    for (let f = mes + '-01'; f.startsWith(mes); f = C.sumarDias(f, 1)) {
      const e = estado(f);
      if (!e) break;
      const b = nodo('button', e.tipo, String(Number(f.slice(8))));
      b.type = 'button';
      b.dataset.fecha = f;
      if (f < hoy()) b.classList.add('pasado');
      if (f === hoy()) { b.classList.add('es-hoy'); b.setAttribute('aria-current', 'date'); }
      b.setAttribute('aria-pressed', String(f === dia));
      b.setAttribute('aria-label', nombrado(e) + ': ' +
        { normal: 'laborable', abre: 'pueden abrir', cierra: 'cierran las grandes' }[e.tipo]);
      if (f.endsWith('-01')) b.style.gridColumnStart = String((C.diaSemana(f) + 6) % 7 + 1);
      caja.appendChild(b);
      if (f === foco) b.focus();
    }
    pintarDia(dia);
  }

  function pintarDia(fecha) {
    const e = estado(fecha);
    const caja = $('tf-elegido');
    caja.textContent = '';
    caja.append(nodo('h3', '', C.nombreDia(fecha)));
    caja.append(nodo('p', '', e.tipo === 'abre'
      ? (e.festivo ? 'Festivo: ' + e.festivo + '. ' : '') +
        'Pueden abrir todas, también los centros comerciales.' + excepcion(e)
      : (e.tipo === 'cierra' ? 'Cierran las grandes. ' : 'Abren. ') + explicacion(e)));
    if (fecha < hoy()) return;

    const centros = window.SeviCentros.centrosDelDia(fecha, select.value);
    const abiertos = centros.filter((c) => c.abre);
    const ocio = centros.filter((c) => c.ocio).map((c) => c.nombre);
    if (ocio.length) {
      caja.append(nodo('p', '', 'Restaurantes y cine sí abren en ' +
        (ocio.length === 1 ? ocio[0] : ocio.slice(0, -1).join(', ') + ' y ' + ocio[ocio.length - 1]) + '.'));
    }
    if (!abiertos.length) return;
    const ul = nodo('ul', 'tf-centros');
    const hora = new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit' });
    abiertos.forEach((c) => {
      const li = nodo('li');
      const a = nodo('a');
      a.href = c.web;
      a.rel = 'noopener';
      a.target = '_blank';
      const n = nodo('span', 'tf-centro', c.nombre);
      n.append(nodo('small', '', C.nombreDeLugar(c.pueblo)));
      const h = nodo('span', 'tf-horas' + (c.horas ? '' : ' web'), c.horas ? c.horas.join(' – ') : 'Ver hora en su web');
      if (c.horas && fecha === hoy()) {
        const ya = window.SeviCentros.ahora(c.horas, hora);
        h.append(nodo('small', ya === 'Abierto ahora' ? 'ahora' : '', ya));
      }
      a.append(n, h);
      li.append(a);
      ul.append(li);
    });
    caja.append(ul);
    caja.append(nodo('p', 'tf-fuente', 'Horario que da cada centro en su web. Cada tienda puede tener el suyo.'));
  }

  function pintar() {
    const ahora = hoy();
    const vivo = $('tf-vivo');
    vivo.classList.remove('tf-cargando');
    vivo.removeAttribute('aria-busy');
    if (ahora > C.HASTA) {
      $('tf-vivo').textContent = 'Aún no tenemos el calendario de este año: consúltalo en el BOJA o en tu ayuntamiento.';
      return;
    }
    pintarRespuesta();
    pintarMes();
    document.querySelectorAll('.tf-lista li, .tf-fiestas li').forEach(function (li) {
      const f = li.dataset.fecha;
      li.classList.toggle('tf-pasado', f < ahora);
      li.classList.toggle('tf-es-hoy', f === ahora);
    });
    document.querySelectorAll('.tf-tabla tr[data-pueblo]').forEach(function (tr) {
      tr.classList.toggle('tf-mio', tr.dataset.pueblo === select.value);
    });
  }

  // Para el grupo de la familia: lo de hoy si es domingo o festivo; si no,
  // lo del próximo, que es por lo que se pregunta.
  function mensaje() {
    const e = estado(porDefecto());
    const cuando = e.fecha === hoy() ? 'Hoy, ' + nombrado(e) + ',' : 'El ' + nombrado(e);
    const que = e.tipo === 'abre' ? 'sí pueden abrir las tiendas y los centros comerciales'
      : 'cierran los centros comerciales y las tiendas grandes';
    return cuando + ' ' + que + ' en ' + lugar() + '.' + excepcion(e).split(':')[0] +
      (excepcion(e) ? '.' : '') + ' Míralo en ' + ENLACE;
  }

  C.MUNICIPIOS.forEach(function (m) {
    const op = nodo('option', '', C.nombreDeLugar(m));
    op.value = m;
    select.appendChild(op);
  });
  const guardado = leer();
  if (C.MUNICIPIOS.indexOf(guardado) >= 0) select.value = guardado;
  $('tf-pueblo-caja').hidden = false;

  select.addEventListener('change', function () {
    guardar(select.value);
    pintar();
  });
  $('tf-antes').addEventListener('click', function () { mes = moverMes(-1); pintarMes(); });
  $('tf-despues').addEventListener('click', function () { mes = moverMes(1); pintarMes(); });
  $('tf-dias').addEventListener('click', function (ev) {
    const b = ev.target.closest('button[data-fecha]');
    if (!b) return;
    elegido = b.dataset.fecha;
    pintarMes();
  });
  $('tf-compartir').addEventListener('click', async function () {
    const aviso = $('tf-aviso');
    aviso.textContent = '';
    if (navigator.share) {
      try { await navigator.share({ text: mensaje() }); return; } catch (e) {
        // Cerrar la hoja no es un fallo: no se copia nada a escondidas.
        if (e && e.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(mensaje());
      aviso.textContent = 'Copiado. Pégalo donde quieras.';
    } catch (e) {
      aviso.textContent = 'Copia este enlace: ' + ENLACE;
    }
  });

  pintar();
  // Lo de Supabase llega después: si trae algo más nuevo, se vuelve a pintar.
  Promise.all([C.cargarRemoto(), window.SeviCentros.cargarRemoto()])
    .then(function (cambios) { if (cambios.some(Boolean)) pintar(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') pintar();
  });
})();
