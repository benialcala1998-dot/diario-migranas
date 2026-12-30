# Diario de Migrañas

**Versión actual: 1.4.0**

**[Abrir la aplicación](https://benialcala1998-dot.github.io/diario-migranas/)**

Aplicación web de seguimiento personal para registrar episodios de migraña, analizar su evolución y preparar información para las consultas médicas.

Desarrollada como proyecto de portfolio de **Benito Peña Alcalá** durante su formación en Análisis de Datos e Inteligencia Artificial.

> Es una herramienta de registro, análisis y visualización, no un dispositivo médico, sistema de diagnóstico ni sustituto de la atención sanitaria.

## Objetivos del proyecto

- Facilitar el registro diario de episodios de migraña.
- Transformar los registros en indicadores y visualizaciones.
- Identificar patrones temporales y posibles asociaciones.
- Preparar informes descriptivos para consultas médicas.
- Mantener la privacidad mediante almacenamiento local.

## Funcionalidades

- Registro de episodios en curso y finalizados, con fecha, duración e intensidad del 1 al 10.
- Registro de aura, síntomas, impacto cotidiano, observaciones, posibles desencadenantes y medicación.
- Registro explícito de días sin migraña.
- Calendario interactivo con tres estados: con migraña, sin migraña y sin registrar.
- Detección de contradicciones entre episodios y días confirmados sin migraña.
- Estadísticas descriptivas, evolución temporal y filtros por periodo.
- Comparación entre periodos.
- Racha actual y máxima de días confirmados sin migraña.
- Frecuencia de episodios por día de la semana y franja horaria.
- Análisis de posibles desencadenantes mediante frecuencia, porcentaje, intensidad media y duración media.
- Informes PDF con indicadores, gráficos, distribuciones temporales y detalle de episodios.
- Exportación PDF, CSV y JSON.
- Análisis exploratorio reproducible con Python, Pandas y Matplotlib.
- Restauración y fusión de copias JSON sin duplicar registros.
- Diseño responsive, tema claro y oscuro.
- Ajustes de tamaño de letra y movimiento reducido.
- Perfiles locales con historiales independientes.

## Análisis de datos

La aplicación transforma los registros individuales en indicadores que permiten estudiar la evolución de las migrañas.

| Indicador | Descripción |
|---|---|
| Episodios iniciados | Número de episodios iniciados durante el periodo |
| Días con migraña | Días afectados por uno o varios episodios |
| Días sin migraña | Días confirmados expresamente por el usuario |
| Días sin registrar | Días de los que no se dispone de información |
| Cobertura | Porcentaje de días registrados sobre los días transcurridos del periodo |
| Porcentaje sin migraña | Días sin migraña sobre el total de días registrados |
| Intensidad media | Media de intensidad de los episodios |
| Duración media | Duración media de los episodios finalizados |
| Horas con migraña | Tiempo registrado sin duplicar episodios solapados |
| Impacto cotidiano | Días con limitación o incapacidad |
| Racha actual sin migraña | Días consecutivos confirmados sin migraña hasta ayer |
| Mayor racha del periodo | Mayor número de días consecutivos confirmados sin migraña dentro del periodo |

También se analizan los síntomas, el aura, los posibles desencadenantes y la medicación registrada.

### Patrones temporales y desencadenantes

La versión 1.3.0 incorpora distribuciones de episodios por día de la semana y franja horaria, además de estadísticas agrupadas por posible desencadenante.

Se muestra el tamaño de la muestra y se calcula la duración media utilizando únicamente episodios finalizados. Los días sin registrar interrumpen las rachas confirmadas sin migraña.

### Calidad de los datos

Una de las principales decisiones del proyecto es distinguir entre la ausencia de migraña y la ausencia de información.

Un día sin registrar no se considera automáticamente un día sin migraña.

La aplicación evita contabilizar un mismo día como día con migraña y sin migraña simultáneamente. También excluye los días futuros del cálculo de cobertura.

### Ejemplo de análisis

Para un periodo de 29 días con 2 días con migraña, 1 día confirmado sin migraña y 26 días sin registrar:

- Cobertura del registro: 10,3 %.
- Días sin migraña entre los registrados: 33,3 %.

Este ejemplo utiliza datos ficticios y demuestra la importancia de diferenciar los registros ausentes de los valores negativos confirmados.

## Análisis exploratorio con Python

El proyecto incluye un notebook de análisis exploratorio basado en un dataset completamente ficticio y compatible con la aplicación.

| Indicador | Resultado |
|---|---:|
| Periodo analizado | Septiembre a noviembre de 2026 |
| Días analizados | 91 |
| Episodios | 38 |
| Días con migraña | 38 |
| Días sin migraña | 36 |
| Días sin registrar | 17 |
| Cobertura | 81,3 % |
| Intensidad media | 6,6/10 |

El notebook incluye validación de datos, estadísticas descriptivas, agrupaciones mensuales, visualizaciones y análisis de posibles desencadenantes.

Para reproducir el análisis, instalar las dependencias:

    python -m pip install -r analisis/requirements.txt

Abrir `analisis/analisis_migranas.ipynb` en VS Code con un kernel de Python compatible y ejecutar todas las celdas.

El dataset no contiene información personal ni registros médicos reales.

## Tecnologías

| Componente | Tecnología |
|---|---|
| Interfaz | HTML5 y CSS3 |
| Lógica, validaciones y análisis | JavaScript |
| Almacenamiento | localStorage |
| Informes PDF | jsPDF |
| Generación de HTML autónomo | Python |
| Análisis exploratorio | Python y Pandas |
| Visualización de datos | Matplotlib |
| Control de versiones | Git y GitHub |
| Publicación | GitHub Pages |

No necesita una base de datos remota ni un servidor de aplicación.

## Ejecutar en local

Desde la carpeta del proyecto:

```bash
python -m http.server 8000
```

Abre http://localhost:8000 en el navegador.

Mantén la misma dirección y puerto para recuperar los registros locales existentes.

## Estructura

```text
DIARIO_MIGRANAS/
├── index.html
├── styles.css
├── main.js
├── pdf-informe.js
├── generar_html_autonomo.py
├── analisis/
│   ├── analisis_migranas.ipynb
│   ├── datos_ficticios.json
│   ├── requirements.txt
│   └── LEEME.md
├── dist/
├── vendor/
│   └── jspdf-4.2.1/
├── README.md
└── .gitignore
```

## Privacidad y almacenamiento

- No requiere cuentas ni credenciales.
- Los registros se almacenan localmente y no están cifrados.
- Los perfiles separan historiales, pero no constituyen una barrera de seguridad.
- La versión 1.2.0 utiliza un nuevo formato de almacenamiento v3.
- Se conserva la compatibilidad con los registros y las copias anteriores.
- Las exportaciones JSON, PDF y CSV pueden contener datos de salud sin cifrar.
- El almacenamiento es independiente por navegador, dispositivo y origen web.
- Se recomienda realizar copias periódicas.
- No se deben incluir registros personales ni documentos médicos en el repositorio.

Las demostraciones públicas del proyecto deben realizarse con datos ficticios.

## Validación

La versión 1.2.0 ha superado 38 comprobaciones automatizadas y las siguientes pruebas manuales:

- Registro de días sin migraña.
- Persistencia de datos tras recargar la página.
- Visualización en el calendario.
- Cálculo de estadísticas y cobertura.
- Detección de contradicciones.
- Generación y descarga de informes PDF.
- Independencia entre perfiles.
- Exportación e importación de copias JSON.

También se ha comprobado automáticamente la compatibilidad con copias antiguas y el tratamiento de episodios de varios días.

### Validación de la versión 1.3.0

- Comprobación manual de las rachas sin migraña.
- Verificación de las distribuciones temporales.
- Validación de los cálculos de desencadenantes con datos ficticios.
- Conservación de registros anteriores.
- Comprobación del diseño responsive mediante el simulador móvil de Firefox.

Pendiente de ampliar las pruebas automatizadas y realizar pruebas en dispositivos móviles físicos.

### Validación de la versión 1.4.0

- Generación y revisión de informes PDF.
- Importación de 38 episodios ficticios.
- Verificación de indicadores de cobertura e intensidad.
- Ejecución del notebook de análisis exploratorio.
- Comprobación de independencia entre perfiles.
- Persistencia de los ajustes de accesibilidad.

## Historial de versiones

### Versión 1.4.0

- Rediseño de informes PDF.
- Incorporación de gráficos e indicadores al informe.
- Dataset sintético compatible con el formato JSON v3.
- Notebook de análisis exploratorio con Pandas y Matplotlib.
- Documentación de dependencias y reproducción del análisis.
- Validación de accesibilidad y perfiles locales.

### Versión 1.3.0

- Nuevos indicadores de rachas sin migraña.
- Distribución de episodios por día de la semana y franja horaria.
- Análisis descriptivo de posibles desencadenantes.
- Incorporación de porcentajes y tamaños de muestra.

### Versión 1.2.0

- Registro de días sin migraña.
- Indicadores de cobertura y calidad de los datos.
- Control de contradicciones.
- Actualización del calendario, estadísticas e informes.
- Nuevo formato de almacenamiento compatible con copias anteriores.

### Versión 1.1.0

- Perfiles locales independientes.
- Ajustes de accesibilidad.
- Tamaño de letra configurable.
- Reducción de movimiento.

### Versión 1.0.0

- Registro de episodios.
- Almacenamiento local.
- Calendario y estadísticas.
- Medicación y posibles desencadenantes.
- Informes y exportaciones.

## Limitaciones

Las estadísticas son descriptivas y dependen de la calidad y frecuencia de los registros.

Una coincidencia entre un posible desencadenante y un episodio no demuestra causalidad.

La aplicación no proporciona diagnósticos ni recomendaciones médicas.

El almacenamiento local no ofrece sincronización automática entre dispositivos ni cifrado propio de los registros.

## Próximas mejoras

- Estudio del cifrado local y recuperación de claves.
- Ampliación de las pruebas automatizadas.
- Evaluación de integraciones mediante MCP y sus implicaciones de privacidad.

## Autor

**Benito Peña Alcalá**

Estudiante de Análisis de Datos e Inteligencia Artificial.

GitHub: https://github.com/benialcala1998-dot

Proyecto desarrollado de forma iterativa con asistencia de inteligencia artificial, revisión de resultados y pruebas manuales.
