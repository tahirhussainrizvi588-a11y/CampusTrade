import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolvePort(isProduction: boolean): number {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const parsed = Number(process.argv[portArgIndex + 1]);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }

  for (const arg of process.argv) {
    if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
  }

  if (isProduction) {
    const envPort = Number(process.env.PORT);
    return !Number.isNaN(envPort) && envPort > 0 ? envPort : 3000;
  }

  const defaultDevPort = Number(process.env.DEFAULT_APP_PORT);
  return !Number.isNaN(defaultDevPort) && defaultDevPort > 0 ? defaultDevPort : 3000;
}

async function startServer(): Promise<void> {
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    process.env.npm_lifecycle_event === 'start';
  const port = resolvePort(isProduction);
  const app = express();

  app.disable('x-powered-by');

  const consolidatedSqlPath = path.resolve(__dirname, 'supabase', 'campustrade_complete_setup.sql');
  app.get('/downloads/campustrade_complete_setup.sql', (_req, res) => {
    if (!fs.existsSync(consolidatedSqlPath)) {
      res.status(404).type('text/plain').send('SQL migration file not found');
      return;
    }

    res.setHeader('Content-Type', 'application/sql; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="campustrade_complete_setup.sql"');
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(consolidatedSqlPath);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distDir, 'index.html');

    if (!fs.existsSync(indexHtmlPath)) {
      throw new Error('Production build missing dist/index.html. Run "npm run build" first.');
    }

    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    // Return 404 only for missing static bundle files under /assets/, never for SPA routes.
    app.get('/assets/*', (_req, res) => {
      res.status(404).type('text/plain').send('Asset not found');
    });

    // SPA fallback: serve index.html for all client-side routes (/auth/callback, /reset-password, /login, /register, etc.).
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CampusTrade server listening on http://0.0.0.0:${port} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CampusTrade server:', err);
  process.exit(1);
});
