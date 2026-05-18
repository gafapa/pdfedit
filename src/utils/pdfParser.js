import * as pdfjsLib from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc

export const SCALE = 1.5

function normalizeColorComponent(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return 0
  return Math.max(0, Math.min(1, numeric > 1 ? numeric / 255 : numeric))
}

function normalizeRgbColor(color) {
  return color.map(normalizeColorComponent)
}

function normalizeDegrees(value) {
  const normalized = value % 360

  if (normalized > 180) return normalized - 360
  if (normalized <= -180) return normalized + 360

  return normalized
}

function multiplyMatrix(left, right) {
  const [a1, b1, c1, d1, e1, f1] = left
  const [a2, b2, c2, d2, e2, f2] = right

  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ]
}

function transformPoint(matrix, x, y) {
  const [a, b, c, d, e, f] = matrix
  return {
    x: a * x + c * y + e,
    y: b * x + d * y + f,
  }
}

function boundsFromMatrix(matrix) {
  const points = [
    transformPoint(matrix, 0, 0),
    transformPoint(matrix, 1, 0),
    transformPoint(matrix, 0, 1),
    transformPoint(matrix, 1, 1),
  ]
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  }
}

async function renderPageToCanvas(page, viewport) {
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height

  await page.render({
    canvasContext: canvas.getContext('2d'),
    viewport,
  }).promise

  return canvas
}

function cropCanvasToDataUrl(sourceCanvas, x, y, width, height) {
  const cropX = Math.max(0, Math.floor(x))
  const cropY = Math.max(0, Math.floor(y))
  const cropWidth = Math.min(sourceCanvas.width - cropX, Math.ceil(width))
  const cropHeight = Math.min(sourceCanvas.height - cropY, Math.ceil(height))

  if (cropWidth <= 0 || cropHeight <= 0) return null

  const canvas = document.createElement('canvas')
  canvas.width = cropWidth
  canvas.height = cropHeight
  canvas.getContext('2d').drawImage(
    sourceCanvas,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    cropWidth,
    cropHeight,
  )

  return canvas.toDataURL('image/png')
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
        fillColor = normalizeRgbColor([args[0], args[1], args[2]])
        break

      case OPS.setFillGray:
        fillColor = normalizeRgbColor([args[0], args[0], args[0]])
        break

      case OPS.setFillColor:
      case OPS.setFillColorN:
        if (args.length === 1) {
          fillColor = normalizeRgbColor([args[0], args[0], args[0]])
        } else if (args.length === 3) {
          fillColor = normalizeRgbColor([args[0], args[1], args[2]])
        } else if (args.length === 4) {
          const [c, m, y, k] = args
          fillColor = normalizeRgbColor([(1 - c) * (1 - k), (1 - m) * (1 - k), (1 - y) * (1 - k)])
        }
        break

      default:
        if (textOps.has(fn)) colors.push([...fillColor])
        break
    }
  }

  return colors
}

async function extractImageBounds(page) {
  const { OPS } = pdfjsLib
  const opList = await page.getOperatorList()
  const stack = []
  const imageBounds = []
  let currentMatrix = [1, 0, 0, 1, 0, 0]

  const imageOps = new Set([
    OPS.paintImageXObject,
    OPS.paintImageXObjectRepeat,
    OPS.paintJpegXObject,
    OPS.paintInlineImageXObject,
    OPS.paintInlineImageXObjectGroup,
    OPS.paintImageMaskXObject,
    OPS.paintImageMaskXObjectGroup,
    OPS.paintImageMaskXObjectRepeat,
  ].filter(Boolean))

  for (let i = 0; i < opList.fnArray.length; i++) {
    const fn = opList.fnArray[i]
    const args = opList.argsArray[i]

    switch (fn) {
      case OPS.save:
        stack.push([...currentMatrix])
        break

      case OPS.restore:
        currentMatrix = stack.pop() ?? [1, 0, 0, 1, 0, 0]
        break

      case OPS.transform:
        currentMatrix = multiplyMatrix(currentMatrix, args)
        break

      default:
        if (imageOps.has(fn)) {
          const bounds = boundsFromMatrix(currentMatrix)
          if (bounds.width > 4 && bounds.height > 4) {
            imageBounds.push({
              ...bounds,
              rotation: normalizeDegrees(Math.atan2(currentMatrix[1], currentMatrix[0]) * (180 / Math.PI)),
            })
          }
        }
        break
    }
  }

  return imageBounds
}

export async function parsePDF(arrayBuffer) {
  // pdf.js transfers ArrayBuffer data to its worker, which detaches the source buffer.
  const pdfJsData = arrayBuffer.slice(0)
  const pdfDocument = await pdfjsLib.getDocument({ data: pdfJsData }).promise
  const pages = []

  for (let pageNum = 1; pageNum <= pdfDocument.numPages; pageNum++) {
    const page = await pdfDocument.getPage(pageNum)
    const viewport = page.getViewport({ scale: SCALE })

    const [textContent, colors, imageBounds] = await Promise.all([
      page.getTextContent({ disableCombineTextItems: true }),
      extractTextColors(page).catch(() => []),
      extractImageBounds(page).catch(() => []),
    ])

    let colorIdx = 0
    const blocks = []

    textContent.items.forEach((item, idx) => {
      if (!item.str || !item.str.trim()) return

      const pdfColor = colors[colorIdx++] ?? [0, 0, 0]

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
        type: 'text',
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

    if (imageBounds.length > 0) {
      const pageCanvas = await renderPageToCanvas(page, viewport)

      imageBounds.forEach((bounds, idx) => {
        const width = bounds.width * SCALE
        const height = bounds.height * SCALE
        const x = bounds.minX * SCALE
        const y = viewport.height - bounds.maxY * SCALE

        if (width < 12 || height < 12) return

        const imageDataUrl = cropCanvasToDataUrl(pageCanvas, x, y, width, height)
        if (!imageDataUrl) return

        blocks.push({
          type: 'image',
          id: `${pageNum - 1}-image-${idx}`,
          pageIndex: pageNum - 1,
          x,
          y,
          origX: x,
          origY: y,
          width,
          height,
          pdfX: bounds.minX,
          pdfY: bounds.minY,
          pdfWidth: bounds.width,
          pdfHeight: bounds.height,
          pdfRotation: bounds.rotation,
          screenRotation: 0,
          origPdfX: bounds.minX,
          origPdfY: bounds.minY,
          origWidth: bounds.width,
          origHeight: bounds.height,
          imageDataUrl,
          isDirty: false,
        })
      })
    }

    pages.push({
      pageIndex: pageNum - 1,
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      blocks,
    })
  }

  return { pdfDocument, pages }
}

export function renderPage(pdfDocument, pageNum, canvas) {
  let cancelled = false
  let renderTask = null

  const promise = (async () => {
    const page = await pdfDocument.getPage(pageNum)
    if (cancelled) return

    const viewport = page.getViewport({ scale: SCALE })
    const context = canvas.getContext('2d')

    canvas.width = viewport.width
    canvas.height = viewport.height
    context.clearRect(0, 0, canvas.width, canvas.height)

    renderTask = page.render({ canvasContext: context, viewport })
    await renderTask.promise
  })().catch((err) => {
    if (cancelled && err?.name === 'RenderingCancelledException') return
    throw err
  })

  return {
    promise,
    cancel() {
      cancelled = true
      renderTask?.cancel()
    },
  }
}
