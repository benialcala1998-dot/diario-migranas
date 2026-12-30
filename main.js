"use strict";

/* ============================================================
   Diario de Migrañas
   Navegación, registro local, calendario, estadísticas e informes.
   ============================================================ */

/* ---------- Navegación entre secciones ---------- */

const titulosPorSeccion = {
  inicio: "Inicio",
  registrar: "Registrar episodio",
  calendario: "Calendario",
  estadisticas: "Estadísticas",
  informes: "Informes",
  ajustes: "Ajustes",
};

const enlacesNavegacion = document.querySelectorAll("[data-section-link]");
const secciones = document.querySelectorAll("[data-section]");

// Última modalidad de interacción: permite distinguir el teclado del tacto
// o el ratón para no dibujar el contorno de foco tras pulsaciones táctiles.
let ultimoModoEsTeclado = false;

window.addEventListener(
  "pointerdown",
  () => {
    ultimoModoEsTeclado = false;
    document.documentElement.dataset.modo = "puntero";
  },
  { passive: true }
);

window.addEventListener("keydown", (evento) => {
  if (
    evento.key === "Tab" ||
    evento.key === "Enter" ||
    evento.key === " " ||
    evento.key.startsWith("Arrow")
  ) {
    ultimoModoEsTeclado = true;
    document.documentElement.dataset.modo = "teclado";
  }
});

function mostrarSeccion(idSeccion, opciones = {}) {
  const { moverFoco = false, actualizarHash = false } = opciones;
  const idValida = esValorConocido(titulosPorSeccion, idSeccion) ? idSeccion : "inicio";

  // Mostrar solo la sección elegida y marcar su enlace como activo.
  // No se toca el formulario: al volver, sus valores se conservan.
  secciones.forEach((seccion) => {
    seccion.hidden = seccion.dataset.section !== idValida;
  });

  enlacesNavegacion.forEach((enlace) => {
    const esActual = enlace.dataset.sectionLink === idValida;
    enlace.classList.toggle("is-active", esActual);
    if (esActual) {
      enlace.setAttribute("aria-current", "page");
    } else {
      enlace.removeAttribute("aria-current");
    }
  });

  document.title = `${titulosPorSeccion[idValida]} · Diario de Migrañas`;

  if (actualizarHash && window.location.hash !== `#${idValida}`) {
    window.history.pushState(null, "", `#${idValida}`);
  }

  if (idValida === "calendario") {
    mensajeDiaSinMigrana.textContent = "";
    renderizarCalendario();
  }
  if (idValida === "estadisticas") renderizarEstadisticas();
  if (idValida === "informes") renderizarInforme();

  window.scrollTo({ top: 0, behavior: "auto" });

  // Al usar la navegación, el foco va al título de la nueva sección.
  if (moverFoco) {
    const tituloSeccion = document.querySelector(
      `[data-section="${idValida}"] h2`
    );
    if (tituloSeccion) {
      tituloSeccion.focus({ preventScroll: true });
    }
  }
}

// Todos los enlaces con data-section-link cambian de sección sin recargar.
// El foco solo se mueve al título tras activación con teclado
// (un clic de teclado llega con detail === 0), no tras pulsaciones táctiles.
enlacesNavegacion.forEach((enlace) => {
  enlace.addEventListener("click", (evento) => {
    if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
    evento.preventDefault();
    const esActivacionTeclado =
      evento.detail === 0 || ultimoModoEsTeclado;
    mostrarSeccion(enlace.dataset.sectionLink, {
      moverFoco: esActivacionTeclado,
      actualizarHash: true,
    });
  });
});

// Botones atrás/adelante del navegador y enlaces directos con #seccion.
window.addEventListener("hashchange", () => {
  mostrarSeccion(window.location.hash.slice(1));
});

/* ---------- Modo oscuro / modo claro ---------- */

// Debe coincidir con la clave leída por el script inicial del <head>.
const CLAVE_TEMA = "diario-de-migranas:tema:v1";

const botonTema = document.getElementById("theme-toggle");

function actualizarBotonTema() {
  const esOscuro = document.documentElement.dataset.theme === "dark";
  const etiqueta = esOscuro ? "Modo claro" : "Modo oscuro";

  botonTema.setAttribute("aria-pressed", String(esOscuro));
  botonTema.setAttribute("aria-label", `Activar ${etiqueta.toLowerCase()}`);
  botonTema.querySelector(".theme-toggle-label").textContent = etiqueta;
}

botonTema.addEventListener("click", () => {
  const temaActual = document.documentElement.dataset.theme;
  const temaNuevo = temaActual === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = temaNuevo;
  actualizarBotonTema();

  // Guardar la preferencia. Si no se puede, el tema se mantiene esta sesión.
  try {
    window.localStorage.setItem(CLAVE_TEMA, temaNuevo);
  } catch (error) {
    // Sin almacenamiento disponible: se conserva solo el tema de la sesión.
  }
});

// El tema inicial ya lo fija el pequeño script del <head>.
actualizarBotonTema();

/* ---------- Registro de episodios (persistencia local) ---------- */

const formulario = document.getElementById("episode-form");
const mensajeFormulario = document.getElementById("form-message");
const mensajeSesion = document.getElementById("session-message");
const alertaAlmacenamiento = document.getElementById("storage-alert");
const textoAlertaAlmacenamiento = document.getElementById("storage-alert-text");
const fechaInicioInput = document.getElementById("episode-date");
const horaInicioInput = document.getElementById("episode-time");
const finGrupo = document.getElementById("end-field-group");
const finFechaInput = document.getElementById("episode-end-date");
const finHoraInput = document.getElementById("episode-end-time");
const intensidadInput = document.getElementById("episode-intensity");
const intensidadOutput = document.getElementById("intensity-output");
const observacionesInput = document.getElementById("episode-observations");
const contadorObservaciones = document.getElementById("observations-counter");
const duracionValor = document.getElementById("duration-preview-value");
const duracionAyuda = document.getElementById("duration-preview-help");
const bannerEdicion = document.getElementById("editing-banner");
const resumenEdicion = document.getElementById("editing-summary");
const botonReiniciar = document.getElementById("form-reset-button");
const textoBotonGuardar = document.getElementById("submit-button-text");
const listaSesion = document.getElementById("session-list");
const listaVacia = document.getElementById("session-list-empty");
const contadorEpisodios = document.getElementById("episode-count");
const ultimoPill = document.getElementById("last-episode-pill");
const ultimoVacio = document.getElementById("last-episode-empty");
const ultimoContenido = document.getElementById("last-episode-content");
const ultimoFecha = document.getElementById("last-episode-date");
const ultimoIntensidad = document.getElementById("last-episode-intensity");
const ultimoDuracion = document.getElementById("last-episode-duration");
const ultimoEstado = document.getElementById("last-episode-status-value");
const botonEditarUltimo = document.getElementById("last-episode-edit");
const estadoInputs = document.querySelectorAll('input[name="estado"]');
const detallesDesencadenantes = document.getElementById("triggers-details");
const listaDesencadenantesPersonalizados = document.getElementById(
  "custom-triggers-list"
);
const entradaDesencadenantePersonalizado = document.getElementById(
  "custom-trigger-input"
);
const botonAnadirDesencadenante = document.getElementById("add-trigger-button");
const detallesMedicamentos = document.getElementById("medications-details");
const listaMedicamentos = document.getElementById("medication-list");
const plantillaMedicamento = document.getElementById("medication-template");
const botonAnadirMedicamento = document.getElementById(
  "add-medication-button"
);

// Copia de trabajo en memoria; la persistencia es localStorage (ver cargar/persistir).
const episodios = [];
const diasSinMigrana = new Set();
let episodioEnEdicionId = null;
let datosOriginalesEdicion = null;

const textosAura = {
  si: "Sí",
  no: "No",
  no_estoy_seguro: "No estoy seguro",
};

const textosImpacto = {
  ninguno: "Ninguno",
  limitado: "Limitado",
  incapacidad: "Incapacidad para realizar las actividades habituales",
};

const textosSintomas = {
  nauseas: "Náuseas",
  vomitos: "Vómitos",
  fotofobia: "Fotofobia",
  fonofobia: "Fonofobia",
  "alteraciones-visuales": "Alteraciones visuales",
  mareos: "Mareos",
  "dolor-cervical": "Dolor cervical",
};

const textosAlivio = {
  ninguno: "Ninguno",
  parcial: "Parcial",
  completo: "Completo",
  pendiente: "Pendiente de valorar",
};

const DESENCADENANTES_PREDEFINIDOS = [
  "Estrés",
  "Falta de sueño",
  "Exceso de sueño",
  "Cambios meteorológicos",
  "Luces intensas",
  "Ruido",
  "Esfuerzo físico",
  "Ayuno o comidas irregulares",
  "Deshidratación",
  "Determinados alimentos",
  "Alcohol",
  "Cambios hormonales",
  "Otros",
  "Desconocido",
];

/* ---------- Utilidades de fecha y hora ---------- */

function completarConCero(valor) {
  return String(valor).padStart(2, "0");
}

// Convierte una fecha a los valores que esperan los inputs date/time (hora local).
function formatearParaInput(fecha) {
  return {
    fecha: `${fecha.getFullYear()}-${completarConCero(fecha.getMonth() + 1)}-${completarConCero(fecha.getDate())}`,
    hora: `${completarConCero(fecha.getHours())}:${completarConCero(fecha.getMinutes())}`,
  };
}

function obtenerAhoraISO() {
  const ahora = formatearParaInput(new Date());
  return `${ahora.fecha}T${ahora.hora}`;
}

function combinarFechaYHora(fecha, hora) {
  return fecha && hora ? `${fecha}T${hora}` : "";
}

function separarFechaYHora(fechaHoraISO) {
  if (!fechaHoraISO) {
    return { fecha: "", hora: "" };
  }
  const [fecha, hora = ""] = fechaHoraISO.split("T");
  return { fecha, hora };
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatearFechaHora(fechaHoraISO) {
  const fecha = new Date(fechaHoraISO);
  const texto = fecha.toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
  return capitalizar(texto);
}

function generarIdentificadorUnico() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `episodio-${Date.now()}-${Math.floor(Math.random() * 1000000000)}`;
}

/* ---------- Persistencia en localStorage ---------- */

const CLAVE_PERFILES = "diario-de-migranas:perfiles:v1";
const CLAVE_PERFIL_ACTIVO = "diario-de-migranas:perfil-activo:v1";
const CLAVE_AJUSTES_LECTURA = "diario-de-migranas:lectura:v1";
const PERFIL_ORIGINAL = "original";
const perfilOriginal = () => ({ id: PERFIL_ORIGINAL, nombre: "Mi perfil" });

function leerPerfilesLocales() {
  const bruto = window.localStorage.getItem(CLAVE_PERFILES);
  if (bruto === null) return [perfilOriginal()];
  const lista = JSON.parse(bruto);
  if (!Array.isArray(lista) || !lista.length || lista.length > 50 ||
      !lista.every(p => p && typeof p.id === "string" && /^(original|perfil-[a-zA-Z0-9-]+)$/.test(p.id) &&
        typeof p.nombre === "string" && p.nombre.trim().length > 0 && p.nombre.length <= 60) ||
      new Set(lista.map(p => p.id)).size !== lista.length ||
      !lista.some(p => p.id === PERFIL_ORIGINAL)) throw new Error("Perfiles no válidos");
  return lista.map(p => ({id:p.id,nombre:p.nombre}));
}

let perfilesLocales = [perfilOriginal()];
let errorPerfilesLocales = false;
let perfilActivoId = PERFIL_ORIGINAL;
try {
  perfilesLocales = leerPerfilesLocales();
  const seleccionado = window.localStorage.getItem(CLAVE_PERFIL_ACTIVO);
  if (perfilesLocales.some(p=>p.id === seleccionado)) perfilActivoId = seleccionado;
} catch (error) { errorPerfilesLocales = true; }

// La sesión conserva su perfil fijo. La aplicación anterior sigue leyendo
// exactamente las mismas claves para el perfil original.
function claveDelPerfil(base, id) {
  return id === PERFIL_ORIGINAL ? base : base + ":perfil:" + id;
}
const CLAVE_HISTORIAL = claveDelPerfil("diario-de-migranas:historial:v3", perfilActivoId);
const CLAVE_EPISODIOS = claveDelPerfil("diario-de-migranas:episodios:v2",perfilActivoId);
const CLAVE_EPISODIOS_V1 = claveDelPerfil("diario-de-migranas:episodios:v1",perfilActivoId);
const PREFIJO_CLAVE_RESPALDO = claveDelPerfil("diario-de-migranas:episodios-corruptos:v1",perfilActivoId);
const PREFIJO_CLAVE_RESPALDO_MIGRACION = claveDelPerfil("diario-de-migranas:respaldo-v1",perfilActivoId);

// Datos guardados que no se pudieron leer (aún sin sustituir ni respaldar).
let datosCorruptosPendientes = null;
let respaldoCorruptoCreado = false;
// Cambios aplicados en la sesión que todavía no se han podido guardar.
let hayCambiosPendientesDeGuardar = false;
let almacenamientoNoDisponible = false;
let almacenamientoCambio = false;
const lecturasInicialesEpisodios = new Map();
// Migración v1 -> v2 pendiente de completar (la v1 se conserva intacta).
let migracionPendiente = false;
let crudoV1PendienteMigracion = null;
let respaldoMigracionCreado = false;

function actualizarAlertaAlmacenamiento() {
  if (almacenamientoCambio) {
    textoAlertaAlmacenamiento.textContent =
      "El historial guardado ha cambiado desde que abriste esta vista. " +
      "No se sobrescribirá. Si hiciste cambios sin guardar, descarga una copia JSON antes de recargar.";
    alertaAlmacenamiento.hidden = false;
  } else if (datosCorruptosPendientes !== null) {
    textoAlertaAlmacenamiento.textContent =
      "No se han podido leer los datos guardados en este navegador. No se han borrado: " +
      "antes de guardar nuevos registros se creará una copia de seguridad y se te pedirá " +
      "autorización para sustituir los datos actuales.";
    alertaAlmacenamiento.hidden = false;
  } else if (migracionPendiente) {
    textoAlertaAlmacenamiento.textContent =
      "La migración de tus datos está pendiente. Tus registros originales " +
      "se conservan intactos; se reintentará al guardar el siguiente cambio.";
    alertaAlmacenamiento.hidden = false;
  } else if (hayCambiosPendientesDeGuardar) {
    textoAlertaAlmacenamiento.textContent =
      "Hay cambios que todavía no se han podido guardar permanentemente en este dispositivo. " +
      "Se reintentará el guardado con el siguiente cambio; mientras tanto, podrían perderse " +
      "al cerrar la aplicación.";
    alertaAlmacenamiento.hidden = false;
  } else if (almacenamientoNoDisponible) {
    textoAlertaAlmacenamiento.textContent =
      "No se ha podido acceder al almacenamiento local de este navegador. " +
      "Los cambios se conservarán solo en esta vista. Si necesitas conservarlos, descarga una copia JSON antes de recargar.";
    alertaAlmacenamiento.hidden = false;
  } else {
    textoAlertaAlmacenamiento.textContent = "";
    alertaAlmacenamiento.hidden = true;
  }
}

function esValorConocido(textos, valor) {
  return Object.prototype.hasOwnProperty.call(textos, valor);
}

function esMedicamentoValido(medicamento, idsTomas) {
  if (!medicamento || typeof medicamento !== "object") {
    return false;
  }
  if (typeof medicamento.id !== "string" || medicamento.id === "") {
    return false;
  }
  if (idsTomas.has(medicamento.id)) {
    return false;
  }
  idsTomas.add(medicamento.id);

  if (
    typeof medicamento.nombre !== "string" ||
    medicamento.nombre.trim() === "" ||
    medicamento.nombre.length > 80
  ) {
    return false;
  }
  if (typeof medicamento.dosis !== "string" || medicamento.dosis.length > 30) {
    return false;
  }
  if (typeof medicamento.unidad !== "string" || medicamento.unidad.length > 20) {
    return false;
  }
  if (medicamento.fechaHora !== null) {
    if (typeof medicamento.fechaHora !== "string") {
      return false;
    }
    const fechaHora = new Date(medicamento.fechaHora);
    if (Number.isNaN(fechaHora.getTime())) {
      return false;
    }
  }
  if (
    !["ninguno", "parcial", "completo", "pendiente"].includes(
      medicamento.alivio
    )
  ) {
    return false;
  }
  if (
    medicamento.tiempoHastaAlivioMinutos !== null &&
    (!Number.isInteger(medicamento.tiempoHastaAlivioMinutos) ||
      medicamento.tiempoHastaAlivioMinutos < 0)
  ) {
    return false;
  }
  if (
    typeof medicamento.efectosSecundarios !== "string" ||
    medicamento.efectosSecundarios.length > 300
  ) {
    return false;
  }

  return (
    typeof medicamento.observaciones === "string" &&
    medicamento.observaciones.length <= 500
  );
}

function esEpisodioValido(episodio, esVersion1 = false) {
  if (!episodio || typeof episodio !== "object") {
    return false;
  }
  if (typeof episodio.id !== "string" || episodio.id === "") {
    return false;
  }
  if (typeof episodio.inicio !== "string") {
    return false;
  }

  const inicio = new Date(episodio.inicio);
  if (Number.isNaN(inicio.getTime())) {
    return false;
  }

  if (episodio.estado === "en_curso") {
    if (episodio.fin !== null) {
      return false;
    }
  } else if (episodio.estado === "finalizado") {
    if (typeof episodio.fin !== "string") {
      return false;
    }
    const fin = new Date(episodio.fin);
    if (Number.isNaN(fin.getTime()) || fin < inicio) {
      return false;
    }
  } else {
    return false;
  }

  if (
    !Number.isInteger(episodio.intensidad) ||
    episodio.intensidad < 1 ||
    episodio.intensidad > 10
  ) {
    return false;
  }

  if (
    episodio.aura !== null &&
    !esValorConocido(textosAura, episodio.aura)
  ) {
    return false;
  }

  if (
    !Array.isArray(episodio.sintomas) ||
    episodio.sintomas.some(
      (sintoma) =>
        typeof sintoma !== "string" ||
        !esValorConocido(textosSintomas, sintoma)
    )
  ) {
    return false;
  }

  if (
    episodio.impacto !== null &&
    !esValorConocido(textosImpacto, episodio.impacto)
  ) {
    return false;
  }

  if (typeof episodio.observaciones !== "string") {
    return false;
  }

  // En v1 los campos nuevos pueden no existir (se rellenan al migrar).
  const tieneMedicamentos = episodio.medicamentos !== undefined;
  const tieneDesencadenantes =
    episodio.posiblesDesencadenantes !== undefined;
  if (esVersion1 && !tieneMedicamentos && !tieneDesencadenantes) {
    return true;
  }

  if (
    !Array.isArray(episodio.medicamentos) ||
    !Array.isArray(episodio.posiblesDesencadenantes)
  ) {
    return false;
  }

  const idsTomas = new Set();
  for (const medicamento of episodio.medicamentos) {
    if (!esMedicamentoValido(medicamento, idsTomas)) {
      return false;
    }
  }

  const desencadenantesVistos = new Set();
  for (const desencadenante of episodio.posiblesDesencadenantes) {
    if (
      typeof desencadenante !== "string" ||
      desencadenante.trim() === "" ||
      desencadenante.length > 80
    ) {
      return false;
    }
    const clave = desencadenante.trim().toLowerCase();
    if (desencadenantesVistos.has(clave)) {
      return false;
    }
    desencadenantesVistos.add(clave);
  }

  if (
    episodio.posiblesDesencadenantes.includes("Desconocido") &&
    episodio.posiblesDesencadenantes.length > 1
  ) {
    return false;
  }

  return true;
}

function normalizarMedicamento(medicamento) {
  return {
    id: medicamento.id,
    nombre: medicamento.nombre,
    dosis: medicamento.dosis,
    unidad: medicamento.unidad,
    fechaHora: medicamento.fechaHora ?? null,
    alivio: medicamento.alivio,
    tiempoHastaAlivioMinutos:
      medicamento.tiempoHastaAlivioMinutos ?? null,
    efectosSecundarios: medicamento.efectosSecundarios,
    observaciones: medicamento.observaciones,
  };
}

function normalizarEpisodio(episodio) {
  return {
    id: episodio.id,
    inicio: episodio.inicio,
    fin: episodio.fin,
    estado: episodio.estado,
    intensidad: episodio.intensidad,
    aura: episodio.aura,
    sintomas: [...episodio.sintomas],
    impacto: episodio.impacto,
    observaciones: episodio.observaciones,
    medicamentos: (episodio.medicamentos ?? []).map(normalizarMedicamento),
    posiblesDesencadenantes: [...(episodio.posiblesDesencadenantes ?? [])],
  };
}

function leerClaveAlmacenamiento(clave) {
  try {
    const crudo = window.localStorage.getItem(clave);
    return { estado: crudo === null ? "ausente" : "ok", crudo };
  } catch (error) {
    return { estado: "error", crudo: null };
  }
}

// Analiza un texto guardado sin tocar el almacenamiento.
function analizarEpisodiosGuardados(crudo, esVersion1) {
  let datos;
  try {
    datos = JSON.parse(crudo);
  } catch (error) {
    return { valido: false, episodios: [] };
  }

  const idsVistos = new Set();
  const esValido =
    Array.isArray(datos) &&
    datos.every((episodio) => {
      if (
        !esEpisodioValido(episodio, esVersion1) ||
        idsVistos.has(episodio.id)
      ) {
        return false;
      }
      idsVistos.add(episodio.id);
      return true;
    });

  return {
    valido: esValido,
    episodios: esValido ? datos.map(normalizarEpisodio) : [],
  };
}

// Verifica leyendo de nuevo el historial v3 escrito, comparando todos los campos.
function verificarEpisodiosGuardados() {
  const lectura = leerClaveAlmacenamiento(CLAVE_HISTORIAL);
  if (lectura.estado !== "ok") {
    return false;
  }
  const analisis = analizarHistorialV3(lectura.crudo);
  // Se comparan ambos lados normalizados (todos los campos), porque el
  // orden de las claves en los objetos creados desde el formulario puede
  // diferir del orden canónico sin que los datos sean distintos.
  return (
    analisis.valido &&
    JSON.stringify(analisis.episodios) ===
      JSON.stringify(episodios.map(normalizarEpisodio)) &&
    JSON.stringify(analisis.diasSinMigrana) === JSON.stringify([...diasSinMigrana].sort())
  );
}

// Completa la migración desde v1 cuando no hay datos corruptos:
// respaldo del texto v1 original, escritura v3 y verificación completa.
// La clave v1 se conserva intacta.
function completarMigracion() {
  if (!migracionPendiente || datosCorruptosPendientes !== null) {
    return false;
  }
  return persistirEpisodios();
}

