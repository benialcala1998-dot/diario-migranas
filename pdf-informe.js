"use strict";

// Usa el informe ya renderizado para compartir contenido y cálculos con la vista previa.
function crearPdfInforme(vistaPrevia) {
  const ConstructorPdf = window.jspdf?.jsPDF;
  if (!ConstructorPdf) {
    throw new Error("jsPDF no está disponible");
  }

  const pdf = new ConstructorPdf({ format: "a4", unit: "mm", compress: true });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const margen = 16;
  const limite = alto - 21;
  const estilos = {
    h3: { puntos: 19, paso: 8, antes: 0, despues: 3, fuente: "bold", titulo: true },
    h4: { puntos: 13, paso: 6, antes: 5, despues: 2, fuente: "bold", titulo: true },
    encabezado: { puntos: 10.5, paso: 5, antes: 2, despues: 1, fuente: "bold", titulo: true },
    texto: { puntos: 10.5, paso: 5, antes: 0, despues: 2, fuente: "normal" },
  };
  const bloques = [];

  function agregarBloque(texto, estilo) {
    if (!texto.trim()) return;
    pdf.setFont("helvetica", estilo.fuente);
    pdf.setFontSize(estilo.puntos);
    const textoNormalizado = texto.trim().normalize("NFC").replace(/\n(?:[ \t]*\n){2,}/g, "\n\n");
    const lineas = pdf.splitTextToSize(textoNormalizado, ancho - margen * 2);
    bloques.push({ lineas, estilo });
  }

  function recorrer(elemento) {
    if (elemento.matches("h3, h4")) {
      agregarBloque(elemento.textContent, estilos[elemento.localName]);
      return;
    }
    if (elemento.matches("p")) {
      const esEncabezado = elemento.classList.contains("report-episode-title");
      const texto = esEncabezado
        ? Array.from(elemento.childNodes, (nodo) => nodo.textContent.trim()).join(" · ")
        : elemento.textContent;
      agregarBloque(texto, esEncabezado ? estilos.encabezado : estilos.texto);
      return;
    }
    if (elemento.matches(".report-summary-list")) {
      for (const fila of elemento.children) {
        agregarBloque(`${fila.querySelector("dt").textContent}: ${fila.querySelector("dd").textContent}`, estilos.texto);
      }
      return;
    }
    if (elemento.matches(".report-tags")) {
      agregarBloque(Array.from(elemento.children, (etiqueta) => etiqueta.textContent).join("; "), estilos.texto);
      return;
    }
    for (const hijo of elemento.children) recorrer(hijo);
  }

  recorrer(vistaPrevia);
  let posicion = margen;
  pdf.setProperties({ title: "Informe de seguimiento de migraña" });

  bloques.forEach(({ lineas, estilo }, indice) => {
    const reserva = estilo.titulo ? lineas.length * estilo.paso + estilo.despues : estilo.paso;
    // Conserva juntos los encabezados consecutivos y la primera línea de contenido.
    let espacio = estilo.antes + reserva;
    if (estilo.titulo) {
      for (let siguienteIndice = indice + 1; siguienteIndice < bloques.length; siguienteIndice++) {
        const siguiente = bloques[siguienteIndice];
        espacio += siguiente.estilo.antes + siguiente.estilo.paso;
        if (!siguiente.estilo.titulo) break;
        espacio += (siguiente.lineas.length - 1) * siguiente.estilo.paso + siguiente.estilo.despues;
      }
    }
    if (posicion > margen && posicion + espacio > limite) {
      pdf.addPage();
      posicion = margen;
    } else if (posicion > margen) {
      posicion += estilo.antes;
    }

    pdf.setFont("helvetica", estilo.fuente);
    pdf.setFontSize(estilo.puntos);
    pdf.setTextColor(29, 42, 55);
    lineas.forEach((linea) => {
      if (posicion + estilo.paso > limite) {
        pdf.addPage();
        posicion = margen;
      }
      pdf.text(linea, margen, posicion, { baseline: "top" });
      posicion += estilo.paso;
    });
    posicion += estilo.despues;
  });

  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina++) {
    pdf.setPage(pagina);
    pdf.setDrawColor(180, 191, 199);
    pdf.line(margen, alto - 16, ancho - margen, alto - 16);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(72, 86, 99);
    pdf.text(`Página ${pagina} de ${paginas}`, ancho - margen, alto - 11, { align: "right" });
  }

  return pdf.output("blob");
}
