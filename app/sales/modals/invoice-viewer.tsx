'use client';

import * as pdfjsLib from 'pdfjs-dist';
import { useEffect, useLayoutEffect, useRef, useState, type FC } from 'react';
import { ExternalLink, FileWarning, X, FileText, Printer, Loader2 } from 'lucide-react';
import Image from 'next/image';
import { type SaleItem } from '@/app/sales/types';
import { getInvoiceSignedUrlAction } from '@/app/sales/actions';
import { useBodyScrollLock } from '@/lib/hooks/use-body-scroll-lock';

const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const isSafeUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('blob:');
};

/** Prints each image in a centered page wrapper, without trailing blank pages. */
const printImageUrls = async (urls: string[], title: string) => {
  if (!urls.length) return;

  const iframe = document.createElement('iframe');
  Object.assign(iframe.style, {
    position: 'fixed',
    width: '0',
    height: '0',
    border: '0',
    visibility: 'hidden',
  });
  iframe.title = 'Print Frame';
  document.body.appendChild(iframe);

  try {
    const frame = iframe.contentWindow;
    if (!frame) throw new Error('Could not open the invoice print frame.');
    const doc = frame.document;
    const pages = urls
      .map((url) => `<section class="page"><img src="${escapeHtml(url)}" alt="Document page" /></section>`)
      .join('');

    doc.open();
    doc.write(`<!DOCTYPE html><html><head><title>${escapeHtml(title) || 'Document'}</title><style>@page{size:auto;margin:0;}*{box-sizing:border-box;}html,body{margin:0;padding:0;background:#fff;width:100%;}.page{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:10mm;break-inside:avoid;page-break-inside:avoid;}.page:not(:last-child){break-after:page;page-break-after:always;}.page img{display:block;max-width:100%;max-height:calc(100vh - 20mm);height:auto;object-fit:contain;}</style></head><body>${pages}</body></html>`);
    doc.close();

    await Promise.all(Array.from(doc.images, image => image.decode()));
    frame.focus();
    frame.print();
    // Some browsers return before the print dialog has captured the document.
    await new Promise(resolve => setTimeout(resolve, 2000));
  } finally {
    iframe.remove();
  }
};

const printImageDocument = (url: string, title: string) => {
  if (!isSafeUrl(url)) {
    console.warn('Blocked printing from unsafe image URL');
    return;
  }
  return printImageUrls([url], title);
};

// Use PDF.js's bundled worker so rendering does not depend on browser PDF support.
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const canvasToBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) => {
  canvas.toBlob((blob) => {
    if (!blob) {
      reject(new Error('Could not prepare a PDF page for printing.'));
      return;
    }
    resolve(blob);
  }, 'image/png');
});

interface PdfPreviewProps {
  url: string;
  printTitle: string;
  onLoadingChange?: (isLoading: boolean) => void;
  onPrintReady?: (printHandler: (() => Promise<void>) | null) => void;
}

type PreviewStatus =
  | { type: 'ready'; pageCount: number }
  | { type: 'error'; message: string };