// Recupera los episodios guardados, con precedencia de la v2 activa.
// Si los datos no son válidos, no se tocan: quedan pendientes de
// respaldo y autorización antes de sustituirlos.
function cargarEpisodiosGuardados() {
  const lecturaV3 = leerClaveAlmacenamiento(CLAVE_HISTORIAL);
  if (lecturaV3.estado === "error") {
    almacenamientoNoDisponible = true;
    actualizarAlertaAlmacenamiento();
    return;
  }
  lecturasInicialesEpisodios.set(CLAVE_HISTORIAL, lecturaV3.crudo);
  if (lecturaV3.estado === "ok") {
    const analisis = analizarHistorialV3(lecturaV3.crudo);
    if (analisis.valido) {
      analisis.episodios.forEach(episodio => episodios.push(episodio));
      analisis.diasSinMigrana.forEach(dia => diasSinMigrana.add(dia));
    } else {
      datosCorruptosPendientes = lecturaV3.crudo;
    }
    actualizarAlertaAlmacenamiento();
    return;
  }
  const lecturaV2 = leerClaveAlmacenamiento(CLAVE_EPISODIOS);

  if (lecturaV2.estado === "error") {
    almacenamientoNoDisponible = true;
    actualizarAlertaAlmacenamiento();
    return;
  }
  lecturasInicialesEpisodios.set(CLAVE_EPISODIOS, lecturaV2.crudo);

  if (lecturaV2.estado === "ok") {
    const analisisV2 = analizarEpisodiosGuardados(lecturaV2.crudo, false);

    if (analisisV2.valido) {
      // v2 es el almacenamiento activo; la v1 conservada no se toca.
      analisisV2.episodios.forEach((episodio) => episodios.push(episodio));
      actualizarAlertaAlmacenamiento();
      return;
    }

    // v2 corrupta: se conserva tal cual y se busca una v1 válida de apoyo.
    datosCorruptosPendientes = lecturaV2.crudo;

    const lecturaV1 = leerClaveAlmacenamiento(CLAVE_EPISODIOS_V1);
    if (lecturaV1.estado !== "error") {
      lecturasInicialesEpisodios.set(CLAVE_EPISODIOS_V1, lecturaV1.crudo);
    } else {
      almacenamientoNoDisponible = true;
    }
    if (lecturaV1.estado === "ok") {
      const analisisV1 = analizarEpisodiosGuardados(lecturaV1.crudo, true);
      if (analisisV1.valido) {
        crudoV1PendienteMigracion = lecturaV1.crudo;
        migracionPendiente = true;
        analisisV1.episodios.forEach((episodio) => episodios.push(episodio));
      }
    }

    actualizarAlertaAlmacenamiento();
    return;
  }

  // No hay v2: se intenta migrar desde la v1, si existe y es válida.
  const lecturaV1 = leerClaveAlmacenamiento(CLAVE_EPISODIOS_V1);

  if (lecturaV1.estado === "error") {
    almacenamientoNoDisponible = true;
    actualizarAlertaAlmacenamiento();
    return;
  }
  lecturasInicialesEpisodios.set(CLAVE_EPISODIOS_V1, lecturaV1.crudo);

  if (lecturaV1.estado === "ausente") {
    actualizarAlertaAlmacenamiento();
    return;
  }

  const analisisV1 = analizarEpisodiosGuardados(lecturaV1.crudo, true);

  if (!analisisV1.valido) {
    datosCorruptosPendientes = lecturaV1.crudo;
    actualizarAlertaAlmacenamiento();
    return;
  }

  crudoV1PendienteMigracion = lecturaV1.crudo;
  migracionPendiente = true;
  analisisV1.episodios.forEach((episodio) => episodios.push(episodio));

  // Migración inmediata si no hay corrupción que autorizar.
  completarMigracion();
}

// Guarda episodios y días sin migraña en el historial v3 del perfil.
// Si había datos corruptos, primero crea una copia de respaldo y pide
// autorización expresa antes de sustituirlos. Si la migración desde v1 está
// pendiente, crea antes el respaldo de la v1 y verifica todos los campos
// al leer de nuevo el historial v3. Las claves antiguas se conservan.
function almacenamientoCoincide(almacenamiento) {
  if (almacenamientoNoDisponible) return false;
  almacenamientoCambio = [...lecturasInicialesEpisodios].some(
    ([clave, crudo]) => almacenamiento.getItem(clave) !== crudo
  );
  return !almacenamientoCambio;
}

// Una sola escritura atómica por perfil; las claves v1/v2 se conservan intactas.
function guardarHistorialActivo(almacenamiento, historial, dias = diasSinMigrana) {
  const crudo = JSON.stringify({
    version: 3,
    episodios: historial.map(normalizarEpisodio),
    diasSinMigrana: filtrarDiasSinMigrana(dias, historial),
  });
  almacenamiento.setItem(CLAVE_HISTORIAL, crudo);
  lecturasInicialesEpisodios.set(CLAVE_HISTORIAL, crudo);
  lecturasInicialesEpisodios.delete(CLAVE_EPISODIOS);
  lecturasInicialesEpisodios.delete(CLAVE_EPISODIOS_V1);
}

function validarDiasSinMigrana(lista) {
  if (!Array.isArray(lista) || new Set(lista).size !== lista.length) return false;
  const hoy = claveDia(new Date());
  return lista.every(dia => typeof dia === "string" && parsearFechaLocal(dia) !== null && dia <= hoy);
}

// Misma convención [inicio, fin) del calendario; un episodio de duración cero cuenta.
function diaTieneEpisodio(clave, historial = episodios) {
  const desde = parsearFechaLocal(clave);
  const hasta = sumarDiasLocales(desde, 1);
  return historial.some(episodio => {
    const inicio = new Date(episodio.inicio);
    const fin = obtenerFinEfectivo(episodio);
    return fin <= inicio ? inicio >= desde && inicio < hasta : inicio < hasta && fin > desde;
  });
}

function filtrarDiasSinMigrana(dias, historial = episodios) {
  return [...new Set(dias)].filter(dia => !diaTieneEpisodio(dia, historial)).sort();
}

function reconciliarDiasSinMigrana() {
  const validos = filtrarDiasSinMigrana(diasSinMigrana);
  const retirados = diasSinMigrana.size - validos.length;
  diasSinMigrana.clear();
  validos.forEach(dia => diasSinMigrana.add(dia));
  return retirados;
}

function analizarHistorialV3(crudo) {
  try {
    const datos = JSON.parse(crudo);
    if (datos?.version !== 3 || !validarDiasSinMigrana(datos.diasSinMigrana)) return { valido: false };
    const analisis = analizarEpisodiosGuardados(JSON.stringify(datos.episodios), false);
    if (!analisis.valido) return { valido: false };
    return { ...analisis, diasSinMigrana: filtrarDiasSinMigrana(datos.diasSinMigrana, analisis.episodios) };
  } catch (error) {
    return { valido: false };
  }
}

function persistirEpisodios() {
  try {
    const almacenamiento = window.localStorage;
    if (!almacenamientoCoincide(almacenamiento)) {
      actualizarAlertaAlmacenamiento();
      return false;
    }
    if (datosCorruptosPendientes !== null) {
      if (!respaldoCorruptoCreado) {
        window.localStorage.setItem(
          `${PREFIJO_CLAVE_RESPALDO}:${Date.now()}`,
          datosCorruptosPendientes
        );
        respaldoCorruptoCreado = true;
      }

      const autorizaSustituir = window.confirm(
        "Existen datos guardados en este navegador que no se pudieron leer. " +
          "Se ha creado una copia de seguridad de esos datos. " +
          "¿Quieres sustituirlos por los registros actuales? Si cancelas, " +
          "los cambios no se guardarán permanentemente."
      );

      if (!autorizaSustituir) {
        hayCambiosPendientesDeGuardar = true;
        actualizarAlertaAlmacenamiento();
        return false;
      }

    }

    if (migracionPendiente && !respaldoMigracionCreado) {
      if (crudoV1PendienteMigracion === null) {
        throw new Error("Falta el texto v1 original para respaldar");
      }
      window.localStorage.setItem(
        `${PREFIJO_CLAVE_RESPALDO_MIGRACION}:${Date.now()}`,
        crudoV1PendienteMigracion
      );
      respaldoMigracionCreado = true;
    }

    if (!almacenamientoCoincide(almacenamiento)) {
      actualizarAlertaAlmacenamiento();
      return false;
    }
    guardarHistorialActivo(almacenamiento, episodios);
    datosCorruptosPendientes = null;
    respaldoCorruptoCreado = false;

    if (migracionPendiente && !verificarEpisodiosGuardados()) {
      throw new Error("La verificación de la migración ha fallado");
    }
  } catch (error) {
    hayCambiosPendientesDeGuardar = true;
    actualizarAlertaAlmacenamiento();
    return false;
  }

  migracionPendiente = false;
  crudoV1PendienteMigracion = null;
  respaldoMigracionCreado = false;
  hayCambiosPendientesDeGuardar = false;
  almacenamientoNoDisponible = false;
  actualizarAlertaAlmacenamiento();
  return true;
}

/* ---------- Duración automática ---------- */

// Duración en minutos desde el inicio hasta la finalización,
// o hasta ahora si el episodio sigue en curso. Sin límite de horas.
function calcularDuracionMinutos(inicio, fin) {
  const diferencia = (fin ? new Date(fin) : new Date()) - new Date(inicio);
  if (Number.isNaN(diferencia) || diferencia < 0) {
    return null;
  }
  return Math.floor(diferencia / 60000);
}

function formatearDuracion(minutos) {
  if (minutos === null || minutos === undefined) {
    return "—";
  }
  const dias = Math.floor(minutos / 1440);
  const horas = Math.floor((minutos % 1440) / 60);
  const restoMinutos = minutos % 60;

  if (dias > 0) {
    return `${dias} d ${horas} h`;
  }
  if (horas > 0) {
    return restoMinutos > 0 ? `${horas} h ${restoMinutos} min` : `${horas} h`;
  }
  return `${restoMinutos} min`;
}

/* ---------- Lectura y validación del formulario ---------- */

function obtenerValorRadio(nombre) {
  const marcado = document.querySelector(`input[name="${nombre}"]:checked`);
  return marcado ? marcado.value : null;
}

function marcarRadio(nombre, valor) {
  document.querySelectorAll(`input[name="${nombre}"]`).forEach((input) => {
    input.checked = input.value === valor;
  });
}

function leerDatosFormulario() {
  const estaFinalizado = obtenerValorRadio("estado") === "finalizado";

  return {
    inicio: combinarFechaYHora(fechaInicioInput.value, horaInicioInput.value),
    fin: estaFinalizado
      ? combinarFechaYHora(finFechaInput.value, finHoraInput.value)
      : null,
    estado: estaFinalizado ? "finalizado" : "en_curso",
    intensidad: Number(intensidadInput.value),
    aura: obtenerValorRadio("aura"),
    sintomas: [...document.querySelectorAll('input[name="sintomas"]:checked')].map(
      (input) => input.value
    ),
    impacto: obtenerValorRadio("impacto"),
    medicamentos: leerMedicamentosFormulario(),
    posiblesDesencadenantes: leerDesencadenantesFormulario(),
    observaciones: observacionesInput.value.trim(),
  };
}

/* ---------- Medicación y desencadenantes del formulario ---------- */

function normalizarTextoDesencadenante(texto) {
  return texto.trim().replace(/\s+/g, " ");
}

function crearPastillaDesencadenante(texto) {
  const etiqueta = document.createElement("label");
  etiqueta.className = "symptom-option";

  const input = document.createElement("input");
  input.type = "checkbox";
  input.name = "desencadenantes";
  input.value = texto;

  const textoVisible = document.createElement("span");
  textoVisible.textContent = texto;

  etiqueta.append(input, textoVisible);
  return etiqueta;
}

// Las sugerencias personalizadas proceden solo de los registros locales.
function recopilarDesencadenantesPersonalizados() {
  const vistos = new Map();

  episodios.forEach((episodio) => {
    (episodio.posiblesDesencadenantes || []).forEach((desencadenante) => {
      const texto = normalizarTextoDesencadenante(desencadenante);
      const clave = texto.toLowerCase();
      const esPredefinido = DESENCADENANTES_PREDEFINIDOS.some(
        (predefinido) => predefinido.toLowerCase() === clave
      );
      if (!esPredefinido && !vistos.has(clave)) {
        vistos.set(clave, texto);
      }
    });
  });

  return [...vistos.values()];
}

function renderizarDesencadenantesPersonalizados() {
  listaDesencadenantesPersonalizados.textContent = "";
  recopilarDesencadenantesPersonalizados().forEach((texto) => {
    listaDesencadenantesPersonalizados.appendChild(
      crearPastillaDesencadenante(texto)
    );
  });
}

function marcarDesencadenantes(valores) {
  const buscados = new Set(
    valores.map((valor) => valor.trim().toLowerCase())
  );
  document
    .querySelectorAll('input[name="desencadenantes"]')
    .forEach((input) => {
      input.checked = buscados.has(input.value.trim().toLowerCase());
    });
}

function leerDesencadenantesFormulario() {
  return [
    ...document.querySelectorAll('input[name="desencadenantes"]:checked'),
  ].map((input) => input.value);
}

// «Desconocido» es excluyente respecto a cualquier otra opción.
function aplicarExclusividadDesencadenante(inputModificado) {
  if (!inputModificado.checked) {
    return;
  }

  if (inputModificado.value === "Desconocido") {
    document
      .querySelectorAll('input[name="desencadenantes"]')
      .forEach((input) => {
        if (input !== inputModificado) {
          input.checked = false;
        }
      });
  } else {
    const desconocido = document.querySelector(
      'input[name="desencadenantes"][value="Desconocido"]'
    );
    if (desconocido) {
      desconocido.checked = false;
    }
  }
}

detallesDesencadenantes.addEventListener("change", (evento) => {
  if (evento.target.matches('input[name="desencadenantes"]')) {
    aplicarExclusividadDesencadenante(evento.target);
  }
});

function añadirDesencadenantePersonalizado() {
  const texto = normalizarTextoDesencadenante(
    entradaDesencadenantePersonalizado.value
  );

  if (!texto) {
    entradaDesencadenantePersonalizado.focus();
    return;
  }

  const clave = texto.toLowerCase();
  const existente = [
    ...document.querySelectorAll('input[name="desencadenantes"]'),
  ].find((input) => input.value.trim().toLowerCase() === clave);

  if (existente) {
    existente.checked = true;
    aplicarExclusividadDesencadenante(existente);
  } else {
    const pastilla = crearPastillaDesencadenante(texto);
    const input = pastilla.querySelector("input");
    input.checked = true;
    listaDesencadenantesPersonalizados.appendChild(pastilla);
    aplicarExclusividadDesencadenante(input);
  }

  entradaDesencadenantePersonalizado.value = "";
  entradaDesencadenantePersonalizado.focus();
}

botonAnadirDesencadenante.addEventListener(
  "click",
  añadirDesencadenantePersonalizado
);

entradaDesencadenantePersonalizado.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter") {
    evento.preventDefault();
    añadirDesencadenantePersonalizado();
  }
});

// El tiempo hasta el alivio solo se pide si el alivio es parcial o completo.
function actualizarTiempoHastaAlivio(bloque) {
  const alivio = bloque.querySelector(".intake-relief").value;
  const ocultar =
    alivio === "ninguno" || alivio === "pendiente";
  const grupo = bloque.querySelector(".intake-relief-time");
  const horas = bloque.querySelector(".intake-relief-hours");
  const minutos = bloque.querySelector(".intake-relief-minutes");

  grupo.hidden = ocultar;
  horas.disabled = ocultar;
  minutos.disabled = ocultar;

  if (ocultar) {
    horas.value = "";
    minutos.value = "";
  }
}

function crearBloqueMedicacion(datosToma = null) {
  const fragmento = plantillaMedicamento.content.cloneNode(true);
  const bloque = fragmento.querySelector(".medication-item");
  const idToma = datosToma?.id || generarIdentificadorUnico();
  bloque.dataset.intakeId = idToma;

  const idBase = `toma-${idToma.replace(/[^A-Za-z0-9_-]/g, "")}`;
  const campos = [
    ["nombre", ".intake-name"],
    ["dosis", ".intake-dose"],
    ["unidad", ".intake-unit"],
    ["fecha", ".intake-date"],
    ["hora", ".intake-time"],
    ["alivio", ".intake-relief"],
    ["horas", ".intake-relief-hours"],
    ["minutos", ".intake-relief-minutes"],
    ["efectos", ".intake-side-effects"],
    ["observaciones", ".intake-observations"],
  ];

  campos.forEach(([campo, selector]) => {
    const elemento = bloque.querySelector(selector);
    const idCampo = `${idBase}-${campo}`;
    elemento.id = idCampo;
    const etiqueta = bloque.querySelector(
      `[data-label-field="${campo}"]`
    );
    if (etiqueta) {
      etiqueta.htmlFor = idCampo;
    }
  });

  const buscar = (selector) => bloque.querySelector(selector);

  if (datosToma) {
    buscar(".intake-name").value = datosToma.nombre || "";
    buscar(".intake-dose").value = datosToma.dosis || "";
    buscar(".intake-unit").value = datosToma.unidad || "";

    const fechaHora = separarFechaYHora(datosToma.fechaHora);
    buscar(".intake-date").value = fechaHora.fecha;
    buscar(".intake-time").value = fechaHora.hora;

    buscar(".intake-relief").value = datosToma.alivio || "pendiente";

    if (datosToma.tiempoHastaAlivioMinutos !== null) {
      buscar(".intake-relief-hours").value = String(
        Math.floor(datosToma.tiempoHastaAlivioMinutos / 60)
      );
      buscar(".intake-relief-minutes").value = String(
        datosToma.tiempoHastaAlivioMinutos % 60
      );
    }

    buscar(".intake-side-effects").value =
      datosToma.efectosSecundarios || "";
    buscar(".intake-observations").value = datosToma.observaciones || "";
  } else {
    const ahora = formatearParaInput(new Date());
    buscar(".intake-date").value = ahora.fecha;
    buscar(".intake-time").value = ahora.hora;
  }

  buscar(".intake-relief").addEventListener("change", () => {
    actualizarTiempoHastaAlivio(bloque);
  });
  actualizarTiempoHastaAlivio(bloque);

  bloque
    .querySelector(".medication-remove-button")
    .addEventListener("click", () => {
      bloque.remove();
    });

  listaMedicamentos.appendChild(fragmento);
  return bloque;
}

botonAnadirMedicamento.addEventListener("click", () => {
  const bloque = crearBloqueMedicacion();
  bloque.querySelector(".intake-name").focus();
});

function leerMedicamentosFormulario() {
  const medicamentos = [];

  listaMedicamentos
    .querySelectorAll(".medication-item")
    .forEach((bloque) => {
      const obtener = (selector) => bloque.querySelector(selector).value;
      const nombre = obtener(".intake-name").trim();
      const dosis = obtener(".intake-dose").trim();
      const unidad = obtener(".intake-unit").trim();
      const efectosSecundarios = obtener(".intake-side-effects").trim();
      const observaciones = obtener(".intake-observations").trim();
      const alivio = obtener(".intake-relief");
      const horasTexto = obtener(".intake-relief-hours").trim();
      const minutosTexto = obtener(".intake-relief-minutes").trim();
      const tieneTiempo = horasTexto !== "" || minutosTexto !== "";
      const tiempoMinutos = tieneTiempo
        ? Number(horasTexto || 0) * 60 + Number(minutosTexto || 0)
        : null;
      const fechaHora = combinarFechaYHora(
        obtener(".intake-date"),
        obtener(".intake-time")
      );

      const tieneContenido =
        nombre ||
        dosis ||
        unidad ||
        efectosSecundarios ||
        observaciones ||
        alivio !== "pendiente" ||
        tieneTiempo;

      if (!tieneContenido) {
        return;
      }

      medicamentos.push({
        id: bloque.dataset.intakeId || generarIdentificadorUnico(),
        nombre,
        dosis,
        unidad,
        fechaHora: fechaHora || null,
        alivio,
        tiempoHastaAlivioMinutos:
          alivio === "ninguno" || alivio === "pendiente"
            ? null
            : tiempoMinutos,
        efectosSecundarios,
        observaciones,
      });
    });

  return medicamentos;
}

function validarDatosFormulario(datos) {
  const ahora = new Date();

  if (!datos.inicio) {
    return "Completa la fecha y hora de inicio.";
  }

  const inicio = new Date(datos.inicio);
  if (Number.isNaN(inicio.getTime())) {
    return "La fecha y hora de inicio no son válidas.";
  }
  if (inicio > ahora) {
    return "La fecha y hora de inicio no pueden ser futuras.";
  }

  if (datos.estado === "finalizado") {
    if (!datos.fin) {
      return "Completa la fecha y hora de finalización.";
    }
    const fin = new Date(datos.fin);
    if (Number.isNaN(fin.getTime())) {
      return "La fecha y hora de finalización no son válidas.";
    }
    if (fin > ahora) {
      return "La fecha y hora de finalización no pueden ser futuras.";
    }
    if (fin < inicio) {
      return "La fecha y hora de finalización no pueden ser anteriores al inicio.";
    }
  }

  if (datos.intensidad < 1 || datos.intensidad > 10) {
    return "La intensidad debe estar entre 1 y 10.";
  }

  if (
    datos.posiblesDesencadenantes.includes("Desconocido") &&
    datos.posiblesDesencadenantes.length > 1
  ) {
    return "«Desconocido» no puede combinarse con otros posibles desencadenantes.";
  }

  for (const toma of datos.medicamentos) {
    if (!toma.nombre) {
      return "Cada toma de medicación con datos debe tener un nombre.";
    }
    if ((toma.dosis && !toma.unidad) || (!toma.dosis && toma.unidad)) {
      return "En cada toma, la dosis y la unidad deben ir juntas o dejarse ambas vacías si no se conocen.";
    }
    if (toma.fechaHora) {
      const fechaHora = new Date(toma.fechaHora);
      if (Number.isNaN(fechaHora.getTime())) {
        return "La fecha y hora de una toma no son válidas.";
      }
      if (fechaHora > ahora) {
        return "La fecha y hora de una toma no pueden ser futuras.";
      }
    }
    if (
      toma.tiempoHastaAlivioMinutos !== null &&
      (!Number.isInteger(toma.tiempoHastaAlivioMinutos) ||
        toma.tiempoHastaAlivioMinutos < 0)
    ) {
      return "El tiempo hasta percibir alivio debe ser válido.";
    }
  }

  return "";
}

/* ---------- Mensajes ---------- */

function mostrarErrorFormulario(texto) {
  mensajeFormulario.textContent = texto;
  mensajeFormulario.classList.add("is-error");
  mensajeFormulario.role = "alert";
  mensajeFormulario.hidden = false;
}

function ocultarErrorFormulario() {
  mensajeFormulario.hidden = true;
  mensajeFormulario.classList.remove("is-error");
  mensajeFormulario.role = "status";
}

// Confirmación visual de las acciones sobre los episodios.
function mostrarMensajeSesion(texto, esError = false) {
  mensajeSesion.textContent = texto;
  mensajeSesion.classList.toggle("is-error", esError);
  mensajeSesion.role = esError ? "alert" : "status";
  mensajeSesion.hidden = false;
  mensajeSesion.focus({ preventScroll: false });
}

/* ---------- Vista previa de duración y grupo de finalización ---------- */

