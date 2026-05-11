const navLinks = document.querySelectorAll(".enlaces-navegacion a");
const ladoToggle = document.querySelector(".boton-menu");
const pinToggle = document.querySelector(".boton-fijar");
const ladoMenu = document.querySelector(".menu-lateral");
const ladoOverlay = document.querySelector(".fondo-menu-lateral");
const ladoMenuLinks = document.querySelectorAll(".enlaces-menu-lateral a");
const contractTriggers = document.querySelectorAll(".boton-contratar");
const modalContacto = document.getElementById("modalContacto");
const modalBackdrop = document.querySelector(".fondo-modal-contacto");
const modalCloseButton = document.querySelector(".cerrar-modal");
const modalCloseSuccessButton = document.querySelector(".cerrar-exito");
const formularioPlan = document.getElementById("formularioPlan");
const campoPlanSeleccionado = document.getElementById("campoPlanSeleccionado");
const estadoFormulario = document.getElementById("estadoFormulario");
const botonEnviarPlan = document.getElementById("botonEnviarPlan");
const modalFormView = document.querySelector(".vista-formulario");
const modalSuccessView = document.querySelector(".vista-exito");
const pinnedStateKey = "zonapark-menu-fijo";
const portalApiBase =
  window.location.port === "3000"
    ? ""
    : `${window.location.protocol}//${window.location.hostname || "localhost"}:3000`;

navLinks.forEach((link) => {
  if (link.href === window.location.href) {
    link.classList.add("activo");
  }
});

ladoMenuLinks.forEach((link) => {
  if (link.href === window.location.href) {
    link.classList.add("activo");
  }
});

function closeMenu() {
  if (!document.body.classList.contains("menu-fijo")) {
    document.body.classList.remove("menu-abierto");
  }
}

function syncPinState() {
  if (!pinToggle) {
    return;
  }

  const isPinned = document.body.classList.contains("menu-fijo");
  pinToggle.classList.toggle("esta-fijo", isPinned);
  pinToggle.setAttribute("aria-pressed", String(isPinned));
}

function applyPinnedState(isPinned) {
  document.body.classList.toggle("menu-fijo", isPinned);
  if (isPinned) {
    document.body.classList.add("menu-abierto");
  } else {
    document.body.classList.remove("menu-abierto");
  }
  localStorage.setItem(pinnedStateKey, String(isPinned));
  syncPinState();
}

if (ladoToggle && ladoMenu && ladoOverlay) {
  const savedPinnedState = localStorage.getItem(pinnedStateKey) === "true";
  applyPinnedState(savedPinnedState);

  ladoToggle.addEventListener("click", () => {
    if (document.body.classList.contains("menu-fijo")) {
      applyPinnedState(false);
      return;
    }

    document.body.classList.toggle("menu-abierto");
  });

  ladoOverlay.addEventListener("click", closeMenu);

  if (pinToggle) {
    pinToggle.addEventListener("click", () => {
      const willPin = !document.body.classList.contains("menu-fijo");
      applyPinnedState(willPin);
    });
  }

  ladoMenuLinks.forEach((link) => {
    link.addEventListener("click", closeMenu);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const candidatos = [
    ...document.querySelectorAll("[data-revelar]"),
    ...document.querySelectorAll("main > section"),
    ...document.querySelectorAll(
      [
        ".encabezado-seccion",
        ".titulo-seccion",
        ".cabecera-equipo",
        ".rejilla-planes > *",
        ".plan-rejilla-beneficios > *",
        ".comparacion-grid > *",
        ".panel-llamado > *",
        ".grid-historia > *",
        ".rejilla-valores > *",
        ".equipo-dinamico > *",
        ".franja-cierre",
      ].join(", ")
    ),
  ];

  const elementosAnimados = [...new Set(candidatos)].filter(
    (elemento) =>
      elemento &&
      !elemento.closest(".menu-lateral") &&
      !elemento.closest(".footer")
  );

  if (!elementosAnimados.length) {
    return;
  }

  elementosAnimados.forEach((elemento) => {
    if (!elemento.classList.contains("reveal-scroll")) {
      elemento.classList.add("reveal-scroll");
    }
  });

  if (!("IntersectionObserver" in window)) {
    elementosAnimados.forEach((elemento) => elemento.classList.add("visible"));
    return;
  }

  const observador = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observador.unobserve(entry.target);
        }
      });
    },
    {
      threshold: 0.14,
      rootMargin: "0px 0px -40px 0px",
    }
  );

  elementosAnimados.forEach((elemento) => observador.observe(elemento));
});

