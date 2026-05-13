import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import { exportPDF } from './pdfExporter'

async function createOriginalPdf() {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([300, 200])
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica)

  page.drawText('Original', {
    x: 40,
    y: 120,
    size: 14,
    font,
    color: rgb(0, 0, 0),
  })

  return pdfDoc.save()
}

function createDirtyPage(text) {
  return [{
    pageIndex: 0,
    blocks: [{
      isDirty: true,
      origPdfX: 40,
      origPdfY: 120,
      origWidth: 48,
      pdfFontSize: 14,
      pdfRotation: 0,
      pdfX: 40,
      pdfY: 120,
      text,
      fontInfo: { bold: false, italic: false, family: 'sans' },
      pdfColor: [0, 0, 0],
    }],
  }]
}

async function loadUnicodeFontBytes() {
  return readFile(resolve('public/fonts/NotoSans-Regular.ttf'))
}

describe('exportPDF', () => {
  it('exports standard Latin text without loading the Unicode fallback font', async () => {
    const originalBytes = await createOriginalPdf()
    let unicodeFontRequested = false

    const result = await exportPDF(originalBytes, createDirtyPage('Updated'), {
      loadUnicodeFontBytes: async () => {
        unicodeFontRequested = true
        return loadUnicodeFontBytes()
      },
    })

    expect(result.byteLength).toBeGreaterThan(0)
    expect(unicodeFontRequested).toBe(false)
  })

  it('exports text that standard PDF fonts cannot encode', async () => {
    const originalBytes = await createOriginalPdf()

    const result = await exportPDF(originalBytes, createDirtyPage('Español € Привет'), {
      loadUnicodeFontBytes,
    })

    expect(result.byteLength).toBeGreaterThan(originalBytes.byteLength)
  })

  it('exports moved image blocks', async () => {
    const originalBytes = await createOriginalPdf()

    const result = await exportPDF(originalBytes, [{
      pageIndex: 0,
      blocks: [{
        type: 'image',
        isDirty: true,
        origPdfX: 40,
        origPdfY: 80,
        origWidth: 20,
        origHeight: 20,
        pdfX: 90,
        pdfY: 80,
        pdfWidth: 20,
        pdfHeight: 20,
        pdfRotation: 0,
        imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
      }],
    }])

    expect(result.byteLength).toBeGreaterThan(originalBytes.byteLength)
  })
})