function actualizarVistaPreviaDuracion() {
  const datos = leerDatosFormulario();
  const ahora = new Date();

  if (!datos.inicio) {
    duracionValor.textContent = "—";
    duracionAyuda.textContent = "Completa la fecha y hora de inicio.";
    return;
  }

  const inicio = new Date(datos.inicio);
  if (inicio > ahora) {
    duracionValor.textContent = "—";
    duracionAyuda.textContent = "La fecha y hora de inicio no pueden ser futuras.";
    return;
  }

  if (datos.estado === "finalizado") {
    if (!datos.fin) {
      duracionValor.textContent = "—";
      duracionAyuda.textContent = "Completa la fecha y hora de finalización.";
      return;
    }
    const fin = new Date(datos.fin);
    if (fin > ahora) {
      duracionValor.textContent = "—";
      duracionAyuda.textContent =
        "La fecha y hora de finalización no pueden ser futuras.";
      return;
    }
    if (fin < inicio) {
      duracionValor.textContent = "—";
      duracionAyuda.textContent =
        "La finalización no puede ser anterior al inicio.";
      return;
    }
    duracionValor.textContent = formatearDuracion(
      calcularDuracionMinutos(datos.inicio, datos.fin)
    );
    duracionAyuda.textContent =
      "Duración calculada desde el inicio hasta la finalización.";
  } else {
    duracionValor.textContent = formatearDuracion(
      calcularDuracionMinutos(datos.inicio, null)
    );
    duracionAyuda.textContent =
      "Duración provisional, calculada hasta ahora. Cambiará al finalizar el episodio.";
  }
}

function actualizarGrupoFinalizacion() {
  const estaFinalizado = obtenerValorRadio("estado") === "finalizado";

  finGrupo.hidden = !estaFinalizado;
  [finFechaInput, finHoraInput].forEach((input) => {
    input.disabled = !estaFinalizado;
    input.required = estaFinalizado;
  });

  // Al mostrar la finalización por primera vez, se propone la hora actual.
  if (estaFinalizado && (!finFechaInput.value || !finHoraInput.value)) {
    const ahora = formatearParaInput(new Date());
    finFechaInput.value = ahora.fecha;
    finHoraInput.value = ahora.hora;
  }

  actualizarVistaPreviaDuracion();
}

/* ---------- Intensidad y contador de observaciones ---------- */

function actualizarIntensidad() {
  intensidadOutput.textContent = intensidadInput.value;
}

intensidadInput.addEventListener("input", actualizarIntensidad);

observacionesInput.addEventListener("input", () => {
  contadorObservaciones.textContent = observacionesInput.value.length;
});

/* ---------- Inicializar y restablecer el formulario ---------- */

// Deja el formulario listo para un episodio nuevo, con la fecha y hora
// actuales ya rellenadas. Solo se llama al cargar la página o tras
// guardar, cancelar o limpiar explícitamente.
function inicializarFormulario() {
  episodioEnEdicionId = null;
  datosOriginalesEdicion = null;

  const ahora = formatearParaInput(new Date());
  fechaInicioInput.value = ahora.fecha;
  horaInicioInput.value = ahora.hora;
  finFechaInput.value = ahora.fecha;
  finHoraInput.value = ahora.hora;

  intensidadInput.value = "5";
  marcarRadio("estado", "en_curso");
  marcarRadio("aura", null);
  marcarRadio("impacto", null);
  document
    .querySelectorAll('input[name="sintomas"]')
    .forEach((input) => {
      input.checked = false;
    });

  renderizarDesencadenantesPersonalizados();
  document
    .querySelectorAll('input[name="desencadenantes"]')
    .forEach((input) => {
      input.checked = false;
    });
  entradaDesencadenantePersonalizado.value = "";
  detallesDesencadenantes.open = false;

  listaMedicamentos.textContent = "";
  detallesMedicamentos.open = false;

  observacionesInput.value = "";

  actualizarIntensidad();
  contadorObservaciones.textContent = "0";

  bannerEdicion.hidden = true;
  resumenEdicion.textContent = "";
  textoBotonGuardar.textContent = "Guardar episodio";
  botonReiniciar.textContent = "Limpiar formulario";

  ocultarErrorFormulario();
  actualizarGrupoFinalizacion();
}

function hayCambiosSinGuardar() {
  if (!episodioEnEdicionId || !datosOriginalesEdicion) {
    return false;
  }
  return (
    JSON.stringify(leerDatosFormulario()) !==
    JSON.stringify(datosOriginalesEdicion)
  );
}

// El botón de limpiar/cancelar: si hay una edición con cambios, se confirma.
formulario.addEventListener("reset", (evento) => {
  if (hayCambiosSinGuardar()) {
    const confirmar = window.confirm(
      "Tienes cambios sin guardar en este episodio. ¿Quieres descartarlos?"
    );
    if (!confirmar) {
      evento.preventDefault();
      return;
    }
  }
  // El restablecimiento nativo ya ha ocurrido; se ajustan fecha e intensidad.
  window.setTimeout(inicializarFormulario, 0);
});

/* ---------- Guardar un episodio nuevo o los cambios de uno existente ---------- */

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();

  const datos = leerDatosFormulario();
  const error = validarDatosFormulario(datos);

  if (error) {
    mostrarErrorFormulario(error);
    return;
  }

  const diasEnConflicto = [...diasSinMigrana].filter(dia => diaTieneEpisodio(dia, [datos]));
  if (diasEnConflicto.length && !window.confirm(
    `Este episodio afecta a ${diasEnConflicto.length} día(s) marcado(s) sin migraña. Si continúas, se retirarán esas marcas y prevalecerá el episodio. ¿Continuar?`
  )) return;

  ocultarErrorFormulario();

  if (episodioEnEdicionId) {
    const episodio = episodios.find(
      (item) => item.id === episodioEnEdicionId
    );
    if (episodio) {
      Object.assign(episodio, datos);
    }
    renderizarEpisodios();
    inicializarFormulario();
    if (persistirEpisodios()) {
      mostrarMensajeSesion(
        "Cambios guardados correctamente. El episodio se ha actualizado."
      );
    } else {
      mostrarMensajeSesion(
        "Cambios aplicados en esta sesión, pero no se han podido guardar permanentemente. " +
          "Es posible que se pierdan al cerrar la aplicación.",
        true
      );
    }
  } else {
    episodios.push({ id: generarIdentificadorUnico(), ...datos });
    renderizarEpisodios();
    inicializarFormulario();
    if (persistirEpisodios()) {
      mostrarMensajeSesion(
        "Episodio registrado y guardado correctamente. Ya puedes verlo en el listado."
      );
    } else {
      mostrarMensajeSesion(
        "Episodio registrado en esta sesión, pero no se ha podido guardar permanentemente. " +
          "Es posible que se pierda al cerrar la aplicación.",
        true
      );
    }
  }
});

/* ---------- Listado y tarjetas de episodios ---------- */

function episodiosOrdenados() {
  return [...episodios].sort(
    (a, b) => new Date(b.inicio) - new Date(a.inicio)
  );
}

function crearDetalleEpisodio(etiqueta, valor) {
  const contenedor = document.createElement("div");

  const termino = document.createElement("dt");
  termino.textContent = etiqueta;

  const descripcion = document.createElement("dd");
  descripcion.textContent = valor;

  contenedor.append(termino, descripcion);
  return contenedor;
}

function crearBotonAccion(texto, accion, episodio, clase) {
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = `button ${clase}`;
  boton.textContent = texto;
  boton.dataset.action = accion;
  boton.dataset.id = episodio.id;
  boton.setAttribute(
    "aria-label",
    `${texto} el episodio del ${formatearFechaHora(episodio.inicio)}`
  );
  return boton;
}

function crearTarjetaEpisodio(episodio, opciones = {}) {
  const { soloEditar = false } = opciones;

  const tarjeta = document.createElement("article");
  tarjeta.className = "episode-card";

  // Cabecera: fecha de inicio y estado.
  const cabecera = document.createElement("div");
  cabecera.className = "episode-card-header";

  const textosCabecera = document.createElement("div");
  const titulo = document.createElement("p");
  titulo.className = "episode-card-title";
  titulo.textContent = formatearFechaHora(episodio.inicio);

  const subtitulo = document.createElement("p");
  subtitulo.className = "episode-card-subtitle";
  subtitulo.textContent =
    episodio.estado === "finalizado" && episodio.fin
      ? `Finalizó el ${formatearFechaHora(episodio.fin)}`
      : "Todavía en curso";

  textosCabecera.append(titulo, subtitulo);

  const estado = document.createElement("span");
  estado.className = `episode-status ${episodio.estado === "en_curso" ? "is-en-curso" : ""}`;
  estado.textContent =
    episodio.estado === "en_curso" ? "En curso" : "Finalizado";

  cabecera.append(textosCabecera, estado);
  tarjeta.appendChild(cabecera);

  // Detalles principales. La duración en curso es provisional.
  const detalles = document.createElement("dl");
  detalles.className = "episode-details";

  const minutosDuracion = calcularDuracionMinutos(
    episodio.inicio,
    episodio.fin
  );

  detalles.append(
    crearDetalleEpisodio("Intensidad", `${episodio.intensidad}/10`),
    crearDetalleEpisodio(
      episodio.estado === "en_curso" ? "Duración provisional" : "Duración",
      formatearDuracion(minutosDuracion)
    ),
    crearDetalleEpisodio("Aura", textosAura[episodio.aura] ?? "Sin registrar"),
    crearDetalleEpisodio(
      "Impacto",
      textosImpacto[episodio.impacto] ?? "Sin registrar"
    )
  );
  tarjeta.appendChild(detalles);

  // Síntomas.
  const etiquetaSintomas = document.createElement("p");
  etiquetaSintomas.className = "episode-field-label";
  etiquetaSintomas.textContent = "Síntomas";
  tarjeta.appendChild(etiquetaSintomas);

  if (episodio.sintomas.length > 0) {
    const listaSintomas = document.createElement("div");
    listaSintomas.className = "episode-symptoms";
    episodio.sintomas.forEach((sintoma) => {
      const chip = document.createElement("span");
      chip.className = "symptom-chip";
      chip.textContent = textosSintomas[sintoma] ?? sintoma;
      listaSintomas.appendChild(chip);
    });
    tarjeta.appendChild(listaSintomas);
  } else {
    const sinSintomas = document.createElement("p");
    sinSintomas.className = "episode-no-data";
    sinSintomas.textContent = "Sin síntomas registrados";
    tarjeta.appendChild(sinSintomas);
  }

  // Posibles desencadenantes.
  if ((episodio.posiblesDesencadenantes || []).length > 0) {
    const etiquetaDesencadenantes = document.createElement("p");
    etiquetaDesencadenantes.className = "episode-field-label";
    etiquetaDesencadenantes.textContent = "Posibles desencadenantes";

    const listaDesencadenantes = document.createElement("div");
    listaDesencadenantes.className = "episode-symptoms";
    episodio.posiblesDesencadenantes.forEach((desencadenante) => {
      const chip = document.createElement("span");
      chip.className = "symptom-chip";
      chip.textContent = desencadenante;
      listaDesencadenantes.appendChild(chip);
    });

    tarjeta.append(etiquetaDesencadenantes, listaDesencadenantes);
  }

  // Medicación tomada durante el episodio.
  if ((episodio.medicamentos || []).length > 0) {
    const etiquetaMedicamentos = document.createElement("p");
    etiquetaMedicamentos.className = "episode-field-label";
    etiquetaMedicamentos.textContent = "Medicación tomada";
    tarjeta.appendChild(etiquetaMedicamentos);

    const listaMedicamentosTarjeta = document.createElement("div");
    listaMedicamentosTarjeta.className = "episode-medications";

    episodio.medicamentos.forEach((toma) => {
      const elementoToma = document.createElement("div");
      elementoToma.className = "episode-medication";

      const tituloToma = document.createElement("p");
      tituloToma.className = "episode-medication-title";
      const dosisTexto = [toma.dosis, toma.unidad]
        .filter(Boolean)
        .join(" ");
      tituloToma.textContent = dosisTexto
        ? `${toma.nombre} (${dosisTexto})`
        : toma.nombre;
      elementoToma.appendChild(tituloToma);

      const lineas = [
        toma.fechaHora
          ? `Administración: ${formatearFechaHora(toma.fechaHora)}`
          : "Administración: no registrada",
        `Alivio percibido: ${textosAlivio[toma.alivio] ?? toma.alivio}`,
      ];

      if (
        toma.tiempoHastaAlivioMinutos !== null &&
        toma.alivio !== "ninguno" &&
        toma.alivio !== "pendiente"
      ) {
        lineas.push(
          `Alivio a los ${formatearDuracion(toma.tiempoHastaAlivioMinutos)}`
        );
      }

      if (toma.efectosSecundarios) {
        lineas.push(
          `Posibles efectos secundarios: ${toma.efectosSecundarios}`
        );
      }

      lineas.forEach((textoLinea) => {
        const linea = document.createElement("p");
        linea.className = "episode-medication-line";
        linea.textContent = textoLinea;
        elementoToma.appendChild(linea);
      });

      if (toma.observaciones) {
        const observacionesToma = document.createElement("p");
        observacionesToma.className =
          "episode-medication-line episode-medication-observations";
        observacionesToma.textContent = toma.observaciones;
        elementoToma.appendChild(observacionesToma);
      }

      listaMedicamentosTarjeta.appendChild(elementoToma);
    });

    tarjeta.appendChild(listaMedicamentosTarjeta);
  }

  // Observaciones (texto plano, nunca HTML).
  if (episodio.observaciones) {
    const etiquetaObservaciones = document.createElement("p");
    etiquetaObservaciones.className = "episode-field-label";
    etiquetaObservaciones.textContent = "Observaciones";

    const observaciones = document.createElement("p");
    observaciones.className = "episode-observations";
    observaciones.textContent = episodio.observaciones;

    tarjeta.append(etiquetaObservaciones, observaciones);
  }

  // Acciones. En el calendario solo se ofrece editar.
  const acciones = document.createElement("div");
  acciones.className = "episode-actions";
  acciones.appendChild(
    crearBotonAccion("Editar", "editar", episodio, "button-secondary")
  );

  if (!soloEditar) {
    if (episodio.estado === "en_curso") {
      acciones.appendChild(
        crearBotonAccion(
          "Finalizar ahora",
          "finalizar",
          episodio,
          "button-primary"
        )
      );
    }
    acciones.appendChild(
      crearBotonAccion("Eliminar", "eliminar", episodio, "button-danger")
    );
  }

  tarjeta.appendChild(acciones);
  return tarjeta;
}

function renderizarListaEpisodios() {
  listaSesion.textContent = "";

  listaVacia.hidden = episodios.length > 0;
  contadorEpisodios.textContent =
    episodios.length === 0
      ? "Sin episodios"
      : episodios.length === 1
        ? "1 episodio"
        : `${episodios.length} episodios`;

  episodiosOrdenados().forEach((episodio) => {
    listaSesion.appendChild(crearTarjetaEpisodio(episodio));
  });
}

/* ---------- Último episodio en el Inicio ---------- */

function renderizarUltimoEpisodio() {
  const ultimo = episodiosOrdenados()[0];

  if (!ultimo) {
    ultimoPill.textContent = "Sin registros";
    ultimoPill.className = "status-pill";
    ultimoVacio.hidden = false;
    ultimoContenido.hidden = true;
    botonEditarUltimo.dataset.id = "";
    return;
  }

  ultimoPill.textContent =
    ultimo.estado === "en_curso" ? "En curso" : "Finalizado";
  ultimoPill.className =
    "status-pill " + (ultimo.estado === "en_curso" ? "is-en-curso" : "is-finalizado");

  ultimoVacio.hidden = true;
  ultimoContenido.hidden = false;

  ultimoFecha.textContent = formatearFechaHora(ultimo.inicio);
  ultimoIntensidad.textContent = `${ultimo.intensidad}/10`;

  const minutos = calcularDuracionMinutos(ultimo.inicio, ultimo.fin);
  ultimoDuracion.textContent =
    ultimo.estado === "en_curso"
      ? `${formatearDuracion(minutos)} (provisional)`
      : formatearDuracion(minutos);

  ultimoEstado.textContent =
    ultimo.estado === "en_curso" ? "En curso" : "Finalizado";

  botonEditarUltimo.dataset.id = ultimo.id;
}

function renderizarEpisodios() {
  mensajeDiaSinMigrana.textContent = "";
  reconciliarDiasSinMigrana();
  renderizarListaEpisodios();
  renderizarUltimoEpisodio();
  renderizarCalendario();
  renderizarResumenInicio();
  renderizarEstadisticas();
  renderizarInforme();
}

/* ---------- Editar, finalizar y eliminar ---------- */

function cargarEdicion(episodio, opciones = {}) {
  const { moverFoco = true, omitirConfirmacion = false } = opciones;

  // Antes de descartar cambios de otra edición, se pide confirmación.
  if (!omitirConfirmacion && hayCambiosSinGuardar()) {
    const confirmar = window.confirm(
      "Tienes cambios sin guardar en el formulario. Si continúas, se descartarán. ¿Quieres continuar?"
    );
    if (!confirmar) {
      return;
    }
  }

  episodioEnEdicionId = episodio.id;

  const inicio = separarFechaYHora(episodio.inicio);
  fechaInicioInput.value = inicio.fecha;
  horaInicioInput.value = inicio.hora;

  const fin = separarFechaYHora(episodio.fin);
  finFechaInput.value = fin.fecha;
  finHoraInput.value = fin.hora;

  intensidadInput.value = episodio.intensidad;
  marcarRadio("estado", episodio.estado);
  marcarRadio("aura", episodio.aura);
  marcarRadio("impacto", episodio.impacto);
  document
    .querySelectorAll('input[name="sintomas"]')
    .forEach((input) => {
      input.checked = episodio.sintomas.includes(input.value);
    });

  renderizarDesencadenantesPersonalizados();
  marcarDesencadenantes(episodio.posiblesDesencadenantes || []);
  detallesDesencadenantes.open =
    (episodio.posiblesDesencadenantes || []).length > 0;

  listaMedicamentos.textContent = "";
  (episodio.medicamentos || []).forEach((toma) => {
    crearBloqueMedicacion(toma);
  });
  detallesMedicamentos.open = (episodio.medicamentos || []).length > 0;

  observacionesInput.value = episodio.observaciones || "";

  actualizarIntensidad();
  contadorObservaciones.textContent = observacionesInput.value.length;
  actualizarGrupoFinalizacion();

  bannerEdicion.hidden = false;
  resumenEdicion.textContent = ` · ${formatearFechaHora(episodio.inicio)}`;
  textoBotonGuardar.textContent = "Guardar cambios";
  botonReiniciar.textContent = "Cancelar edición";

  ocultarErrorFormulario();

  // Referencia para detectar cambios sin guardar a partir de ahora.
  datosOriginalesEdicion = leerDatosFormulario();

  if (moverFoco) {
    mostrarSeccion("registrar", { actualizarHash: true });
    bannerEdicion.focus({ preventScroll: false });
  }
}

function finalizarEpisodio(episodio) {
  const ahoraISO = obtenerAhoraISO();

  if (new Date(ahoraISO) < new Date(episodio.inicio)) {
    mostrarMensajeSesion(
      "No se puede finalizar: la fecha de inicio es posterior a la hora actual.",
      true
    );
    return;
  }

  // Si este episodio se está editando con cambios sin guardar, finalizarlo
  // los descartaría del formulario: se confirma antes de continuar.
  if (
    episodioEnEdicionId === episodio.id &&
    hayCambiosSinGuardar()
  ) {
    const confirmar = window.confirm(
      "Tienes cambios sin guardar en este episodio. Si lo finalizas ahora, " +
        "esos cambios del formulario se descartarán. ¿Quieres continuar?"
    );
    if (!confirmar) {
      return;
    }
  }

  episodio.estado = "finalizado";
  episodio.fin = ahoraISO;
  renderizarEpisodios();

  // Si se estaba editando este episodio, se recarga con sus datos nuevos
  // (el descarte de cambios, si lo había, ya fue confirmado arriba).
  if (episodioEnEdicionId === episodio.id) {
    cargarEdicion(episodio, { moverFoco: false, omitirConfirmacion: true });
  }

  if (persistirEpisodios()) {
    mostrarMensajeSesion(
      `Episodio finalizado y guardado correctamente a las ${formatearFechaHora(ahoraISO)}.`
    );
  } else {
    mostrarMensajeSesion(
      "Episodio finalizado en esta sesión, pero no se ha podido guardar permanentemente. " +
        "Es posible que vuelva a aparecer en curso al cerrar la aplicación.",
      true
    );
  }
}

function eliminarEpisodio(episodio) {
  const confirmar = window.confirm(
    `¿Seguro que quieres eliminar el episodio del ${formatearFechaHora(episodio.inicio)}? Esta acción no se puede deshacer.`
  );
  if (!confirmar) {
    return;
  }

  const indice = episodios.findIndex((item) => item.id === episodio.id);
  if (indice >= 0) {
    episodios.splice(indice, 1);
  }

  if (episodioEnEdicionId === episodio.id) {
    inicializarFormulario();
  }

  renderizarEpisodios();

  if (persistirEpisodios()) {
    mostrarMensajeSesion("Episodio eliminado correctamente.");
  } else {
    mostrarMensajeSesion(
      "El episodio se ha eliminado en esta sesión, pero el cambio no se ha podido " +
        "guardar permanentemente; podría volver a aparecer al cerrar la aplicación.",
      true
    );
  }
}

// Delegación de clics en las acciones de las tarjetas del listado.
listaSesion.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-action]");
  if (!boton) {
    return;
  }

  const episodio = episodios.find((item) => item.id === boton.dataset.id);
  if (!episodio) {
    return;
  }

  if (boton.dataset.action === "editar") {
    cargarEdicion(episodio);
  } else if (boton.dataset.action === "finalizar") {
    finalizarEpisodio(episodio);
  } else if (boton.dataset.action === "eliminar") {
    eliminarEpisodio(episodio);
  }
});

// Botón «Editar episodio» de la tarjeta del Inicio.
botonEditarUltimo.addEventListener("click", () => {
  const episodio = episodios.find(
    (item) => item.id === botonEditarUltimo.dataset.id
  );
  if (episodio) {
    cargarEdicion(episodio);
  }
});

/* ---------- Escuchas del formulario ---------- */

estadoInputs.forEach((input) => {
  input.addEventListener("change", actualizarGrupoFinalizacion);
});

[fechaInicioInput, horaInicioInput, finFechaInput, finHoraInput].forEach(
  (input) => {
    input.addEventListener("input", actualizarVistaPreviaDuracion);
    input.addEventListener("change", actualizarVistaPreviaDuracion);
  }
);

// Primero se recuperan los episodios guardados.
// El primer renderizado completo se hace al final, con el calendario ya definido.
cargarEpisodiosGuardados();
inicializarFormulario();

/* ---------- Estadísticas (análisis descriptivo) ---------- */

const selectPeriodoStats = document.getElementById("stats-period");
const casillaCompararStats = document.getElementById("stats-compare");
const contenedorPeriodoPersonalizado = document.getElementById(
  "stats-custom-period"
);
const entradaDesdeStats = document.getElementById("stats-from");
const entradaHastaStats = document.getElementById("stats-to");
const botonAplicarPeriodoStats = document.getElementById(
  "stats-apply-custom"
);
const etiquetaPeriodoStats = document.getElementById("stats-period-label");
const errorPeriodoStats = document.getElementById("stats-error");

let periodoPersonalizadoStats = null;

function diaLocal(fecha) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function sumarDiasLocales(fecha, dias) {
  const resultado = diaLocal(fecha);
  resultado.setDate(resultado.getDate() + dias);
  return resultado;
}

