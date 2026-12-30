"use strict";

// El DOM de la vista previa es la fuente única: respeta periodo y apartados elegidos.
function crearPdfInforme(vistaPrevia) {
  const ConstructorPdf = window.jspdf?.jsPDF;
  if (!ConstructorPdf) throw new Error("jsPDF no está disponible");

  const pdf = new ConstructorPdf({ format: "a4", unit: "mm", compress: true });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const margen = 15, anchoUtil = ancho - 2 * margen;
  const inicio = 25, limite = alto - 23;
  const tinta = [29, 42, 55], secundaria = [75, 91, 103];
  const verde = [32, 99, 99], claro = [237, 246, 245];
  const gris = [244, 246, 248], borde = [202, 215, 218];
  const coloresCobertura = [[182, 91, 87], [66, 134, 130], [130, 144, 155]];
  let y = inicio;
  pdf.setProperties({ title: "Informe de seguimiento de migraña" });

  function fuente(tam = 10, negrita = false, color = tinta) {
    pdf.setFont("helvetica", negrita ? "bold" : "normal");
    pdf.setFontSize(tam);
    pdf.setTextColor(...color);
  }

  function fondo(x, top, w, h, color) {
    pdf.setFillColor(...color);
    pdf.rect(x, top, w, h, "F");
  }

  function textoLimpio(texto) {
    return String(texto ?? "").normalize("NFC").replace(/\r\n?/g, "\n")
      .replace(/\t/g, " ").replace(/\n(?:[ \t]*\n){2,}/g, "\n\n");
  }

  function dividir(texto, w = anchoUtil, tam = 10, negrita = false) {
    fuente(tam, negrita);
    return pdf.splitTextToSize(textoLimpio(texto), w);
  }

  function linea(texto, x, top, tam = 10, negrita = false, color = tinta, align = "left") {
    fuente(tam, negrita, color);
    pdf.text(texto, x, top, { baseline: "top", align });
  }

  function cabecera() {
    fondo(0, 0, ancho, 17, verde);
    linea("DIARIO DE MIGRAÑAS", margen, 5, 11, true, [255, 255, 255]);
    linea("Seguimiento personal", ancho - margen, 5.5, 9.5, false, [255, 255, 255], "right");
  }

  function nuevaPagina() {
    pdf.addPage();
    cabecera();
    y = inicio;
  }

  function asegurar(h) {
    if (y + h > limite && y > inicio) nuevaPagina();
  }

  function parrafo(texto, opciones = {}) {
    const { tam = 10, negrita = false, color = tinta, paso = 4.9, espacio = 2,
      sangria = 0, reserva = 0 } = opciones;
    if (!String(texto).trim()) return;
    const lineas = dividir(texto, anchoUtil - sangria, tam, negrita);
    // Mantiene el título con el comienzo del contenido, sin impedir notas extensas.
    asegurar(Math.min(lineas.length, 2) * paso + espacio + reserva);
    lineas.forEach(l => {
      asegurar(paso);
      linea(l, margen + sangria, y, tam, negrita, color);
      y += paso;
    });
    y += espacio;
  }

  function tituloSeccion(titulo, reserva = 15) {
    const lineas = dividir(titulo, anchoUtil - 10, 12, true);
    const h = Math.max(10, lineas.length * 5.5 + 5);
    asegurar(h + reserva + 3);
    y += 3;
    fondo(margen, y, anchoUtil, h, claro);
    fondo(margen, y, 1.4, h, verde);
    lineas.forEach((l, i) => linea(l, margen + 4, y + 2.5 + i * 5.5, 12, true, verde));
    y += h + 4;
  }

  function resumen(elemento) {
    const filas = Array.from(elemento.children, f => [
      f.querySelector("dt").textContent, f.querySelector("dd").textContent
    ]);
    // Cuatro indicadores principales; debajo, los demás datos con sus denominadores.
    const principales = filas.slice(0, 4);
    if (principales.length) {
      const hueco = 3, w = (anchoUtil - 3 * hueco) / 4;
      const tarjetas = principales.map(([nombre, valor]) => ({
        etiqueta: dividir(nombre, w - 6, 9, true),
        valor: dividir(valor, w - 6, 17, true)
      }));
      const h = Math.max(...tarjetas.map(t => 9 + t.etiqueta.length * 4.2 + t.valor.length * 7.5));
      asegurar(h + 3);
      tarjetas.forEach((t, i) => {
        const x = margen + i * (w + hueco);
        fondo(x, y, w, h, gris);
        fondo(x, y, w, 1.2, verde);
        t.etiqueta.forEach((l, j) => linea(l, x + 3, y + 4 + j * 4.2, 9, true, secundaria));
        t.valor.forEach((l, j) => linea(l, x + 3, y + 6 + t.etiqueta.length * 4.2 + j * 7.5, 17, true, verde));
      });
      y += h + 4;
    }
    const wEtiqueta = 68;
    filas.slice(4).forEach(([etiqueta, valor], i) => {
      const izq = dividir(etiqueta, wEtiqueta - 6, 9.5, true);
      const der = dividir(valor, anchoUtil - wEtiqueta - 6, 9.5);
      const h = Math.max(izq.length, der.length) * 4.8 + 4;
      asegurar(h);
      fondo(margen, y, anchoUtil, h, i % 2 === 0 ? gris : [255, 255, 255]);
      izq.forEach((l, j) => linea(l, margen + 3, y + 2 + j * 4.8, 9.5, true));
      der.forEach((l, j) => linea(l, margen + wEtiqueta + 3, y + 2 + j * 4.8, 9.5));
      y += h;
    });
    y += 3;
  }

  function datosGrafico(figura) {
    return Array.from(figura.querySelectorAll(".report-chart-row"), fila => ({
      etiqueta: fila.dataset.label,
      valor: Number(fila.dataset.value)
    }));
  }

  function alturaGrafico(figura) {
    const filas = datosGrafico(figura);
    return filas.length ? 13 + filas.length * 6.6 : 21;
  }

  function grafico(figura, x, top, w, h) {
    const filas = datosGrafico(figura);
    const cobertura = figura.dataset.chartKind === "cobertura";
    const maximo = Math.max(1, cobertura ? filas.reduce((suma, f) => suma + f.valor, 0) : Math.max(0, ...filas.map(f => f.valor)));
    fondo(x, top, w, h, gris);
    linea(figura.querySelector("figcaption").textContent, x + 4, top + 3, 10, true, verde);
    if (!filas.length) {
      const vacio = figura.querySelector(".report-empty").textContent;
      dividir(vacio, w - 8, 9).forEach((l, i) => linea(l, x + 4, top + 10 + i * 4.3, 9, false, secundaria));
      return;
    }
    const etiquetaW = cobertura ? 57 : 24;
    const barraW = w - etiquetaW - 19;
    filas.forEach((f, i) => {
      const filaY = top + 11 + i * 6.6;
      linea(f.etiqueta, x + 4, filaY, 9);
      fondo(x + etiquetaW, filaY + 1, barraW, 3.2, [220, 228, 230]);
      if (f.valor > 0) fondo(x + etiquetaW, filaY + 1, barraW * f.valor / maximo, 3.2,
        cobertura ? coloresCobertura[i] : verde);
      linea(String(f.valor), x + w - 4, filaY, 9, true, tinta, "right");
    });
  }

  function grupoGraficos(elemento) {
    const figuras = Array.from(elemento.children);
    const hueco = 4, w = (anchoUtil - hueco) / 2;
    const h = Math.max(...figuras.map(alturaGrafico));
    asegurar(h + 3);
    figuras.forEach((f, i) => grafico(f, margen + i * (w + hueco), y, w, h));
    y += h + 4;
  }

  function tabla(elemento) {
    const anchos = [anchoUtil * .34, anchoUtil * .21, anchoUtil * .20, anchoUtil * .25];
    const paso = 4.4, relleno = 2.4;
    const preparar = fila => Array.from(fila.children, (celda, i) =>
      dividir(celda.textContent, anchos[i] - 2 * relleno, 9, fila === elemento.tHead.rows[0]));
    const cab = preparar(elemento.tHead.rows[0]);
    const hCab = Math.max(...cab.map(l => l.length)) * paso + 2 * relleno;
    function pintar(filas, fondoColor, negrita = false) {
      const h = Math.max(...filas.map(l => l.length)) * paso + 2 * relleno;
      fondo(margen, y, anchoUtil, h, fondoColor);
      let x = margen;
      filas.forEach((ls, i) => {
        ls.forEach((l, j) => linea(l, x + relleno, y + relleno + j * paso, 9, negrita, negrita ? [255, 255, 255] : tinta));
        x += anchos[i];
      });
      pdf.setDrawColor(...borde);
      pdf.line(margen, y + h, margen + anchoUtil, y + h);
      y += h;
    }
    asegurar(hCab + 12);
    pintar(cab, verde, true);
    Array.from(elemento.tBodies[0].rows).forEach((fila, i) => {
      let pendientes = preparar(fila);
      while (pendientes.some(l => l.length)) {
        const necesarias = Math.max(...pendientes.map(l => l.length));
        const capacidadPagina = Math.floor((limite - inicio - hCab - 2 * relleno) / paso);
        let disponibles = Math.floor((limite - y - 2 * relleno) / paso);
        if (disponibles < Math.min(necesarias, capacidadPagina)) {
          nuevaPagina();
          pintar(cab, verde, true);
          disponibles = Math.floor((limite - y - 2 * relleno) / paso);
        }
        pintar(pendientes.map(l => l.slice(0, disponibles)), i % 2 ? [255, 255, 255] : gris);
        pendientes = pendientes.map(l => l.slice(disponibles));
      }
    });
    y += 4;
  }

  function textoElemento(elemento) {
    if (elemento.classList.contains("report-episode-title")) {
      return Array.from(elemento.childNodes, nodo => nodo.textContent.trim()).filter(Boolean).join(" · ");
    }
    if (elemento.classList.contains("report-tags")) {
      return Array.from(elemento.children, e => e.textContent).join("; ");
    }
    return elemento.textContent;
  }

  function recogerBloque(elemento, bloques) {
    if (elemento.matches("p, .report-tags")) {
      const titulo = elemento.classList.contains("report-episode-title");
      bloques.push({ texto: textoElemento(elemento), titulo });
      return;
    }
    for (const hijo of elemento.children) recogerBloque(hijo, bloques);
  }

  function ficha(elemento) {
    const bloques = [];
    recogerBloque(elemento, bloques);
    if (!bloques.length) return;
    const titulo = bloques.shift().texto;
    const lineasTitulo = dividir(titulo, anchoUtil - 8, 10.5, true);
    const h = lineasTitulo.length * 5 + 5;
    const resto = bloques.reduce((s, b) => s + dividir(b.texto, anchoUtil - 5, 10, b.titulo).length * 4.9 + 1.8, 0);
    // Una ficha corta no se divide; una extensa continúa de forma natural en otra página.
    asegurar(h + resto + 5 <= limite - inicio ? h + resto + 5 : Math.min(h + 12, limite - inicio));
    if (h + 8 <= limite - inicio) {
      fondo(margen, y, anchoUtil, h, gris);
      fondo(margen, y, 1.25, h, verde);
      lineasTitulo.forEach((l, i) => linea(l, margen + 4, y + 2.5 + i * 5, 10.5, true, verde));
      y += h + 2;
    } else {
      parrafo(titulo, { tam: 10.5, negrita: true, color: verde, paso: 5, espacio: 3, sangria: 4, reserva: 5 });
    }
    bloques.forEach(b => parrafo(b.texto, { negrita: b.titulo, sangria: 5, espacio: 1.8, reserva: b.titulo ? 5 : 0 }));
    y += 3;
  }

  function recorrer(elemento) {
    if (elemento.matches("section") && elemento.children[0]?.matches("h4")) {
      const hijos = Array.from(elemento.children);
      let reserva = 15;
      if (hijos[1]?.matches(".report-summary-list")) reserva = 35;
      if (hijos[2]?.matches(".report-chart-grid")) {
        reserva = 4.9 * dividir(hijos[1].textContent, anchoUtil, 9).length + 4
          + Math.max(...Array.from(hijos[2].children, alturaGrafico));
      }
      tituloSeccion(hijos[0].textContent, reserva);
      hijos.slice(1).forEach(recorrer);
    } else if (elemento.matches("h3")) {
      parrafo(elemento.textContent, { tam: 19, negrita: true, paso: 8, espacio: 4, reserva: 12 });
    } else if (elemento.matches("h4")) {
      tituloSeccion(elemento.textContent);
    } else if (elemento.matches(".report-summary-list")) {
      resumen(elemento);
    } else if (elemento.matches(".report-chart-grid")) {
      grupoGraficos(elemento);
    } else if (elemento.matches(".report-chart")) {
      const h = alturaGrafico(elemento);
      asegurar(h + 3);
      grafico(elemento, margen, y, anchoUtil, h);
      y += h + 4;
    } else if (elemento.matches(".report-data-table")) {
      tabla(elemento);
    } else if (elemento.matches(".report-episode, .report-med")) {
      ficha(elemento);
    } else if (elemento.matches("p, .report-tags")) {
      const meta = elemento.classList.contains("report-meta");
      const titulo = elemento.classList.contains("report-episode-title");
      parrafo(textoElemento(elemento), { tam: meta ? 9 : 10, color: meta ? secundaria : tinta,
        negrita: titulo, espacio: 2, reserva: titulo ? 5 : 0 });
    } else {
      for (const hijo of elemento.children) recorrer(hijo);
    }
  }

  cabecera();
  recorrer(vistaPrevia);
  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf.setPage(pagina);
    pdf.setDrawColor(...borde);
    pdf.line(margen, alto - 17, ancho - margen, alto - 17);
    linea("Informe descriptivo · Datos declarados por la persona usuaria", margen, alto - 12, 8, false, secundaria);
    linea(`Página ${pagina} de ${paginas}`, ancho - margen, alto - 12, 8, false, secundaria, "right");
  }
  return pdf.output("blob");
}
