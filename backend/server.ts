// Must be the first import: imports run before the code below them, so calling
// dotenv.config() here would load .env after the other modules had already read it.
import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import path from 'path';
import apiRouter from './routes';
import { initMongoDB } from './models/db';
import { getJwtSecret } from './middlewares/authMiddleware';

// Refuse to start without a strong secret, so no one can sign their own admin token
try {
  getJwtSecret();
} catch (err: any) {
  console.error(`[Yadav Labs Server] ${err.message}`);
  process.exit(1);
}

const app = express();
// Render sits behind one proxy. Without this, every visitor would share the proxy's IP address
// and the login limits would lock out everyone at once.
app.set('trust proxy', 1);
const DEFAULT_PORT = Number(process.env.PORT || 3000);

const allowedOrigins = [
  'http://localhost:5173',
  'https://yadav-health-diagnostics.netlify.app',
  process.env.RENDER_FRONTEND_URL,
  process.env.APP_URL,
].filter(Boolean);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    const requestOrigin = origin?.toString() || '';
    const serverOrigin = `${req.protocol}://${req.get('host')}`;

    const corsOptions = {
      origin: false,
      credentials: true,
    };

    if (!requestOrigin || requestOrigin === serverOrigin || allowedOrigins.includes(requestOrigin)) {
      corsOptions.origin = true;
    }

    callback(null, corsOptions);
  })
);

app.use(express.json({ limit: '10mb' }));

// 1. Mount modularized API Routes
app.use('/api', apiRouter);

// 3. Integrate SPA interface serving or Dev pipeline middleware
async function startServer() {
  // Connect to MongoDB before accepting requests. Otherwise the first requests after a restart (for
  // example when Render wakes the server) read the empty local fallback: a signed-in user is then
  // rejected and signed out, and a change made in that moment is never saved to MongoDB.
  await initMongoDB();

  if (process.env.NODE_ENV !== 'production') {
    // Loaded only here: the production server never uses Vite, and loading it slowed every cold start
    const { createServer: createViteServer } = await import('vite');
    const localWebsiteRoot = process.env.LOCAL_TEST_WEBSITE_ROOT;
    const vite = await createViteServer({
      ...(localWebsiteRoot && {
        configFile: path.join(localWebsiteRoot, 'vite.config.ts'),
        root: path.join(localWebsiteRoot, 'frontend'),
        envDir: process.cwd(), // Test-data directory: do not load the production website's API address.
      }),
      server: { middlewareMode: true, ...(localWebsiteRoot && { hmr: false, ws: false as const }) },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Standalone Production Serve flow
    const publicPath = path.join(process.cwd(), 'backend', 'public');
    app.use(express.static(publicPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(publicPath, 'index.html'));
    });
  }

  let port = DEFAULT_PORT;
  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      await new Promise<void>((resolve, reject) => {
        const server = app.listen(port, '0.0.0.0', () => {
          resolve();
        });
        server.once('error', reject);
      });
      if (port !== DEFAULT_PORT) {
        console.warn(`[Yadav Labs Server] Default port ${DEFAULT_PORT} in use, listening on fallback port ${port} instead.`);
      }
      console.log(`[Yadav Labs Server] Express pipeline live on http://0.0.0.0:${port}`);
      break;
    } catch (err: any) {
      if (err?.code === 'EADDRINUSE') {
        port += 1;
        continue;
      }
      throw err;
    }
  }
}

startServer().catch(err => {
  console.error('Critical failure initiating Yadav Diagnostics Service Engine:', err);
});
