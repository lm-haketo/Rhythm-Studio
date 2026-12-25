import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Content-Security-Policy chặn mọi request ra ngoài (local-first, không rò rỉ dữ liệu).
 * Chỉ chèn khi build production để không phá HMR của dev server.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function cspPlugin(): Plugin {
  return {
    name: 'rs-inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<!--CSP-->',
        `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

export default defineConfig({
  // GitHub Pages: đặt VITE_BASE_PATH=/<repo>/ khi build; mặc định đường dẫn tương đối.
  base:
    (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
      ?.VITE_BASE_PATH || './',
  plugins: [react(), cspPlugin()],
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 700,
    assetsInlineLimit: (filePath: string) =>
      /\.(woff2?|ttf|otf)$/i.test(filePath) ? false : undefined,
    rollupOptions: {
      input: {
        main: 'index.html',
        signin: 'signin.html',
        signup: 'signup.html',
      },
      output: {
        manualChunks(id) {
          if (
            id.includes('node_modules/firebase/firestore') ||
            id.includes('node_modules/@firebase/firestore') ||
            id.includes('node_modules/@firebase/webchannel-wrapper')
          ) {
            return 'vendor-firebase-firestore';
          }
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'vendor-firebase-auth';
          }
          if (id.includes('node_modules/@dnd-kit')) {
            return 'vendor-dnd-kit';
          }
        },
      },
    },
  },
});
