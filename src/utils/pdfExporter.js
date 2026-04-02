import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'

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

export async function exportPDF(originalBytes, pages) {
  const pdfDoc = await PDFDocument.load(originalBytes)
  const pdfPages = pdfDoc.getPages()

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
        const [r, g, b] = block.pdfColor ?? [0, 0, 0]

        pdfPage.drawText(block.text, {
          x: block.pdfX,
          y: block.pdfY,
          size: Math.max(block.pdfFontSize, 1),
          font: fontCache[pickStandardFont(fontInfo)],
          rotate: degrees(block.pdfRotation ?? 0),
          color: rgb(
            Math.max(0, Math.min(1, r)),
            Math.max(0, Math.min(1, g)),
            Math.max(0, Math.min(1, b)),
          ),
        })
      }
    }
  }

  return pdfDoc.save()
}
