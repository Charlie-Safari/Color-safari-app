import { officialPageSource } from './coloring-pages.js';

// These are exact file matches against published originals. Hashing happens
// on the artist's device before the image reaches the upload or trace path.
const originals = new Map([
  ['3efbeb48c92de5f42f87a509cf01a84b46d356af57faf8228bd083ef33edfe1c', ['jungle-safari', 0]],
  ['c9caa73c0f5315a87a5bfcd3d1f1fd63f59937f033bc5793cbd5595209c9ce4e', ['jungle-safari', 1]],
  ['b41906fdb5a89c660dfbb8f2fbc0f7c7631d9fe2f9efd33902b645a749bf5e7d', ['awareness-and-support', 0]],
  ['e88de831663e5a693692c8fc383881606a67da0cd2015568039532fd6751d386', ['black-light-blue-ridge-daydream', 0]],
  ['d28572a00a2592aa48406d40bbca373d98725b701dba08abaa37049967edf047', ['black-light-canopy-duet', 0]],
  ['1a3c796a3bf866bc56aefc497e412e3dbc767155d77056b4bdd764047213e79c', ['black-light-earthrise-boogie', 0]],
  ['31016e59c46939c5af7426647535850800c498045541f123c51749e2fc3cd545', ['black-light-elves-of-the-skywood', 0]],
  ['54ecbf429ccfe22f1300ca8c0ee6a23d26344fd5f966a3bea15f54c4df9b8949', ['black-light-firefly-lane', 0]],
  ['94a20259de987b28208bda4fb53785a2a7cf11dcc835b85188f2dd4cd4c804cd', ['black-light-greetings-from-orbit', 0]],
  ['10e1ccd77436b1cb3304750fee8ff56771c694e690586350edfcdd6198c05c58', ['black-light-octopus-reef', 0]],
  ['0c29eb7b5cf3900e643d6d3d59fbea0ddcc4d8c69dc18be968c1a973b1817eaf', ['black-light-pearl-sisters', 0]],
  ['29331ae18ce5204c0cb09ad75b8f032ca8fd14844ab16dcb081ef28273c6b104', ['black-light-prism-overdrive', 0]],
  ['6b25faa343500f93fe0b5871857f259e885bb19cc3a26aebb8a15dffce6595b6', ['black-light-soho-soundcheck', 0]],
]);

export async function recognizeOfficialOriginal(file) {
  if (!crypto.subtle || file.size > 10 * 1024 * 1024) return null;
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  const source = originals.get(hex);
  return source ? officialPageSource(...source) : null;
}