// Días naturales entre dos fechas locales, sin errores de horario de verano.
// Se calcula con componentes UTC de la fecha local, no con milisegundos.
function diferenciaDiasLocales(desde, hastaExcl) {
  const inicioUtc = Date.UTC(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const finUtc = Date.UTC(
    hastaExcl.getFullYear(),
    hastaExcl.getMonth(),
    hastaExcl.getDate()
  );
  return Math.round((finUtc - inicioUtc) / 86400000);
}

function formatearDiaCorto(fecha) {
  return capitalizar(
    fecha.toLocaleDateString("es-ES", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  );
}

function formatearDecimal1(valor) {
  return valor.toLocaleString("es-ES", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function formatearPorcentaje(valor) {
  return valor.toLocaleString("es-ES", {
    style: "percent",
    maximumFractionDigits: 1,
  });
}

function obtenerPeriodoStats() {
  return obtenerPeriodo(selectPeriodoStats.value, periodoPersonalizadoStats);
}

function obtenerPeriodo(tipoSeleccionado, periodoPersonalizado) {
  const hoy = diaLocal(new Date());
  const manana = sumarDiasLocales(hoy, 1);
  const tipo = tipoSeleccionado || "mesActual";

  switch (tipo) {
    case "mesAnterior": {
      const desde = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
      const hastaExcl = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
      return { tipo, desde, hastaExcl };
    }
    case "ult30":
      return { tipo, desde: sumarDiasLocales(hoy, -29), hastaExcl: manana };
    case "ult90":
      return { tipo, desde: sumarDiasLocales(hoy, -89), hastaExcl: manana };
    case "ult12m":
      return {
        tipo,
        desde: new Date(hoy.getFullYear(), hoy.getMonth() - 11, 1),
        hastaExcl: manana,
      };
    case "todo": {
      if (episodios.length === 0 && diasSinMigrana.size === 0) {
        return { tipo, desde: hoy, hastaExcl: manana };
      }
      const inicios = [...episodios.map((episodio) => new Date(episodio.inicio)), ...[...diasSinMigrana].map(parsearFechaLocal)];
      const primero = new Date(Math.min(...inicios));
      const ultimo = new Date(Math.max(...inicios));
      let hastaExcl = sumarDiasLocales(ultimo, 1);
      if (hastaExcl < manana) {
        hastaExcl = manana;
      }
      return { tipo, desde: diaLocal(primero), hastaExcl };
    }
    case "personalizado":
      return { tipo, ...periodoPersonalizado };
    case "mesActual":
    default:
      return {
        tipo: "mesActual",
        desde: new Date(hoy.getFullYear(), hoy.getMonth(), 1),
        hastaExcl: manana,
      };
  }
}

// Periodo anterior de la misma duración en días naturales locales.
function obtenerPeriodoAnterior(periodo) {
  if (periodo.tipo === "todo") {
    return null;
  }
  const dias = diferenciaDiasLocales(periodo.desde, periodo.hastaExcl);
  return {
    tipo: "anterior",
    desde: sumarDiasLocales(periodo.desde, -dias),
    hastaExcl: new Date(periodo.desde),
  };
}

function episodiosIniciadosEnPeriodo(desde, hastaExcl) {
  return episodios.filter((episodio) => {
    const inicio = new Date(episodio.inicio);
    return inicio >= desde && inicio < hastaExcl;
  });
}

// Días locales afectados por un episodio dentro de [desde, hastaExcl),
// con la misma convención de medianoche que el calendario.
function obtenerDiasAfectadosEnPeriodo(episodio, desde, hastaExcl) {
  const inicio = new Date(episodio.inicio);
  const finEfectivo = obtenerFinEfectivo(episodio);

  if (finEfectivo <= inicio) {
    return inicio >= desde && inicio < hastaExcl ? [diaLocal(inicio)] : [];
  }

  const dias = [];
  let cursor = diaLocal(inicio < desde ? desde : inicio);

  while (cursor < hastaExcl && cursor < finEfectivo) {
    dias.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dias;
}

// Horas totales sin duplicar intervalos solapados, recortados al periodo.
function calcularHorasRegistradasMinutos(desde, hastaExcl) {
  const intervalos = [];

  episodios.forEach((episodio) => {
    const inicio = new Date(episodio.inicio);
    const finEfectivo = obtenerFinEfectivo(episodio);
    const inicioRecortado = inicio < desde ? new Date(desde) : inicio;
    const finRecortado = finEfectivo > hastaExcl ? new Date(hastaExcl) : finEfectivo;
    if (finRecortado > inicioRecortado) {
      intervalos.push([inicioRecortado, finRecortado]);
    }
  });

  intervalos.sort((a, b) => a[0] - b[0]);

  let totalMs = 0;
  let inicioActual = null;
  let finActual = null;

  intervalos.forEach(([ini, fin]) => {
    if (!finActual || ini > finActual) {
      if (finActual) {
        totalMs += finActual - inicioActual;
      }
      inicioActual = ini;
      finActual = fin;
    } else if (fin > finActual) {
      finActual = fin;
    }
  });
  if (finActual) {
    totalMs += finActual - inicioActual;
  }

  return Math.floor(totalMs / 60000);
}

// Solo días transcurridos (incluido hoy). Un día sin datos no es un día sin migraña.
function calcularCobertura(desde, hastaExcl) {
  const limite = sumarDiasLocales(new Date(), 1);
  const fin = hastaExcl < limite ? hastaExcl : limite;
  const total = Math.max(0, diferenciaDiasLocales(desde, fin));
  const con = new Set();
  if (total > 0) {
    episodios.forEach(e => obtenerDiasAfectadosEnPeriodo(e, desde, fin).forEach(d => con.add(claveDia(d))));
  }
  const sin = [...diasSinMigrana].filter(dia => {
    const fecha = parsearFechaLocal(dia);
    return fecha >= desde && fecha < fin && !con.has(dia);
  }).sort();
  const registrados = con.size + sin.length;
  return { con: con.size, sin: sin.length, sinRegistro: total - registrados,
    total, registrados, fechasSin: sin, cobertura: total ? registrados / total : null,
    porcentajeSin: registrados ? sin.length / registrados : null };
}

function calcularIndicadores(desde, hastaExcl) {
  const iniciados = episodiosIniciadosEnPeriodo(desde, hastaExcl);
  const diasSet = new Set();
  const diasLimitacionSet = new Set();
  let enCurso = 0;

  episodios.forEach((episodio) => {
    const dias = obtenerDiasAfectadosEnPeriodo(episodio, desde, hastaExcl);
    if (dias.length > 0 && episodio.estado === "en_curso") {
      enCurso++;
    }
    dias.forEach((fecha) => {
      const clave = claveDia(fecha);
      diasSet.add(clave);
      if (
        episodio.impacto === "limitado" ||
        episodio.impacto === "incapacidad"
      ) {
        diasLimitacionSet.add(clave);
      }
    });
  });

  const intensidades = iniciados.map((episodio) => episodio.intensidad);
  const intensidadMedia =
    intensidades.length > 0
      ? intensidades.reduce((suma, valor) => suma + valor, 0) /
        intensidades.length
      : null;
  const intensidadMaxima =
    intensidades.length > 0 ? Math.max(...intensidades) : null;

  const finalizados = iniciados.filter(
    (episodio) => episodio.estado === "finalizado"
  );
  const duraciones = finalizados
    .map((episodio) =>
      calcularDuracionMinutos(episodio.inicio, episodio.fin)
    )
    .filter((duracion) => duracion !== null);
  const duracionMediaMinutos =
    duraciones.length > 0
      ? duraciones.reduce((suma, valor) => suma + valor, 0) / duraciones.length
      : null;

  let tomasConFecha = 0;
  const fechasTomas = new Set();
  let tomasSinFecha = 0;

  episodios.forEach((episodio) => {
    const iniciadoEnPeriodo =
      new Date(episodio.inicio) >= desde &&
      new Date(episodio.inicio) < hastaExcl;

    episodio.medicamentos.forEach((toma) => {
      if (toma.fechaHora) {
        const fecha = new Date(toma.fechaHora);
        if (fecha >= desde && fecha < hastaExcl) {
          tomasConFecha++;
          fechasTomas.add(claveDia(fecha));
        }
      } else if (iniciadoEnPeriodo) {
        tomasSinFecha++;
      }
    });
  });

  return {
    iniciados: iniciados.length,
    diasConMigranas: diasSet.size,
    cobertura: calcularCobertura(desde, hastaExcl),
    intensidadMedia,
    intensidadMaxima,
    duracionMediaMinutos,
    finalizados: duraciones.length,
    horasMinutos: calcularHorasRegistradasMinutos(desde, hastaExcl),
    enCurso,
    diasLimitacion: diasLimitacionSet.size,
    tomasConFecha,
    diasConTomas: fechasTomas.size,
    tomasSinFecha,
  };
}

// Tomas que alimentan los gráficos de medicación: las de fecha conocida
// cuentan por su fecha de administración; las sin fecha, por episodio iniciado.
function obtenerTomasParaGraficos(desde, hastaExcl) {
  const tomas = [];

  episodios.forEach((episodio) => {
    const inicio = new Date(episodio.inicio);
    const iniciadoEnPeriodo = inicio >= desde && inicio < hastaExcl;

    episodio.medicamentos.forEach((toma) => {
      let cuenta = false;
      if (toma.fechaHora) {
        const fecha = new Date(toma.fechaHora);
        cuenta = fecha >= desde && fecha < hastaExcl;
      } else {
        cuenta = iniciadoEnPeriodo;
      }
      if (cuenta) {
        tomas.push(toma);
      }
    });
  });

  return tomas;
}

function formatearHoras(minutos) {
  return `${formatearDecimal1(minutos / 60)} h`;
}

/* ---------- Tarjetas del Inicio (mes actual) ---------- */

function renderizarResumenInicio() {
  const hoy = diaLocal(new Date());
  const desde = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  const hastaExcl = sumarDiasLocales(hoy, 1);
  const indicadores = calcularIndicadores(desde, hastaExcl);

  const valorIniciados = document.getElementById("home-started-value");
  const notaIniciados = document.getElementById("home-started-note");
  const valorIntensidad = document.getElementById("home-intensity-value");
  const notaIntensidad = document.getElementById("home-intensity-note");
  const valorDuracion = document.getElementById("home-duration-value");
  const notaDuracion = document.getElementById("home-duration-note");

  valorIniciados.textContent = String(indicadores.iniciados);
  notaIniciados.textContent =
    indicadores.iniciados === 0
      ? "Sin episodios iniciados este mes"
      : `${indicadores.iniciados} episodios iniciados este mes`;

  valorIntensidad.textContent =
    indicadores.intensidadMedia === null
      ? "—"
      : `${formatearDecimal1(indicadores.intensidadMedia)}/10`;
  notaIntensidad.textContent =
    indicadores.intensidadMedia === null
      ? "Sin episodios iniciados este mes"
      : `Media de ${indicadores.iniciados} episodios iniciados`;

  valorDuracion.textContent =
    indicadores.duracionMediaMinutos === null
      ? "—"
      : formatearDuracion(Math.round(indicadores.duracionMediaMinutos));
  notaDuracion.textContent =
    indicadores.finalizados === 0
      ? "Sin episodios finalizados iniciados este mes"
      : `De ${indicadores.finalizados} episodios finalizados iniciados`;
}

/* ---------- Helpers de gráficos ---------- */

function crearVacioGrafico(texto) {
  const contenedor = document.createElement("div");
  contenedor.className = "chart-empty";
  const titulo = document.createElement("p");
  const fuerte = document.createElement("strong");
  fuerte.textContent = "Sin datos en este periodo";
  titulo.appendChild(fuerte);
  const detalle = document.createElement("p");
  detalle.textContent = texto;
  contenedor.append(titulo, detalle);
  return contenedor;
}

function mostrarDetalleGrafico(contenedor, texto, elementoSeleccionado) {
  const panel = contenedor.closest(".chart-card");
  if (!panel) {
    return;
  }
  panel
    .querySelectorAll(".is-selected")
    .forEach((elemento) => elemento.classList.remove("is-selected"));
  if (elementoSeleccionado) {
    elementoSeleccionado.classList.add("is-selected");
  }
  const detalle = panel.querySelector("[data-chart-detail]");
  if (detalle) {
    detalle.textContent = texto;
  }
}

function crearFilaBarra({ etiqueta, valor, maximo, valorTexto, detalle }) {
  const fila = document.createElement("button");
  fila.type = "button";
  fila.className = "chart-bar-row";
  fila.setAttribute("aria-label", detalle);

  const etiquetaEl = document.createElement("span");
  etiquetaEl.className = "chart-bar-label";
  etiquetaEl.textContent = etiqueta;

  const pista = document.createElement("span");
  pista.className = "chart-bar-track";
  pista.setAttribute("aria-hidden", "true");
  const relleno = document.createElement("span");
  relleno.className = "chart-bar-fill";
  relleno.style.display = "block";
  relleno.style.width = `${maximo > 0 ? (valor / maximo) * 100 : 0}%`;
  pista.appendChild(relleno);

  const valorEl = document.createElement("span");
  valorEl.className = "chart-bar-value";
  valorEl.setAttribute("aria-hidden", "true");
  valorEl.textContent = valorTexto;

  fila.append(etiquetaEl, pista, valorEl);

  const mostrar = () => mostrarDetalleGrafico(fila, detalle, fila);
  fila.addEventListener("click", mostrar);
  fila.addEventListener("focus", mostrar);
  fila.addEventListener("mouseenter", mostrar);

  return fila;
}

function renderizarGraficoBarras(idContenedor, filas, textoVacio) {
  const contenedor = document.getElementById(idContenedor);
  contenedor.textContent = "";

  if (filas.length === 0) {
    contenedor.appendChild(crearVacioGrafico(textoVacio));
    return;
  }

  const maximo = Math.max(...filas.map((fila) => fila.valor), 0);
  filas.forEach((fila) => {
    contenedor.appendChild(
      crearFilaBarra({ ...fila, maximo })
    );
  });
}

const NS_SVG = "http://www.w3.org/2000/svg";

function crearElementoSVG(nombre, atributos = {}) {
  const elemento = document.createElementNS(NS_SVG, nombre);
  Object.entries(atributos).forEach(([clave, valor]) => {
    elemento.setAttribute(clave, String(valor));
  });
  return elemento;
}

function renderizarGraficoLinea(idContenedor, puntos, opciones = {}) {
  const contenedor = document.getElementById(idContenedor);
  contenedor.textContent = "";

  if (puntos.length === 0) {
    contenedor.appendChild(
      crearVacioGrafico(opciones.textoVacio || "Sin datos en este periodo.")
    );
    return;
  }

  const ancho = 640;
  const alto = 260;
  const izq = 40;
  const der = 624;
  const sup = 14;
  const inf = 224;
  const grafico = crearElementoSVG("svg", {
    viewBox: `0 0 ${ancho} ${alto}`,
    role: "group",
    "aria-label": opciones.tituloAccesible || "Gráfico de líneas",
  });

  const yMin = opciones.yMin ?? 0;
  const yMax = opciones.yMax ?? Math.max(1, ...puntos.map((p) => p.y));
  const xMin = Math.min(...puntos.map((p) => p.xValor));
  const xMax = Math.max(...puntos.map((p) => p.xValor));

  const escalaX = (punto) =>
    xMax === xMin
      ? (izq + der) / 2
      : izq + ((punto.xValor - xMin) / (xMax - xMin)) * (der - izq);
  const escalaY = (valor) =>
    inf - ((valor - yMin) / (yMax - yMin)) * (inf - sup);

  const marcasY = opciones.marcasY || [yMin, yMax];
  [...new Set(marcasY)].forEach((marca) => {
    const y = escalaY(marca);
    grafico.appendChild(
      crearElementoSVG("line", {
        x1: izq,
        x2: der,
        y1: y,
        y2: y,
        class: "chart-grid-line",
      })
    );
    const texto = crearElementoSVG("text", { x: izq - 8, y: y + 4, "text-anchor": "end" });
    texto.textContent = String(marca);
    grafico.appendChild(texto);
  });

  grafico.appendChild(
    crearElementoSVG("line", {
      x1: izq,
      x2: der,
      y1: inf,
      y2: inf,
      class: "chart-axis-line",
    })
  );

  const coordenadas = puntos.map(
    (punto) => `${escalaX(punto)},${escalaY(punto.y)}`
  );

  if (opciones.area && puntos.length > 1) {
    const area = crearElementoSVG("path", {
      d:
        `M${escalaX(puntos[0])},${inf} ` +
        coordenadas.map((coord) => `L${coord}`).join(" ") +
        ` L${escalaX(puntos[puntos.length - 1])},${inf} Z`,
      class: "chart-area",
    });
    grafico.appendChild(area);
  }

  if (puntos.length > 1) {
    grafico.appendChild(
      crearElementoSVG("polyline", {
        points: coordenadas.join(" "),
        class: "chart-line",
      })
    );
  }

  const indicesEtiqueta = [...new Set([0, Math.floor(puntos.length / 2), puntos.length - 1])];
  indicesEtiqueta.forEach((indice) => {
    const punto = puntos[indice];
    const texto = crearElementoSVG("text", {
      x: escalaX(punto),
      y: inf + 20,
      "text-anchor":
        indice === 0 ? "start" : indice === puntos.length - 1 ? "end" : "middle",
    });
    texto.textContent = punto.etiquetaX;
    grafico.appendChild(texto);
  });

  puntos.forEach((punto) => {
    const grupo = crearElementoSVG("g", {
      class: "chart-point",
      tabindex: "0",
      role: "button",
      "aria-label": punto.detalle,
    });
    const visible = crearElementoSVG("circle", {
      cx: escalaX(punto),
      cy: escalaY(punto.y),
      r: 4.5,
      class: "chart-point-visible",
    });
    const golpe = crearElementoSVG("circle", {
      cx: escalaX(punto),
      cy: escalaY(punto.y),
      r: 12,
      class: "chart-point-hit",
    });
    grupo.append(golpe, visible);

    const mostrar = () => mostrarDetalleGrafico(contenedor, punto.detalle, grupo);
    grupo.addEventListener("click", mostrar);
    grupo.addEventListener("focus", mostrar);
    grupo.addEventListener("mouseenter", mostrar);
    grupo.addEventListener("keydown", (evento) => {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        mostrar();
      }
    });

    grafico.appendChild(grupo);
  });

  contenedor.appendChild(grafico);
}

function construirTramos(desde, hastaExcl) {
  const totalDias = diferenciaDiasLocales(desde, hastaExcl);
  const tramos = [];

  if (totalDias <= 31) {
    let cursor = new Date(desde);
    while (cursor < hastaExcl) {
      const siguiente = sumarDiasLocales(cursor, 1);
      tramos.push({
        desde: new Date(cursor),
        hastaExcl: siguiente,
        etiqueta: formatearFecha(cursor, { day: "numeric", month: "short" }),
        etiquetaCompleta: formatearDiaCorto(cursor),
      });
      cursor = siguiente;
    }
    return tramos;
  }

  if (totalDias <= 92) {
    let cursor = new Date(desde);
    while (cursor < hastaExcl) {
      const siguiente = sumarDiasLocales(cursor, 7);
      const fin = siguiente < hastaExcl ? siguiente : new Date(hastaExcl);
      tramos.push({
        desde: new Date(cursor),
        hastaExcl: fin,
        etiqueta: formatearFecha(cursor, { day: "numeric", month: "short" }),
        etiquetaCompleta: `${formatearDiaCorto(cursor)} – ${formatearDiaCorto(sumarDiasLocales(fin, -1))}`,
      });
      cursor = siguiente;
    }
    return tramos;
  }

  return construirMeses(desde, hastaExcl);
}

function construirMeses(desde, hastaExcl) {
  const meses = [];
  let cursor = new Date(desde.getFullYear(), desde.getMonth(), 1);
  const ultimoDia = sumarDiasLocales(hastaExcl, -1);

  while (cursor <= ultimoDia) {
    const siguienteMes = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    const tramoDesde = cursor < desde ? new Date(desde) : new Date(cursor);
    const tramoHasta = siguienteMes < hastaExcl ? siguienteMes : new Date(hastaExcl);
    meses.push({
      desde: tramoDesde,
      hastaExcl: tramoHasta,
      etiqueta: formatearFecha(cursor, { month: "short", year: "numeric" }),
      etiquetaCompleta: formatearFecha(cursor, { month: "long", year: "numeric" }),
    });
    cursor = siguienteMes;
  }

  return meses;
}

/* ---------- Renderizado de estadísticas ---------- */

function asignarValorKpi(idBase, valorTexto, nota) {
  document.getElementById(`kpi-${idBase}`).textContent = valorTexto;
  document.getElementById(`kpi-${idBase}-note`).textContent = nota;
}

function asignarDeltaKpi(idBase, actual, previo, tipoFormato) {
  const elementoDelta = document.getElementById(`kpi-${idBase}-delta`);
  const comparacionActiva =
    casillaCompararStats.checked && !casillaCompararStats.disabled;

  if (!comparacionActiva) {
    elementoDelta.hidden = true;
    return;
  }

  // null significa «sin datos» (desconocido), no un cero válido.
  if (actual === null && previo === null) {
    elementoDelta.textContent = "Sin datos en ambos periodos";
    elementoDelta.hidden = false;
    return;
  }

  if (
    actual === null ||
    previo === null ||
    previo === undefined
  ) {
    elementoDelta.textContent = "Sin datos en uno de los periodos";
    elementoDelta.hidden = false;
    return;
  }

  const diferencia = actual - previo;
  let textoDiferencia;

  if (tipoFormato === "duracion") {
    const signo = diferencia < 0 ? "−" : "+";
    textoDiferencia = `${signo}${formatearDuracion(Math.abs(Math.round(diferencia)))}`;
  } else if (tipoFormato === "decimal1") {
    const signo = diferencia < 0 ? "−" : "+";
    textoDiferencia = `${signo}${formatearDecimal1(Math.abs(diferencia))}`;
  } else {
    const signo = diferencia < 0 ? "−" : "+";
    textoDiferencia = `${signo}${Math.abs(diferencia)}`;
  }

  const textoPorcentaje =
    previo === 0
      ? "porcentaje no calculable (base 0)"
      : formatearPorcentaje(diferencia / previo);

  elementoDelta.textContent = `${textoDiferencia} · ${textoPorcentaje} frente al anterior`;
  elementoDelta.hidden = false;
}

function renderizarEstadisticas() {
  const periodo = obtenerPeriodoStats();
  const indicadores = calcularIndicadores(periodo.desde, periodo.hastaExcl);
  const mostrarComparacion =
    casillaCompararStats.checked && !casillaCompararStats.disabled;
  const periodoAnterior = mostrarComparacion
    ? obtenerPeriodoAnterior(periodo)
    : null;
  const previos = periodoAnterior
    ? calcularIndicadores(periodoAnterior.desde, periodoAnterior.hastaExcl)
    : null;

  const ultimoDia = sumarDiasLocales(periodo.hastaExcl, -1);
  const totalDias = diferenciaDiasLocales(periodo.desde, periodo.hastaExcl);
  etiquetaPeriodoStats.textContent =
    periodo.tipo === "todo" && episodios.length === 0 && diasSinMigrana.size === 0
      ? "Todo el historial · Sin registros"
      : `${formatearDiaCorto(periodo.desde)} – ${formatearDiaCorto(ultimoDia)} · ${totalDias} días` +
        (periodoAnterior
          ? ` · Anterior: ${formatearDiaCorto(periodoAnterior.desde)} – ${formatearDiaCorto(sumarDiasLocales(periodoAnterior.hastaExcl, -1))}`
          : "");

  asignarValorKpi(
    "started",
    String(indicadores.iniciados),
    indicadores.iniciados === 0
      ? "Ninguno iniciado en este periodo"
      : `${indicadores.iniciados} episodios iniciados en el periodo`
  );
  asignarDeltaKpi("started", indicadores.iniciados, previos?.iniciados);

  asignarValorKpi(
    "days",
    String(indicadores.diasConMigranas),
    "Días únicos afectados calculados en el periodo"
  );
  asignarDeltaKpi("days", indicadores.diasConMigranas, previos?.diasConMigranas);

  const cobertura = indicadores.cobertura;
  asignarValorKpi("days-free", String(cobertura.sin), "Días marcados expresamente sin migraña");
  asignarDeltaKpi("days-free", cobertura.sin, previos?.cobertura.sin);
  asignarValorKpi("days-unknown", String(cobertura.sinRegistro), "Días transcurridos sin información");
  asignarDeltaKpi("days-unknown", cobertura.sinRegistro, previos?.cobertura.sinRegistro);
  asignarValorKpi("coverage", cobertura.cobertura === null ? "—" : formatearPorcentaje(cobertura.cobertura),
    `${cobertura.registrados} de ${cobertura.total} días transcurridos con información`);
  asignarValorKpi("days-free-percent", cobertura.porcentajeSin === null ? "—" : formatearPorcentaje(cobertura.porcentajeSin),
    "Sobre días con información, no sobre todos los días del periodo");

  const ayer = sumarDiasLocales(new Date(), -1);
  const ultimoCompleto = sumarDiasLocales(periodo.hastaExcl, -1);
  const limiteRacha = claveDia(ultimoCompleto < ayer ? ultimoCompleto : ayer);
  const rachaPeriodo = calcularRachas(cobertura.fechasSin, limiteRacha);
  const rachaActual = calcularRachas(filtrarDiasSinMigrana(diasSinMigrana), claveDia(ayer));
  asignarValorKpi("streak-current", `${rachaActual.actual} ${rachaActual.actual === 1 ? "día" : "días"}`, "Historial completo hasta ayer; los días sin registrar interrumpen la racha confirmada.");
  asignarValorKpi("streak-max", `${rachaPeriodo.maxima} ${rachaPeriodo.maxima === 1 ? "día" : "días"}`, "Dentro del periodo seleccionado; solo días terminados y confirmados.");

  const nIniciados = indicadores.iniciados;
  asignarValorKpi(
    "intensity-mean",
    indicadores.intensidadMedia === null
      ? "—"
      : `${formatearDecimal1(indicadores.intensidadMedia)}/10`,
    indicadores.intensidadMedia === null
      ? "Sin episodios iniciados en el periodo"
      : `Media de ${nIniciados} episodios iniciados`
  );
  asignarDeltaKpi(
    "intensity-mean",
    indicadores.intensidadMedia,
    previos?.intensidadMedia,
    "decimal1"
  );

  asignarValorKpi(
    "intensity-max",
    indicadores.intensidadMaxima === null
      ? "—"
      : `${indicadores.intensidadMaxima}/10`,
    indicadores.intensidadMaxima === null
      ? "Sin episodios iniciados en el periodo"
      : `Máximo entre ${nIniciados} episodios iniciados`
  );
  asignarDeltaKpi(
    "intensity-max",
    indicadores.intensidadMaxima,
    previos?.intensidadMaxima
  );

  asignarValorKpi(
    "duration-mean",
    indicadores.duracionMediaMinutos === null
      ? "—"
      : formatearDuracion(Math.round(indicadores.duracionMediaMinutos)),
    indicadores.finalizados === 0
      ? "Sin episodios finalizados iniciados en el periodo"
      : `De ${indicadores.finalizados} episodios finalizados iniciados; los en curso no cuentan`
  );
  asignarDeltaKpi(
    "duration-mean",
    indicadores.duracionMediaMinutos === null
      ? null
      : Math.round(indicadores.duracionMediaMinutos),
    previos?.duracionMediaMinutos == null
      ? null
      : Math.round(previos.duracionMediaMinutos),
    "duracion"
  );

  asignarValorKpi(
    "hours",
    formatearHoras(indicadores.horasMinutos),
    "Suma de intervalos sin duplicar solapes; en curso, hasta ahora (provisional)"
  );
  asignarDeltaKpi(
    "hours",
    indicadores.horasMinutos / 60,
    previos ? previos.horasMinutos / 60 : null,
    "decimal1"
  );

  asignarValorKpi(
    "ongoing",
    String(indicadores.enCurso),
    "Episodios en curso que afectan al periodo"
  );
  asignarDeltaKpi("ongoing", indicadores.enCurso, previos?.enCurso);

  asignarValorKpi(
    "limit-days",
    String(indicadores.diasLimitacion),
    "Días únicos con impacto limitado o incapacidad registrados"
  );
  asignarDeltaKpi(
    "limit-days",
    indicadores.diasLimitacion,
    previos?.diasLimitacion
  );

  asignarValorKpi(
    "med-known",
    String(indicadores.tomasConFecha),
    "Tomas cuya fecha de administración cae en el periodo"
  );
  asignarDeltaKpi("med-known", indicadores.tomasConFecha, previos?.tomasConFecha);

  asignarValorKpi(
    "med-days",
    String(indicadores.diasConTomas),
    "Fechas locales distintas con alguna toma fechada"
  );
  asignarDeltaKpi("med-days", indicadores.diasConTomas, previos?.diasConTomas);

  asignarValorKpi(
    "med-unknown",
    String(indicadores.tomasSinFecha),
    "Tomas sin fecha de episodios iniciados en el periodo"
  );
  asignarDeltaKpi(
    "med-unknown",
    indicadores.tomasSinFecha,
    previos?.tomasSinFecha
  );

  renderizarGraficos(periodo, indicadores);
}

// Rachas: solo días expresamente confirmados y ya terminados.
function calcularRachas(fechas, ultimoDia) {
  const ordenadas = [...new Set(fechas)].filter(d => d <= ultimoDia).sort();
  let maxima = 0, actual = 0, anterior = null;
  for (const fecha of ordenadas) {
    actual = anterior && diferenciaDiasLocales(parsearFechaLocal(anterior), parsearFechaLocal(fecha)) === 1 ? actual + 1 : 1;
    maxima = Math.max(maxima, actual);
    anterior = fecha;
  }
  return { maxima, actual: anterior === ultimoDia ? actual : 0 };
}

function agruparFrecuencia(iniciados, etiquetas, indice) {
  const cantidades = etiquetas.map(() => 0);
  iniciados.forEach(e => cantidades[indice(new Date(e.inicio))]++);
  return iniciados.length ? etiquetas.map((etiqueta, i) => ({
    etiqueta, valor: cantidades[i], valorTexto: String(cantidades[i]),
    detalle: `${etiqueta}: ${cantidades[i]} de ${iniciados.length} episodios (${formatearPorcentaje(cantidades[i] / iniciados.length)})`
  })) : [];
}

function resumirDesencadenantes(iniciados) {
  const grupos = new Map();
  iniciados.forEach(e => new Set(e.posiblesDesencadenantes).forEach(nombre => {
    if (!grupos.has(nombre)) grupos.set(nombre, []);
    grupos.get(nombre).push(e);
  }));
  return [...grupos].map(([nombre, lista]) => {
    const duraciones = lista.filter(e => e.estado === "finalizado").map(e => calcularDuracionMinutos(e.inicio, e.fin)).filter(d => d !== null);
    return { nombre, cantidad: lista.length, porcentaje: lista.length / iniciados.length,
      intensidad: lista.reduce((s, e) => s + e.intensidad, 0) / lista.length,
      nDuracion: duraciones.length,
      duracion: duraciones.length ? duraciones.reduce((s, d) => s + d, 0) / duraciones.length : null };
  }).sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, "es"));
}

function renderizarAnalisisDesencadenantes(iniciados) {
  const contenedor = document.getElementById("trigger-analysis-body");
  contenedor.textContent = "";
  const filas = resumirDesencadenantes(iniciados);
  if (!filas.length) { contenedor.appendChild(crearVacioGrafico("No hay posibles desencadenantes registrados.")); return; }
  const tabla = document.createElement("table");
  tabla.className = "trigger-table";
  const cabecera = tabla.createTHead().insertRow();
  ["Opción", "Episodios (%)", "Intensidad media", "Duración media (n)"].forEach(t => {
    const th = document.createElement("th"); th.scope = "col"; th.textContent = t; cabecera.appendChild(th);
  });
  const cuerpo = tabla.createTBody();
  filas.forEach(f => {
    const fila = cuerpo.insertRow();
    [f.nombre, `${f.cantidad} (${formatearPorcentaje(f.porcentaje)})`, `${formatearDecimal1(f.intensidad)}/10`, f.duracion === null ? "— (0)" : `${formatearDuracion(Math.round(f.duracion))} (${f.nDuracion})`].forEach(t => { fila.insertCell().textContent = t; });
  });
  contenedor.appendChild(tabla);
}

function renderizarGraficos(periodo, indicadores) {
  const { desde, hastaExcl } = periodo;
  const iniciados = episodiosIniciadosEnPeriodo(desde, hastaExcl);

  renderizarGraficoBarras("chart-weekday-body", agruparFrecuencia(iniciados, ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], d => (d.getDay() + 6) % 7), "No hay episodios iniciados.");
  renderizarGraficoBarras("chart-hour-body", agruparFrecuencia(iniciados, ["00–06 h", "06–12 h", "12–18 h", "18–00 h"], d => Math.floor(d.getHours() / 6)), "No hay episodios iniciados.");
  renderizarAnalisisDesencadenantes(iniciados);

  // Evolución de días con migraña por tramos.
  const tramos = construirTramos(desde, hastaExcl);
  const puntosDias = tramos.map((tramo) => {
    const diasSet = new Set();
    episodios.forEach((episodio) => {
      obtenerDiasAfectadosEnPeriodo(episodio, tramo.desde, tramo.hastaExcl).forEach(
        (fecha) => diasSet.add(claveDia(fecha))
      );
    });
    const diasTramo = diferenciaDiasLocales(tramo.desde, tramo.hastaExcl);
    return {
      xValor:
        tramo.desde.getTime() +
        (tramo.hastaExcl.getTime() - tramo.desde.getTime()) / 2,
      y: diasSet.size,
      etiquetaX: tramo.etiqueta,
      detalle: `${tramo.etiquetaCompleta}: ${diasSet.size} días con migraña registrados de ${diasTramo} días del tramo`,
    };
  });
  const maxDias = Math.max(1, ...puntosDias.map((punto) => punto.y), 0);
  renderizarGraficoLinea("chart-days-body", puntosDias, {
    area: true,
    yMax: maxDias,
    marcasY: [...new Set([0, maxDias])],
    tituloAccesible: "Evolución de días con migraña registrados en el periodo",
    textoVacio: "No hay días con episodios registrados en este periodo.",
  });

  // Frecuencia mensual de episodios iniciados.
  const meses = construirMeses(desde, hastaExcl);
  const filasMeses = meses.map((mes) => {
    const valor = iniciados.filter((episodio) => {
      const inicio = new Date(episodio.inicio);
      return inicio >= mes.desde && inicio < mes.hastaExcl;
    }).length;
    return {
      etiqueta: mes.etiquetaCompleta,
      valor,
      valorTexto: String(valor),
      detalle: `${mes.etiquetaCompleta}: ${valor} episodios iniciados`,
    };
  });
  renderizarGraficoBarras(
    "chart-monthly-body",
    filasMeses,
    "No hay meses en este periodo."
  );

  // Evolución de la intensidad por episodio iniciado.
  const puntosIntensidad = [...iniciados]
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
    .map((episodio) => ({
      xValor: new Date(episodio.inicio).getTime(),
      y: episodio.intensidad,
      etiquetaX: formatearFecha(new Date(episodio.inicio), {
        day: "numeric",
        month: "short",
      }),
      detalle:
        `${formatearFechaHora(episodio.inicio)}: intensidad ${episodio.intensidad}/10` +
        (episodio.estado === "en_curso" ? " · en curso (provisional)" : ""),
    }));
  renderizarGraficoLinea("chart-intensity-evolution-body", puntosIntensidad, {
    yMin: 0,
    yMax: 10,
    marcasY: [0, 5, 10],
    tituloAccesible: "Evolución de la intensidad de los episodios iniciados",
    textoVacio: "No hay episodios iniciados en este periodo.",
  });

  // Distribución de intensidades.
  const filasIntensidad = Array.from({ length: 10 }, (_, indice) => {
    const valor = indice + 1;
    const cantidad = iniciados.filter((e) => e.intensidad === valor).length;
    return {
      etiqueta: `Intensidad ${valor}`,
      valor: cantidad,
      valorTexto: `${cantidad} · ${formatearPorcentaje(iniciados.length ? cantidad / iniciados.length : 0)}`,
      detalle: `Intensidad ${valor}: ${cantidad} de ${iniciados.length} episodios iniciados (${formatearPorcentaje(iniciados.length ? cantidad / iniciados.length : 0)})`,
    };
  });
  renderizarGraficoBarras(
    "chart-intensity-dist-body",
    iniciados.length ? filasIntensidad : [],
    "No hay episodios iniciados en este periodo."
  );

  // Distribución de duración de finalizados iniciados.
  const rangosDuracion = [
    ["Menos de 1 h", 0, 60],
    ["1 a menos de 4 h", 60, 240],
    ["4 a menos de 8 h", 240, 480],
    ["8 a menos de 12 h", 480, 720],
    ["12 a menos de 24 h", 720, 1440],
    ["24 a menos de 48 h", 1440, 2880],
    ["48 h o más", 2880, Infinity],
  ];
  const finalizados = iniciados.filter(
    (episodio) => episodio.estado === "finalizado"
  );
  const filasDuracion = rangosDuracion.map(([etiqueta, minimo, maximo]) => {
    const cantidad = finalizados.filter((episodio) => {
      const duracion = calcularDuracionMinutos(
        episodio.inicio,
        episodio.fin
      );
      return duracion !== null && duracion >= minimo && duracion < maximo;
    }).length;
    return {
      etiqueta,
      valor: cantidad,
      valorTexto: `${cantidad} · ${formatearPorcentaje(finalizados.length ? cantidad / finalizados.length : 0)}`,
      detalle: `${etiqueta}: ${cantidad} de ${finalizados.length} episodios finalizados iniciados (${formatearPorcentaje(finalizados.length ? cantidad / finalizados.length : 0)})`,
    };
  });
  renderizarGraficoBarras(
    "chart-duration-body",
    finalizados.length ? filasDuracion : [],
    "No hay episodios finalizados iniciados en este periodo."
  );

  const conteo = (valores) => {
    const mapa = new Map();
    valores.forEach((valor) => mapa.set(valor, (mapa.get(valor) || 0) + 1));
    return mapa;
  };
  const filasDesdeConteo = (mapa, denominador, unidadDetalle) =>
    [...mapa.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))
      .map(([etiqueta, valor]) => ({
        etiqueta,
        valor,
        valorTexto: `${valor} · ${formatearPorcentaje(denominador ? valor / denominador : 0)}`,
        detalle: `${etiqueta}: ${valor} de ${denominador} ${unidadDetalle} (${formatearPorcentaje(denominador ? valor / denominador : 0)})`,
      }));

  // Síntomas más registrados.
  const conteoSintomas = conteo(iniciados.flatMap((e) => e.sintomas));
  const filasSintomas = [...conteoSintomas.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([clave, valor]) => {
      const etiqueta = textosSintomas[clave] ?? clave;
      return {
        etiqueta,
        valor,
        valorTexto: `${valor} · ${formatearPorcentaje(iniciados.length ? valor / iniciados.length : 0)}`,
        detalle: `${etiqueta}: registrado en ${valor} de ${iniciados.length} episodios iniciados (${formatearPorcentaje(iniciados.length ? valor / iniciados.length : 0)}); un episodio puede tener varios síntomas`,
      };
    });
  renderizarGraficoBarras(
    "chart-symptoms-body",
    filasSintomas,
    "No hay síntomas registrados en los episodios iniciados de este periodo."
  );

  // Aura: desconocida separa «no estoy seguro» y sin registrar.
  const filasAura = [
    ["Con aura", iniciados.filter((e) => e.aura === "si").length],
    ["Sin aura", iniciados.filter((e) => e.aura === "no").length],
    [
      "No estoy seguro",
      iniciados.filter((e) => e.aura === "no_estoy_seguro").length,
    ],
    ["Sin registrar", iniciados.filter((e) => e.aura === null).length],
  ].map(([etiqueta, valor]) => ({
    etiqueta,
    valor,
    valorTexto: `${valor} · ${formatearPorcentaje(iniciados.length ? valor / iniciados.length : 0)}`,
    detalle: `${etiqueta}: ${valor} de ${iniciados.length} episodios iniciados (${formatearPorcentaje(iniciados.length ? valor / iniciados.length : 0)})`,
  }));
  renderizarGraficoBarras(
    "chart-aura-body",
    iniciados.length ? filasAura : [],
    "No hay episodios iniciados en este periodo."
  );

  // Impacto, con el valor sin registrar separado.
  const filasImpacto = [
    ["Ninguno", iniciados.filter((e) => e.impacto === "ninguno").length],
    ["Limitado", iniciados.filter((e) => e.impacto === "limitado").length],
    [
      "Incapacidad para realizar las actividades habituales",
      iniciados.filter((e) => e.impacto === "incapacidad").length,
    ],
    ["Sin registrar", iniciados.filter((e) => e.impacto === null).length],
  ].map(([etiqueta, valor]) => ({
    etiqueta,
    valor,
    valorTexto: `${valor} · ${formatearPorcentaje(iniciados.length ? valor / iniciados.length : 0)}`,
    detalle: `${etiqueta}: ${valor} de ${iniciados.length} episodios iniciados (${formatearPorcentaje(iniciados.length ? valor / iniciados.length : 0)})`,
  }));
  renderizarGraficoBarras(
    "chart-impact-body",
    iniciados.length ? filasImpacto : [],
    "No hay episodios iniciados en este periodo."
  );

  // Posibles desencadenantes.
  const conteoDesencadenantes = conteo(
    iniciados.flatMap((e) => e.posiblesDesencadenantes)
  );
  renderizarGraficoBarras(
    "chart-triggers-body",
    filasDesdeConteo(
      conteoDesencadenantes,
      iniciados.length,
      "episodios iniciados"
    ),
    "No hay posibles desencadenantes registrados en los episodios iniciados de este periodo."
  );

  // Medicación: más registradas y alivio percibido por medicamento.
  const tomas = obtenerTomasParaGraficos(desde, hastaExcl);
  const gruposMedicamentos = agruparMedicamentos(tomas);
  const LIMITE_MEDICAMENTOS = 10;
  const gruposMostrados = gruposMedicamentos.slice(0, LIMITE_MEDICAMENTOS);
  const medicamentosAdicionales = Math.max(
    0,
    gruposMedicamentos.length - gruposMostrados.length
  );
  const tomasAdicionales = gruposMedicamentos
    .slice(LIMITE_MEDICAMENTOS)
    .reduce((suma, grupo) => suma + grupo.tomas.length, 0);

  const notaMeds = document.getElementById("meds-chart-note");
  const notaAlivio = document.getElementById("relief-chart-note");
  const textoNotaAdicionales =
    medicamentosAdicionales > 0
      ? `Mostrando ${gruposMostrados.length} de ${gruposMedicamentos.length} medicamentos; hay ${medicamentosAdicionales} adicionales con ${tomasAdicionales} tomas no mostrados.`
      : "";
  [notaMeds, notaAlivio].forEach((nota) => {
    nota.textContent = textoNotaAdicionales;
    nota.hidden = medicamentosAdicionales === 0;
  });

  renderizarGraficoBarras(
    "chart-meds-body",
    gruposMostrados.map((grupo) => ({
      etiqueta: grupo.nombre,
      valor: grupo.tomas.length,
      valorTexto: String(grupo.tomas.length),
      detalle: `${grupo.nombre}: ${grupo.tomas.length} tomas contabilizadas en este periodo`,
    })),
    "No hay tomas de medicación contabilizadas en este periodo."
  );

  renderizarGraficoAlivio(gruposMostrados);
}

