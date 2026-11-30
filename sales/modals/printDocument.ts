const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

export const isSafeUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('blob:');
};

/** Prints each image in a centered page wrapper, without trailing blank pages. */
export const printImageUrls = (urls: string[], title: string, onCleanup?: () => void) => {
  if (urls.length === 0) {
    onCleanup?.();
    return;
  }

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

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    onCleanup?.();
    window.print();
    return;
  }

  const pages = urls
    .map((url) => `<section class="page"><img src="${escapeHtml(url)}" alt="Document page" /></section>`)
    .join('');

  doc.open();
  doc.write(`<!DOCTYPE html><html><head><title>${escapeHtml(title) || 'Document'}</title><style>@page{size:auto;margin:0;}*{box-sizing:border-box;}html,body{margin:0;padding:0;background:#fff;width:100%;}.page{display:flex;align-items:center;justify-content:center;min-height:100vh;padding:10mm;break-inside:avoid;page-break-inside:avoid;}.page:not(:last-child){break-after:page;page-break-after:always;}.page img{display:block;max-width:100%;max-height:calc(100vh - 20mm);height:auto;object-fit:contain;}</style></head><body>${pages}</body></html>`);
  doc.close();

  const images = Array.from(doc.images);
  let hasPrinted = false;
  let finishedImages = 0;
  const cleanup = () => {
    setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
      onCleanup?.();
    }, 2000);
  };
  const print = () => {
    if (hasPrinted) return;
    hasPrinted = true;
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (error) {
      console.error('Error printing document:', error);
      window.print();
    } finally {
      cleanup();
    }
  };
  const onImageFinished = () => {
    finishedImages += 1;
    if (finishedImages === images.length) print();
  };

  images.forEach((image) => {
    if (image.complete) onImageFinished();
    else {
      image.onload = onImageFinished;
      image.onerror = onImageFinished;
    }
  });
};

export const printImageDocument = (url: string, title: string) => {
  if (!isSafeUrl(url)) {
    console.warn('Blocked printing from unsafe image URL');
    return;
  }
  printImageUrls([url], title);
};
