import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// Visual harness for the embedded plugin: the offline test SDK plus an in-memory task service.
const sdk = (name: string, file = `../test-host-sdk/${name}.${['host-context', 'input-context', 'workflow'].includes(name) ? 'tsx' : 'ts'}`) =>
  ({ find: `@diane/plugin-sdk/${name}`, replacement: fileURLToPath(new URL(file, import.meta.url)) });
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: [sdk('http', './http.ts'), ...['client', 'desktop', 'host-context', 'input-context', 'input', 'panel-context', 'records', 'workflow'].map(name => sdk(name))],
    dedupe: ['react', 'react-dom'],
  },
  server: { port: 15190, strictPort: true, fs: { allow: [fileURLToPath(new URL('../..', import.meta.url))] } },
});