function PdfPreview({ url, printTitle, onLoadingChange, onPrintReady }: PdfPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const pageCanvasesRef = useRef<HTMLCanvasElement[]>([]);
  const onLoadingChangeRef = useRef(onLoadingChange);
  const onPrintReadyRef = useRef(onPrintReady);
  const printTitleRef = useRef(printTitle);
  const [containerWidth, setContainerWidth] = useState(0);
  const [status, setStatus] = useState<PreviewStatus>({ type: 'ready', pageCount: 0 });

  useLayoutEffect(() => {
    onLoadingChangeRef.current = onLoadingChange;
    onPrintReadyRef.current = onPrintReady;
    printTitleRef.current = printTitle;
  }, [onLoadingChange, onPrintReady, printTitle]);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let frame = 0;
    const measure = () => {
      const width = Math.floor(container.getBoundingClientRect().width || container.clientWidth);
      if (width > 0) {
        setContainerWidth(width);
        return;
      }
      frame = window.requestAnimationFrame(measure);
    };

    measure();
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!containerWidth) return;

    let cancelled = false;
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | undefined;
    let timeoutId: number | undefined;
    const destroyLoadingTask = () => {
      const task = loadingTask;
      loadingTask = undefined;
      return task?.destroy();
    };

    const renderPdf = async () => {
      onLoadingChangeRef.current?.(true);
      onPrintReadyRef.current?.(null);
      pageCanvasesRef.current = [];
      pagesRef.current?.replaceChildren();

      try {
        loadingTask = pdfjsLib.getDocument({ url });
        timeoutId = window.setTimeout(() => {
          if (cancelled) return;
          cancelled = true;
          onLoadingChangeRef.current?.(false);
          setStatus({
            type: 'error',
            message: 'PDF loading timed out. Check the file URL and storage CORS settings.',
          });
          void destroyLoadingTask();
        }, 30000);
        const pdf = await loadingTask.promise;

        if (cancelled) {
          await destroyLoadingTask();
          return;
        }

        const pagesContainer = pagesRef.current;
        if (!pagesContainer) {
          await destroyLoadingTask();
          return;
        }

        const pageWidth = Math.max(160, containerWidth - 16);
        // Render at least 2x CSS resolution so PDFs stay sharp on standard
        // displays as well as high-density mobile screens.
        const outputScale = Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);

        for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
          if (cancelled) break;

          const page = await pdf.getPage(pageNumber);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const scale = pageWidth / unscaledViewport.width;
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');

          canvas.width = Math.floor(viewport.width * outputScale);
          canvas.height = Math.floor(viewport.height * outputScale);
          canvas.style.width = `${viewport.width}px`;
          canvas.style.height = `${viewport.height}px`;
          canvas.className = 'block rounded-sm bg-white shadow-sm';
          canvas.setAttribute('aria-label', `PDF page ${pageNumber}`);

          const pageWrapper = document.createElement('div');
          pageWrapper.className = 'w-full overflow-hidden rounded-sm opacity-0 transition-opacity duration-200';
          pageWrapper.appendChild(canvas);
          pageCanvasesRef.current.push(canvas);
          pagesContainer.appendChild(pageWrapper);

          await page.render({
            canvas,
            viewport,
            transform: outputScale === 1
              ? undefined
              : [outputScale, 0, 0, outputScale, 0, 0],
          }).promise;

          if (!cancelled) {
            requestAnimationFrame(() => pageWrapper.classList.remove('opacity-0'));
          }

          if (pageNumber === 1 && !cancelled) {
            setStatus({ type: 'ready', pageCount: pdf.numPages });
            requestAnimationFrame(() => {
              if (!cancelled) onLoadingChangeRef.current?.(false);
            });
          }
        }

        if (!cancelled) {
          const renderedCanvases = [...pageCanvasesRef.current];
          onPrintReadyRef.current?.(async () => {
            const pages = await Promise.all(renderedCanvases.map(canvasToBlob));
            if (cancelled) return;
            const urls: string[] = [];
            try {
              for (const page of pages) urls.push(URL.createObjectURL(page));
              await printImageUrls(urls, printTitleRef.current);
            } finally {
              urls.forEach(url => URL.revokeObjectURL(url));
            }
          });
        }

        await destroyLoadingTask();
      } catch (error) {
        if (cancelled) return;
        onLoadingChangeRef.current?.(false);
        console.error('[PdfPreview] Could not render PDF:', error);
        setStatus({
          type: 'error',
          message: error instanceof Error ? error.message : 'The PDF could not be rendered.',
        });
      } finally {
        if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      }
    };

    void renderPdf();

    return () => {
      cancelled = true;
      onLoadingChangeRef.current?.(false);
      onPrintReadyRef.current?.(null);
      pageCanvasesRef.current = [];
      void destroyLoadingTask();
    };
  }, [containerWidth, url]);

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-y-auto rounded bg-neutral-100 dark:bg-neutral-950"
      aria-label="PDF preview"
    >
      <div ref={pagesRef} className="mx-auto flex w-full flex-col items-center gap-3 p-2" />

      {status.type === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-xs text-neutral-500">
          <FileWarning className="h-7 w-7 text-neutral-400" />
          <p>PDF preview is unavailable on this browser.</p>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Open PDF instead
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
          <span className="sr-only">{status.message}</span>
        </div>
      )}

      {status.type === 'ready' && status.pageCount > 1 && (
        <span className="sr-only">{status.pageCount} pages</span>
      )}
    </div>
  );
}

