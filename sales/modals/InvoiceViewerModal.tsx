"use client";

import { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import type { FC } from 'react';
import { X, FileText, Printer, ExternalLink, Loader2 } from 'lucide-react';
import type { SaleItem } from '@/sales/types';
import { getInvoiceSignedUrlAction } from '@/sales/services/salesActions';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';
import { PdfPreview } from './PdfPreview';
import { isSafeUrl, printImageDocument } from './printDocument';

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
