import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  base: '/deck-flow/',
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true })],
});
