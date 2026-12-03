const catalogoGrid = document.getElementById("catalogo-grid");

function formatCurrency(value) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function renderCatalogo(productos) {
  if (!catalogoGrid) return;

  catalogoGrid.innerHTML = productos
    .map(
      (item) => `
      <article class="card">
        <div class="card-top">
          <div>
            <span class="card-id">${item.id_producto}</span>
            <h3>${item.producto}</h3>
          </div>
          <span class="card-price">${formatCurrency(item.valor_venta)}</span>
        </div>
        <p class="card-meta">
          Disponibles: <strong>${item.cantidad_existente}</strong> · Proveedor: ${item.proveedor}
        </p>
      </article>
    `
    )
    .join("");
}

async function initTienda() {
  try {
    const response = await fetch("data/inventario.json");
    if (!response.ok) {
      throw new Error(`Error al cargar inventario (${response.status})`);
    }
    const inventario = await response.json();
    renderCatalogo(inventario);
  } catch (error) {
    console.error("Error en tienda:", error);
    if (catalogoGrid) {
      catalogoGrid.innerHTML = `<p class="error-banner">No se pudo cargar el catálogo.</p>`;
    }
  }
}

initTienda();