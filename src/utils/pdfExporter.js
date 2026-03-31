import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

// ─── Font selection ───────────────────────────────────────────────────────────

/**
 * Maps a block's fontInfo to the closest available PDF standard font.
 * pdf-lib only has the 14 standard fonts; embedded/subsetted fonts cannot
 * be reused, so this is the best approximation we can offer.
 */
function pickStandardFont({ bold, italic, family }) {
  if (family === 'mono') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold)           return StandardFonts.CourierBold;
    if (italic)         return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (family === 'serif') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold)           return StandardFonts.TimesRomanBold;
    if (italic)         return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  // sans-serif (default)
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold)           return StandardFonts.HelveticaBold;
  if (italic)         return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

// ─── Export ───────────────────────────────────────────────────────────────────

export async function exportPDF(originalBytes, pages) {
  const pdfDoc   = await PDFDocument.load(originalBytes);
  const pdfPages = pdfDoc.getPages();

  // Pre-embed all 12 standard font variants up front (pdf-lib deduplicates)
  const ALL_STANDARD = [
    StandardFonts.Helvetica,          StandardFonts.HelveticaBold,
    StandardFonts.HelveticaOblique,   StandardFonts.HelveticaBoldOblique,
    StandardFonts.TimesRoman,         StandardFonts.TimesRomanBold,
    StandardFonts.TimesRomanItalic,   StandardFonts.TimesRomanBoldItalic,
    StandardFonts.Courier,            StandardFonts.CourierBold,
    StandardFonts.CourierOblique,     StandardFonts.CourierBoldOblique,
  ];
  const fontCache = {};
  for (const sf of ALL_STANDARD) {
    fontCache[sf] = await pdfDoc.embedFont(sf);
  }

  for (const page of pages) {
    const pdfPage = pdfPages[page.pageIndex];

    for (const block of page.blocks) {
      if (!block.isDirty) continue;

      const fi = block.fontInfo ?? { bold: false, italic: false, family: 'sans' };

      // 1. Cover the original text with an opaque white rectangle.
      //    Padding: generous vertical padding to catch ascenders + descenders.
      const coverX = block.origPdfX - 1;
      const coverY = block.origPdfY - block.pdfFontSize * 0.25; // include descenders
      const coverW = block.origWidth + 2;
      const coverH = block.pdfFontSize * 1.35 + 2;

      pdfPage.drawRectangle({
        x: coverX, y: coverY,
        width: coverW, height: coverH,
        color: rgb(1, 1, 1),
        opacity: 1,
      });

      // 2. Draw the new text at its (possibly new) position with matched font + color.
      if (block.text.trim()) {
        const [r, g, b] = block.pdfColor ?? [0, 0, 0];
        pdfPage.drawText(block.text, {
          x:    block.pdfX,
          y:    block.pdfY,
          size: Math.max(block.pdfFontSize, 1),
          font: fontCache[pickStandardFont(fi)],
          color: rgb(
            Math.max(0, Math.min(1, r)),
            Math.max(0, Math.min(1, g)),
            Math.max(0, Math.min(1, b)),
          ),
        });
      }
    }
  }

  return pdfDoc.save();
}
