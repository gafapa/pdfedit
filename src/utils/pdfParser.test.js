import { describe, expect, it, vi } from 'vitest'

const pdfjsMock = vi.hoisted(() => ({
  getDocument: vi.fn(),
  receivedData: null,
}))

vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: {},
  getDocument: pdfjsMock.getDocument,
  OPS: {},
}))

import { parsePDF } from './pdfParser'

describe('parsePDF', () => {
  it('passes a cloned buffer to pdf.js so the original bytes remain exportable', async () => {
    const originalBytes = new Uint8Array([1, 2, 3, 4]).buffer

    pdfjsMock.getDocument.mockImplementationOnce(({ data }) => {
      pdfjsMock.receivedData = data
      return {
        promise: Promise.resolve({ numPages: 0 }),
      }
    })

    await parsePDF(originalBytes)

    expect(pdfjsMock.receivedData).toBeInstanceOf(ArrayBuffer)
    expect(pdfjsMock.receivedData).not.toBe(originalBytes)
    expect([...new Uint8Array(pdfjsMock.receivedData)]).toEqual([1, 2, 3, 4])
    expect([...new Uint8Array(originalBytes)]).toEqual([1, 2, 3, 4])
  })
})
