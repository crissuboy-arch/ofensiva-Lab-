import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv, type Plugin} from 'vite';

// Em desenvolvimento, serve as rotas /api/* com as mesmas funções da Vercel.
// As chaves (sem prefixo VITE_) ficam só neste processo Node.
function devApi(mode: string, root: string): Plugin {
  return {
    name: 'radar-dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = {...loadEnv(mode, root, ''), ...process.env};
      server.middlewares.use('/api/mining/analyze-url', (req, res) => {
        import('./server/mining/nodeAdapter')
          .then(({serveAnalyzeUrl}) => serveAnalyzeUrl(req, res, env))
          .catch((e) => {
            console.error('[dev-api]', e);
            res.statusCode = 500;
            res.end(JSON.stringify({code: 'internal', error: 'Erro interno.'}));
          });
      });
      server.middlewares.use('/api/pages/structure', (req, res) => {
        import('./server/mining/nodeAdapter')
          .then(({servePageStructure}) => servePageStructure(req, res, env))
          .catch((e) => {
            console.error('[dev-api]', e);
            res.statusCode = 500;
            res.end(JSON.stringify({code: 'internal', error: 'Erro interno.'}));
          });
      });
      server.middlewares.use('/api/creatives/angles', (req, res) => {
        import('./server/mining/nodeAdapter')
          .then(({serveCreativeAngles}) => serveCreativeAngles(req, res, env))
          .catch((e) => {
            console.error('[dev-api]', e);
            res.statusCode = 500;
            res.end(JSON.stringify({code: 'internal', error: 'Erro interno.'}));
          });
      });
      server.middlewares.use('/api/mining/search-ads', (req, res) => {
        import('./server/mining/nodeAdapter')
          .then(({serveSearchAds}) => serveSearchAds(req, res, env))
          .catch((e) => {
            console.error('[dev-api]', e);
            res.statusCode = 500;
            res.end(JSON.stringify({code: 'internal', error: 'Erro interno.'}));
          });
      });
    },
  };
}

export default defineConfig(({mode}) => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      devApi(mode, __dirname),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