document.addEventListener("DOMContentLoaded", () => {
  const counters = document.querySelectorAll(".numero-estadistica");
  const speed = 180;

  const startCounter = (counter) => {
    const updateCount = () => {
      const target = Number(counter.dataset.target || 0);
      const suffix = counter.dataset.suffix || "";
      const current = Number(counter.innerText.replace(suffix, ""));
      const increment = Math.max(1, Math.ceil(target / speed));

      if (current < target) {
        const siguienteValue = Math.min(target, current + increment);
        counter.innerText = `${siguienteValue}${suffix}`;
        setTimeout(updateCount, 15);
      } else {
        counter.innerText = `${target}${suffix}`;
      }
    };

    updateCount();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          startCounter(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.45 }
  );

  counters.forEach((counter) => observer.observe(counter));
});

document.addEventListener("DOMContentLoaded", () => {
  const teamData = [
    {
      img: "Imagenes/Lesly.jpg",
      name: "Lesly",
      role: "Coordinacion",
      copy: "Supervisa la ejecucion visual y el orden final de cada espacio.",
    },
    {
      img: "Imagenes/Sara.jpg",
      name: "Sara",
      role: "Atencion al cliente",
      copy: "Acompana al cliente para que el proyecto avance con claridad.",
    },
    {
      img: "Imagenes/Esther.jpg",
      name: "Esther",
      role: "Planificacion",
      copy: "Organiza tiempos, materiales y prioridades antes de cada trabajo.",
    },
    {
      img: "Imagenes/Eliwander.jpg",
      name: "Eliwander",
      role: "Operaciones",
      copy: "Lidera la parte tecnica en obra y cuida los detalles de ejecucion.",
    },
    {
      img: "Imagenes/Mitchelson.jpg",
      name: "Mitchelson",
      role: "Acabados",
      copy: "Se enfoca en terminaciones limpias y demarcaciones bien definidas.",
    },
    {
      img: "Imagenes/Gilbert.jpg",
      name: "Gilbert",
      role: "Supervision",
      copy: "Verifica que cada entrega mantenga el nivel de calidad esperado.",
    },
  ];

  const track = document.getElementById("carruselEquipo");
  const botonAnterior = document.getElementById("botonAnterior");
  const botonSiguiente = document.getElementById("botonSiguiente");

  if (!track || !botonAnterior || !botonSiguiente) {
    return;
  }

  let currentIndex = 0;

  function buildTeamCards() {
    teamData.forEach((member) => {
      const card = document.createElement("article");
      card.className = "persona-equipo";
      card.innerHTML = `
        <img src="${member.img}" alt="${member.name}" />
        <div class="info-persona">
          <p class="rol-persona">${member.role}</p>
          <h3 class="nombre-persona">${member.name}</h3>
          <p class="texto-persona">${member.copy}</p>
        </div>
      `;
      track.appendChild(card);
    });
  }

  function updateCarousel() {
    const items = document.querySelectorAll(".persona-equipo");
    const total = items.length;

    items.forEach((item, index) => {
      item.classList.remove("activo", "lado");

      const anteriorIndex = (currentIndex - 1 + total) % total;
      const siguienteIndex = (currentIndex + 1) % total;

      if (index === currentIndex) {
        item.classList.add("activo");
      } else if (index === anteriorIndex || index === siguienteIndex) {
        item.classList.add("lado");
      }
    });
  }

  function showNext() {
    currentIndex = (currentIndex + 1) % teamData.length;
    updateCarousel();
  }

  function showPrev() {
    currentIndex = (currentIndex - 1 + teamData.length) % teamData.length;
    updateCarousel();
  }

  buildTeamCards();
  updateCarousel();

  botonSiguiente.addEventListener("click", showNext);
  botonAnterior.addEventListener("click", showPrev);
  setInterval(showNext, 5000);
});

