import { useState, useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Document, Page, pdfjs } from 'react-pdf'
import { Button } from '@/components/ui/button'
import { FileText, Loader2, ChevronLeft, ChevronRight, ExternalLink } from 'lucide-react'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'

// Configurar el worker de PDF.js
if (typeof window !== 'undefined') {
  pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.js`
}

type DocumentViewerProps = {
  signedUrl: string | null
  fileType: 'pdf' | 'docx'
  title?: string
}

export function DocumentViewer({ signedUrl, fileType, title = 'Documento' }: DocumentViewerProps) {
  const [numPages, setNumPages] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { t } = useTranslation()

  const onLoadSuccess = useCallback(({ numPages: n }: { numPages: number }) => {
    setNumPages(n)
    setPage(1)
    setLoadError(null)
    setIsLoading(false)
  }, [])

  const onLoadError = useCallback((error: Error) => {
    console.error('PDF load error:', error)
    setLoadError(t('document_viewer.error_loading'))
    setIsLoading(false)
  }, [t])

  if (!signedUrl) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-muted-foreground gap-3 p-6">
        <FileText className="h-12 w-12 opacity-20" />
        <p className="text-sm">{t('document_viewer.loading')}</p>
      </div>
    )
  }

  if (fileType === 'docx') {
    return (
      <div className="h-full flex flex-col">
        <div className="flex items-center justify-between px-4 py-2 border-b bg-background/60 shrink-0 gap-2">
          <span className="text-xs font-medium text-muted-foreground truncate">{title}</span>
          <Button variant="outline" size="sm" asChild>
            <a href={signedUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-3.5 w-3.5 mr-1" />
              {t('document_viewer.open_docx')}
            </a>
          </Button>
        </div>
        <iframe
          src={signedUrl}
          className="flex-1 w-full border-0 min-h-0"
          title={title}
        />
        <p className="text-xs text-center text-muted-foreground py-2 px-4 border-t">
          {t('document_viewer.docx_hint')}
        </p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-center justify-between px-4 py-2 border-b bg-background/60 shrink-0 gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {title} {numPages ? `· ${page}/${numPages}` : ''}
        </span>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={page <= 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={!numPages || page >= numPages}
            onClick={() => setPage(p => Math.min(numPages ?? p, p + 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" asChild>
            <a href={signedUrl} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" />
            </a>
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-auto bg-neutral-800/90 flex justify-center p-4 min-h-0">
        {loadError ? (
          <div className="text-center text-red-300 text-sm max-w-xs">
            <p>{loadError}</p>
            <Button variant="outline" size="sm" className="mt-3" asChild>
              <a href={signedUrl} target="_blank" rel="noopener noreferrer">{t('document_viewer.open_new_tab')}</a>
            </Button>
          </div>
        ) : (
          <Document
            file={signedUrl}
            onLoadSuccess={onLoadSuccess}
            onLoadError={onLoadError}
            loading={
              <div className="flex items-center gap-2 text-white/70 py-20">
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="text-sm">{t('document_viewer.loading_pdf')}</span>
              </div>
            }
          >
            <Page
              pageNumber={page}
              width={Math.min(720, typeof window !== 'undefined' ? window.innerWidth * 0.45 : 720)}
              renderTextLayer={false}
              renderAnnotationLayer={false}
            />
          </Document>
        )}
      </div>
    </div>
  )
}
