# Diario de Migrañas

Una aplicación web de seguimiento personal para registrar episodios de migraña, observar su evolución y preparar información para las consultas médicas. Desarrollada como proyecto de portfolio de **Benito Peña Alcalá** durante su formación en Análisis de Datos e Inteligencia Artificial.

> Es una herramienta de registro y visualización, no un dispositivo médico, sistema de diagnóstico ni sustituto de la atención sanitaria.

**[Abrir la aplicación](https://benialcala1998-dot.github.io/diario-migranas/)** · Versión 1.1.0

## Funcionalidades

- Registro de episodios en curso y finalizados, con fecha, duración e intensidad del 1 al 10.
- Registro de aura, síntomas, impacto cotidiano, observaciones, posibles desencadenantes y medicación tomada.
- Calendario interactivo con intensidad y detalle de cada día.
- Estadísticas descriptivas, evolución temporal, filtros por periodo y resumen de síntomas y medicación.
- Informes imprimibles y exportación PDF, CSV y JSON; restauración o fusión de copias JSON.
- Diseño responsive, tema claro/oscuro y ajustes de tamaño de letra y movimiento reducido.
- Perfiles locales con historiales independientes, sin necesidad de crear cuentas.

## Tecnologías

| Componente | Tecnología |
|---|---|
| Interfaz | HTML5 y CSS3 |
| Lógica, validaciones y análisis | JavaScript |
| Almacenamiento | localStorage del navegador |
| Informes PDF | jsPDF (biblioteca incluida en `vendor/`) |
| Publicación | GitHub Pages |

No necesita una base de datos remota ni un servidor de aplicación. El historial permanece en el almacenamiento del navegador.

## Ejecutar en local

Desde la carpeta del proyecto:

```bash
python -m http.server 8000
```

Abre `http://localhost:8000`. Mantén la misma dirección y puerto si deseas recuperar los registros locales existentes.

## Estructura

```text
DIARIO_MIGRANAS/
├── index.html
├── styles.css
├── main.js
├── pdf-informe.js
├── vendor/
│   └── jspdf-4.2.1/
├── README.md
└── .gitignore
```

## Privacidad y almacenamiento

- La aplicación no solicita una cuenta ni datos bancarios o credenciales.
- Los registros y las preferencias se guardan en localStorage y **no están cifrados**.
- Los perfiles separan historiales dentro de un mismo navegador, pero no constituyen una barrera de seguridad: una persona con acceso al dispositivo puede cambiar de perfil.
- El historial preexistente se conserva en el perfil original; no se migra a una clave distinta.
- Las exportaciones JSON, PDF y CSV pueden contener datos de salud sin cifrar. Guárdalas y compártelas de forma responsable.
- El almacenamiento es independiente por navegador, dispositivo y origen web (protocolo, dominio y puerto). Para pasar del entorno local a la web publicada, exporta una copia JSON de cada perfil e impórtala en el perfil correspondiente.
- Si se eliminan los datos del sitio, el historial puede perderse. Se recomienda realizar copias periódicas.

La aplicación publicada debe probarse con información ficticia. No incluyas registros reales, documentos médicos ni exportaciones personales en el repositorio.

## Validación y límites

La versión 1.1 conserva el registro, el calendario y los informes existentes. La actualización añade perfiles locales y accesibilidad; se ha comprobado la sintaxis de JavaScript y la separación de las claves de almacenamiento. El registro de episodios, el panel, el calendario y las estadísticas se han comprobado en la web publicada con un perfil de demostración y tres episodios ficticios. Queda pendiente una revisión completa de las exportaciones, incluida la descarga de PDF con la biblioteca local, y de la compatibilidad en distintos dispositivos.

Las estadísticas son descriptivas: una coincidencia entre un desencadenante y un episodio no demuestra causalidad.

## Próximas mejoras

- Cifrado local y una estrategia de recuperación de claves.
- Mejoras de accesibilidad y ampliación de pruebas automatizadas.
- Opciones avanzadas de exportación e integración, previa evaluación de permisos y privacidad.

## Autor

**Benito Peña Alcalá** · [GitHub](https://github.com/benialcala1998-dot)

Desarrollado de forma iterativa con asistencia de IA y pruebas manuales.