function agruparMedicamentos(tomas) {
  const grupos = new Map();

  tomas.forEach((toma) => {
    const nombreVisible = toma.nombre.trim();
    const clave = nombreVisible.toLowerCase();
    if (!grupos.has(clave)) {
      grupos.set(clave, { nombre: nombreVisible, tomas: [], variantes: new Map() });
    }
    const grupo = grupos.get(clave);
    grupo.tomas.push(toma);
    grupo.variantes.set(
      nombreVisible,
      (grupo.variantes.get(nombreVisible) || 0) + 1
    );
  });

  return [...grupos.values()]
    .map((grupo) => {
      const nombreMasUsado = [...grupo.variantes.entries()].sort(
        (a, b) => b[1] - a[1]
      )[0][0];
      return { nombre: nombreMasUsado, tomas: grupo.tomas };
    })
    .sort(
      (a, b) =>
        b.tomas.length - a.tomas.length ||
        a.nombre.localeCompare(b.nombre, "es")
    );
}

function renderizarGraficoAlivio(gruposMostrados) {
  const contenedor = document.getElementById("chart-relief-body");
  contenedor.textContent = "";

  if (gruposMostrados.length === 0) {
    contenedor.appendChild(
      crearVacioGrafico(
        "No hay tomas contabilizadas en este periodo para mostrar el alivio percibido."
      )
    );
    return;
  }

  const categorias = [
    ["completo", "Completo"],
    ["parcial", "Parcial"],
    ["ninguno", "Ninguno"],
    ["pendiente", "Pendiente de valorar"],
  ];

  gruposMostrados.forEach((grupo) => {
    const fila = document.createElement("div");
    fila.className = "relief-row";

    const etiqueta = document.createElement("span");
    etiqueta.className = "relief-label";
    etiqueta.textContent = grupo.nombre;

    const pista = document.createElement("div");
    pista.className = "relief-track";
    pista.setAttribute("aria-hidden", "false");

    categorias.forEach(([valor, texto]) => {
      const cantidad = grupo.tomas.filter((t) => t.alivio === valor).length;
      if (cantidad === 0) {
        return;
      }
      const segmento = document.createElement("button");
      segmento.type = "button";
      segmento.className = `relief-segment ${valor}`;
      segmento.style.width = `${(cantidad / grupo.tomas.length) * 100}%`;
      const detalle = `${grupo.nombre} · alivio ${texto.toLowerCase()}: ${cantidad} de ${grupo.tomas.length} tomas (${formatearPorcentaje(cantidad / grupo.tomas.length)})`;
      segmento.setAttribute("aria-label", detalle);
      segmento.title = detalle;
      const mostrar = () =>
        mostrarDetalleGrafico(contenedor, detalle, segmento);
      segmento.addEventListener("click", mostrar);
      segmento.addEventListener("focus", mostrar);
      segmento.addEventListener("mouseenter", mostrar);
      pista.appendChild(segmento);
    });

    const total = document.createElement("span");
    total.className = "relief-total";
    total.setAttribute("aria-hidden", "true");
    total.textContent = String(grupo.tomas.length);

    fila.append(etiqueta, pista, total);
    contenedor.appendChild(fila);
  });
}

