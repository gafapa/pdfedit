import { useState, useCallback } from 'react'
import Dropzone from './components/Dropzone'
import PDFEditor from './components/PDFEditor'
import { parsePDF } from './utils/pdfParser'

export default function App() {
  const [pdfData, setPdfData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleFileLoaded = useCallback(async (arrayBuffer, fileName) => {
    setLoading(true)
    setError(null)

    try {
      const { pdfDocument, pages } = await parsePDF(arrayBuffer)
      setPdfData({ originalBytes: arrayBuffer, pdfDocument, pages, fileName })
    } catch (err) {
      console.error(err)
      setError('Could not load the PDF. Make sure the file is valid.')
    } finally {
      setLoading(false)
    }
  }, [])

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Loading PDF...</p>
      </div>
    )
  }

  if (pdfData) {
    return (
      <PDFEditor
        pdfData={pdfData}
        onClose={() => setPdfData(null)}
      />
    )
  }

  return (
    <div className="home">
      <div className="home-header">
        <h1>PDF Editor</h1>
        <p>Edit text and reposition blocks directly in your PDF</p>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <Dropzone onFileLoaded={handleFileLoaded} />
    </div>
  )
}