interface InvoiceViewerModalProps {
  sale: SaleItem | null;
  onClose: () => void;
}

const LoadingIndicator = () => (
  <div className="flex items-center gap-2 text-xs text-neutral-500 py-12">
    <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
    <span>Loading...</span>
  </div>
);

interface ImagePreviewProps {
  url: string;
  alt: string;
}

const ImagePreview: FC<ImagePreviewProps> = ({ url, alt }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-auto rounded bg-neutral-100 dark:bg-neutral-950">
      {!hasError && (
        <Image
          unoptimized
          width={0}
          height={0}
          src={url}
          alt={alt}
          loading="eager"
          decoding="async"
          onLoad={() => setIsLoading(false)}
          onError={() => {
            setIsLoading(false);
            setHasError(true);
          }}
          className={`h-auto w-auto max-h-full max-w-full rounded object-contain transition-opacity duration-300 ${
            isLoading ? 'opacity-0' : 'opacity-100'
          }`}
        />
      )}
      {isLoading && !hasError && (
        <div className="absolute inset-0 flex items-center justify-center">
          <LoadingIndicator />
        </div>
      )}
      {hasError && (
        <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-neutral-500">
          <FileText className="h-7 w-7 text-neutral-400" />
          <span>Image preview is unavailable.</span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
          >
            Open image instead
          </a>
        </div>
      )}
    </div>
  );
};

export const InvoiceViewerModal: FC<InvoiceViewerModalProps> = ({ sale, onClose }) => {
  useBodyScrollLock(Boolean(sale));

  if (!sale) return null;
  return <InvoiceContent key={JSON.stringify([sale.id, sale.invoice_url])} sale={sale} onClose={onClose} />;
};