document.addEventListener("DOMContentLoaded", () => {
  const faqItems = document.querySelectorAll(".item-pregunta");

  faqItems.forEach((item) => {
    const button = item.querySelector(".pregunta-boton");

    if (!button) {
      return;
    }

    button.addEventListener("click", () => {
      const isActive = item.classList.contains("activo");

      faqItems.forEach((faq) => faq.classList.remove("activo"));

      if (!isActive) {
        item.classList.add("activo");
      }
    });
  });
});

function openContactModal(planName) {
  if (
    !modalContacto ||
    !campoPlanSeleccionado ||
    !modalFormView ||
    !modalSuccessView
  ) {
    return;
  }

  campoPlanSeleccionado.value = planName;
  modalSuccessView.hidden = true;
  modalFormView.hidden = false;
  if (estadoFormulario) {
    estadoFormulario.textContent = "";
    estadoFormulario.className = "estado-formulario";
  }
  modalContacto.classList.add("esta-abierto");
  modalContacto.setAttribute("aria-hidden", "false");
  document.body.classList.add("menu-abierto");
}

function closeContactModal() {
  if (!modalContacto) {
    return;
  }

  modalContacto.classList.remove("esta-abierto");
  modalContacto.setAttribute("aria-hidden", "true");

  if (!document.body.classList.contains("menu-fijo")) {
    document.body.classList.remove("menu-abierto");
  }

  if (formularioPlan) {
    formularioPlan.reset();
  }
}

contractTriggers.forEach((trigger) => {
  trigger.addEventListener("click", () => {
    openContactModal(trigger.dataset.plan || "Plan seleccionado");
  });
});

if (modalBackdrop) {
  modalBackdrop.addEventListener("click", closeContactModal);
}

if (modalCloseButton) {
  modalCloseButton.addEventListener("click", closeContactModal);
}

if (modalCloseSuccessButton) {
  modalCloseSuccessButton.addEventListener("click", closeContactModal);
}

