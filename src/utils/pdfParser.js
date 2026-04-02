import * as pdfjsLib from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc

export const SCALE = 1.5

function normalizeDegrees(value) {
  const normalized = value % 360

  if (normalized > 180) return normalized - 360
  if (normalized <= -180) return normalized + 360

  return normalized
}

/**
 * Derive bold / italic / family from:
 *   1. The CSS fontFamily that pdf.js already resolved for this font
 *      (textContent.styles[fontName].fontFamily)
 *   2. The raw PostScript font name as fallback
 *
 * Returns { bold, italic, family: 'sans'|'serif'|'mono', cssFamily }
 */
export function parseFontInfo(rawFontName = '', pdfJsStyle = null) {
  const psName = rawFontName.replace(/^[A-Z]{6}\+/, '')
  const check = `${psName} ${pdfJsStyle?.fontFamily ?? ''}`.toLowerCase()

  const bold = /bold|heavy|black|demi/i.test(check)
  const italic = /italic|oblique|slanted|inclined/i.test(check)

  let family = 'sans'
  let cssFamily = pdfJsStyle?.fontFamily ?? 'Arial, Helvetica, sans-serif'

  if (/courier|mono|typewriter|consolas|inconsolata|code|fixed/i.test(check)) {
    family = 'mono'
    cssFamily = pdfJsStyle?.fontFamily ?? '"Courier New", Courier, monospace'
  } else if (/times|roman|garamond|palatino|georgia|caslon|bodoni|charter|minion|cambria|serif/i.test(check)) {
    family = 'serif'
    cssFamily = pdfJsStyle?.fontFamily ?? 'Georgia, "Times New Roman", serif'
  }

  return { bold, italic, family, cssFamily, rawName: psName }
}

/**
 * Walk the page operator list and return an ordered array of [r, g, b] colors,
 * one entry per text-painting operator (showText / showSpacedText / etc.).
 * Properly handles graphics-state save/restore stacks.
 *
 * Values are in the 0-1 range.
 */
async function extractTextColors(page) {
  const { OPS } = pdfjsLib
  const opList = await page.getOperatorList()

  const colors = []
  const stack = []
  let fillColor = [0, 0, 0]

  const textOps = new Set([
    OPS.showText,
    OPS.showSpacedText,
    OPS.nextLineShowText,
    OPS.nextLineSetSpacingShowText,
  ])

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i]
    const args = opList.argsArray[i]

    switch (fn) {
      case OPS.save:
        stack.push([...fillColor])
        break

      case OPS.restore:
        fillColor = stack.pop() ?? [0, 0, 0]
        break

      case OPS.setFillRGBColor:
        fillColor = [args[0], args[1], args[2]]
        break

      case OPS.setFillGray:
        fillColor = [args[0], args[0], args[0]]
        break

      case OPS.setFillColor:
      case OPS.setFillColorN:
        if (args.length === 1) {
          fillColor = [args[0], args[0], args[0]]
        } else if (args.length === 3) {
          fillColor = [args[0], args[1], args[2]]
        } else if (args.length === 4) {
          const [c, m, y, k] = args
          fillColor = [(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)]
        }
        break

      default:
        if (textOps.has(fn)) colors.push([...fillColor])
        break
    }
  }

  return colors
}

export async function parsePDF(arrayBuffer) {
  const pdfDocument = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
  const pages = []

  for (let pageNum = 1; pageNum <= pdfDocument.numPages; pageNum++) {
    const page = await pdfDocument.getPage(pageNum)
    const viewport = page.getViewport({ scale: SCALE })

    const [textContent, colors] = await Promise.all([
      page.getTextContent({ disableCombineTextItems: true }),
      extractTextColors(page).catch(() => []),
    ])

    let colorIdx = 0
    const blocks = []

    textContent.items.forEach((item, idx) => {
      const pdfColor = colors[colorIdx] ?? [0, 0, 0]
      colorIdx++

      if (!item.str || !item.str.trim()) return

      const [a, b, c, d, pdfX, pdfY] = item.transform
      const pdfFontSize = Math.hypot(a, b) || Math.hypot(c, d) || Math.abs(d) || 12
      const screenFontSize = pdfFontSize * SCALE
      const pdfRotation = normalizeDegrees(Math.atan2(b, a) * (180 / Math.PI))

      const screenBaseX = pdfX * SCALE
      const screenBaseY = viewport.height - pdfY * SCALE

      const pdfJsStyle = textContent.styles?.[item.fontName] ?? null
      const fontInfo = parseFontInfo(item.fontName, pdfJsStyle)

      const origWidth = item.width > 0
        ? item.width
        : item.str.length * pdfFontSize * 0.55

      const x = screenBaseX
      const y = screenBaseY - screenFontSize

      blocks.push({
        id: `${pageNum - 1}-${idx}`,
        pageIndex: pageNum - 1,
        x,
        y,
        origX: x,
        origY: y,
        width: Math.max(origWidth * SCALE, screenFontSize),
        height: screenFontSize * 1.4,
        pdfX,
        pdfY,
        pdfFontSize,
        pdfRotation,
        screenRotation: -pdfRotation,
        origPdfX: pdfX,
        origPdfY: pdfY,
        origWidth,
        text: item.str,
        fontInfo,
        pdfColor,
        isDirty: false,
      })
    })

    pages.push({
      pageIndex: pageNum - 1,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      blocks,
    })
  }

  return { pdfDocument, pages }
}

export async function renderPage(pdfDocument, pageNum, canvas) {
  const page = await pdfDocument.getPage(pageNum)
  const viewport = page.getViewport({ scale: SCALE })

  canvas.width = viewport.width
  canvas.height = viewport.height

  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
}
