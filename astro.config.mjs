// @ts-check
import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

// https://astro.build/config
// vieclam.cv — SSR on Cloudflare (Pages/Workers) with D1 + R2 + KV bindings
// declared in wrangler.toml.
export default defineConfig({
  output: 'server',
  adapter: cloudflare(),
  site: 'https://vieclam.cv',
});
