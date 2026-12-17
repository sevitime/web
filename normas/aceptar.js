// Las normas y la edad, antes de publicar (17-dic-2026).
//
// Gemela de `asegurarNormas` (lib/widgets/normas_sheet.dart en la app): la
// primera vez que se va a reseñar, comentar o decir «Voy» en público, una sola
// casilla, «Tengo 14 años o más y acepto las normas de SeviTime». Se guarda en
// el perfil (`fn_aceptar_normas`), así que lo aceptado en la app vale aquí y al
// revés. Hasta esta fecha la web dejaba publicar sin pasar por aquí.
(function () {
  'use strict';

  function el(tag, clase, texto) {
    const n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  function cliente() {
    return window.SEVI && window.SEVI.sb ? window.SEVI.sb : null;
  }

  async function idUsuario() {
    const sb = cliente();
    if (!sb) return null;
    try {
      const r = await sb.auth.getSession();
      return r && r.data && r.data.session ? r.data.session.user.id : null;
    } catch (_) { return null; }
  }

  // Por cuenta, como en la app: en un ordenador compartido no vale lo que
  // aceptó otro. Solo se recuerda el «sí», que no se vuelve atrás.
  function claveLocal(id) { return 'sevi-normas-' + id; }

  function recordada(id) {
    try { return localStorage.getItem(claveLocal(id)) === '1'; } catch (_) { return false; }
  }

  function recordar(id) {
    try { localStorage.setItem(claveLocal(id), '1'); } catch (_) { /* sin almacenamiento */ }
  }

  // El texto de los RAISE de la base ya está escrito para leerse.
  function mensaje(error) {
    const m = error && error.message ? String(error.message) : '';
    if (/elige antes tu nombre/i.test(m)) {
      return 'Elige antes tu nombre en SeviTime, en Tu perfil.';
    }
    return 'No se ha podido guardar. Inténtalo de nuevo.';
  }

  function norma(titulo, detalle) {
    const p = el('p', 'normas-punto');
    p.appendChild(el('strong', null, titulo));
    p.appendChild(document.createTextNode(' ' + detalle));
    return p;
  }

  function mostrar(id) {
    return new Promise(function (resolver) {
      const dlg = el('dialog', 'aceptacion-fotos aceptacion-normas');
      const titulo = el('h2', null, 'Antes de empezar');
      titulo.id = 'aceptacion-normas-titulo';
      dlg.setAttribute('aria-labelledby', 'aceptacion-normas-titulo');
      dlg.appendChild(titulo);

      dlg.appendChild(norma('Trata bien a la gente.', 'Sin insultos, acoso ni odio.'));
      dlg.appendChild(norma('Sube fotos tuyas.',
        'Sin desnudos ni violencia, y con permiso de quien salga.'));
      dlg.appendChild(norma('Si algo está mal, denúncialo.',
        'Lo revisamos. A quien se salta las normas se le borra lo que sube o la cuenta.'));

      // La casilla es un consentimiento: el texto es el mismo que en la app.
      const etiqueta = el('label', 'aceptacion-normas-casilla');
      const casilla = el('input');
      casilla.type = 'checkbox';
      etiqueta.appendChild(casilla);
      etiqueta.appendChild(document.createTextNode(
        ' Tengo 14 años o más y acepto las normas de SeviTime.'));
      dlg.appendChild(etiqueta);

      const enlace = el('a', null, 'Leer las normas enteras');
      enlace.href = '/normas/';
      enlace.target = '_blank';
      enlace.rel = 'noopener';
      dlg.appendChild(enlace);

      const fallo = el('p', 'aceptacion-normas-fallo');
      fallo.setAttribute('role', 'alert');
      fallo.hidden = true;
      dlg.appendChild(fallo);

      const acciones = el('div', 'aceptacion-fotos-acciones');
      const cancelar = el('button', 'secundario', 'Cancelar');
      cancelar.type = 'button';
      const aceptar = el('button', 'primario', 'Empezar');
      aceptar.type = 'button';
      aceptar.disabled = true;
      acciones.append(cancelar, aceptar);
      dlg.appendChild(acciones);

      casilla.addEventListener('change', function () {
        aceptar.disabled = !casilla.checked;
      });

      let cerrado = false;
      function cerrar(valor) {
        if (cerrado) return;
        cerrado = true;
        if (dlg.open) dlg.close();
        dlg.remove();
        resolver(valor);
      }

      cancelar.addEventListener('click', function () { cerrar(false); });
      aceptar.addEventListener('click', async function () {
        aceptar.disabled = true;
        casilla.disabled = true;
        fallo.hidden = true;
        try {
          const { error } = await cliente().rpc('fn_aceptar_normas');
          if (error) throw error;
          recordar(id);
          cerrar(true);
        } catch (e) {
          fallo.textContent = mensaje(e);
          fallo.hidden = false;
          casilla.disabled = false;
          aceptar.disabled = !casilla.checked;
        }
      });
      dlg.addEventListener('cancel', function (ev) {
        ev.preventDefault();
        cerrar(false);
      });

      document.body.appendChild(dlg);
      dlg.showModal();
    });
  }

  /** Si se puede seguir: ya aceptadas, o aceptadas ahora. */
  async function asegurar() {
    const sb = cliente();
    const id = await idUsuario();
    if (!sb || !id) return false;
    if (recordada(id)) return true;
    try {
      const { data, error } = await sb.rpc('fn_normas_aceptadas');
      if (error) throw error;
      if (data === true) {
        recordar(id);
        return true;
      }
    } catch (_) {
      // Sin saberlo, se pregunta: aceptar dos veces no hace daño
      // (`fn_aceptar_normas` solo guarda la primera fecha).
    }
    return mostrar(id);
  }

  window.SeviNormas = { asegurar };
}());
