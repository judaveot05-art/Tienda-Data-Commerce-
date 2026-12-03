const kpiGrid = document.getElementById("kpi-grid");
const topIngresosBars = document.getElementById("top-ingresos-bars");
const lowStockList = document.getElementById("low-stock-list");
const marginTableBody = document.getElementById("margin-table-body");
const forecastBars = document.getElementById("forecast-bars");
const errorBanner = document.getElementById("error-banner");

function formatCurrency(value) {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  }).format(value);
}

function showError(message) {
  if (!errorBanner) return;
  errorBanner.hidden = false;
  errorBanner.textContent = message;
}

function buildMetrics(ventas, inventario) {
  const ventasTotales = ventas.reduce((acc, row) => acc + Number(row.total), 0);
  const unidadesVendidas = ventas.reduce((acc, row) => acc + Number(row.cantidad), 0);
  const ticketPromedio = ventas.length > 0 ? ventasTotales / ventas.length : 0;

  const porProducto = new Map();

  inventario.forEach((prod) => {
    porProducto.set(prod.id_producto, {
      id_producto: prod.id_producto,
      producto: prod.producto,
      cantidad_existente: Number(prod.cantidad_existente),
      valor_compra: Number(prod.valor_compra),
      valor_venta: Number(prod.valor_venta),
      unidades: 0,
      ingresos: 0,
      utilidad: 0
    });
  });

  ventas.forEach((venta) => {
    const entry = porProducto.get(venta.id_producto);
    if (!entry) return;
    const cant = Number(venta.cantidad);
    const total = Number(venta.total);
    const utilidadUnitaria = entry.valor_venta - entry.valor_compra;

    entry.unidades += cant;
    entry.ingresos += total;
    entry.utilidad += cant * utilidadUnitaria;
  });

  const productosStats = Array.from(porProducto.values()).map((item) => {
    const margenPct = item.ingresos > 0 ? (item.utilidad / item.ingresos) * 100 : 0;
    const estimacionSemanal = Number(((item.unidades / 30) * 7).toFixed(1));
    return { ...item, margenPct, estimacionSemanal };
  });

  const porIngresos = [...productosStats].sort((a, b) => b.ingresos - a.ingresos);
  const porUtilidad = [...productosStats].sort((a, b) => b.utilidad - a.utilidad);
  const bajoStock = [...productosStats]
    .filter((item) => item.cantidad_existente <= 7)
    .sort((a, b) => a.cantidad_existente - b.cantidad_existente);

  return {
    ventasTotales,
    unidadesVendidas,
    ticketPromedio,
    top5Ingresos: porIngresos.slice(0, 5),
    productoMasRentable: porUtilidad[0],
    bajoStock,
    productosStats
  };
}

function renderKPIs(metrics) {
  if (!kpiGrid) return;
  const { ventasTotales, unidadesVendidas, ticketPromedio, productoMasRentable, bajoStock } = metrics;

  const kpis = [
    {
      label: "Ventas totales",
      value: formatCurrency(ventasTotales),
      sub: "Noviembre 2026 (100 registros)"
    },
    {
      label: "Unidades vendidas",
      value: `${unidadesVendidas} u.`,
      sub: "Volumen acumulado del mes"
    },
    {
      label: "Ticket promedio",
      value: formatCurrency(ticketPromedio),
      sub: "Ingreso medio por orden"
    },
    {
      label: "Producto más rentable",
      value: productoMasRentable ? productoMasRentable.producto : "N/A",
      sub: productoMasRentable
        ? `Utilidad: ${formatCurrency(productoMasRentable.utilidad)}`
        : ""
    },
    {
      label: "Alerta inventario bajo",
      value: `${bajoStock.length} prod.`,
      sub: "Existencias ≤ 7 unidades"
    }
  ];

  kpiGrid.innerHTML = kpis
    .map(
      (kpi) => `
      <article class="card">
        <p class="kpi-label">${kpi.label}</p>
        <p class="kpi-value">${kpi.value}</p>
        <p class="kpi-sub">${kpi.sub}</p>
      </article>
    `
    )
    .join("");
}

function renderBars(container, items, valueKey, labelSuffix = "") {
  if (!container) return;
  const maxVal = Math.max(...items.map((d) => Number(d[valueKey])), 1);

  container.innerHTML = items
    .map((item) => {
      const val = Number(item[valueKey]);
      const widthPct = Math.max(4, Math.round((val / maxVal) * 100));
      const formattedVal =
        labelSuffix === "usd" ? formatCurrency(val) : `${val} ${labelSuffix}`;

      return `
        <div class="bar-row">
          <div class="bar-labels">
            <span>${item.producto}</span>
            <strong>${formattedVal}</strong>
          </div>
          <div class="bar-track">
            <div class="bar-fill" style="width: ${widthPct}%"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function renderLowStock(items) {
  if (!lowStockList) return;
  if (items.length === 0) {
    lowStockList.innerHTML = `<p class="card-meta">Sin alertas críticas de stock.</p>`;
    return;
  }

  lowStockList.innerHTML = items
    .map(
      (item) => `
      <div class="stock-item">
        <span>${item.producto} (${item.id_producto})</span>
        <span class="stock-qty">${item.cantidad_existente} u.</span>
      </div>
    `
    )
    .join("");
}

function renderMarginTable(items) {
  if (!marginTableBody) return;
  const sorted = [...items].sort((a, b) => b.utilidad - a.utilidad);

  marginTableBody.innerHTML = sorted
    .map(
      (item) => `
      <tr>
        <td>${item.producto}</td>
        <td>${item.unidades}</td>
        <td>${formatCurrency(item.ingresos)}</td>
        <td>${formatCurrency(item.utilidad)}</td>
        <td>${item.margenPct.toFixed(1)}%</td>
      </tr>
    `
    )
    .join("");
}

async function initDashboard() {
  try {
    const [ventasRes, invRes] = await Promise.all([
      fetch("data/ventas.json"),
      fetch("data/inventario.json")
    ]);

    if (!ventasRes.ok || !invRes.ok) {
      throw new Error("No se pudieron cargar los archivos JSON del proyecto.");
    }

    const [ventas, inventario] = await Promise.all([
      ventasRes.json(),
      invRes.json()
    ]);

    const metrics = buildMetrics(ventas, inventario);
    renderKPIs(metrics);
    renderBars(topIngresosBars, metrics.top5Ingresos, "ingresos", "usd");
    renderLowStock(metrics.bajoStock);
    renderMarginTable(metrics.productosStats);

    const topForecast = [...metrics.productosStats]
      .sort((a, b) => b.estimacionSemanal - a.estimacionSemanal)
      .slice(0, 6);
    renderBars(forecastBars, topForecast, "estimacionSemanal", "u. est.");
  } catch (error) {
    console.error("Error al cargar el dashboard:", error);
    showError(
      "Error cargando datos. Ejecuta el proyecto desde un servidor local (por ejemplo, Live Server en VS Code)."
    );
  }
}

initDashboard();