/* ---------- Filtros de estadísticas ---------- */

function aplicarPeriodoPersonalizado() {
  const desde = parsearFechaLocal(entradaDesdeStats.value);
  const hasta = parsearFechaLocal(entradaHastaStats.value);

  if (!desde || !hasta || desde > hasta || hasta > diaLocal(new Date())) {
    errorPeriodoStats.textContent =
      "Introduce dos fechas válidas, en orden y sin fechas futuras.";
    errorPeriodoStats.hidden = false;
    return;
  }

  errorPeriodoStats.hidden = true;
  periodoPersonalizadoStats = {
    desde,
    hastaExcl: sumarDiasLocales(hasta, 1),
  };
  renderizarEstadisticas();
}

selectPeriodoStats.addEventListener("change", () => {
  const esPersonalizado = selectPeriodoStats.value === "personalizado";
  const esTodo = selectPeriodoStats.value === "todo";

  contenedorPeriodoPersonalizado.hidden = !esPersonalizado;
  casillaCompararStats.disabled = esTodo;
  if (esTodo) {
    casillaCompararStats.checked = false;
  }
  errorPeriodoStats.hidden = true;
  renderizarEstadisticas();
});

casillaCompararStats.addEventListener("change", renderizarEstadisticas);
botonAplicarPeriodoStats.addEventListener(
  "click",
  aplicarPeriodoPersonalizado
);

// Valores iniciales del periodo personalizado y de los grupos plegables.
{
  const hoy = diaLocal(new Date());
  const claveHoy = claveDia(hoy);
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);

  entradaDesdeStats.value = claveDia(inicioMes);
  entradaHastaStats.value = claveHoy;
  entradaDesdeStats.max = claveHoy;
  entradaHastaStats.max = claveHoy;
  periodoPersonalizadoStats = {
    desde: inicioMes,
    hastaExcl: sumarDiasLocales(hoy, 1),
  };

  if (window.matchMedia("(max-width: 34rem)").matches) {
    document
      .querySelectorAll("[data-stats-group]")
      .forEach((grupo, indice) => {
        if (indice > 0) {
          grupo.open = false;
        }
      });
  }
}

/* ---------- Informes y exportación ---------- */

const selectPeriodoInforme = document.getElementById("report-period");
const contenedorPeriodoInforme = document.getElementById(
  "report-custom-period"
);
const entradaDesdeInforme = document.getElementById("report-start");
const entradaHastaInforme = document.getElementById("report-end");
const entradaPacienteInforme = document.getElementById("report-patient");
const errorInforme = document.getElementById("report-error");
const etiquetaPeriodoInforme = document.getElementById(
  "report-period-label"
);
const vistaPreviaInforme = document.getElementById("report-preview");
const mensajeInforme = document.getElementById("report-message");
const entradaImportacion = document.getElementById("report-import-input");
const panelImportacion = document.getElementById("import-panel");
const resumenImportacion = document.getElementById("import-summary");

const PREFIJO_RESPALDO_IMPORTACION = claveDelPerfil("diario-de-migranas:respaldo-importacion",perfilActivoId);

let importacionPendiente = null;

function mostrarMensajeInforme(texto, esError = false) {
  mensajeInforme.textContent = texto;
  mensajeInforme.classList.toggle("is-error", esError);
  mensajeInforme.role = esError ? "alert" : "status";
  mensajeInforme.hidden = false;
}

function obtenerPeriodoInforme() {
  const tipo = selectPeriodoInforme.value;

  if (tipo !== "personalizado") {
    errorInforme.hidden = true;
    return obtenerPeriodo(tipo, null);
  }

  const desdeTexto = entradaDesdeInforme.value;
  const hastaTexto = entradaHastaInforme.value;

  const desde = parsearFechaLocal(desdeTexto);
  const hasta = parsearFechaLocal(hastaTexto);
  if (!desde || !hasta || desde > hasta || hasta > diaLocal(new Date())) {
    errorInforme.textContent =
      "Introduce dos fechas válidas, en orden y sin fechas futuras.";
    errorInforme.hidden = false;
    return null;
  }

  errorInforme.hidden = true;
  return {
    tipo,
    desde,
    hastaExcl: sumarDiasLocales(hasta, 1),
  };
}

function parsearFechaLocal(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
    return null;
  }
  const fecha = new Date(`${texto}T00:00`);
  const [anio, mes, dia] = texto.split("-").map(Number);
  return fecha.getFullYear() === anio && fecha.getMonth() + 1 === mes &&
    fecha.getDate() === dia ? fecha : null;
}

// Episodios del informe: iniciados en el periodo y los anteriores que lo afectan.
function obtenerEpisodiosInforme(desde, hastaExcl) {
  return episodios
    .filter((episodio) => {
      const inicio = new Date(episodio.inicio);
      const iniciadoEnPeriodo = inicio >= desde && inicio < hastaExcl;
      return (
        iniciadoEnPeriodo ||
        obtenerDiasAfectadosEnPeriodo(episodio, desde, hastaExcl).length > 0
      );
    })
    .sort((a, b) => new Date(a.inicio) - new Date(b.inicio));
}

function crearTextoInforme(nombreEtiqueta, clase, texto) {
  const elemento = document.createElement(nombreEtiqueta);
  if (clase) {
    elemento.className = clase;
  }
  elemento.textContent = texto;
  return elemento;
}

function crearSeccionInforme(titulo) {
  const seccion = document.createElement("section");
  const encabezado = document.createElement("h4");
  encabezado.textContent = titulo;
  seccion.appendChild(encabezado);
  return seccion;
}

function contarValoresInforme(valores) {
  const conteo = new Map();
  valores.forEach((valor) => {
    conteo.set(valor, (conteo.get(valor) || 0) + 1);
  });
  return conteo;
}

function agregarConteosInforme(contenedor, titulo, conteo, denominador, unidad) {
  contenedor.appendChild(
    crearTextoInforme("p", "report-line", titulo + ":")
  );

  if (conteo.size === 0) {
    contenedor.appendChild(
      crearTextoInforme(
        "p",
        "report-line",
        "Sin registros en este apartado."
      )
    );
    return;
  }

  [...conteo.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))
    .forEach(([etiqueta, valor]) => {
      const porcentaje = denominador
        ? formatearPorcentaje(valor / denominador)
        : "—";
      contenedor.appendChild(
        crearTextoInforme(
          "p",
          "report-line",
          `${etiqueta}: ${valor} de ${denominador} ${unidad} (${porcentaje})`
        )
      );
    });
}

// Gráficos y tablas del informe: un único contenido para vista previa, impresión y PDF.
function crearGraficoInforme(titulo, filas, tipo = "frecuencia") {
  const figura = document.createElement("figure");
  figura.className = "report-chart";
  figura.dataset.chartKind = tipo;
  figura.appendChild(crearTextoInforme("figcaption", "report-chart-title", titulo));
  if (!filas.length || (tipo === "cobertura" && !filas.some(f => f.valor > 0))) {
    figura.appendChild(crearTextoInforme("p", "report-empty", tipo === "cobertura" ? "No hay días transcurridos en este periodo." : "No hay episodios iniciados en este periodo."));
    return figura;
  }
  const maximo = Math.max(1, ...filas.map(f => f.valor));
  filas.forEach((f, i) => {
    const fila = document.createElement("div");
    fila.className = "report-chart-row";
    fila.dataset.value = String(f.valor);
    fila.dataset.label = f.etiqueta;
    const barra = document.createElement("div");
    barra.className = "report-chart-track";
    barra.setAttribute("aria-hidden", "true");
    const relleno = document.createElement("div");
    relleno.className = "report-chart-fill";
    if (tipo === "cobertura") relleno.classList.add("report-coverage-" + i);
    relleno.style.width = `${100 * f.valor / (tipo === "cobertura" ? filas.reduce((s, f) => s + f.valor, 0) : maximo)}%`;
    barra.appendChild(relleno);
    fila.append(crearTextoInforme("span", "report-chart-label", f.etiqueta), barra,
      crearTextoInforme("span", "report-chart-value", String(f.valor)));
    figura.appendChild(fila);
  });
  return figura;
}

function crearTablaDesencadenantesInforme(iniciados) {
  const filas = resumirDesencadenantes(iniciados);
  if (!filas.length) return crearTextoInforme("p", "report-empty", "No hay posibles desencadenantes registrados.");
  const contenedor = document.createElement("div");
  contenedor.className = "report-table-wrap";
  const tabla = document.createElement("table");
  tabla.className = "report-data-table";
  const cabecera = tabla.createTHead().insertRow();
  ["Posible desencadenante", "Episodios (%)", "Intensidad media", "Duración media (n)"].forEach(t => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = t;
    cabecera.appendChild(th);
  });
  const cuerpo = tabla.createTBody();
  filas.forEach(f => {
    const fila = cuerpo.insertRow();
    [f.nombre, `${f.cantidad} (${formatearPorcentaje(f.porcentaje)})`,
      `${formatearDecimal1(f.intensidad)}/10`,
      f.duracion === null ? "— (0)" : `${formatearDuracion(Math.round(f.duracion))} (${f.nDuracion})`
    ].forEach(t => { fila.insertCell().textContent = t; });
  });
  contenedor.appendChild(tabla);
  return contenedor;
}

