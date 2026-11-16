/*
 * Utilidades compartidas del panel (AJAX con JSON).
 * Todos los módulos (categorías, comentarios, usuarios...) usan estas funciones.
 *
 * Contrato de las respuestas del servidor:
 *   éxito  -> { ok: true,  mensaje: "...", id: 7, html: "<tr>...</tr>" }
 *   error  -> { ok: false, mensaje: "...", errors: { campo: ["..."] } }
 */
(function () {
  'use strict';

  // Token CSRF: se toma del formulario de la página o de la cookie.
  function csrf() {
    var input = document.querySelector('[name=csrfmiddlewaretoken]');
    if (input) { return input.value; }
    var m = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }

  // Aviso emergente (toast). El texto se inserta con textContent: nunca como HTML.
  function toast(mensaje, tipo) {
    tipo = tipo || 'success';
    var contenedor = document.getElementById('contenedor-toasts');
    if (!contenedor || !window.bootstrap) { window.alert(mensaje); return; }
    var el = document.createElement('div');
    el.className = 'toast align-items-center text-bg-' + tipo + ' border-0';
    el.setAttribute('role', tipo === 'danger' ? 'alert' : 'status');
    el.innerHTML = '<div class="d-flex"><div class="toast-body"></div>' +
      '<button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>';
    el.querySelector('.toast-body').textContent = mensaje;
    contenedor.appendChild(el);
    var t = new window.bootstrap.Toast(el, { delay: tipo === 'danger' ? 6000 : 3500 });
    el.addEventListener('hidden.bs.toast', function () { el.remove(); });
    t.show();
  }

    // Envía una petición y SIEMPRE devuelve un objeto { ok, estado, mensaje, ... },
  // aunque falle la red o el servidor responda HTML (por ejemplo un error 500).
  async function enviar(url, datos, metodo) {
    try {
      var resp = await fetch(url, {
        method: metodo || 'POST',
        body: datos,
        credentials: 'same-origin',
        headers: {
          'X-CSRFToken': csrf(),
          'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json'
        }
      });
      var tipo = resp.headers.get('Content-Type') || '';
      var cuerpo;
      if (tipo.indexOf('application/json') !== -1) {
        cuerpo = await resp.json();
      } else {
        cuerpo = {
          ok: false,
          mensaje: resp.status >= 500
            ? 'Ocurrió un error en el servidor. Intenta de nuevo.'
            : 'Respuesta inesperada del servidor.'
        };
      }
      if (resp.status === 401) {
        toast(cuerpo.mensaje || 'Tu sesión expiró.', 'warning');
        setTimeout(function () {
          window.location.href = (window.PANEL_LOGIN_URL || '/login/') +
            '?next=' + encodeURIComponent(window.location.pathname);
        }, 1500);
      }
      return Object.assign({ ok: resp.ok, estado: resp.status }, cuerpo);
    } catch (e) {
      return { ok: false, estado: 0, mensaje: 'No se pudo conectar con el servidor. Revisa tu conexión.' };
    }
  }

  // Modal de confirmación. Devuelve una promesa: true si el usuario acepta.
  function confirmar(opciones) {
    opciones = opciones || {};
    var el = document.getElementById('modalConfirmar');
    if (!el || !window.bootstrap) {
      return Promise.resolve(window.confirm(opciones.mensaje || '¿Continuar?'));
    }
    var modal = window.bootstrap.Modal.getOrCreateInstance(el);
    var boton = el.querySelector('#botonConfirmar');
    el.querySelector('#tituloConfirmar').textContent = opciones.titulo || 'Confirmar';
    el.querySelector('#mensajeConfirmar').textContent = opciones.mensaje || '';
    boton.textContent = opciones.boton || 'Eliminar';
    boton.className = 'btn btn-' + (opciones.tipo || 'danger');
    return new Promise(function (resolver) {
      var acepto = false;
      function alAceptar() { acepto = true; modal.hide(); }
      function alCerrar() {
        boton.removeEventListener('click', alAceptar);
        el.removeEventListener('hidden.bs.modal', alCerrar);
        resolver(acepto);
      }
      boton.addEventListener('click', alAceptar);
      el.addEventListener('hidden.bs.modal', alCerrar);
      modal.show();
    });
  }

  // Botón "ocupado": evita clics repetidos mientras se envía.
  function ocupado(boton, activo) {
    if (!boton) { return; }
    if (activo) {
      boton.dataset.htmlOriginal = boton.innerHTML;
      boton.disabled = true;
      boton.innerHTML = '<span class="spinner-border spinner-border-sm" aria-hidden="true"></span>' +
        '<span class="visually-hidden">Enviando…</span>';
    } else {
      boton.disabled = false;
      if (boton.dataset.htmlOriginal) { boton.innerHTML = boton.dataset.htmlOriginal; }
    }
  }

  // Errores de validación junto a cada campo.
  function limpiarErrores(form) {
    form.querySelectorAll('.is-invalid').forEach(function (el) { el.classList.remove('is-invalid'); });
    form.querySelectorAll('.invalid-feedback[data-js]').forEach(function (el) { el.remove(); });
  }
  function mostrarErrores(form, errores) {
    Object.keys(errores || {}).forEach(function (campo) {
      var input = form.querySelector('[name="' + campo + '"]');
      if (!input) { return; }
      input.classList.add('is-invalid');
      var div = document.createElement('div');
      div.className = 'invalid-feedback';
      div.setAttribute('data-js', '1');
      div.textContent = [].concat(errores[campo]).join(' ');
      input.insertAdjacentElement('afterend', div);
    });
  }

  // Convierte el HTML de una fila (que manda el servidor) en un elemento <tr>.
  function filaDesdeHtml(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstElementChild;
  }

  // Muestra u oculta la fila "No hay registros" según haya filas o no.
  function actualizarVacio(tbody, columnas, texto) {
    var filas = tbody.querySelectorAll('tr[data-id]');
    var vacio = tbody.querySelector('tr[data-vacio]');
    if (filas.length === 0 && !vacio) {
      var tr = document.createElement('tr');
      tr.setAttribute('data-vacio', '1');
      var td = document.createElement('td');
      td.colSpan = columnas;
      td.className = 'cn-empty';
      td.textContent = texto;
      tr.appendChild(td);
      tbody.appendChild(tr);
    } else if (filas.length > 0 && vacio) {
      vacio.remove();
    }
  }

  // Resalta un momento la fila que cambió.
  function resaltar(fila) {
    fila.classList.add('table-success');
    setTimeout(function () { fila.classList.remove('table-success'); }, 1600);
  }

  window.Panel = {
    csrf: csrf, toast: toast, enviar: enviar, confirmar: confirmar, ocupado: ocupado,
    limpiarErrores: limpiarErrores, mostrarErrores: mostrarErrores,
    filaDesdeHtml: filaDesdeHtml, actualizarVacio: actualizarVacio, resaltar: resaltar
  };
})();