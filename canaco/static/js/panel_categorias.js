/* Categorías del panel: crear, editar y eliminar sin recargar la página. */
(function () {
  'use strict';
  var P = window.Panel;
  var tabla = document.getElementById('tabla-categorias');
  if (!P || !tabla) { return; }
  window.PanelCategorias = true;  // avisa a la plantilla de que este archivo sí cargó

  var tbody = tabla.querySelector('tbody');
  var COLUMNAS = 6;
  var TEXTO_VACIO = 'No hay categorías aún.';

  // ---------- Crear ----------
  var formCrear = document.getElementById('form-crear-categoria');
  formCrear.addEventListener('submit', async function (e) {
    e.preventDefault();
    P.limpiarErrores(formCrear);
    var boton = formCrear.querySelector('[type=submit]');
    P.ocupado(boton, true);
    var r = await P.enviar(formCrear.action, new FormData(formCrear));
    P.ocupado(boton, false);
    if (r.ok) {
      var fila = P.filaDesdeHtml(r.html);
      tbody.prepend(fila);
      P.actualizarVacio(tbody, COLUMNAS, TEXTO_VACIO);
      formCrear.reset();
      formCrear.querySelector('[name=nombre]').focus();
      P.resaltar(fila);
      P.toast(r.mensaje);
    } else if (r.errors) {
      P.mostrarErrores(formCrear, r.errors);
    } else {
      P.toast(r.mensaje, 'danger');
    }
  });

  // ---------- Editar (en un modal) ----------
  var modalEl = document.getElementById('modalEditarCategoria');
  var modalEditar = window.bootstrap.Modal.getOrCreateInstance(modalEl);
  var formEditar = document.getElementById('form-editar-categoria');
  var campoNombre = formEditar.querySelector('[name=nombre]');
  var filaEditando = null;

  tbody.addEventListener('click', function (e) {
    var enlace = e.target.closest('a[data-accion="editar"]');
    if (!enlace) { return; }
    e.preventDefault();
    filaEditando = enlace.closest('tr');
    formEditar.dataset.url = enlace.href;
    P.limpiarErrores(formEditar);
    campoNombre.value = filaEditando.dataset.nombre;
    modalEditar.show();
  });
  modalEl.addEventListener('shown.bs.modal', function () {
    campoNombre.focus();
    campoNombre.select();
  });

  formEditar.addEventListener('submit', async function (e) {
    e.preventDefault();
    P.limpiarErrores(formEditar);
    var boton = formEditar.querySelector('[type=submit]');
    P.ocupado(boton, true);
    var r = await P.enviar(formEditar.dataset.url, new FormData(formEditar));
    P.ocupado(boton, false);
    if (r.ok) {
      var nueva = P.filaDesdeHtml(r.html);
      filaEditando.replaceWith(nueva);
      modalEditar.hide();
      P.resaltar(nueva);
      P.toast(r.mensaje);
    } else if (r.estado === 404) {
      filaEditando.remove();
      P.actualizarVacio(tbody, COLUMNAS, TEXTO_VACIO);
      modalEditar.hide();
      P.toast('Esa categoría ya no existe.', 'warning');
    } else if (r.errors) {
      P.mostrarErrores(formEditar, r.errors);
    } else {
      P.toast(r.mensaje, 'danger');
    }
  });

  // ---------- Eliminar (con confirmación) ----------
  tbody.addEventListener('submit', async function (e) {
    var form = e.target.closest('form[data-accion="eliminar"]');
    if (!form) { return; }
    e.preventDefault();
    var fila = form.closest('tr');
    var total = parseInt(fila.dataset.noticias, 10) || 0;
    var mensaje = '¿Eliminar la categoría «' + fila.dataset.nombre + '»?';
    if (total > 0) {
      mensaje += total === 1
        ? ' Tiene 1 noticia, que quedará sin categoría.'
        : ' Tiene ' + total + ' noticias, que quedarán sin categoría.';
    }
    var acepto = await P.confirmar({ titulo: 'Eliminar categoría', mensaje: mensaje });
    if (!acepto) { return; }

    var boton = form.querySelector('button');
    P.ocupado(boton, true);
    var r = await P.enviar(form.action, new FormData(form));
    if (r.ok || r.estado === 404) {
      fila.remove();
      P.actualizarVacio(tbody, COLUMNAS, TEXTO_VACIO);
      P.toast(r.ok ? r.mensaje : 'La categoría ya no existía.', r.ok ? 'success' : 'warning');
    } else {
      P.ocupado(boton, false);
      P.toast(r.mensaje, 'danger');
    }
  });
})();