if (formularioPlan) {
  formularioPlan.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(formularioPlan);

    const empresa = formData.get("empresa") || "";
    const contacto = formData.get("contacto") || "";
    const email = formData.get("email") || "";
    const telefono = formData.get("telefono") || "";
    const plan = formData.get("plan") || "";
    const message = formData.get("message") || "";

    if (estadoFormulario) {
      estadoFormulario.textContent = "Enviando solicitud...";
      estadoFormulario.className = "estado-formulario";
    }

    if (botonEnviarPlan) {
      botonEnviarPlan.disabled = true;
      botonEnviarPlan.classList.add("boton-cargando");
    }

    try {
      const response = await fetch(`${portalApiBase}/api/solicitudes/plan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          empresa,
          contacto,
          email,
          telefono,
          plan,
          comentarios: message,
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.errors?.[0]?.message || "No se pudo enviar la solicitud."
        );
      }

      if (estadoFormulario) {
        estadoFormulario.textContent = "Solicitud enviada correctamente.";
        estadoFormulario.className = "estado-formulario exito";
      }

      if (modalFormView && modalSuccessView) {
        modalFormView.hidden = true;
        modalSuccessView.hidden = false;
      }
    } catch (error) {
      if (estadoFormulario) {
        estadoFormulario.textContent =
          error.message || "Ocurrio un error al enviar la solicitud.";
        estadoFormulario.className = "estado-formulario error";
      }
    } finally {
      if (botonEnviarPlan) {
        botonEnviarPlan.disabled = false;
        botonEnviarPlan.classList.remove("boton-cargando");
      }
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const cartStorageKey = "zonapark-carrito";
  const checkoutStorageKey = "zonapark-pedido";
  const controlesMenu = document.querySelector(".controles-menu");

  if (!controlesMenu) {
    return;
  }

  const parseStoredJson = (key, fallback) => {
    try {
      const rawValue = localStorage.getItem(key);
      return rawValue ? JSON.parse(rawValue) : fallback;
    } catch (error) {
      return fallback;
    }
  };

  const formatPrice = (value) =>
    new Intl.NumberFormat("es-DO", {
      style: "currency",
      currency: "DOP",
      maximumFractionDigits: 0,
    }).format(Number(value) || 0);

  const escapeHtml = (value) =>
    String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  let cart = parseStoredJson(cartStorageKey, []);
  let checkoutData = parseStoredJson(checkoutStorageKey, null);
  let toastTimeout = null;
  let currentCartStep = 1;

  const cartButton = document.createElement("button");
  cartButton.type = "button";
  cartButton.className = "boton-menu boton-carrito";
  cartButton.setAttribute("aria-label", "Abrir carrito de compras");
  cartButton.innerHTML = `
    <i class="bx bx-cart"></i>
    <span class="insignia-carrito" id="insigniaCarrito" hidden>0</span>
  `;
  controlesMenu.appendChild(cartButton);

  const cartModal = document.createElement("div");
  cartModal.className = "modal-carrito";
  cartModal.id = "modalCarrito";
  cartModal.setAttribute("aria-hidden", "true");
  cartModal.innerHTML = `
    <div class="fondo-modal-carrito"></div>
    <div class="dialogo-carrito">
      <div class="cabecera-carrito">
        <div>
          <h2>Carrito ZonaPark</h2>
          <p>Revisa productos, completa tus datos y confirma el pedido.</p>
        </div>
        <button type="button" class="cerrar-carrito" aria-label="Cerrar carrito">
          <i class="bx bx-x"></i>
        </button>
      </div>
      <div class="cuerpo-carrito">
        <div class="pasos-carrito" id="pasosCarrito">
          <div class="paso-carrito activo" data-step="1">
            <strong>1. Carrito</strong>
            <span>Productos seleccionados</span>
          </div>
          <div class="paso-carrito" data-step="2">
            <strong>2. Datos</strong>
            <span>Entrega y contacto</span>
          </div>
          <div class="paso-carrito" data-step="3">
            <strong>3. Resumen</strong>
            <span>Confirma el pedido</span>
          </div>
        </div>

        <section class="vista-carrito" data-cart-view="1">
          <div class="rejilla-carrito">
            <div class="lista-carrito">
              <h3>Tu selección</h3>
              <p class="texto-vacio-carrito" id="textoVacioCarrito" hidden>
                Aún no has agregado productos al carrito.
              </p>
              <div class="items-carrito" id="itemsCarrito"></div>
            </div>
            <aside class="tarjeta-resumen-carrito">
              <h3>Resumen rápido</h3>
              <div class="lineas-resumen-carrito" id="resumenRapidoCarrito"></div>
              <div class="fila-total-carrito">
                <strong>Total</strong>
                <strong id="totalCarritoModal">${formatPrice(0)}</strong>
              </div>
              <p class="nota-total-carrito">
                Los costos de envío o coordinación se confirman en el resumen final.
              </p>
              <div class="acciones-carrito">
                <button type="button" class="boton-principal-carrito" id="continuarCarrito">
                  Continuar pedido
                </button>
                <button type="button" class="boton-terciario-carrito" id="vaciarCarrito">
                  Vaciar carrito
                </button>
              </div>
            </aside>
          </div>
        </section>

        <section class="vista-carrito" data-cart-view="2" hidden>
          <div class="formulario-pedido">
            <h3>Datos de entrega y contacto</h3>
            <p>Completa la información necesaria para preparar tu pedido.</p>
            <form id="formularioCarrito">
              <div class="grid-formulario-pedido">
                <label>
                  Nombre completo
                  <input type="text" name="nombre" required />
                </label>
                <label>
                  Correo electrónico
                  <input type="email" name="correo" required />
                </label>
                <label>
                  Teléfono
                  <input type="tel" name="telefono" required />
                </label>
                <label>
                  Ciudad
                  <input type="text" name="ciudad" required />
                </label>
                <label class="campo-completo">
                  Dirección
                  <input type="text" name="direccion" required />
                </label>
                <label class="campo-completo">
                  Referencia o instrucciones
                  <textarea name="referencia" placeholder="Punto de entrega, horario, observaciones..."></textarea>
                </label>
              </div>
              <div class="acciones-carrito">
                <button type="button" class="boton-secundario-carrito" id="volverAlCarrito">
                  Volver
                </button>
                <button type="submit" class="boton-principal-carrito">
                  Revisar resumen
                </button>
              </div>
            </form>
          </div>
        </section>

        <section class="vista-carrito" data-cart-view="3" hidden>
          <div class="resumen-pedido-carrito">
            <div class="bloque-resumen-carrito">
              <h3>Resumen de productos</h3>
              <div class="lista-resumen-pedido" id="listaResumenPedido"></div>
              <div class="fila-total-carrito">
                <strong>Total a pagar</strong>
                <strong id="totalResumenPedido">${formatPrice(0)}</strong>
              </div>
            </div>
            <div class="bloque-resumen-carrito">
              <h3>Datos del cliente</h3>
              <div class="fila-resumen-datos" id="datosResumenPedido"></div>
              <div class="linea-dato-resumen" id="referenciaResumenPedido"></div>
            </div>
            <div class="acciones-carrito">
              <button type="button" class="boton-secundario-carrito" id="volverAlFormulario">
                Atrás
              </button>
              <button type="button" class="boton-principal-carrito" id="confirmarCompra">
                Comprar
              </button>
            </div>
          </div>
        </section>

        <section class="vista-carrito" data-cart-view="4" hidden>
          <div class="estado-exito-carrito">
            <div class="animacion-exito-carrito">
              <span class="aro-exito"></span>
              <i class="bx bx-check"></i>
            </div>
            <h2>Compra procesada con éxito.</h2>
            <div class="acciones-carrito">
              <button type="button" class="boton-principal-carrito" id="cerrarExitoCarrito">
                Cerrar
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `;
  document.body.appendChild(cartModal);

  const toast = document.createElement("div");
  toast.className = "notificacion-carrito";
  toast.id = "notificacionCarrito";
  toast.innerHTML = `
    <i class="bx bx-cart-add"></i>
    <div>
      <strong>Producto agregado</strong>
      <p id="textoNotificacionCarrito">Tu carrito ha sido actualizado.</p>
    </div>
  `;
  document.body.appendChild(toast);

  const badge = cartButton.querySelector(".insignia-carrito");
  const itemsCarrito = cartModal.querySelector("#itemsCarrito");
  const textoVacioCarrito = cartModal.querySelector("#textoVacioCarrito");
  const resumenRapidoCarrito = cartModal.querySelector("#resumenRapidoCarrito");
  const totalCarritoModal = cartModal.querySelector("#totalCarritoModal");
  const totalResumenPedido = cartModal.querySelector("#totalResumenPedido");
  const listaResumenPedido = cartModal.querySelector("#listaResumenPedido");
  const datosResumenPedido = cartModal.querySelector("#datosResumenPedido");
  const referenciaResumenPedido = cartModal.querySelector("#referenciaResumenPedido");
  const continuarCarrito = cartModal.querySelector("#continuarCarrito");
  const vaciarCarrito = cartModal.querySelector("#vaciarCarrito");
  const volverAlCarrito = cartModal.querySelector("#volverAlCarrito");
  const volverAlFormulario = cartModal.querySelector("#volverAlFormulario");
  const confirmarCompra = cartModal.querySelector("#confirmarCompra");
  const cerrarExitoCarrito = cartModal.querySelector("#cerrarExitoCarrito");
  const formularioCarrito = cartModal.querySelector("#formularioCarrito");
  const pasosCarrito = Array.from(cartModal.querySelectorAll(".paso-carrito"));
  const vistasCarrito = Array.from(cartModal.querySelectorAll(".vista-carrito"));
  const textoNotificacion = toast.querySelector("#textoNotificacionCarrito");

  const saveCart = () =>
    localStorage.setItem(cartStorageKey, JSON.stringify(cart));

  const saveCheckoutData = () => {
    if (checkoutData) {
      localStorage.setItem(checkoutStorageKey, JSON.stringify(checkoutData));
    } else {
      localStorage.removeItem(checkoutStorageKey);
    }
  };

  const getCartCount = () =>
    cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  const getCartTotal = () =>
    cart.reduce(
      (sum, item) => sum + Number(item.price || 0) * Number(item.quantity || 0),
      0
    );

  const getImageMarkup = (item, className) => {
    if (item.image) {
      return `<div class="${className}"><img src="${escapeHtml(
        item.image
      )}" alt="${escapeHtml(item.name)}" /></div>`;
    }

    return `<div class="${className} miniatura-vacia-carrito"><i class="bx bx-image"></i></div>`;
  };

  const updateBadge = () => {
    const count = getCartCount();
    badge.textContent = String(count);
    badge.hidden = count === 0;
  };

  const setCartStep = (step) => {
    currentCartStep = step;
    pasosCarrito.forEach((item) => {
      item.classList.toggle("activo", Number(item.dataset.step) === step);
    });

    vistasCarrito.forEach((view) => {
      view.hidden = Number(view.dataset.cartView) !== step;
    });
  };

  const openCart = (step = 1) => {
    renderCart();
    setCartStep(step);
    cartModal.classList.add("esta-abierto");
    cartModal.setAttribute("aria-hidden", "false");
    document.body.classList.add("carrito-abierto");
  };

  const closeCart = () => {
    cartModal.classList.remove("esta-abierto");
    cartModal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("carrito-abierto");
  };

  const showToast = (message) => {
    textoNotificacion.textContent = message;
    toast.classList.add("visible");
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => {
      toast.classList.remove("visible");
    }, 2300);
  };

  const renderSummaryData = () => {
    if (!checkoutData) {
      return;
    }

    listaResumenPedido.innerHTML = cart
      .map(
        (item) => `
          <div class="linea-resumen-carrito">
            ${getImageMarkup(item, "miniatura-resumen-carrito")}
            <div>
              <strong>${escapeHtml(item.name)}</strong>
              <p>${escapeHtml(item.type)} · Cantidad: ${item.quantity} · ${formatPrice(
          item.price * item.quantity
        )}</p>
            </div>
          </div>
        `
      )
      .join("");

    totalResumenPedido.textContent = formatPrice(getCartTotal());
    datosResumenPedido.innerHTML = `
      <div>
        <span>Nombre</span>
        <strong>${escapeHtml(checkoutData.nombre)}</strong>
      </div>
      <div>
        <span>Correo</span>
        <strong>${escapeHtml(checkoutData.correo)}</strong>
      </div>
      <div>
        <span>Teléfono</span>
        <strong>${escapeHtml(checkoutData.telefono)}</strong>
      </div>
      <div>
        <span>Ciudad</span>
        <strong>${escapeHtml(checkoutData.ciudad)}</strong>
      </div>
      <div class="linea-dato-resumen">
        <span>Dirección</span>
        <strong>${escapeHtml(checkoutData.direccion)}</strong>
      </div>
    `;
    referenciaResumenPedido.innerHTML = `
      <span>Referencia</span>
      <strong>${escapeHtml(
        checkoutData.referencia || "Sin indicaciones adicionales."
      )}</strong>
    `;
  };

  const renderCart = () => {
    updateBadge();

    if (!cart.length) {
      itemsCarrito.innerHTML = "";
      resumenRapidoCarrito.innerHTML = "";
      textoVacioCarrito.hidden = false;
      totalCarritoModal.textContent = formatPrice(0);
      continuarCarrito.disabled = true;
      return;
    }

    textoVacioCarrito.hidden = true;
    continuarCarrito.disabled = false;

    itemsCarrito.innerHTML = cart
      .map(
        (item) => `
          <article class="item-carrito">
            ${getImageMarkup(item, "miniatura-carrito")}
            <div class="detalle-item-carrito">
              <h3>${escapeHtml(item.name)}</h3>
              <p>${escapeHtml(item.description)}</p>
              <p class="precio-item-carrito">${formatPrice(item.price)} c/u</p>
            </div>
            <div class="acciones-item-carrito">
              <div class="contador-item-carrito">
                <button type="button" data-cart-action="decrease" data-id="${escapeHtml(
                  item.id
                )}">-</button>
                <strong>${item.quantity}</strong>
                <button type="button" data-cart-action="increase" data-id="${escapeHtml(
                  item.id
                )}">+</button>
              </div>
              <button type="button" class="boton-terciario-carrito" data-cart-action="remove" data-id="${escapeHtml(
                item.id
              )}">
                Quitar
              </button>
            </div>
          </article>
        `
      )
      .join("");

    resumenRapidoCarrito.innerHTML = cart
      .slice(0, 3)
      .map(
        (item) => `
          <div class="linea-resumen-carrito">
            ${getImageMarkup(item, "miniatura-resumen-carrito")}
            <div>
              <strong>${escapeHtml(item.name)}</strong>
              <p>${item.quantity} unidad(es) · ${formatPrice(
          item.price * item.quantity
        )}</p>
            </div>
          </div>
        `
      )
      .join("");

    totalCarritoModal.textContent = formatPrice(getCartTotal());

    if (checkoutData) {
      renderSummaryData();
    }
  };

  const syncProductQuantities = (productId, quantity) => {
    document
      .querySelectorAll(`.campo-cantidad-producto[data-product-id="${productId}"]`)
      .forEach((input) => {
        input.value = String(quantity);
      });
  };

  const addToCart = (product, quantity) => {
    const safeQuantity = Math.max(1, Number(quantity || 1));
    const existingItem = cart.find((item) => item.id === product.id);

    if (existingItem) {
      existingItem.quantity += safeQuantity;
    } else {
      cart.push({
        ...product,
        quantity: safeQuantity,
      });
    }

    saveCart();
    renderCart();
    showToast(`${product.name} se agregó al carrito.`);
  };

  const getProductDataFromCard = (card) => {
    if (!card) {
      return null;
    }

    return {
      id: card.dataset.productId,
      name: card.dataset.productName,
      price: Number(card.dataset.productPrice || 0),
      description: card.dataset.productDescription || "",
      image: card.dataset.productImage || "",
      type: card.dataset.productType || "Producto",
    };
  };

  cartButton.addEventListener("click", () => {
    openCart(cart.length ? currentCartStep : 1);
  });

  cartModal
    .querySelector(".fondo-modal-carrito")
    .addEventListener("click", closeCart);
  cartModal
    .querySelector(".cerrar-carrito")
    .addEventListener("click", closeCart);

  continuarCarrito.addEventListener("click", () => {
    if (!cart.length) {
      return;
    }

    if (checkoutData && formularioCarrito) {
      formularioCarrito.elements.nombre.value = checkoutData.nombre || "";
      formularioCarrito.elements.correo.value = checkoutData.correo || "";
      formularioCarrito.elements.telefono.value = checkoutData.telefono || "";
      formularioCarrito.elements.ciudad.value = checkoutData.ciudad || "";
      formularioCarrito.elements.direccion.value = checkoutData.direccion || "";
      formularioCarrito.elements.referencia.value =
        checkoutData.referencia || "";
    }

    setCartStep(2);
  });

  vaciarCarrito.addEventListener("click", () => {
    cart = [];
    checkoutData = null;
    saveCart();
    saveCheckoutData();
    renderCart();
    setCartStep(1);
  });

  volverAlCarrito.addEventListener("click", () => setCartStep(1));
  volverAlFormulario.addEventListener("click", () => setCartStep(2));

  formularioCarrito.addEventListener("submit", (event) => {
    event.preventDefault();

    const formData = new FormData(formularioCarrito);
    checkoutData = {
      nombre: String(formData.get("nombre") || "").trim(),
      correo: String(formData.get("correo") || "").trim(),
      telefono: String(formData.get("telefono") || "").trim(),
      ciudad: String(formData.get("ciudad") || "").trim(),
      direccion: String(formData.get("direccion") || "").trim(),
      referencia: String(formData.get("referencia") || "").trim(),
    };

    saveCheckoutData();
    renderSummaryData();
    setCartStep(3);
  });

  confirmarCompra.addEventListener("click", () => {
    if (!checkoutData || !cart.length) {
      return;
    }

    confirmarCompra.disabled = true;
    confirmarCompra.textContent = "Procesando...";

    fetch(`${portalApiBase}/api/solicitudes/compra`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...checkoutData,
        items: cart.map((item) => ({
          id: item.id,
          name: item.name,
          quantity: Number(item.quantity || 0),
          price: Number(item.price || 0),
          type: item.type || "Producto",
        })),
        total: getCartTotal(),
      }),
    })
      .then(async (response) => {
        const result = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            result.error || "No se pudo enviar la solicitud de compra."
          );
        }

        cart = [];
        checkoutData = null;
        saveCart();
        saveCheckoutData();
        renderCart();
        setCartStep(4);
      })
      .catch((error) => {
        window.alert(
          error.message || "Ocurrio un error al procesar la compra."
        );
      })
      .finally(() => {
        confirmarCompra.disabled = false;
        confirmarCompra.textContent = "Comprar";
      });
  });

  cerrarExitoCarrito.addEventListener("click", () => {
    closeCart();
    setCartStep(1);
  });

  document.addEventListener("click", (event) => {
    const quantityButton = event.target.closest("[data-quantity-action]");
    if (quantityButton) {
      const input = quantityButton
        .closest(".selector-cantidad")
        ?.querySelector(".campo-cantidad-producto");

      if (!input) {
        return;
      }

      const currentValue = Number(input.value || 1);
      const nextValue =
        quantityButton.dataset.quantityAction === "increase"
          ? currentValue + 1
          : Math.max(1, currentValue - 1);

      input.value = String(nextValue);
      return;
    }

    const addButton = event.target.closest("[data-add-carrito]");
    if (addButton) {
      const card = addButton.closest("[data-product-id]");
      const product = getProductDataFromCard(card);
      const quantityInput = card?.querySelector(".campo-cantidad-producto");
      const quantity = Number(quantityInput?.value || 1);

      if (!product) {
        return;
      }

      addToCart(product, quantity);
      syncProductQuantities(product.id, 1);
      return;
    }

    const cartAction = event.target.closest("[data-cart-action]");
    if (cartAction) {
      const itemId = cartAction.dataset.id;
      const targetItem = cart.find((item) => item.id === itemId);

      if (!targetItem) {
        return;
      }

      if (cartAction.dataset.cartAction === "increase") {
        targetItem.quantity += 1;
      }

      if (cartAction.dataset.cartAction === "decrease") {
        targetItem.quantity = Math.max(1, targetItem.quantity - 1);
      }

      if (cartAction.dataset.cartAction === "remove") {
        cart = cart.filter((item) => item.id !== itemId);
      }

      saveCart();
      renderCart();
    }
  });

  renderCart();
});

document.addEventListener("DOMContentLoaded", () => {
  const headerNav = document.querySelector(".barra-navegacion .enlaces-navegacion");

  if (!headerNav) {
    return;
  }

  const projectLink = Array.from(headerNav.querySelectorAll("a")).find(
    (link) => link.getAttribute("href") === "proyectos.html"
  );

  if (!projectLink) {
    return;
  }

  const projectItem = projectLink.closest("li");
  if (!projectItem) {
    return;
  }

  projectItem.classList.add("item-cuenta");
  projectItem.innerHTML = `
    <a
      href="proyectos.html"
      class="boton-cuenta"
      id="botonCuenta"
      aria-label="Ir a zona cliente"
      title="Zona cliente"
    >
      <i class="bx bx-user"></i>
    </a>
  `;

  const accountLink = document.getElementById("botonCuenta");
  if (
    accountLink &&
    window.location.pathname.toLowerCase().endsWith("proyectos.html")
  ) {
    accountLink.classList.add("activo");
  }
});




