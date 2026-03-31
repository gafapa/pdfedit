# PDF Editor

Editor web de PDFs sin backend. Edita el texto y reposiciona bloques directamente en el navegador.

![PDF Editor](https://img.shields.io/badge/React-18-61dafb?logo=react) ![Vite](https://img.shields.io/badge/Vite-5-646cff?logo=vite) ![pdf.js](https://img.shields.io/badge/pdf.js-4-ff6600) ![pdf-lib](https://img.shields.io/badge/pdf--lib-1.17-blue)

## Características

- **Renderizado fiel** — cada página se dibuja en `<canvas>` vía pdf.js con las fuentes embebidas originales
- **Edición inline** — doble clic sobre cualquier bloque de texto para editarlo
- **Reposicionamiento** — arrastra bloques a cualquier posición de la página
- **Detección de fuentes** — detecta familia (serif / sans-serif / mono), negrita e itálica; el export usa el font estándar PDF más cercano
- **Color de texto** — extrae el color original de cada bloque mediante el operator list de pdf.js y lo preserva en el export
- **Export** — descarga el PDF modificado; el texto original se tapa con un rectángulo blanco y se redibuja en la nueva posición/contenido
- **Multipágina** — navegación entre páginas con controles en la barra superior
- **Sin backend** — todo ocurre en el navegador, no se envía ningún fichero a ningún servidor

## Uso

```
Arrastra tu PDF → haz doble clic para editar · arrastra para mover → Descargar PDF
```

## Instalación

Requiere Node.js ≥ 18 (gestionado con nvm).

```bash
git clone https://github.com/gafapa/pdfedit.git
cd pdfedit
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run build      # build de producción → dist/
npm run preview    # sirve el build de producción
```

## Arquitectura

Flujo de datos:

```
PDF file
  └─ parsePDF()        pdf.js   → extrae bloques de texto + colores + info de fuente
  └─ renderPage()      pdf.js   → dibuja cada página en <canvas>
  └─ overlay React              → divs absolutos sobre el canvas (drag + edit)
  └─ exportPDF()       pdf-lib  → tapa original con rect blanco · redibuja modificado
```

**Archivos clave:**

| Archivo | Responsabilidad |
|---|---|
| `src/utils/pdfParser.js` | Worker de pdf.js (CDN), `parsePDF()`, `renderPage()`, extracción de colores vía `getOperatorList` |
| `src/utils/pdfExporter.js` | Exportación con pdf-lib: cubre original → redibuja con font estándar + color original |
| `src/components/PDFEditor.jsx` | Estado global, navegación de páginas, handlers de drag/edit/export |
| `src/components/PDFPage.jsx` | Canvas + divs de cobertura (blancos) + overlays de texto por página |
| `src/components/TextBlock.jsx` | Bloque individual: drag (mousedown), edición (dblclick → input) |

**Sistema de coordenadas:**

- **PDF space**: origen abajo-izquierda, y hacia arriba, unidades = puntos
- **Screen space**: origen arriba-izquierda, y hacia abajo, px a `SCALE = 1.5`
- Conversión: `screenX = pdfX × SCALE`, `screenY = viewportHeight − pdfY × SCALE`
- En drag: `newPdfX = pdfX + dx/SCALE`, `newPdfY = pdfY − dy/SCALE`

**Shape de un bloque:**

```js
{
  id, pageIndex,
  x, y,           // posición actual en pantalla (mutable)
  origX, origY,   // posición original en pantalla (inmutable, para cover divs)
  width, height,  // px en pantalla
  pdfX, pdfY,     // baseline PDF actual (mutable, se actualiza al arrastrar)
  pdfFontSize,    // tamaño en unidades PDF
  origPdfX, origPdfY, origWidth,  // coords originales PDF (para rect blanco en export)
  text,           // contenido actual (mutable)
  fontInfo,       // { bold, italic, family, cssFamily, rawName }
  pdfColor,       // [r, g, b] rango 0-1
  isDirty,        // true si fue editado o movido → se redibuja en el export
}
```

## Limitaciones

- El export sustituye las fuentes embebidas por los 14 fonts estándar PDF (Helvetica, Times Roman, Courier en sus variantes bold/italic). El contenido y posición se preservan; el aspecto tipográfico puede variar.
- Los PDFs con contraseña fallarán al cargar.
- El color de texto siempre se toma del estado de relleno (`setFillRGBColor`); PDFs con colores especiales (CMYK spot, patrones) pueden exportarse en negro.

## Licencia

MIT
