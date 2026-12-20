import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { bundleApp, supabaseConfig } from './bundle-app.mjs';
import { mistCatalog, foggedThumbnail } from '../server/safari-mist.mjs';

const output = new URL('../dist/', import.meta.url);
const config = supabaseConfig();
const appBundle = await bundleApp(config);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Keep the dormant photo tracer and its model files out of public builds.
const excluded = new Set(['.DS_Store', 'tracer', 'photo-tracer.js', 'photo-tracer.css', 'tracer-config.js']);
const filter = path => !basename(path).startsWith('._') && !excluded.has(basename(path));
await cp(new URL('../app/', import.meta.url), output, { recursive: true, filter });
for (const { path, file } of mistCatalog.values()) {
  const target = new URL(path, output);
  await mkdir(new URL('./', target), { recursive: true });
  await writeFile(target, await foggedThumbnail(file));
}
await writeFile(new URL('app.js', output), appBundle);
await cp(new URL('../prototype/', import.meta.url), new URL('lab/', output), { recursive: true, filter });
// macOS can generate new AppleDouble sidecars on an external drive during copying.
// Remove sidecars only from disposable build output; preserve source metadata.
async function cleanMetadata(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.name.startsWith('._') || entry.name === '.DS_Store') {
      await rm(path, { recursive: true, force: true });
    } else if (entry.isDirectory()) await cleanMetadata(path);
  }
}
await cleanMetadata(output);

// One ID covers the published app shell and its artwork. Keep the original
// asset URLs available for installed copies running an earlier launch page.
const fingerprint = createHash('sha256');
async function hashRelease(directory, prefix = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  for (const entry of entries) {
    const path = new URL(encodeURIComponent(entry.name) + (entry.isDirectory() ? '/' : ''), directory);
    if (entry.isDirectory()) {
      await hashRelease(path, prefix + entry.name + '/');
    } else if (entry.isFile()) {
      const digest = createHash('sha256').update(await readFile(path)).digest('hex');
      fingerprint.update(prefix + entry.name + '\0' + digest + '\n');
    }
  }
}
await hashRelease(output);
const build = fingerprint.digest('hex').slice(0, 16);
const index = new URL('index.html', output);
const html = await readFile(index, 'utf8');
const versionMarker = '<meta name="color-safari-build" content="development">';
if (!html.includes(versionMarker)) throw new Error('Missing Color Safari build marker.');
const styles = [...html.matchAll(/<link rel="stylesheet" href="([\w-]+\.css)">/g)].map(match => match[1]);
for (const name of new Set(['app.js', ...styles])) {
  const versioned = name.replace(/\.(js|css)$/, '.' + build + '.$1');
  await cp(new URL(name, output), new URL(versioned, output));
}
const versionedHtml = html
  .replace(versionMarker, versionMarker.replace('development', build))
  .replaceAll(/(<link rel="stylesheet" href="[\w-]+)(\.css">)/g, '$1.' + build + '$2')
  .replace('src="app.js"', 'src="app.' + build + '.js"');
await writeFile(index, versionedHtml);
await writeFile(new URL('build-info.json', output), JSON.stringify({ build }) + '\n');
console.log(`Color Safari built in dist/. Supabase sign-in ${config ? 'configured' : 'unavailable until configured'}.`);
