import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

export function supabaseConfig(env = process.env) {
  const url = env.SUPABASE_URL?.trim().replace(/\/$/, '');
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url && !publishableKey) return null;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url ?? '') ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey ?? '')) {
    throw new Error('Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to your Supabase project URL and publishable key.');
  }
  return { url, publishableKey };
}

export async function bundleApp(config, { localReview = false } = {}) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../app/app.js', import.meta.url))],
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: ['es2022'],
    define: {
      __SUPABASE_CONFIG__: JSON.stringify(config),
      __LOCAL_AGREEMENT_REVIEW__: JSON.stringify(localReview ? '/legal-review/preview.js' : null),
    },
    write: false,
  });
  return result.outputFiles[0].contents;
}
