import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { bundleApp, supabaseConfig } from './bundle-app.mjs';

const output = new URL('../dist/', import.meta.url);
const config = supabaseConfig();
const appBundle = await bundleApp(config);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
// Keep the dormant photo tracer and its model files out of public builds.
const excluded = new Set(['.DS_Store', 'tracer', 'photo-tracer.js', 'photo-tracer.css', 'tracer-config.js']);
const filter = path => !basename(path).startsWith('._') && !excluded.has(basename(path));
await cp(new URL('../app/', import.meta.url), output, { recursive: true, filter });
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
console.log(`Color Safari built in dist/. Supabase sign-in ${config ? 'configured' : 'unavailable until configured'}.`);
