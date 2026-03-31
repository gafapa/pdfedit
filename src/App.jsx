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
      setError('No se pudo cargar el PDF. Asegúrate de que el archivo sea válido.')
    } finally {
      setLoading(false)
    }
  }, [])

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Cargando PDF…</p>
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
        <p>Edita el texto y reposiciona bloques directamente en tu PDF</p>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <Dropzone onFileLoaded={handleFileLoaded} />
    </div>
  )
}
