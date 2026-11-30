const escapeHtml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

export const isSafeUrl = (url?: string | null): boolean => {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:')
  );
};

/** Print one or more already-rendered image URLs through an isolated iframe. */
export const printImageUrls = (
  urls: string[],
  title: string,
  onCleanup?: () => void,
  fitImagesToPage = false
) => {
  if (urls.length === 0) {
    onCleanup?.();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  iframe.title = 'Print Frame';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    onCleanup?.();
    window.print();
    return;
  }

  const images = urls
    .map((url) => `<img src="${escapeHtml(url)}" alt="Document page" />`)
    .join('');

  const bodyStyle = fitImagesToPage
    ? 'body{display:flex;align-items:center;justify-content:center;padding:10mm;}'
    : 'body{padding:10mm;}';
  const imageStyle = fitImagesToPage
    ? 'max-width:calc(100vw - 20mm);max-height:calc(100vh - 20mm);height:auto;object-fit:contain;display:block;margin:0 auto;break-inside:avoid;break-after:avoid-page;page-break-inside:avoid;page-break-after:avoid;'
    : 'max-width:100%;height:auto;object-fit:contain;display:block;margin:0 auto 10mm;break-after:page;';

  doc.open();
  doc.write(`<!DOCTYPE html><html><head><title>${escapeHtml(title) || 'Document'}</title><style>@page{size:auto;margin:0;}*,*::before,*::after{box-sizing:border-box;}html,body{margin:0;padding:0;background:#fff;width:100%;}${bodyStyle}img{${imageStyle}}img:last-child{margin-bottom:0;}</style></head><body>${images}</body></html>`);
  doc.close();

  const imageElements = Array.from(doc.images);
  let printed = false;
  let loaded = 0;
  const cleanup = () => {
    setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
      onCleanup?.();
    }, 2000);
  };
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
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
    loaded += 1;
    if (loaded === imageElements.length) triggerPrint();
  };

  if (imageElements.length === 0) {
    triggerPrint();
    return;
  }

  imageElements.forEach((image) => {
    if (image.complete) {
      onImageFinished();
    } else {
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
  printImageUrls([url], title, undefined, true);
};
