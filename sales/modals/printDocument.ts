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
export const printImageUrls = async (urls: string[], title: string) => {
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

export const printImageDocument = (url: string, title: string) => {
  if (!isSafeUrl(url)) {
    console.warn('Blocked printing from unsafe image URL');
    return;
  }
  return printImageUrls([url], title);
};
