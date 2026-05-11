const paginaInterna = document.body.dataset.page || "";
const API_BASE =
  window.location.port === "3000"
    ? ""
    : `${window.location.protocol}//${window.location.hostname || "localhost"}:3000`;
const claveProyectoSeguimiento = "zonapark-proyecto-seguimiento";
const claveProyectoGaleria = "zonapark-proyecto-galeria";

async function apiJson(url, options = {}) {
  const response = await fetch(`${API_BASE}${url}`, {
    cache: "no-store",
    ...options,
  });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "No se pudo completar la solicitud.");
  }

  return data;
}

function estadoHtml(estado) {
  const valor = String(estado || "").toLowerCase();
  if (valor.includes("complet")) {
    return '<span class="estado verde">Completado</span>';
  }
  if (valor.includes("progreso") || valor.includes("proceso")) {
    return '<span class="estado rosa">En progreso</span>';
  }
  return '<span class="estado neutro">Pendiente</span>';
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function setEmptyState(container, emptyPanel, hasData) {
  if (!container || !emptyPanel) return;
  container.hidden = !hasData;
  emptyPanel.hidden = hasData;
}

function formatDateTime(value) {
  if (!value) return "Sin fecha";

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return String(value);
  }

  return new Intl.DateTimeFormat("es-DO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsed);
}

function getNotificationTypeClass(row) {
  if (row.es_solicitud && row.solicitud_tipo === "plan") {
    return "solicitud-plan";
  }
  if (row.es_solicitud && row.solicitud_tipo === "compra") {
    return "solicitud-compra";
  }
  return "resuelta";
}

function getNotificationTypeLabel(row) {
  if (row.es_solicitud && row.solicitud_tipo === "plan") {
    return row.procesada ? "Plan resuelto" : "Solicitud de plan";
  }
  if (row.es_solicitud && row.solicitud_tipo === "compra") {
    return row.procesada ? "Compra resuelta" : "Solicitud de compra";
  }
  return "Respuesta";
}

async function cargarIndicadorNotificaciones() {
  const link = document.querySelector('.menu-sistema a[href="notificaciones-admin.html"]');
  if (!link) return;

  const existingBadge = link.querySelector(".insignia-menu");
  if (existingBadge) {
    existingBadge.remove();
  }

  try {
    const data = await apiJson("/api/admin/notificaciones/resumen");
    const pending = Number(data.pendientes || 0);
    if (!pending) return;

    const badge = document.createElement("span");
    badge.className = "insignia-menu";
    badge.textContent = pending > 99 ? "99+" : String(pending);
    link.appendChild(badge);
  } catch (error) {
    console.error(error);
  }
}

async function cargarResumenInterno() {
  const cards = {
    proyectos: document.getElementById("resumenProyectos"),
    clientes: document.getElementById("resumenClientes"),
    servicios: document.getElementById("resumenServicios"),
    notificaciones: document.getElementById("resumenNotificaciones"),
    seguimientos: document.getElementById("resumenSeguimientos"),
    imagenes: document.getElementById("resumenImagenes"),
    empleados: document.getElementById("resumenEmpleados"),
  };
  const activityList = document.getElementById("actividadGeneralLista");
  const activityEmpty = document.getElementById("actividadGeneralVacia");
  const projectsList = document.getElementById("proyectosRecientesLista");
  const projectsEmpty = document.getElementById("proyectosRecientesVacio");

  const data = await apiJson("/api/admin/resumen");
  if (cards.proyectos) cards.proyectos.textContent = data.proyectosActivos ?? 0;
  if (cards.clientes) cards.clientes.textContent = data.clientesRegistrados ?? 0;
  if (cards.servicios) cards.servicios.textContent = data.serviciosAbiertos ?? 0;
  if (cards.notificaciones) cards.notificaciones.textContent = data.notificaciones ?? 0;
  if (cards.seguimientos) cards.seguimientos.textContent = data.seguimientos ?? 0;
  if (cards.imagenes) cards.imagenes.textContent = data.imagenes ?? 0;
  if (cards.empleados) cards.empleados.textContent = data.empleadosActivos ?? 0;

  if (activityList && activityEmpty) {
    const items = Array.isArray(data.actividadReciente) ? data.actividadReciente : [];
    setEmptyState(activityList, activityEmpty, items.length > 0);
    activityList.innerHTML = items
      .map(
        (item) => `
          <article class="item-simple">
            <strong>${escapeHtml(item.title)}</strong>
            <p>${escapeHtml(item.detail || "Sin detalle adicional.")}</p>
            <small>${escapeHtml(formatDateTime(item.date))}</small>
          </article>
        `
      )
      .join("");
  }

  if (projectsList && projectsEmpty) {
    const items = Array.isArray(data.proyectosRecientes) ? data.proyectosRecientes : [];
    setEmptyState(projectsList, projectsEmpty, items.length > 0);
    projectsList.innerHTML = items
      .map(
        (item) => `
          <article class="item-simple">
            <strong>${escapeHtml(item.codigo_proyecto)} · ${escapeHtml(item.nombre_proyecto)}</strong>
            <p>${escapeHtml(item.cliente_nombre || "Cliente sin nombre")}</p>
            <small>${escapeHtml(formatDateTime(item.fecha))}</small>
          </article>
        `
      )
      .join("");
  }
}

async function cargarClientes() {
  const table = document.getElementById("tablaClientesContenido");
  const empty = document.getElementById("vacioClientes");
  if (!table || !empty) return;

  const rows = await apiJson("/api/admin/clientes");
  setEmptyState(table, empty, rows.length > 0);

  table.innerHTML = rows
    .map(
      (row) => `
        <div class="fila fila-clientes">
          <div>${escapeHtml(row.nombre_completo || row.nombre_empresa || "Sin nombre")}</div>
          <div>${escapeHtml(row.correo || "")}</div>
          <div>${escapeHtml(row.telefono || "Sin telefono")}</div>
          <div>${row.activo ? '<span class="estado verde">Activo</span>' : '<span class="estado neutro">Inactivo</span>'}</div>
          <div class="acciones-lista">
            <button
              type="button"
              class="boton-secundario boton-accion"
              data-toggle-client="${row.id_cliente}"
              data-next-state="${row.activo ? "false" : "true"}"
            >
              ${row.activo ? "Inhabilitar" : "Habilitar"}
            </button>
            <button
              type="button"
              class="boton-principal boton-accion"
              data-delete-client="${row.id_cliente}"
            >
              Eliminar
            </button>
          </div>
        </div>
      `
    )
    .join("");

  table.querySelectorAll("[data-toggle-client]").forEach((button) => {
    button.addEventListener("click", async () => {
      const nextState = button.dataset.nextState === "true";
      const label = nextState ? "habilitar" : "inhabilitar";
      if (!window.confirm(`Quieres ${label} este cliente?`)) {
        return;
      }

      try {
        await apiJson(`/api/admin/clientes/${button.dataset.toggleClient}/estado`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activo: nextState }),
        });
        await Promise.all([
          cargarClientes(),
          cargarResumenInterno(),
          cargarProyectosAdmin(),
          cargarServiciosAdmin(),
          cargarOpcionesProyecto(),
        ]);
      } catch (error) {
        window.alert(error.message);
      }
    });
  });

  table.querySelectorAll("[data-delete-client]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (
        !window.confirm(
          "Esto eliminara el cliente, sus proyectos, servicios, seguimiento, imagenes y notificaciones. Quieres continuar?"
        )
      ) {
        return;
      }

      try {
        await apiJson(`/api/admin/clientes/${button.dataset.deleteClient}/permanente`, {
          method: "DELETE",
        });
        await Promise.all([
          cargarClientes(),
          cargarProyectosAdmin(),
          cargarServiciosAdmin(),
          cargarResumenInterno(),
          cargarOpcionesProyecto(),
          cargarNotificacionesAdmin(),
          cargarIndicadorNotificaciones(),
        ]);
      } catch (error) {
        window.alert(error.message);
      }
    });
  });
}

