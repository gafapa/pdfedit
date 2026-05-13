import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'

const UNICODE_FONT_PATH = `${import.meta.env.BASE_URL}fonts/NotoSans-Regular.ttf`

function normalizeColorComponent(value) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return 0
  return Math.max(0, Math.min(1, numeric > 1 ? numeric / 255 : numeric))
}

function pickStandardFont({ bold, italic, family }) {
  if (family === 'mono') {
    if (bold && italic) return StandardFonts.CourierBoldOblique
    if (bold) return StandardFonts.CourierBold
    if (italic) return StandardFonts.CourierOblique
    return StandardFonts.Courier
  }

  if (family === 'serif') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic
    if (bold) return StandardFonts.TimesRomanBold
    if (italic) return StandardFonts.TimesRomanItalic
    return StandardFonts.TimesRoman
  }

  if (bold && italic) return StandardFonts.HelveticaBoldOblique
  if (bold) return StandardFonts.HelveticaBold
  if (italic) return StandardFonts.HelveticaOblique
  return StandardFonts.Helvetica
}

async function fetchUnicodeFontBytes() {
  const response = await fetch(UNICODE_FONT_PATH)

  if (!response.ok) {
    throw new Error(`Could not load Unicode font (${response.status}).`)
  }

  return response.arrayBuffer()
}

async function getUnicodeFont(pdfDoc, fontCache, fontBytesLoader) {
  if (!fontCache.unicode) {
    const { default: fontkit } = await import('@pdf-lib/fontkit')

    pdfDoc.registerFontkit(fontkit)
    fontCache.unicode = await pdfDoc.embedFont(await fontBytesLoader(), { subset: true })
  }

  return fontCache.unicode
}

async function getDrawableFont(pdfDoc, fontCache, standardFontName, text, fontBytesLoader) {
  const standardFont = fontCache[standardFontName]

  try {
    standardFont.encodeText(text)
    return standardFont
  } catch {
    return getUnicodeFont(pdfDoc, fontCache, fontBytesLoader)
  }
}

async function dataUrlToBytes(dataUrl) {
  const response = await fetch(dataUrl)
  if (!response.ok) throw new Error('Could not read embedded image data.')
  return response.arrayBuffer()
}

export async function exportPDF(originalBytes, pages, options = {}) {
  const pdfDoc = await PDFDocument.load(originalBytes)
  const pdfPages = pdfDoc.getPages()
  const fontBytesLoader = options.loadUnicodeFontBytes ?? fetchUnicodeFontBytes

  const allStandardFonts = [
    StandardFonts.Helvetica,
    StandardFonts.HelveticaBold,
    StandardFonts.HelveticaOblique,
    StandardFonts.HelveticaBoldOblique,
    StandardFonts.TimesRoman,
    StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic,
    StandardFonts.TimesRomanBoldItalic,
    StandardFonts.Courier,
    StandardFonts.CourierBold,
    StandardFonts.CourierOblique,
    StandardFonts.CourierBoldOblique,
  ]

  const fontCache = {}
  for (const fontName of allStandardFonts) {
    fontCache[fontName] = await pdfDoc.embedFont(fontName)
  }

  for (const page of pages) {
    const pdfPage = pdfPages[page.pageIndex]

    for (const block of page.blocks) {
      if (!block.isDirty) continue

      if (block.type === 'image') {
        pdfPage.drawRectangle({
          x: block.origPdfX,
          y: block.origPdfY,
          width: block.origWidth,
          height: block.origHeight,
          color: rgb(1, 1, 1),
          opacity: 1,
          rotate: degrees(block.pdfRotation ?? 0),
        })

        const image = await pdfDoc.embedPng(await dataUrlToBytes(block.imageDataUrl))

        pdfPage.drawImage(image, {
          x: block.pdfX,
          y: block.pdfY,
          width: block.pdfWidth,
          height: block.pdfHeight,
          rotate: degrees(block.pdfRotation ?? 0),
        })

        continue
      }

      const fontInfo = block.fontInfo ?? { bold: false, italic: false, family: 'sans' }
      const coverX = block.origPdfX - 1
      const coverY = block.origPdfY - block.pdfFontSize * 0.25
      const coverW = block.origWidth + 2
      const coverH = block.pdfFontSize * 1.35 + 2

      pdfPage.drawRectangle({
        x: coverX,
        y: coverY,
        width: coverW,
        height: coverH,
        color: rgb(1, 1, 1),
        opacity: 1,
        rotate: degrees(block.pdfRotation ?? 0),
      })

      if (block.text.trim()) {
        const [r, g, b] = (block.pdfColor ?? [0, 0, 0]).map(normalizeColorComponent)
        const font = await getDrawableFont(
          pdfDoc,
          fontCache,
          pickStandardFont(fontInfo),
          block.text,
          fontBytesLoader,
        )

        pdfPage.drawText(block.text, {
          x: block.pdfX,
          y: block.pdfY,
          size: Math.max(block.pdfFontSize, 1),
          font,
          rotate: degrees(block.pdfRotation ?? 0),
          color: rgb(r, g, b),
        })
      }
    }
  }

  return pdfDoc.save()
}
