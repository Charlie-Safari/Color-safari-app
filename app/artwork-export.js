import { coloringPageNumber } from './book-numbering.js';
import { collections, defaultBookId, officialPageSource } from './coloring-pages.js';

function exportPicture(item) {
  const prefix = /^data:(image\/(?:jpeg|png));base64,/i.exec(item?.art ?? '');
  if (!prefix) throw new Error('Artwork unavailable');
  const book = collections[item.bookId ?? defaultBookId];
  const title = item.title?.trim() || `Color Safari Page ${coloringPageNumber(book, item.page)}`;
  const base = title.normalize('NFKD').replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'Color-Safari-artwork';
  const type = prefix[1].toLowerCase();
  const extension = type === 'image/png' ? 'png' : 'jpg';
  const official = officialPageSource(item.bookId, item.page);
  const seal = official ? 'Official Color Safari · ' + official.page.slug : null;
  return { title, base, type, filename: `${base}.${extension}`, src: item.art, payload: item.art.slice(prefix[0].length), seal };
}

const stamped = new WeakMap();

function prepareExport(item) {
  if (stamped.has(item)) return stamped.get(item);
  const picture = exportPicture(item);
  if (!picture.seal) return Promise.resolve(picture);
  const result = (async () => {
    const image = new Image();
    image.src = picture.src;
    await image.decode();
    const canvas = document.createElement('canvas');
    const pad = Math.max(18, Math.round(image.naturalWidth * .04));
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight + pad;
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    context.fillStyle = '#345743';
    context.font = '600 ' + Math.max(9, Math.round(pad * .42)) + 'px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(picture.seal, canvas.width / 2, image.naturalHeight + pad / 2, canvas.width - 12);
    const src = canvas.toDataURL('image/png');
    canvas.width = canvas.height = 0;
    return { ...picture, src, type: 'image/png', filename: picture.base + '.png',
      payload: src.slice('data:image/png;base64,'.length) };
  })();
  stamped.set(item, result);
  result.catch(() => stamped.delete(item));
  return result;
}

function download(href, filename) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

async function printPicture(picture, status) {
  const sheet = window.open('about:blank', '_blank');
  if (!sheet) {
    status.textContent = 'Allow a pop-up for Color Safari to open the print view.';
    return;
  }
  sheet.opener = null;
  const doc = sheet.document;
  doc.title = picture.title;
  const image = doc.createElement('img');
  image.alt = picture.title;
  image.src = picture.src;
  doc.body.append(image);
  if (picture.seal) {
    const seal = doc.createElement('footer');
    seal.textContent = picture.seal;
    doc.body.append(seal);
  }
  try {
    await image.decode();
    if (sheet.closed) return;
    const orientation = image.naturalWidth > image.naturalHeight ? 'landscape' : 'portrait';
    const style = doc.createElement('style');
    style.textContent = `@page { size: ${orientation}; margin: .35in; }
      html, body { margin: 0; background: white; }
      img { display: block; width: 100%; height: ${picture.seal ? 'calc(100vh - 22px)' : '100vh'}; object-fit: contain; }
      footer { font: 600 11px/20px sans-serif; text-align: center; color: #345743; }`;
    doc.head.append(style);
    sheet.focus();
    sheet.print();
  } catch {
    if (!sheet.closed) sheet.close();
    status.textContent = 'The print view couldn’t open. Try downloading the picture.';
  }
}

function downloadDraft(picture) {
  // A draft carries the full attachment even when the device has no native share sheet.
  const boundary = 'color-safari-' + crypto.randomUUID();
  const message = [
    'X-Unsent: 1',
    'Date: ' + new Date().toUTCString(),
    'Subject: My Color Safari artwork',
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`, '',
    '--' + boundary,
    'Content-Type: text/plain; charset=utf-8', '', 'Here is my Color Safari artwork.', '',
    '--' + boundary,
    `Content-Type: ${picture.type}; name="${picture.filename}"`,
    `Content-Disposition: attachment; filename="${picture.filename}"`,
    'Content-Transfer-Encoding: base64', '',
    picture.payload.replace(/.{76}(?=.)/g, '$&\r\n'),
    '--' + boundary + '--', '',
  ].join('\r\n');
  const url = URL.createObjectURL(new Blob([message], { type: 'message/rfc822' }));
  download(url, picture.base + '.eml');
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function emailPicture(picture, status) {
  if (navigator.canShare && navigator.share) {
    const bytes = Uint8Array.from(atob(picture.payload), char => char.charCodeAt(0));
    const file = new File([bytes], picture.filename, { type: picture.type });
    if (navigator.canShare({ files: [file] })) {
      status.textContent = 'Choose your email app in the share sheet.';
      try {
        await navigator.share({ title: picture.title, files: [file] });
        return;
      } catch (error) {
        if (error.name === 'AbortError') {
          status.textContent = 'Sharing canceled.';
          return;
        }
      }
    }
  }
  downloadDraft(picture);
  status.textContent = 'Open the downloaded .eml file in your mail app. Your artwork is attached.';
}

export function connectArtworkExports({ getArtwork, status }) {
  function connect(id, action) {
    document.getElementById(id).addEventListener('click', async () => {
      status.textContent = '';
      try {
        const item = getArtwork();
        await action(id === 'art-print' ? exportPicture(item) : await prepareExport(item), status);
      } catch {
        status.textContent = 'Your artwork couldn’t be exported. Please reopen the picture and try again.';
      }
    });
  }
  connect('art-print', printPicture);
  connect('art-download', picture => download(picture.src, picture.filename));
  connect('art-email', emailPicture);
}

// Export the full picture alone. Private profile links and IDs stay in the app.
export async function shareArtwork(item, status) {
  const picture = await prepareExport(item);
  if (navigator.canShare && navigator.share) {
    const bytes = Uint8Array.from(atob(picture.payload), char => char.charCodeAt(0));
    const file = new File([bytes], picture.filename, { type: picture.type });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ title: picture.title, files: [file] });
        status.textContent = '';
        return;
      } catch (error) {
        if (error.name === 'AbortError') {
          status.textContent = 'Sharing canceled.';
          return;
        }
        if (error.name === 'NotAllowedError' && navigator.userActivation?.isActive === false) {
          status.textContent = 'Tap Share now to choose where to send your picture.';
          return 'retry';
        }
      }
    }
  }
  download(picture.src, picture.filename);
  status.textContent = 'A copy was downloaded for you to share.';
}

// A private trace may only leave the app through an explicit local export.
export async function printLocalTrace(art, status) {
  return printPicture(exportPicture({ art, title: 'My coloring page', page: 0 }), status);
}
export function downloadLocalTrace(art) {
  const picture = exportPicture({ art, title: 'My coloring page', page: 0 });
  download(picture.src, picture.filename);
}