async function cargarCatalogosProyecto() {
  const serviceSelect = document.getElementById("servicioProyecto");
  const planSelect = document.getElementById("planProyecto");
  const teamSelect = document.getElementById("equipoProyecto");
  if (!serviceSelect || !planSelect) return;

  const [services, plans, teams] = await Promise.all([
    apiJson("/api/catalogo/servicios"),
    apiJson("/api/catalogo/planes"),
    teamSelect ? apiJson("/api/admin/equipos") : Promise.resolve([]),
  ]);

  serviceSelect.innerHTML = services.length
    ? services
        .map(
          (item) =>
            `<option value="${item.id_servicio}">${escapeHtml(item.nombre_servicio)}</option>`
        )
        .join("")
    : '<option value="">No hay servicios registrados</option>';

  planSelect.innerHTML = `
    <option value="">Sin plan adicional</option>
    ${plans
      .map(
        (item) =>
          `<option value="${item.id_plan}">${escapeHtml(item.nombre_plan)}</option>`
      )
      .join("")}
  `;

  if (teamSelect) {
    teamSelect.innerHTML = teams.length
      ? teams
          .map((item) => `<option value="${item.key}">${escapeHtml(item.name)}</option>`)
          .join("")
      : '<option value="">No hay equipos registrados</option>';
  }
}