function renderizarInforme() {
  const periodo = obtenerPeriodoInforme();
  vistaPreviaInforme.textContent = "";

  const tituloPrincipal = document.createElement("h3");
  tituloPrincipal.textContent = "Informe de seguimiento de migraña";
  vistaPreviaInforme.appendChild(tituloPrincipal);

  const nombrePaciente = entradaPacienteInforme.value.trim();
  if (nombrePaciente) {
    vistaPreviaInforme.appendChild(
      crearTextoInforme("p", "report-meta", `Paciente: ${nombrePaciente}`)
    );
  }

  if (!periodo) {
    etiquetaPeriodoInforme.textContent = "";
    vistaPreviaInforme.appendChild(
      crearTextoInforme(
        "p",
        "report-meta",
        "Selecciona un periodo válido para generar el informe."
      )
    );
    return;
  }

  const ultimoDia = sumarDiasLocales(periodo.hastaExcl, -1);
  const textoPeriodo = `${formatearDiaCorto(periodo.desde)} – ${formatearDiaCorto(ultimoDia)}`;
  etiquetaPeriodoInforme.textContent = textoPeriodo;

  vistaPreviaInforme.appendChild(
    crearTextoInforme("p", "report-meta", `Periodo analizado: ${textoPeriodo}`)
  );
  vistaPreviaInforme.appendChild(
    crearTextoInforme(
      "p",
      "report-meta",
      `Generado el ${formatearFechaHora(new Date().toISOString())}`
    )
  );

  const indicadores = calcularIndicadores(periodo.desde, periodo.hastaExcl);
  const iniciados = episodiosIniciadosEnPeriodo(
    periodo.desde,
    periodo.hastaExcl
  );
  const nIniciados = iniciados.length;

  const incluir = (id) => document.getElementById(id).checked;

  if (incluir("report-sec-summary")) {
    const seccion = crearSeccionInforme("Resumen del periodo");
    const lista = document.createElement("dl");
    lista.className = "summary-list report-summary-list";

    const filas = [
      ["Episodios iniciados", String(indicadores.iniciados)],
      ["Días con migraña registrados", String(indicadores.cobertura.con)],
      ["Días sin migraña confirmados", String(indicadores.cobertura.sin)],
      ["Días sin registrar", String(indicadores.cobertura.sinRegistro)],
      ["Cobertura del registro", indicadores.cobertura.cobertura === null ? "—" : `${formatearPorcentaje(indicadores.cobertura.cobertura)} (${indicadores.cobertura.registrados} de ${indicadores.cobertura.total} días transcurridos)`],
      ["Días sin migraña entre los registrados", indicadores.cobertura.porcentajeSin === null ? "—" : formatearPorcentaje(indicadores.cobertura.porcentajeSin)],
      [
        "Intensidad media",
        indicadores.intensidadMedia === null
          ? "— (sin datos)"
          : `${formatearDecimal1(indicadores.intensidadMedia)}/10 (media de ${nIniciados} episodios iniciados)`,
      ],
      [
        "Intensidad máxima",
        indicadores.intensidadMaxima === null
          ? "— (sin datos)"
          : `${indicadores.intensidadMaxima}/10 (máximo entre ${nIniciados} episodios iniciados)`,
      ],
      [
        "Duración media",
        indicadores.duracionMediaMinutos === null
          ? "— (sin datos)"
          : `${formatearDuracion(Math.round(indicadores.duracionMediaMinutos))} (de ${indicadores.finalizados} finalizados iniciados)`,
      ],
      [
        "Horas registradas con migraña",
        `${formatearHoras(indicadores.horasMinutos)} (suma sin duplicar solapes${
          indicadores.enCurso > 0
            ? "; incluye episodios en curso hasta ahora, provisional"
            : ""
        })`,
      ],
      [
        "Episodios en curso",
        `${indicadores.enCurso} (duración provisional hasta ahora)`,
      ],
      [
        "Días con limitación o incapacidad",
        String(indicadores.diasLimitacion),
      ],
      [
        "Tomas con fecha conocida",
        `${indicadores.tomasConFecha} en ${indicadores.diasConTomas} ${indicadores.diasConTomas === 1 ? "día" : "días"}`,
      ],
      [
        "Tomas sin fecha conocida",
        `${indicadores.tomasSinFecha} (de episodios iniciados en el periodo)`,
      ],
    ];

    const filasVisibles = filas.filter(([etiqueta]) =>
      (!etiqueta.startsWith("Tomas") || incluir("report-sec-medication")) &&
      (etiqueta !== "Días con limitación o incapacidad" || incluir("report-sec-impact"))
    );
    filasVisibles.forEach(([etiqueta, valor]) => {
      const fila = document.createElement("div");
      const termino = document.createElement("dt");
      termino.textContent = etiqueta;
      const descripcion = document.createElement("dd");
      descripcion.textContent = valor;
      fila.append(termino, descripcion);
      lista.appendChild(fila);
    });

    const cobertura = indicadores.cobertura;
    const ayer = sumarDiasLocales(new Date(), -1);
    const limiteRacha = claveDia(ultimoDia < ayer ? ultimoDia : ayer);
    const racha = calcularRachas(cobertura.fechasSin, limiteRacha);
    [["Racha máxima confirmada", racha.maxima], ["Racha al cierre del periodo", racha.actual]].forEach(([etiqueta, valor]) => {
      const fila = document.createElement("div");
      fila.append(crearTextoInforme("dt", "", etiqueta),
        crearTextoInforme("dd", "", `${valor} ${valor === 1 ? "día" : "días"}`));
      lista.appendChild(fila);
    });
    seccion.appendChild(lista);
    seccion.appendChild(crearGraficoInforme("Distribución de los días transcurridos", [
      { etiqueta: "Con migraña", valor: cobertura.con },
      { etiqueta: "Sin migraña confirmada", valor: cobertura.sin },
      { etiqueta: "Sin registrar", valor: cobertura.sinRegistro }
    ], "cobertura"));
    seccion.appendChild(crearTextoInforme("p", "report-meta",
      "Las rachas se limitan al periodo seleccionado y a días completos hasta ayer; los días sin registrar las interrumpen."));
    seccion.appendChild(crearTextoInforme("p", "report-meta",
      "Los días sin registrar no se consideran días sin migraña. Hoy puede ser provisional. Los días futuros no cuentan para la cobertura."));
    if (indicadores.cobertura.fechasSin.length) {
      seccion.appendChild(crearTextoInforme("p", "report-meta",
        "Fechas confirmadas sin migraña: " + indicadores.cobertura.fechasSin.map(dia => formatearDiaCorto(parsearFechaLocal(dia))).join("; ")));
    }
    vistaPreviaInforme.appendChild(seccion);
  }

  if (incluir("report-sec-temporal")) {
    const seccion = crearSeccionInforme("Distribución temporal");
    seccion.appendChild(crearTextoInforme("p", "report-meta",
      `Episodios iniciados durante el periodo: ${nIniciados}. Se usa la hora local de inicio, no la duración del episodio.`));
    const graficos = document.createElement("div");
    graficos.className = "report-chart-grid";
    graficos.append(
      crearGraficoInforme("Por día de la semana", agruparFrecuencia(iniciados, ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"], d => (d.getDay() + 6) % 7)),
      crearGraficoInforme("Por franja horaria", agruparFrecuencia(iniciados, ["00–06 h", "06–12 h", "12–18 h", "18–00 h"], d => Math.floor(d.getHours() / 6)))
    );
    seccion.appendChild(graficos);
    vistaPreviaInforme.appendChild(seccion);
  }

  if (incluir("report-sec-symptoms")) {
    const seccion = crearSeccionInforme("Síntomas y aura");
    agregarConteosInforme(
      seccion,
      "Síntomas registrados",
      contarValoresInforme(
        iniciados.flatMap((episodio) =>
          episodio.sintomas.map((sintoma) => textosSintomas[sintoma] ?? sintoma)
        )
      ),
      nIniciados,
      "episodios iniciados"
    );

    const conteoAura = new Map([
      ["Con aura", iniciados.filter((e) => e.aura === "si").length],
      ["Sin aura", iniciados.filter((e) => e.aura === "no").length],
      [
        "No estoy seguro",
        iniciados.filter((e) => e.aura === "no_estoy_seguro").length,
      ],
      ["Sin registrar", iniciados.filter((e) => e.aura === null).length],
    ]);
    const conteoAuraFiltrado = new Map(
      [...conteoAura].filter(([, valor]) => valor > 0)
    );
    agregarConteosInforme(
      seccion,
      "Aura",
      conteoAuraFiltrado,
      nIniciados,
      "episodios iniciados"
    );
    vistaPreviaInforme.appendChild(seccion);
  }

  if (incluir("report-sec-impact")) {
    const seccion = crearSeccionInforme("Impacto en las actividades cotidianas");
    const conteoImpacto = new Map(
      [
        ["Ninguno", iniciados.filter((e) => e.impacto === "ninguno").length],
        ["Limitado", iniciados.filter((e) => e.impacto === "limitado").length],
        [
          "Incapacidad para realizar las actividades habituales",
          iniciados.filter((e) => e.impacto === "incapacidad").length,
        ],
        ["Sin registrar", iniciados.filter((e) => e.impacto === null).length],
      ].filter(([, valor]) => valor > 0)
    );
    agregarConteosInforme(
      seccion,
      "Impacto registrado",
      conteoImpacto,
      nIniciados,
      "episodios iniciados"
    );
    seccion.appendChild(
      crearTextoInforme(
        "p",
        "report-line",
        `Días con limitación o incapacidad registrados en el periodo: ${indicadores.diasLimitacion}`
      )
    );
    vistaPreviaInforme.appendChild(seccion);
  }

  if (incluir("report-sec-triggers")) {
    const seccion = crearSeccionInforme("Posibles desencadenantes");
    seccion.appendChild(crearTablaDesencadenantesInforme(iniciados));
    seccion.appendChild(crearTextoInforme("p", "report-meta",
      `Porcentajes sobre ${nIniciados} episodios iniciados. Un episodio puede tener varios desencadenantes; las duraciones se calculan solo con episodios finalizados (n).`));
    seccion.appendChild(
      crearTextoInforme(
        "p",
        "report-line",
        "Son posibles asociaciones anotadas por la persona usuaria; no indican causalidad."
      )
    );
    vistaPreviaInforme.appendChild(seccion);
  }

  if (incluir("report-sec-medication")) {
    const seccion = crearSeccionInforme("Medicación tomada");
    const tomas = obtenerTomasParaGraficos(periodo.desde, periodo.hastaExcl);
    const grupos = agruparMedicamentos(tomas);

    if (grupos.length === 0) {
      seccion.appendChild(
        crearTextoInforme(
          "p",
          "report-empty",
          "No hay tomas de medicación contabilizadas en este periodo."
        )
      );
    } else {
      grupos.forEach((grupo) => {
        const bloque = document.createElement("div");
        bloque.className = "report-med";

        const tituloMed = document.createElement("p");
        tituloMed.className = "report-episode-title";
        tituloMed.textContent = `${grupo.nombre} (${grupo.tomas.length} ${
          grupo.tomas.length === 1 ? "toma" : "tomas"
        })`;
        bloque.appendChild(tituloMed);

        const dosisRegistradas = [
          ...new Set(
            grupo.tomas
              .map((toma) =>
                [toma.dosis, toma.unidad].filter(Boolean).join(" ")
              )
              .filter(Boolean)
          ),
        ];
        bloque.appendChild(
          crearTextoInforme(
            "p",
            "report-line",
            `Dosis registradas: ${
              dosisRegistradas.length ? dosisRegistradas.join(", ") : "sin registrar"
            }`
          )
        );

        const conteoAlivio = contarValoresInforme(
          grupo.tomas.map((toma) => textosAlivio[toma.alivio] ?? toma.alivio)
        );
        const textoAlivio = [
          "Completo",
          "Parcial",
          "Ninguno",
          "Pendiente de valorar",
        ]
          .filter((categoria) => conteoAlivio.has(categoria))
          .map((categoria) => `${categoria}: ${conteoAlivio.get(categoria)}`)
          .join(" · ");
        bloque.appendChild(
          crearTextoInforme("p", "report-line", `Alivio percibido: ${textoAlivio}`)
        );

        seccion.appendChild(bloque);
      });
      tomas.forEach((toma) => seccion.appendChild(crearTomaInforme(toma)));
    }

    seccion.appendChild(
      crearTextoInforme(
        "p",
        "report-line",
        "El alivio es lo percibido por la persona usuaria y no supone evidencia de eficacia clínica."
      )
    );
    vistaPreviaInforme.appendChild(seccion);
  }

  if (incluir("report-sec-history")) {
    const seccion = crearSeccionInforme("Historial de episodios");
    const historial = obtenerEpisodiosInforme(periodo.desde, periodo.hastaExcl);
    const previosQueAfectan = historial.filter((episodio) => {
      const inicio = new Date(episodio.inicio);
      return !(inicio >= periodo.desde && inicio < periodo.hastaExcl);
    }).length;

    if (previosQueAfectan > 0) {
      seccion.appendChild(
        crearTextoInforme(
          "p",
          "report-line",
          previosQueAfectan === 1 ? "Incluye 1 episodio iniciado antes del periodo que también lo afecta, identificado a continuación." : `Incluye ${previosQueAfectan} episodios iniciados antes del periodo que también lo afectan, identificados a continuación.`
        )
      );
    }

    if (historial.length === 0) {
      seccion.appendChild(
        crearTextoInforme(
          "p",
          "report-empty",
              "No hay episodios registrados que afecten a este periodo."
        )
      );
    } else {
      historial.forEach((episodio) => {
        seccion.appendChild(crearEpisodioInforme(episodio, periodo, incluir));
      });
    }

    vistaPreviaInforme.appendChild(seccion);
  }

  vistaPreviaInforme.appendChild(
    crearTextoInforme(
      "p",
      "report-meta",
      "Informe descriptivo basado en los registros de la aplicación. La ausencia de registros no implica ausencia de migraña. No incluye diagnósticos ni recomendaciones médicas."
    )
  );
}

function crearEpisodioInforme(episodio, periodo, incluir) {
  const articulo = document.createElement("article");
  articulo.className = "report-episode";

  const inicio = new Date(episodio.inicio);
  const iniciadoEnPeriodo =
    inicio >= periodo.desde && inicio < periodo.hastaExcl;

  const titulo = document.createElement("p");
  titulo.className = "report-episode-title";
  titulo.textContent = formatearFechaHora(episodio.inicio);
  if (!iniciadoEnPeriodo) {
    const insignia = document.createElement("span");
    insignia.className = "report-badge";
    insignia.textContent = "Comenzó antes del periodo";
    titulo.appendChild(insignia);
  }
  articulo.appendChild(titulo);

  const duracion = calcularDuracionMinutos(episodio.inicio, episodio.fin);
  const textoDuracion =
    episodio.estado === "en_curso"
      ? `${formatearDuracion(duracion)} (provisional)`
      : formatearDuracion(duracion);

  articulo.appendChild(
    crearTextoInforme(
      "p",
      "report-line",
      `Estado: ${
        episodio.estado === "en_curso" ? "En curso" : "Finalizado"
      } · Intensidad: ${episodio.intensidad}/10 · Duración: ${textoDuracion}`
    )
  );
  if (episodio.fin) {
    articulo.appendChild(crearTextoInforme("p", "report-line",
      `Finalización: ${formatearFechaHora(episodio.fin)}`));
  }
  if (incluir("report-sec-symptoms")) {
    articulo.appendChild(crearTextoInforme("p", "report-line",
      `Aura: ${textosAura[episodio.aura] ?? "Sin registrar"}`));
  }
  if (incluir("report-sec-impact")) {
    articulo.appendChild(crearTextoInforme("p", "report-line",
      `Impacto: ${textosImpacto[episodio.impacto] ?? "Sin registrar"}`));
  }

  const agregarEtiquetas = (etiqueta, valores) => {
    if (valores.length === 0) {
      return;
    }
    articulo.appendChild(
      crearTextoInforme("p", "report-line", `${etiqueta}:`)
    );
    const lista = document.createElement("div");
    lista.className = "report-tags";
    valores.forEach((valor) => {
      lista.appendChild(crearTextoInforme("span", "report-tag", valor));
    });
    articulo.appendChild(lista);
  };

  if (incluir("report-sec-symptoms")) {
    agregarEtiquetas("Síntomas", episodio.sintomas.map((sintoma) => textosSintomas[sintoma] ?? sintoma));
  }
  if (incluir("report-sec-triggers")) {
    agregarEtiquetas("Posibles desencadenantes", episodio.posiblesDesencadenantes);
  }

  const tomas = incluir("report-sec-medication") ? episodio.medicamentos : [];
  tomas.forEach((toma) => articulo.appendChild(crearTomaInforme(toma)));

  if (episodio.observaciones) {
    articulo.appendChild(
      crearTextoInforme("p", "report-obs", episodio.observaciones)
    );
  }

  return articulo;
}

function crearTomaInforme(toma) {
  const bloque = document.createElement("div");
  bloque.className = "report-med";
  const dosis = [toma.dosis, toma.unidad].filter(Boolean).join(" ");
  bloque.append(
    crearTextoInforme("p", "report-episode-title",
      dosis ? `${toma.nombre} (${dosis})` : `${toma.nombre} · dosis sin registrar`),
    crearTextoInforme("p", "report-line", toma.fechaHora
      ? `Administración: ${formatearFechaHora(toma.fechaHora)}`
      : "Administración: no registrada"),
    crearTextoInforme("p", "report-line",
      `Alivio percibido: ${textosAlivio[toma.alivio] ?? toma.alivio}`)
  );
  if (toma.alivio === "parcial" || toma.alivio === "completo") {
    const tiempo = toma.tiempoHastaAlivioMinutos === null
      ? "sin registrar"
      : formatearDuracion(toma.tiempoHastaAlivioMinutos);
    bloque.appendChild(
      crearTextoInforme("p", "report-line", `Tiempo hasta percibir alivio: ${tiempo}`)
    );
  }
  if (toma.efectosSecundarios) {
    bloque.appendChild(
      crearTextoInforme("p", "report-line",
        `Posibles efectos secundarios: ${toma.efectosSecundarios}`)
    );
  }
  if (toma.observaciones) {
    bloque.appendChild(crearTextoInforme("p", "report-obs", toma.observaciones));
  }
  return bloque;
}

/* ---------- Descargas CSV y JSON ---------- */

function protegerCeldaCsv(valor) {
  let texto = valor === null || valor === undefined ? "" : String(valor);
  if (/^[\s\u0000-\u001f]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(texto)) {
    texto = "'" + texto;
  }
  return texto;
}

function celdaCsv(valor) {
  const texto = protegerCeldaCsv(valor);
  return /[",\n\r]/.test(texto)
    ? `"${texto.replace(/"/g, '""')}"`
    : texto;
}

function descargarArchivo(nombreArchivo, contenido, tipoMime) {
  const blob = new Blob([contenido], { type: tipoMime });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function nombreArchivoPeriodo(prefijo, periodo, extension) {
  const hasta = sumarDiasLocales(periodo.hastaExcl, -1);
  return `${prefijo}-${claveDia(periodo.desde)}-a-${claveDia(hasta)}.${extension}`;
}

function generarCsvEpisodios(desde, hastaExcl) {
  const lista = obtenerEpisodiosInforme(desde, hastaExcl);
  const cabeceras = [
    "episodio_id",
    "inicio",
    "fin",
    "estado",
    "intensidad",
    "aura",
    "sintomas",
    "impacto",
    "posibles_desencadenantes",
    "observaciones",
    "duracion_minutos",
    "duracion_provisional",
    "iniciado_en_periodo",
  ];

  const filas = lista.map((episodio) => {
    const inicio = new Date(episodio.inicio);
    const duracion = calcularDuracionMinutos(episodio.inicio, episodio.fin);
    return [
      episodio.id,
      episodio.inicio,
      episodio.fin || "",
      episodio.estado,
      episodio.intensidad,
      episodio.aura || "",
      episodio.sintomas.join("; "),
      episodio.impacto || "",
      episodio.posiblesDesencadenantes.join("; "),
      episodio.observaciones,
      duracion === null ? "" : duracion,
      episodio.estado === "en_curso" ? 1 : 0,
      inicio >= desde && inicio < hastaExcl ? 1 : 0,
    ]
      .map(celdaCsv)
      .join(",");
  });

  return {
    contenido:
      "\uFEFF" +
      [cabeceras.map(celdaCsv).join(","), ...filas].join("\r\n") +
      "\r\n",
    registros: lista.length,
  };
}

function generarCsvMedicamentos(desde, hastaExcl) {
  const lista = obtenerEpisodiosInforme(desde, hastaExcl);
  const cabeceras = [
    "episodio_id",
    "episodio_inicio",
    "iniciado_en_periodo",
    "toma_id",
    "nombre",
    "dosis",
    "unidad",
    "fecha_hora",
    "alivio",
    "tiempo_hasta_alivio_minutos",
    "efectos_secundarios",
    "observaciones",
  ];
  const filas = [];

  lista.forEach((episodio) => {
    const inicio = new Date(episodio.inicio);
    const iniciadoEnPeriodo = inicio >= desde && inicio < hastaExcl ? 1 : 0;

    episodio.medicamentos.forEach((toma) => {
      filas.push(
        [
          episodio.id,
          episodio.inicio,
          iniciadoEnPeriodo,
          toma.id,
          toma.nombre,
          toma.dosis,
          toma.unidad,
          toma.fechaHora || "",
          toma.alivio,
          toma.tiempoHastaAlivioMinutos === null
            ? ""
            : toma.tiempoHastaAlivioMinutos,
          toma.efectosSecundarios,
          toma.observaciones,
        ]
          .map(celdaCsv)
          .join(",")
      );
    });
  });

  return {
    contenido:
      "\uFEFF" +
      [cabeceras.map(celdaCsv).join(","), ...filas].join("\r\n") +
      "\r\n",
    registros: filas.length,
  };
}

function generarCopiaJson() {
  return JSON.stringify(
    {
      aplicacion: "diario-de-migranas",
      version: 3,
      diasSinMigrana: filtrarDiasSinMigrana(diasSinMigrana),
      exportadoEn: new Date().toISOString(),
      episodios: episodios.map(normalizarEpisodio),
    },
    null,
    2
  );
}

function descargarCopiaJsonActual() {
  const hoy = diaLocal(new Date());
  descargarArchivo(
    `diario-migranas-copia-${claveDia(hoy)}.json`,
    generarCopiaJson(),
    "application/json"
  );
}

/* ---------- Importación de copias JSON ---------- */

function validarYNormalizarListaImportada(lista, esVersion1) {
  if (!Array.isArray(lista)) {
    return null;
  }

  const idsEpisodios = new Set();
  const idsTomas = new Set();
  const normalizados = [];

  for (const episodio of lista) {
    if (
      !esEpisodioValido(episodio, esVersion1) ||
      (episodio.aura !== null && typeof episodio.aura !== "string") ||
      (episodio.impacto !== null && typeof episodio.impacto !== "string") ||
      new Set(episodio.sintomas).size !== episodio.sintomas.length ||
      !esFechaHoraLocalImportada(episodio.inicio) ||
      (episodio.fin !== null && !esFechaHoraLocalImportada(episodio.fin)) ||
      idsEpisodios.has(episodio.id)
    ) {
      return null;
    }
    idsEpisodios.add(episodio.id);

    const normalizado = normalizarEpisodio(episodio);
    if (normalizado.posiblesDesencadenantes.length > 1 &&
        normalizado.posiblesDesencadenantes.some((valor) => valor.trim().toLowerCase() === "desconocido")) {
      return null;
    }
    for (const toma of normalizado.medicamentos) {
      if (idsTomas.has(toma.id) ||
          (toma.fechaHora !== null && !esFechaHoraLocalImportada(toma.fechaHora)) ||
          Boolean(toma.dosis.trim()) !== Boolean(toma.unidad.trim()) ||
          (toma.tiempoHastaAlivioMinutos !== null &&
            (toma.alivio === "ninguno" || toma.alivio === "pendiente"))) {
        return null;
      }
      idsTomas.add(toma.id);
    }
    normalizados.push(normalizado);
  }

  return normalizados;
}

function esFechaHoraLocalImportada(texto) {
  return typeof texto === "string" &&
    /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(texto) &&
    parsearFechaLocal(texto.slice(0, 10)) !== null;
}

function validarDatosImportados(datos) {
  let normalizados = null;
  let dias = null;

  if (Array.isArray(datos)) {
    normalizados =
      validarYNormalizarListaImportada(datos, false) ||
      validarYNormalizarListaImportada(datos, true);
  } else if (datos && typeof datos === "object") {
    if (
      datos.aplicacion !== undefined &&
      datos.aplicacion !== "diario-de-migranas"
    ) {
      return { valido: false, mensaje: "El archivo no pertenece a esta aplicación." };
    }

    if (!Array.isArray(datos.episodios)) {
      return { valido: false, mensaje: "El archivo no contiene una lista de episodios." };
    }

    if (datos.version === 3) {
      if (!validarDiasSinMigrana(datos.diasSinMigrana)) {
        return { valido: false, mensaje: "La lista de días sin migraña contiene fechas no válidas, futuras o duplicadas." };
      }
      dias = [...datos.diasSinMigrana].sort();
      normalizados = validarYNormalizarListaImportada(datos.episodios, false);
    } else if (datos.version === 2) {
      normalizados = validarYNormalizarListaImportada(datos.episodios, false);
    } else if (datos.version === 1) {
      normalizados = validarYNormalizarListaImportada(datos.episodios, true);
    } else {
      return { valido: false, mensaje: "La versión del archivo no es compatible." };
    }
  }

  if (!normalizados) {
    return {
      valido: false,
      mensaje:
        "El archivo no contiene episodios válidos en formato v1, v2 o v3, o incluye identificadores duplicados.",
    };
  }

  if (dias !== null && filtrarDiasSinMigrana(dias, normalizados).length !== dias.length) {
    return { valido: false, mensaje: "El archivo contiene días sin migraña que coinciden con episodios. No se ha aplicado." };
  }
  return { valido: true, episodios: normalizados, diasSinMigrana: dias };
}

function resumirImportacion(episodiosImportados) {
  const actuales = new Map(
    episodios.map((episodio) => [
      episodio.id,
      JSON.stringify(normalizarEpisodio(episodio)),
    ])
  );

  let nuevos = 0;
  let identicos = 0;
  let conflictos = 0;

  episodiosImportados.forEach((episodio) => {
    const actual = actuales.get(episodio.id);
    if (actual === undefined) {
      nuevos++;
    } else if (actual === JSON.stringify(normalizarEpisodio(episodio))) {
      identicos++;
    } else {
      conflictos++;
    }
  });

  const tomas = episodiosImportados.reduce(
    (suma, episodio) => suma + episodio.medicamentos.length,
    0
  );

  return { nuevos, identicos, conflictos, tomas };
}

let solicitudImportacion = 0;

async function leerArchivoImportado(archivo) {
  const solicitud = ++solicitudImportacion;
  importacionPendiente = null;
  panelImportacion.hidden = true;
  let datos;

  try {
    datos = JSON.parse(await archivo.text());
  } catch (error) {
    if (solicitud !== solicitudImportacion) return;
    mostrarMensajeInforme(
      `No se ha podido leer «${archivo.name}»: no es un JSON válido. No se ha modificado ningún registro.`,
      true
    );
    return;
  }
  if (solicitud !== solicitudImportacion) return;

  const resultado = validarDatosImportados(datos);

  if (!resultado.valido) {
    importacionPendiente = null;
    panelImportacion.hidden = true;
    mostrarMensajeInforme(
      `No se ha aplicado la importación: ${resultado.mensaje}`,
      true
    );
    return;
  }

  importacionPendiente = {
    episodios: resultado.episodios,
    diasSinMigrana: resultado.diasSinMigrana,
    lecturaV3: leerClaveAlmacenamiento(CLAVE_HISTORIAL),
    lecturaV2: leerClaveAlmacenamiento(CLAVE_EPISODIOS),
    lecturaV1: leerClaveAlmacenamiento(CLAVE_EPISODIOS_V1),
  };

  const resumen = resumirImportacion(resultado.episodios);
  const ordenados = [...resultado.episodios].sort((a, b) => a.inicio.localeCompare(b.inicio));
  const fechas = ordenados.length
    ? ` Inicios: ${ordenados[0].inicio.slice(0, 10)} a ${ordenados[ordenados.length - 1].inicio.slice(0, 10)}.`
    : "";
  resumenImportacion.textContent =
    `Archivo: ${archivo.name} · ${resultado.episodios.length} episodios y ${resumen.tomas} tomas. ` +
    `Nuevos: ${resumen.nuevos} · Idénticos ya existentes: ${resumen.identicos} · ` +
    `Conflictos con el mismo identificador: ${resumen.conflictos}.` + fechas +
    (resultado.diasSinMigrana === null
      ? " Copia antigua sin información de días sin migraña: se conservarán las marcas actuales que no entren en conflicto."
      : ` Días sin migraña en el archivo: ${resultado.diasSinMigrana.length}.`) +
    " Los episodios prevalecen sobre cualquier marca sin migraña incompatible.";
  panelImportacion.hidden = false;
  mostrarMensajeInforme(
    "Archivo válido. Revisa el resumen y elige cómo aplicarlo.",
    false
  );
}

function aplicarImportacion(modo) {
  if (!importacionPendiente) {
    return;
  }

  const sustituir = modo === "sustituir";
  if (!sustituir && datosCorruptosPendientes !== null) {
    mostrarMensajeInforme("No se puede fusionar con un historial que no se ha podido leer. Los datos se conservan.", true);
    return;
  }
  if (sustituir) {
    const confirma = window.confirm(
      `Se sustituirán los ${episodios.length} registros actuales por los ${importacionPendiente.episodios.length} del archivo. ` +
        (importacionPendiente.diasSinMigrana === null
        ? "La copia antigua no contiene días sin migraña; se conservarán los actuales compatibles. "
        : `También se sustituirán los días sin migraña por los ${importacionPendiente.diasSinMigrana.length} del archivo. `) +
        "Se creará una copia de seguridad local. Si estás editando un episodio, se cerrará esa edición y se descartarán sus cambios sin guardar. ¿Quieres continuar?"
    );
    if (!confirma) {
      return;
    }
  }

  const importados = importacionPendiente.episodios;
  const resumen = resumirImportacion(importados);
  const idsActuales = new Set(episodios.map((episodio) => episodio.id));
  const resultado = sustituir
    ? importados
    : [...episodios, ...importados.filter((episodio) => !idsActuales.has(episodio.id))];
  if (!validarYNormalizarListaImportada(resultado, false)) {
    mostrarMensajeInforme("La fusión produciría identificadores de toma duplicados. No se ha modificado ningún registro.", true);
    return;
  }

  const diasCandidatos = new Set(sustituir && importacionPendiente.diasSinMigrana !== null
    ? importacionPendiente.diasSinMigrana
    : [...diasSinMigrana, ...(importacionPendiente.diasSinMigrana ?? [])]);
  const diasResultado = filtrarDiasSinMigrana(diasCandidatos, resultado);
  const marcasRetiradas = diasCandidatos.size - diasResultado.length;
  if (marcasRetiradas && !window.confirm(
    `Hay ${marcasRetiradas} día(s) sin migraña que coinciden con episodios tras la importación. Se conservarán los episodios y se retirarán esas marcas. ¿Continuar?`
  )) return;

  // La escritura de la clave activa es la última operación que puede fallar.
  // La memoria y las vistas solo cambian después de que setItem termine.
  try {
    const almacenamiento = window.localStorage;
    const crudoV3 = almacenamiento.getItem(CLAVE_HISTORIAL);
    const crudoV2 = almacenamiento.getItem(CLAVE_EPISODIOS);
    const crudoV1 = almacenamiento.getItem(CLAVE_EPISODIOS_V1);
    const { lecturaV1, lecturaV2, lecturaV3 } = importacionPendiente;
    if (!almacenamientoCoincide(almacenamiento) || lecturaV1.estado === "error" ||
        lecturaV3.estado === "error" || lecturaV3.crudo !== crudoV3 ||
        lecturaV2.estado === "error" || lecturaV1.crudo !== crudoV1 ||
        lecturaV2.crudo !== crudoV2) {
      actualizarAlertaAlmacenamiento();
      mostrarMensajeInforme("El almacenamiento no está disponible o cambió desde que se leyó el archivo. No se ha aplicado la importación.", true);
      return;
    }

    if (sustituir || migracionPendiente) {
      const marca = generarIdentificadorUnico();
      if (sustituir) {
        almacenamiento.setItem(`${PREFIJO_RESPALDO_IMPORTACION}:${marca}`, generarCopiaJson());
        if (datosCorruptosPendientes !== null && crudoV3 !== null) {
          almacenamiento.setItem(`${PREFIJO_RESPALDO_IMPORTACION}:${marca}:v3-original`, crudoV3);
        }
        if (datosCorruptosPendientes !== null && crudoV2 !== null) {
          almacenamiento.setItem(`${PREFIJO_RESPALDO_IMPORTACION}:${marca}:v2-original`, crudoV2);
        }
      }
      if (crudoV1 !== null) {
        almacenamiento.setItem(`${PREFIJO_RESPALDO_IMPORTACION}:${marca}:v1-original`, crudoV1);
      }
    }
    guardarHistorialActivo(almacenamiento, resultado, diasResultado);
  } catch (error) {
    mostrarMensajeInforme(
      "No se ha podido guardar la importación o su copia previa. Tus registros anteriores se conservan.",
      true
    );
    return;
  }

  episodios.length = 0;
  resultado.forEach((episodio) => episodios.push(episodio));
  diasSinMigrana.clear();
  diasResultado.forEach(dia => diasSinMigrana.add(dia));
  datosCorruptosPendientes = null;
  respaldoCorruptoCreado = false;
  migracionPendiente = false;
  crudoV1PendienteMigracion = null;
  respaldoMigracionCreado = false;
  hayCambiosPendientesDeGuardar = false;
  actualizarAlertaAlmacenamiento();
  if (sustituir && episodioEnEdicionId) {
    inicializarFormulario();
  }
  renderizarEpisodios();

  importacionPendiente = null;
  panelImportacion.hidden = true;
  entradaImportacion.value = "";

  mostrarMensajeInforme(
    (modo === "fusionar"
      ? `Importación fusionada: ${resumen.nuevos} episodios añadidos; ${resumen.identicos} idénticos omitidos; ${resumen.conflictos} conflictos conservados sin cambios.`
      : `Importación completada: se han sustituido los registros por ${importados.length} episodios del archivo.`) +
      ` Días sin migraña guardados: ${diasResultado.length}; marcas incompatibles retiradas: ${marcasRetiradas}.`,
    false
  );
}

/* ---------- Controles de informes ---------- */

function alCambiarControlesInforme() {
  contenedorPeriodoInforme.hidden =
    selectPeriodoInforme.value !== "personalizado";
  renderizarInforme();
}

selectPeriodoInforme.addEventListener("change", alCambiarControlesInforme);
entradaDesdeInforme.addEventListener("change", renderizarInforme);
entradaHastaInforme.addEventListener("change", renderizarInforme);
entradaPacienteInforme.addEventListener("input", renderizarInforme);

[
  "report-sec-summary",
  "report-sec-temporal",
  "report-sec-symptoms",
  "report-sec-impact",
  "report-sec-triggers",
  "report-sec-medication",
  "report-sec-history",
].forEach((id) => {
  document.getElementById(id).addEventListener("change", renderizarInforme);
});

document
  .getElementById("report-pdf-button")
  .addEventListener("click", () => {
    renderizarInforme();
    const periodo = obtenerPeriodoInforme();
    if (!periodo) return;

    const abrirPdf = document.getElementById("report-pdf-open");
    let pdf;
    let url;
    try {
      pdf = crearPdfInforme(vistaPreviaInforme);
      url = URL.createObjectURL(pdf);
    } catch (error) {
      mostrarMensajeInforme("No se pudo generar el PDF. Puedes volver a intentarlo o usar «Imprimir».", true);
      return;
    }

    const anterior = abrirPdf.getAttribute("href");
    abrirPdf.href = url;
    abrirPdf.hidden = false;
    if (anterior) URL.revokeObjectURL(anterior);

    const descarga = document.createElement("a");
    descarga.href = url;
    descarga.download = nombreArchivoPeriodo("diario-migranas-informe", periodo, "pdf");
    document.body.appendChild(descarga);
    try {
      descarga.click();
      mostrarMensajeInforme("PDF generado. Si no se descarga, pulsa «Abrir el último PDF generado».");
    } catch (error) {
      mostrarMensajeInforme("No se pudo iniciar la descarga. Prueba «Abrir el último PDF generado».", true);
    } finally {
      descarga.remove();
    }
  });

document
  .getElementById("report-print-button")
  .addEventListener("click", () => {
    renderizarInforme();
    if (errorInforme.hidden) {
      window.print();
    }
  });

document
  .getElementById("report-csv-episodes-button")
  .addEventListener("click", () => {
    const periodo = obtenerPeriodoInforme();
    if (!periodo) {
      return;
    }
    const csv = generarCsvEpisodios(periodo.desde, periodo.hastaExcl);
    descargarArchivo(
      nombreArchivoPeriodo("diario-migranas-episodios", periodo, "csv"),
      csv.contenido,
      "text/csv;charset=utf-8"
    );
    mostrarMensajeInforme(
      csv.registros === 0
        ? "CSV de episodios descargado solo con cabeceras: no hay episodios en este periodo."
        : `CSV de episodios descargado con ${csv.registros} registros.`,
      false
    );
  });

document
  .getElementById("report-csv-meds-button")
  .addEventListener("click", () => {
    const periodo = obtenerPeriodoInforme();
    if (!periodo) {
      return;
    }
    const csv = generarCsvMedicamentos(periodo.desde, periodo.hastaExcl);
    descargarArchivo(
      nombreArchivoPeriodo("diario-migranas-medicacion", periodo, "csv"),
      csv.contenido,
      "text/csv;charset=utf-8"
    );
    mostrarMensajeInforme(
      csv.registros === 0
        ? "CSV de medicación descargado solo con cabeceras: no hay tomas en este periodo."
        : `CSV de medicación descargado con ${csv.registros} tomas.`,
      false
    );
  });

document
  .getElementById("report-export-json-button")
  .addEventListener("click", () => {
    descargarCopiaJsonActual();
    mostrarMensajeInforme(
      "Copia JSON de los registros actuales descargada.",
      false
    );
  });

document
  .getElementById("import-download-current-button")
  .addEventListener("click", () => {
    descargarCopiaJsonActual();
    mostrarMensajeInforme(
      "Copia de los registros actuales descargada antes de importar.",
      false
    );
  });

document
  .getElementById("import-merge-button")
  .addEventListener("click", () => aplicarImportacion("fusionar"));

document
  .getElementById("import-replace-button")
  .addEventListener("click", () => aplicarImportacion("sustituir"));

entradaImportacion.addEventListener("change", () => {
  const archivo = entradaImportacion.files?.[0];
  if (archivo) {
    entradaImportacion.value = "";
    leerArchivoImportado(archivo);
  }
});

document.getElementById("report-select-file-button").addEventListener("click", () => {
  entradaImportacion.click();
});

// Valores iniciales del periodo personalizado del informe.
{
  const hoy = diaLocal(new Date());
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  entradaDesdeInforme.value = claveDia(inicioMes);
  entradaHastaInforme.value = claveDia(hoy);
  entradaDesdeInforme.max = claveDia(hoy);
  entradaHastaInforme.max = claveDia(hoy);
}

/* ---------- Calendario interactivo del mes ---------- */

const tituloCalendario = document.getElementById("calendar-title");
const rejillaCalendario = document.getElementById("calendar-grid");
const botonMesAnterior = document.getElementById("calendar-prev");
const botonMesSiguiente = document.getElementById("calendar-next");
const botonHoy = document.getElementById("calendar-today");
const resumenIniciados = document.getElementById("summary-started");
const resumenDiasConMigranas = document.getElementById("summary-migraine-days");
const resumenEnCurso = document.getElementById("summary-ongoing");
const detalleTitulo = document.getElementById("calendar-detail-title");
const detalleSubtitulo = document.getElementById("calendar-detail-subtitle");
const detalleVacio = document.getElementById("calendar-detail-empty");
const detalleVacioTexto = document.getElementById("calendar-detail-empty-text");
const detalleLista = document.getElementById("calendar-detail-list");
const botonDiaSinMigrana = document.getElementById("calendar-free-button");
const mensajeDiaSinMigrana = document.getElementById("calendar-free-message");
const botonRegistrarDesdeDia = document.getElementById(
  "calendar-register-button"
);

// Fecha que representa el mes visible (siempre día 1 para evitar saltos).
let fechaVisible = new Date();
fechaVisible.setDate(1);

// Día seleccionado en formato YYYY-MM-DD (local), o null si no hay selección.
let diaSeleccionadoISO = null;

function formatearFecha(fecha, opciones) {
  return fecha.toLocaleDateString("es-ES", opciones);
}

function claveDia(fecha) {
  return formatearParaInput(fecha).fecha;
}

function inicioDelDia(fecha) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

function parsearClaveDia(clave) {
  const [anio, mes, dia] = clave.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

// Último instante del intervalo del episodio: su fin o ahora si sigue en curso.
function obtenerFinEfectivo(episodio) {
  return episodio.fin ? new Date(episodio.fin) : new Date();
}

// Días del mes en los que el episodio está presente. El intervalo es
// [inicio, fin): terminar exactamente a las 00:00 no marca el nuevo día,
// salvo que la duración sea cero, en cuyo caso cuenta el día de inicio.
// Al construir días con fecha local y avanzar con setDate, los cambios de
// horario de verano/invierno se respetan (días de 23 o 25 horas).
function obtenerDiasAfectadosEnMes(episodio, anio, mes) {
  const inicioMes = new Date(anio, mes, 1);
  const finMes = new Date(anio, mes + 1, 1);
  const inicio = new Date(episodio.inicio);
  const finEfectivo = obtenerFinEfectivo(episodio);

  if (finEfectivo <= inicio) {
    return inicio >= inicioMes && inicio < finMes
      ? [inicioDelDia(inicio)]
      : [];
  }

  const dias = [];
  let cursor = inicioDelDia(inicio < inicioMes ? inicioMes : inicio);

  while (cursor < finMes && cursor < finEfectivo) {
    dias.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dias;
}

function episodioAfectaDia(episodio, fechaDia) {
  const anio = fechaDia.getFullYear();
  const mes = fechaDia.getMonth();
  return obtenerDiasAfectadosEnMes(episodio, anio, mes).some(
    (dia) => claveDia(dia) === claveDia(fechaDia)
  );
}

// Mapa clave de día -> episodios que lo afectan e intensidad máxima entre ellos.
function construirDatosCalendario(anio, mes) {
  const datosPorDia = new Map();

  episodios.forEach((episodio) => {
    obtenerDiasAfectadosEnMes(episodio, anio, mes).forEach((fechaDia) => {
      const clave = claveDia(fechaDia);
      if (!datosPorDia.has(clave)) {
        datosPorDia.set(clave, { episodios: [], intensidadMaxima: 0 });
      }
      const datos = datosPorDia.get(clave);
      datos.episodios.push(episodio);
      datos.intensidadMaxima = Math.max(
        datos.intensidadMaxima,
        episodio.intensidad
      );
    });
  });

  return datosPorDia;
}

function calcularResumenMes(anio, mes, datosPorDia) {
  const inicioMes = new Date(anio, mes, 1);
  const finMes = new Date(anio, mes + 1, 1);

  let iniciados = 0;
  let enCurso = 0;

  episodios.forEach((episodio) => {
    const inicio = new Date(episodio.inicio);
    if (inicio >= inicioMes && inicio < finMes) {
      iniciados++;
    }
    if (
      episodio.estado === "en_curso" &&
      obtenerDiasAfectadosEnMes(episodio, anio, mes).length > 0
    ) {
      enCurso++;
    }
  });

  return { iniciados, diasConMigranas: datosPorDia.size, enCurso };
}

function renderizarDetalleDia() {
  detalleLista.textContent = "";

  if (!diaSeleccionadoISO) {
    detalleTitulo.textContent = "Selecciona un día";
    detalleSubtitulo.textContent =
      "Elige un día para ver sus episodios registrados.";
    detalleVacio.hidden = false;
    detalleVacioTexto.textContent =
      "Selecciona un día del calendario para ver sus episodios o registrar uno nuevo.";
    botonRegistrarDesdeDia.hidden = true;
    botonDiaSinMigrana.hidden = true;
    return;
  }

  const fechaDia = parsearClaveDia(diaSeleccionadoISO);
  const esFutura = fechaDia > inicioDelDia(new Date());

  detalleTitulo.textContent = capitalizar(
    formatearFecha(fechaDia, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    })
  );

  const afectados = episodiosOrdenados().filter((episodio) =>
    episodioAfectaDia(episodio, fechaDia)
  );

  const marcadoSin = diasSinMigrana.has(diaSeleccionadoISO) && afectados.length === 0;
  botonDiaSinMigrana.hidden = esFutura || afectados.length > 0;
  botonDiaSinMigrana.textContent = marcadoSin ? "Quitar marca sin migraña" : "Marcar día sin migraña";
  if (afectados.length > 0) {
    const maxima = Math.max(...afectados.map((episodio) => episodio.intensidad));
    detalleSubtitulo.textContent =
      `${afectados.length} ${afectados.length === 1 ? "episodio" : "episodios"} · ` +
      `intensidad máxima de estos episodios: ${maxima}/10`;
    detalleVacio.hidden = true;
    afectados.forEach((episodio) => {
      detalleLista.appendChild(
        crearTarjetaEpisodio(episodio, { soloEditar: true })
      );
    });
  } else {
    detalleSubtitulo.textContent = esFutura
      ? "Fecha futura: todavía no se pueden registrar episodios."
      : marcadoSin ? "Día confirmado sin migraña." : "Día sin registrar.";
    detalleVacio.hidden = false;
    detalleVacioTexto.textContent = esFutura
      ? "Todavía no se pueden registrar episodios en fechas futuras."
      : marcadoSin ? "Has indicado que no tuviste migraña este día. Puedes quitar la marca si te equivocaste." : "La ausencia de registros en este día no significa ausencia de dolor.";
  }

  botonRegistrarDesdeDia.hidden = esFutura;
  if (!esFutura) {
    botonRegistrarDesdeDia.textContent =
      `Registrar episodio el ${formatearFecha(fechaDia, { day: "numeric", month: "long" })}`;
  }
}

function alternarDiaSinMigrana() {
  const dia = diaSeleccionadoISO;
  if (!dia || dia > claveDia(new Date()) || diaTieneEpisodio(dia)) return;
  const quitar = diasSinMigrana.has(dia);
  const pendientesAnteriores = hayCambiosPendientesDeGuardar;
  if (quitar) diasSinMigrana.delete(dia);
  else diasSinMigrana.add(dia);
  if (persistirEpisodios()) {
    renderizarEpisodios();
    mensajeDiaSinMigrana.textContent = quitar ? "Marca retirada. El día queda sin registrar." : "Día sin migraña guardado.";
  } else {
    // No mostrar como confirmado un cambio que no pudo guardarse.
    if (quitar) diasSinMigrana.add(dia);
    else diasSinMigrana.delete(dia);
    hayCambiosPendientesDeGuardar = pendientesAnteriores;
    actualizarAlertaAlmacenamiento();
    renderizarEpisodios();
    mensajeDiaSinMigrana.textContent = "No se pudo guardar el cambio. La marca anterior se conserva.";
  }
}

function registrarDesdeDiaSeleccionado() {
  if (!diaSeleccionadoISO) {
    return;
  }

  const fechaDia = parsearClaveDia(diaSeleccionadoISO);
  if (fechaDia > inicioDelDia(new Date())) {
    return;
  }

  // Si se estaba editando, esa edición se cancela; con cambios, se confirma.
  if (episodioEnEdicionId) {
    if (hayCambiosSinGuardar()) {
      const confirmar = window.confirm(
        "Tienes cambios sin guardar en el episodio en edición. Si registras uno nuevo " +
          "desde esta fecha, se descartarán. ¿Quieres continuar?"
      );
      if (!confirmar) {
        return;
      }
    }
    inicializarFormulario();
  }

  // Solo cambia la fecha de inicio; el resto del borrador se conserva.
  fechaInicioInput.value = diaSeleccionadoISO;
  if (!horaInicioInput.value) {
    horaInicioInput.value = formatearParaInput(new Date()).hora;
  }
  actualizarVistaPreviaDuracion();

  mostrarSeccion("registrar", { actualizarHash: true });
  fechaInicioInput.focus({ preventScroll: false });
}

function renderizarCalendario() {
  const anio = fechaVisible.getFullYear();
  const mes = fechaVisible.getMonth();
  const hoy = new Date();
  const claveHoy = claveDia(hoy);
  const datosPorDia = construirDatosCalendario(anio, mes);
  const resumen = calcularResumenMes(anio, mes, datosPorDia);

  const tituloMes = formatearFecha(fechaVisible, {
    month: "long",
    year: "numeric",
  });
  tituloCalendario.textContent =
    tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1);

  resumenIniciados.textContent = String(resumen.iniciados);
  resumenDiasConMigranas.textContent = String(resumen.diasConMigranas);
  resumenEnCurso.textContent = String(resumen.enCurso);
  const cobertura = calcularCobertura(new Date(anio, mes, 1), new Date(anio, mes + 1, 1));
  document.getElementById("summary-free-days").textContent = String(cobertura.sin);
  document.getElementById("summary-unknown-days").textContent = String(cobertura.sinRegistro);

  rejillaCalendario.textContent = "";

  // La semana empieza en lunes: getDay() devuelve 0 para el domingo.
  const diasAntesDelPrimero = (new Date(anio, mes, 1).getDay() + 6) % 7;
  const diasEnElMes = new Date(anio, mes + 1, 0).getDate();

  for (let i = 0; i < diasAntesDelPrimero; i++) {
    const hueco = document.createElement("div");
    hueco.setAttribute("aria-hidden", "true");
    rejillaCalendario.appendChild(hueco);
  }

  for (let dia = 1; dia <= diasEnElMes; dia++) {
    const fecha = new Date(anio, mes, dia);
    const clave = claveDia(fecha);
    const esHoy = clave === claveHoy;
    const datos = datosPorDia.get(clave);
    const sinMigrana = !datos && diasSinMigrana.has(clave);
    const esFuturo = clave > claveHoy;
    const estaSeleccionado = clave === diaSeleccionadoISO;

    const celda = document.createElement("button");
    celda.type = "button";
    celda.dataset.fecha = clave;
    celda.className =
      "calendar-day" +
      (datos ? " has-episodes" : sinMigrana ? " is-migraine-free" : esFuturo ? " is-future" : "") +
      (esHoy ? " is-today" : "") +
      (estaSeleccionado ? " is-selected" : "");
    if (datos) {
      celda.dataset.intensity = String(datos.intensidadMaxima);
    }
    celda.setAttribute("aria-pressed", String(estaSeleccionado));
    if (esHoy) {
      celda.setAttribute("aria-current", "date");
    }

    const fechaCompleta = capitalizar(
      formatearFecha(fecha, {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    );
    celda.setAttribute(
      "aria-label",
      `${fechaCompleta}${esHoy ? ", hoy" : ""}: ${
        datos
          ? `${datos.episodios.length} ${datos.episodios.length === 1 ? "episodio" : "episodios"}, intensidad máxima ${datos.intensidadMaxima} de los episodios registrados que afectan a este día`
          : sinMigrana ? "sin migraña confirmado" : esFuturo ? "fecha futura" : "día sin registrar"
      }`
    );

    const numero = document.createElement("span");
    numero.className = "calendar-day-number";
    numero.setAttribute("aria-hidden", "true");
    numero.textContent = String(dia);
    celda.appendChild(numero);

    if (datos) {
      const intensidad = document.createElement("span");
      intensidad.className = "calendar-day-intensity";
      intensidad.setAttribute("aria-hidden", "true");
      intensidad.textContent = String(datos.intensidadMaxima);
      celda.appendChild(intensidad);

      if (datos.episodios.length > 1) {
        const contador = document.createElement("span");
        contador.className = "calendar-count";
        contador.setAttribute("aria-hidden", "true");
        contador.textContent = `×${datos.episodios.length}`;
        celda.appendChild(contador);
      }
    }

    if (sinMigrana) {
      const marca = document.createElement("span");
      marca.className = "calendar-free-mark";
      marca.setAttribute("aria-hidden", "true");
      marca.textContent = "✓";
      celda.appendChild(marca);
    }

    celda.addEventListener("click", () => {
      mensajeDiaSinMigrana.textContent = "";
      diaSeleccionadoISO = clave;
      renderizarCalendario();

      // Con teclado se devuelve el foco a la celda recreada; con tacto,
      // el estado seleccionado ya es visible sin forzar el foco.
      if (ultimoModoEsTeclado) {
        const botonSeleccionado = rejillaCalendario.querySelector(
          `[data-fecha="${clave}"]`
        );
        if (botonSeleccionado) {
          botonSeleccionado.focus({ preventScroll: true });
        }
      }
    });

    rejillaCalendario.appendChild(celda);
  }

  renderizarDetalleDia();
}

botonMesAnterior.addEventListener("click", () => {
  mensajeDiaSinMigrana.textContent = "";
  fechaVisible.setMonth(fechaVisible.getMonth() - 1);
  diaSeleccionadoISO = null;
  renderizarCalendario();
});

botonMesSiguiente.addEventListener("click", () => {
  mensajeDiaSinMigrana.textContent = "";
  fechaVisible.setMonth(fechaVisible.getMonth() + 1);
  diaSeleccionadoISO = null;
  renderizarCalendario();
});

botonHoy.addEventListener("click", () => {
  mensajeDiaSinMigrana.textContent = "";
  fechaVisible = new Date();
  fechaVisible.setDate(1);
  diaSeleccionadoISO = claveDia(new Date());
  renderizarCalendario();
});

botonDiaSinMigrana.addEventListener("click", alternarDiaSinMigrana);

botonRegistrarDesdeDia.addEventListener(
  "click",
  registrarDesdeDiaSeleccionado
);

// Editar desde el detalle del calendario reutiliza el formulario existente.
detalleLista.addEventListener("click", (evento) => {
  const boton = evento.target.closest("[data-action='editar']");
  if (!boton) {
    return;
  }
  const episodio = episodios.find((item) => item.id === boton.dataset.id);
  if (episodio) {
    cargarEdicion(episodio);
  }
});

// Primera presentación: hoy preseleccionado y todo renderizado.
diaSeleccionadoISO = claveDia(new Date());
renderizarEpisodios();

/* ---------- Ajustes de lectura y perfiles locales ---------- */
function mostrarEstadoAjustes(id,texto) {
  const nodo = document.getElementById(id);
  nodo.textContent = texto;
  nodo.hidden = !texto;
}
const letraAjustes = document.getElementById("settings-font");
const movimientoAjustes = document.getElementById("settings-motion");
try {
  const lectura = JSON.parse(window.localStorage.getItem(CLAVE_AJUSTES_LECTURA) || "{}");
  if (["normal","large","extra"].includes(lectura?.font)) letraAjustes.value = lectura.font;
  if (["system","reduce"].includes(lectura?.motion)) movimientoAjustes.value = lectura.motion;
} catch (error) {}
function aplicarAjustesLectura(guardar) {
  document.documentElement.dataset.fontSize = letraAjustes.value;
  document.documentElement.dataset.motion = movimientoAjustes.value;
  if (guardar) {
    try {
      window.localStorage.setItem(CLAVE_AJUSTES_LECTURA,JSON.stringify({font:letraAjustes.value,motion:movimientoAjustes.value}));
      mostrarEstadoAjustes("settings-reading-status","Preferencias guardadas.");
    } catch (error) { mostrarEstadoAjustes("settings-reading-status","Preferencias aplicadas solo a esta sesión."); }
  }
}
letraAjustes.addEventListener("change",()=>aplicarAjustesLectura(true));
movimientoAjustes.addEventListener("change",()=>aplicarAjustesLectura(true));
aplicarAjustesLectura(false);

const selectorPerfiles = document.getElementById("settings-profile-select");
const entradaNombrePerfil = document.getElementById("settings-profile-name");
const entradaNuevoPerfil = document.getElementById("settings-new-name");
function renderizarPerfiles() {
  selectorPerfiles.replaceChildren();
  perfilesLocales.forEach(p=>{
    const opcion = document.createElement("option");
    opcion.value = p.id;
    opcion.textContent = p.nombre;
    selectorPerfiles.appendChild(opcion);
  });
  const perfil = perfilesLocales.find(p => p.id === perfilActivoId) || perfilOriginal();
  selectorPerfiles.value = perfil.id;
  entradaNombrePerfil.value = perfil.nombre;
  document.getElementById("active-profile-home").textContent = perfil.nombre;
  if (errorPerfilesLocales) {
    document.querySelectorAll("#settings-profile-select,#settings-profile-switch,#settings-profile-form input,#settings-profile-form button,#settings-profile-create input,#settings-profile-create button").forEach(el => {el.disabled = true;});
    mostrarEstadoAjustes("settings-profile-status","No se pudieron leer los perfiles guardados. Se conservan sin cambios. Exporta una copia del historial actual antes de recargar.");
  }
}
function guardarPerfiles(lista) {
  window.localStorage.setItem(CLAVE_PERFILES, JSON.stringify(lista));
  perfilesLocales = lista;
}
function confirmarCambioPerfil() {
  if (hayCambiosPendientesDeGuardar || almacenamientoCambio) {
    mostrarEstadoAjustes("settings-profile-status","Hay cambios sin guardar o un conflicto de almacenamiento. Exporta una copia JSON antes de cambiar de perfil.");
    return false;
  }
  return window.confirm("¿Cambiar de perfil? Los episodios guardados se conservan; cualquier formulario o importación pendiente sin guardar se descartará.");
}
function activarPerfil(id) {
  window.localStorage.setItem(CLAVE_PERFIL_ACTIVO,id);
  window.location.reload();
}
document.getElementById("settings-profile-switch").addEventListener("click",()=>{
  if (selectorPerfiles.value === perfilActivoId) {
    mostrarEstadoAjustes("settings-profile-status","Este perfil ya está activo.");
    return;
  }
  if (!confirmarCambioPerfil()) return;
  try {
    const lista = leerPerfilesLocales();
    if (!lista.some(p=>p.id===selectorPerfiles.value)) throw new Error("Perfil no disponible");
    activarPerfil(selectorPerfiles.value);
  } catch (error) { mostrarEstadoAjustes("settings-profile-status","No se pudo cambiar de perfil."); }
});
document.getElementById("settings-profile-form").addEventListener("submit",evento=>{
  evento.preventDefault();
  const nombre = entradaNombrePerfil.value.trim();
  if (!nombre || nombre.length > 60) return;
  try {
    const lista = leerPerfilesLocales();
    if (!lista.some(p=>p.id===perfilActivoId)) throw new Error("Perfil no disponible");
    guardarPerfiles(lista.map(p=>p.id===perfilActivoId ? {...p,nombre} : p));
    renderizarPerfiles();
    mostrarEstadoAjustes("settings-profile-status","Nombre guardado.");
  } catch (error) { mostrarEstadoAjustes("settings-profile-status","No se pudo guardar el nombre."); }
});
document.getElementById("settings-profile-create").addEventListener("submit",evento=>{
  evento.preventDefault();
  const nombre = entradaNuevoPerfil.value.trim();
  if (!nombre || nombre.length > 60) return;
  if (!confirmarCambioPerfil()) return;
  try {
    const lista = leerPerfilesLocales();
    if (lista.length >= 50) throw new Error("Límite de perfiles");
    const id = "perfil-" + generarIdentificadorUnico();
    if (lista.some(p=>p.id===id)) throw new Error("ID duplicado");
    guardarPerfiles([...lista,{id,nombre}]);
    activarPerfil(id);
  } catch(error) {
    renderizarPerfiles();
    mostrarEstadoAjustes("settings-profile-status","No se pudo activar el perfil. Comprueba el espacio de almacenamiento.");
  }
});
renderizarPerfiles();

/* ---------- Sección inicial ---------- */

// Si la URL trae un #seccion válido, empezamos en esa sección.
mostrarSeccion(window.location.hash.slice(1));
