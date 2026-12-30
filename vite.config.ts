import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Isinusulat sa dist/sw.js ang listahan ng files na ise-save para sa offline. */
const offline = () => ({
  name: 'juantools-offline',
  apply: 'build' as const,
  closeBundle() {
    const files = (readdirSync('dist', { recursive: true }) as string[]).map(f => f.replaceAll('\\', '/'))
      .filter(f => statSync('dist/' + f).isFile() && !f.startsWith('ocr/') && f !== 'sw.js' && f !== 'index.html' && !/\.(ttf|woff|map)$/.test(f)).sort();
    const hash = createHash('sha256');
    for (const f of [...files, 'index.html']) hash.update(f).update(readFileSync('dist/' + f));
    const sw = readFileSync('dist/sw.js', 'utf8')
      .replace("const VERSION = 'dev';", `const VERSION = '${hash.digest('hex').slice(0, 10)}';`)
      .replace('const FILES = [];', `const FILES = ${JSON.stringify(['/', ...files.map(f => '/' + f)])};`);
    writeFileSync('dist/sw.js', sw);
  },
});

export default defineConfig({
  plugins: [react(), tailwindcss(), offline()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src/docunest', import.meta.url)) } },
});