async function cargarProyectosAdmin() {
  const table = document.getElementById("tablaProyectosContenido");
  const empty = document.getElementById("vacioProyectos");
  if (!table || !empty) return;

  const rows = await apiJson("/api/admin/proyectos");
  setEmptyState(table, empty, rows.length > 0);

  table.innerHTML = rows
    .map(
      (row) => `
        <div class="fila">
          <div>
            <strong>${escapeHtml(row.codigo_proyecto)}</strong>
            <span>${escapeHtml(`${Number(row.porcentaje_avance || 0)}% completado`)}</span>
          </div>
          <div>${escapeHtml(row.cliente_nombre)}</div>
          <div>
            <strong>${escapeHtml(row.servicios || "Sin servicio")}</strong>
            <span>${escapeHtml(row.equipo || "Sin asignar")}</span>
          </div>
          <div>${estadoHtml(row.estado)}</div>
        </div>
      `
    )
    .join("");
}

async function conectarFormularioProyecto() {
  const form = document.getElementById("formularioProyectoAdmin");
  const status = document.getElementById("estadoProyectoAdmin");
  if (!form || !status) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Guardando proyecto...";

    try {
      const formData = new FormData(form);
      const payload = {
        clientFullName: formData.get("clientFullName"),
        clientEmail: formData.get("clientEmail"),
        clientPhone: formData.get("clientPhone"),
        companyName: formData.get("companyName"),
        companyPhone: formData.get("companyPhone"),
        companyAddress: formData.get("companyAddress"),
        companyEmail: formData.get("companyEmail"),
        serviceIds: formData.getAll("serviceIds"),
        teamKey: formData.get("teamKey") || "",
        planId: formData.get("planId") || "",
        projectName: formData.get("projectName"),
        projectCode: formData.get("projectCode"),
        projectDescription: formData.get("projectDescription"),
        projectState: formData.get("projectState"),
        areaTotal: formData.get("areaTotal"),
        startDate: formData.get("startDate"),
        estimatedEndDate: formData.get("estimatedEndDate"),
        visibleToClient: formData.get("visibleToClient") === "true",
        contractType: formData.get("contractType"),
        observations: formData.get("observations"),
      };

      await apiJson("/api/admin/proyectos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      form.reset();
      status.textContent = "Proyecto creado correctamente.";
      await Promise.all([
        cargarProyectosAdmin(),
        cargarClientes(),
        cargarResumenInterno(),
        cargarOpcionesProyecto(),
      ]);
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

async function cargarOpcionesProyecto() {
  const selects = Array.from(document.querySelectorAll("[data-proyecto-select]"));
  if (!selects.length) return;
  const projects = await apiJson("/api/admin/proyectos/opciones");

  const options = `
    <option value="">Selecciona un proyecto</option>
    ${projects
      .map(
        (item) =>
          `<option value="${item.id_proyecto}">${escapeHtml(item.codigo_proyecto)} · ${escapeHtml(item.nombre_proyecto)}</option>`
      )
      .join("")}
  `;

  selects.forEach((select) => {
    const currentValue = select.value;
    select.innerHTML = options;
    if (currentValue) {
      select.value = currentValue;
    } else if (select.dataset.persistKey) {
      const savedValue = localStorage.getItem(select.dataset.persistKey);
      if (savedValue) {
        select.value = savedValue;
      }
    }
    if (!select.value && projects[0]) {
      select.value = String(projects[0].id_proyecto);
    }
  });
}

async function cargarEtapasProyecto(projectId, targetSelectId = "trackingIdGaleria") {
  const select = document.getElementById(targetSelectId);
  if (!select) return;

  if (!projectId) {
    select.innerHTML = '<option value="">Sin etapa especifica</option>';
    return;
  }

  const rows = await apiJson(`/api/admin/timeline?projectId=${projectId}`);
  const currentValue = select.value;
  select.innerHTML = `
    <option value="">Sin etapa especifica</option>
    ${rows
      .map(
        (item) =>
          `<option value="${item.id_seguimiento}">${escapeHtml(
            `Dia ${item.orden_etapa} · ${item.titulo}`
          )}</option>`
      )
      .join("")}
  `;

  if (currentValue) {
    select.value = currentValue;
  }
}

async function cargarTimelineAdmin(projectId) {
  const pending = document.getElementById("listaSeguimientoPendiente");
  const active = document.getElementById("listaSeguimientoProceso");
  const completed = document.getElementById("listaSeguimientoCompletado");
  const empty = document.getElementById("vacioSeguimiento");

  if (!pending || !active || !completed || !empty) return;

  if (!projectId) {
    pending.innerHTML = "";
    active.innerHTML = "";
    completed.innerHTML = "";
    empty.hidden = false;
    return;
  }

  const rows = await apiJson(`/api/admin/timeline?projectId=${projectId}`);
  empty.hidden = rows.length > 0;

  const renderItems = (items) =>
    items
      .map(
        (item) => `
          <article class="fase-item">
            <strong>${escapeHtml(item.titulo)}</strong>
            <small>${escapeHtml(item.descripcion || "Sin descripción")}</small>
          </article>
        `
      )
      .join("");

  pending.innerHTML = renderItems(rows.filter((item) => item.estado === "pendiente"));
  active.innerHTML = renderItems(rows.filter((item) => item.estado === "en_proceso"));
  completed.innerHTML = renderItems(rows.filter((item) => item.estado === "completado"));
}

async function conectarFormularioSeguimiento() {
  const form = document.getElementById("formularioSeguimientoAdmin");
  const status = document.getElementById("estadoSeguimientoAdmin");
  const projectSelect = document.getElementById("proyectoSeguimiento");
  if (!form || !status || !projectSelect) return;

  projectSelect.addEventListener("change", () => {
    localStorage.setItem(claveProyectoSeguimiento, projectSelect.value || "");
    cargarTimelineAdmin(projectSelect.value);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    status.textContent = "Guardando etapa...";

    try {
      const formData = new FormData(form);
      const payload = {
        projectId: formData.get("projectId"),
        title: formData.get("title"),
        description: formData.get("description"),
        status: formData.get("status"),
        order: formData.get("order"),
        visibleToClient: formData.get("visibleToClient") === "true",
      };

      await apiJson("/api/admin/timeline", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      form.reset();
      status.textContent = "Etapa agregada correctamente.";
      projectSelect.value = payload.projectId;
      localStorage.setItem(claveProyectoSeguimiento, payload.projectId || "");
      await Promise.all([
        cargarTimelineAdmin(payload.projectId),
        cargarProyectosAdmin(),
        cargarEtapasProyecto(payload.projectId),
        cargarResumenInterno(),
      ]);
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

async function cargarServiciosAdmin() {
  const table = document.getElementById("tablaServiciosContenido");
  const empty = document.getElementById("vacioServicios");
  if (!table || !empty) return;

  const rows = await apiJson("/api/admin/servicios-proyecto");
  setEmptyState(table, empty, rows.length > 0);

  table.innerHTML = rows
    .map(
      (row) => `
        <div class="fila fila-servicios">
          <div>${escapeHtml(row.nombre_servicio)}</div>
          <div>${escapeHtml(row.codigo_proyecto)}</div>
          <div>${escapeHtml(row.responsables || "Sin asignar")}</div>
          <div>${estadoHtml(row.estado)}</div>
          <div>
            <button type="button" class="boton-secundario boton-accion" data-delete-service="${row.id_proyecto_servicio}">
              Eliminar
            </button>
          </div>
        </div>
      `
    )
    .join("");

  table.querySelectorAll("[data-delete-service]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!window.confirm("Quieres cancelar este servicio?")) {
        return;
      }

      try {
        await apiJson(`/api/admin/servicios-proyecto/${button.dataset.deleteService}`, {
          method: "DELETE",
        });
        await Promise.all([
          cargarServiciosAdmin(),
          cargarProyectosAdmin(),
          cargarResumenInterno(),
        ]);
      } catch (error) {
        window.alert(error.message);
      }
    });
  });
}

async function cargarGaleriaAdmin(projectId = "") {
  const list = document.getElementById("listaGaleriaAdmin");
  const empty = document.getElementById("vacioGaleria");
  if (!list || !empty) return;

  const query = projectId ? `?projectId=${projectId}` : "";
  const rows = await apiJson(`/api/admin/galeria${query}`);
  setEmptyState(list, empty, rows.length > 0);

  list.innerHTML = rows
    .map(
      (row) => `
        <article class="tarjeta-galeria-admin">
          <img
            src="${escapeHtml(row.url_imagen)}"
            alt="${escapeHtml(row.descripcion || "Imagen del proyecto")}"
            class="vista-galeria-admin"
          />
          <div class="contenido-galeria-admin">
            <strong>${escapeHtml(row.descripcion || "Imagen sin descripcion")}</strong>
            <small>${escapeHtml(row.url_imagen)}</small>
          </div>
        </article>
      `
    )
    .join("");
}

async function conectarFormularioGaleria() {
  const form = document.getElementById("formularioGaleriaAdmin");
  const status = document.getElementById("estadoGaleriaAdmin");
  const projectSelect = document.getElementById("proyectoGaleria");
  if (!form || !status || !projectSelect) return;

  projectSelect.addEventListener("change", async () => {
    localStorage.setItem(claveProyectoGaleria, projectSelect.value || "");
    await Promise.all([
      cargarGaleriaAdmin(projectSelect.value),
      cargarEtapasProyecto(projectSelect.value),
    ]);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fileInput = document.getElementById("archivoGaleria");
    const file = fileInput?.files?.[0];

    if (!file) {
      status.textContent = "Selecciona una imagen primero.";
      return;
    }

    status.textContent = "Subiendo imagen...";

    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
        reader.readAsDataURL(file);
      });

      const formData = new FormData(form);
      const payload = {
        projectId: formData.get("projectId"),
        trackingId: formData.get("trackingId") || "",
        description: formData.get("description"),
        visibleToClient: formData.get("visibleToClient") === "true",
        fileName: file.name,
        dataUrl,
      };

      await apiJson("/api/admin/galeria", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      form.reset();
      status.textContent = "Imagen subida correctamente.";
      projectSelect.value = payload.projectId;
      localStorage.setItem(claveProyectoGaleria, payload.projectId || "");
      await Promise.all([
        cargarGaleriaAdmin(payload.projectId),
        cargarTimelineAdmin(payload.projectId),
        cargarEtapasProyecto(payload.projectId),
        cargarResumenInterno(),
      ]);
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

async function cargarNotificacionesAdmin() {
  const list = document.getElementById("listaNotificacionesAdmin");
  const empty = document.getElementById("vacioNotificaciones");
  const deleteSelectedButton = document.getElementById("eliminarSeleccionadasNotificaciones");
  const deleteAllButton = document.getElementById("eliminarTodasNotificaciones");
  if (!list || !empty) return;

  const rows = await apiJson("/api/admin/notificaciones");
  setEmptyState(list, empty, rows.length > 0);

  list.innerHTML = rows
    .map(
      (row) => `
        <article class="item-simple">
          <div class="cabecera-item-simple">
            <label class="seleccion-item">
              <input type="checkbox" data-select-notification="${row.id_notificacion}" />
              <strong>${escapeHtml(row.titulo)}</strong>
            </label>
            <span class="chip-tipo ${getNotificationTypeClass(row)}">${escapeHtml(
              getNotificationTypeLabel(row)
            )}</span>
          </div>
          <div class="meta-item-simple">
            <span>${escapeHtml(row.nombre_completo || "Cliente sin nombre")}</span>
            <span>${escapeHtml(row.correo || "Sin correo")}</span>
            <span>${escapeHtml(row.fecha_creacion ? formatDateTime(row.fecha_creacion) : "Sin fecha")}</span>
          </div>
          <p>${escapeHtml(row.mensaje)}</p>
          <div class="acciones-item-simple">
            ${
              row.es_solicitud && !row.procesada
                ? `
                  <button type="button" class="boton-principal boton-accion" data-resolve-notification="${row.id_notificacion}" data-decision="aprobar">
                    Aprobar
                  </button>
                  <button type="button" class="boton-secundario boton-accion" data-resolve-notification="${row.id_notificacion}" data-decision="rechazar">
                    Rechazar
                  </button>
                `
                : ""
            }
            <button type="button" class="boton-secundario boton-accion" data-delete-notification="${row.id_notificacion}">
              Eliminar
            </button>
          </div>
        </article>
      `
    )
    .join("");

  list.querySelectorAll("[data-resolve-notification]").forEach((button) => {
    button.addEventListener("click", async () => {
      const decision = button.dataset.decision;
      const actionLabel = decision === "aprobar" ? "aprobar" : "rechazar";
      if (!window.confirm(`Quieres ${actionLabel} esta solicitud?`)) {
        return;
      }

      try {
        await apiJson(`/api/admin/notificaciones/${button.dataset.resolveNotification}/decision`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ decision }),
        });
        await Promise.all([cargarNotificacionesAdmin(), cargarIndicadorNotificaciones()]);
      } catch (error) {
        window.alert(error.message);
      }
    });
  });

  list.querySelectorAll("[data-delete-notification]").forEach((button) => {
    button.addEventListener("click", async () => {
      if (!window.confirm("Quieres eliminar esta notificacion?")) {
        return;
      }

      try {
        await apiJson(`/api/admin/notificaciones/${button.dataset.deleteNotification}`, {
          method: "DELETE",
        });
        await Promise.all([cargarNotificacionesAdmin(), cargarIndicadorNotificaciones()]);
      } catch (error) {
        window.alert(error.message);
      }
    });
  });

  if (deleteSelectedButton) {
    deleteSelectedButton.onclick = async () => {
      const ids = Array.from(
        list.querySelectorAll("[data-select-notification]:checked")
      ).map((input) => Number(input.dataset.selectNotification));

      if (!ids.length) {
        window.alert("Selecciona al menos una notificacion.");
        return;
      }

      if (!window.confirm("Quieres eliminar las notificaciones seleccionadas?")) {
        return;
      }

      try {
        await apiJson("/api/admin/notificaciones", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ids }),
        });
        await Promise.all([cargarNotificacionesAdmin(), cargarIndicadorNotificaciones()]);
      } catch (error) {
        window.alert(error.message);
      }
    };
  }

  if (deleteAllButton) {
    deleteAllButton.onclick = async () => {
      if (!rows.length) {
        window.alert("No hay solicitudes para eliminar.");
        return;
      }

      if (!window.confirm("Quieres vaciar todas las solicitudes visibles?")) {
        return;
      }

      try {
        await apiJson("/api/admin/notificaciones", {
          method: "DELETE",
        });
        await Promise.all([cargarNotificacionesAdmin(), cargarIndicadorNotificaciones()]);
      } catch (error) {
        window.alert(error.message);
      }
    };
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await cargarIndicadorNotificaciones();

    if (paginaInterna === "resumen") {
      await cargarResumenInterno();
      const botonNuevo = document.getElementById("nuevoRegistroResumen");
      if (botonNuevo) {
        botonNuevo.addEventListener("click", () => {
          window.location.href = "proyectos-admin.html";
        });
      }
    }

    if (paginaInterna === "clientes") {
      await cargarClientes();
    }

    if (paginaInterna === "proyectos") {
      await Promise.all([
        cargarCatalogosProyecto(),
        cargarProyectosAdmin(),
        cargarClientes(),
      ]);
      await cargarOpcionesProyecto();
      await conectarFormularioProyecto();
    }

    if (paginaInterna === "seguimiento") {
      const projectSelect = document.getElementById("proyectoSeguimiento");
      if (projectSelect) {
        projectSelect.dataset.persistKey = claveProyectoSeguimiento;
      }
      await cargarOpcionesProyecto();
      await conectarFormularioSeguimiento();
      if (projectSelect?.value) {
        await cargarTimelineAdmin(projectSelect.value);
      }
    }

    if (paginaInterna === "servicios") {
      await cargarServiciosAdmin();
    }

    if (paginaInterna === "notificaciones") {
      await cargarNotificacionesAdmin();
    }

    if (paginaInterna === "galeria") {
      const projectSelect = document.getElementById("proyectoGaleria");
      if (projectSelect) {
        projectSelect.dataset.persistKey = claveProyectoGaleria;
      }
      await cargarOpcionesProyecto();
      await conectarFormularioGaleria();
      if (projectSelect?.value) {
        await Promise.all([
          cargarGaleriaAdmin(projectSelect.value),
          cargarEtapasProyecto(projectSelect.value),
        ]);
      }
    }
  } catch (error) {
    console.error(error);
  }
});