function InvoiceContent({ sale, onClose }: { sale: SaleItem; onClose: () => void }) {
  const invoiceUrl = sale.invoice_url || '';
  const [resolvedUrl, setResolvedUrl] = useState<string>(invoiceUrl);
  const [isLoadingUrl, setIsLoadingUrl] = useState<boolean>(Boolean(invoiceUrl));
  const [isPdfLoading, setIsPdfLoading] = useState(false);
  const [printFailed, setPrintFailed] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [isPdfPrintReady, setIsPdfPrintReady] = useState(false);
  const pdfPrintHandlerRef = useRef<(() => Promise<void>) | null>(null);
  const handlePdfPrintReady = (handler: (() => Promise<void>) | null) => {
    pdfPrintHandlerRef.current = handler;
    setIsPdfPrintReady(Boolean(handler));
  };

  useEffect(() => {
    if (!invoiceUrl) return;
    let ignore = false;
    getInvoiceSignedUrlAction(invoiceUrl, 3600)
      .then((url) => {
        if (!ignore) {
          setResolvedUrl(url);
          setIsLoadingUrl(false);
        }
      })
      .catch(() => {
        if (!ignore) {
          setIsLoadingUrl(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [invoiceUrl]);

  // Keyboard Escape listener to close viewer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [onClose]);

  const invoiceName = sale.invoice_name || (sale.invoice_url ? 'Attachment Invoice' : 'Invoice');
  const isPdf = invoiceName.toLowerCase().endsWith('.pdf') || resolvedUrl.toLowerCase().includes('.pdf');
  const safeResolvedUrl = isSafeUrl(resolvedUrl) ? resolvedUrl : null;

  const handlePrint = async () => {
    if (isLoadingUrl || isPrinting || !safeResolvedUrl) return;

    setPrintFailed(false);
    setIsPrinting(true);
    try {
      if (isPdf) {
        const printPdf = pdfPrintHandlerRef.current;
        if (!printPdf) return;
        await printPdf();
      } else {
        await printImageDocument(safeResolvedUrl, invoiceName);
      }
    } catch (error) {
      setPrintFailed(true);
      console.error('Could not print invoice:', error);
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200 invoice-modal-overlay select-none overscroll-none"
      onTouchMove={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
        }
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#202020] rounded-xl sm:rounded-2xl shadow-2xl border border-neutral-200 dark:border-neutral-800 w-full max-w-2xl h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] overflow-hidden flex flex-col invoice-modal-dialog select-text overscroll-contain my-auto"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between bg-neutral-50/50 dark:bg-neutral-900/50 invoice-modal-header no-print">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1.5 sm:p-2 bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-neutral-900 dark:text-neutral-100 text-xs sm:text-base truncate">
                {invoiceName}
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {safeResolvedUrl && (
              <a
                href={safeResolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 sm:p-2 text-neutral-500 hover:text-blue-600 dark:text-neutral-400 dark:hover:text-blue-400 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
                title="Open in new tab"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
            {safeResolvedUrl && (
              <button
                onClick={() => void handlePrint()}
                disabled={isLoadingUrl || isPrinting || (isPdf && !isPdfPrintReady)}
                className="p-1.5 sm:p-2 text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title={isPdf ? 'Print PDF' : 'Print Image'}
              >
                <Printer className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 sm:p-2 text-neutral-500 hover:text-neutral-700 dark:text-neutral-400 dark:hover:text-neutral-200 hover:bg-neutral-200/60 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {printFailed && (
          <p role="alert" className="px-4 pt-3 text-sm text-red-600 dark:text-red-400">
            Could not print this invoice. Try again or open it in a new tab.
          </p>
        )}

        {/* Invoice Preview Body */}
        <div className="p-4 sm:p-6 flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-4 sm:space-y-6 invoice-printable-content">
          {sale.invoice_url ? (
            <div className="rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-950 flex flex-col items-center justify-center p-2 h-full min-h-[220px]">
              {isLoadingUrl ? (
                <LoadingIndicator />
              ) : isPdf ? (
                safeResolvedUrl ? (
                  <div className="relative h-full w-full">
                    <PdfPreview
                      url={safeResolvedUrl}
                      printTitle={invoiceName}
                      onLoadingChange={setIsPdfLoading}
                      onPrintReady={handlePdfPrintReady}
                    />
                    {isPdfLoading && (
                      <div className="absolute inset-0 flex items-center justify-center bg-neutral-100 dark:bg-neutral-950 transition-opacity duration-200">
                        <LoadingIndicator />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-xs text-neutral-500 py-12">Invalid or unsafe PDF URL</div>
                )
              ) : safeResolvedUrl ? (
                <ImagePreview key={safeResolvedUrl} url={safeResolvedUrl} alt="Invoice receipt preview" />
              ) : (
                <div className="text-xs text-neutral-500 py-12">Invalid or unsafe image URL</div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center text-neutral-500 dark:text-neutral-400">
              <FileText className="w-8 h-8 text-neutral-300 dark:text-neutral-600 mb-2" />
              <p className="text-sm font-medium">No invoice file attached</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 flex justify-end gap-3 invoice-modal-footer no-print">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-800 dark:text-neutral-400 dark:hover:text-neutral-200 hover:bg-neutral-200/50 dark:hover:bg-neutral-800 rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
