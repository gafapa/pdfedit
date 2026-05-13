import { useState, useCallback, useEffect, useMemo } from 'react'
import BrandIcon from './components/BrandIcon'
import Dropzone from './components/Dropzone'
import PDFEditor from './components/PDFEditor'
import { APP_NAME, getLocale, getMessages } from './i18n'
import { parsePDF } from './utils/pdfParser'

export default function App() {
  const locale = useMemo(() => getLocale(), [])
  const messages = useMemo(() => getMessages(locale), [locale])
  const [pdfData, setPdfData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    document.documentElement.lang = locale
    document.title = APP_NAME
  }, [locale])

  const handleFileLoaded = useCallback(async (arrayBuffer, fileName) => {
    setLoading(true)
    setError(null)

    try {
      const { pdfDocument, pages } = await parsePDF(arrayBuffer)
      setPdfData({ originalBytes: arrayBuffer, pdfDocument, pages, fileName })
    } catch (err) {
      console.error(err)
      setError(messages.loadError)
    } finally {
      setLoading(false)
    }
  }, [messages])

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>{messages.loadingPdf}</p>
      </div>
    )
  }

  if (pdfData) {
    return (
      <PDFEditor
        pdfData={pdfData}
        messages={messages}
        onClose={() => setPdfData(null)}
      />
    )
  }

  return (
    <div className="home">
      <div className="home-header">
        <BrandIcon className="brand-icon" label={messages.brandIconLabel} size={74} />
        <h1>{APP_NAME}</h1>
        <p>{messages.appDescription}</p>
      </div>
      {error && <div className="error-msg">{error}</div>}
      <Dropzone
        messages={messages}
        onFileLoaded={handleFileLoaded}
        onError={setError}
      />
    </div>
  )
}
