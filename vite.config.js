import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));

export default defineConfig({
  // Chemins relatifs : la page fonctionne à l'adresse https://<compte>.github.io/<dépôt>/
  base: './',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
});
