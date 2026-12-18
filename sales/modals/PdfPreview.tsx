"use client";
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ExternalLink, FileWarning } from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { printImageUrls } from './printDocument';

// Use PDF.js's bundled worker so rendering does not depend on browser PDF support.
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const canvasToObjectUrl = (canvas: HTMLCanvasElement) => new Promise<string>((resolve, reject) => {
  canvas.toBlob((blob) => {
    if (!blob) {
      reject(new Error('Could not prepare a PDF page for printing.'));
      return;
    }
    resolve(URL.createObjectURL(blob));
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

export function PdfPreview({ url, printTitle, onLoadingChange, onPrintReady }: PdfPreviewProps) {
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
            const pageImages = await Promise.all(renderedCanvases.map(canvasToObjectUrl));
            let released = false;
            const releasePageImages = () => {
              if (released) return;
              released = true;
              pageImages.forEach((imageUrl) => URL.revokeObjectURL(imageUrl));
            };
            printImageUrls(pageImages, printTitleRef.current, releasePageImages);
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
