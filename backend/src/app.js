import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { testConnection } from './config/db.js';
import { errorHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import leadsRoutes from './routes/leads.js';
import statsRoutes from './routes/stats.js';
import usersRoutes from './routes/users.js';
import webhookRoutes from './routes/webhook.js';

const app = express();

// Trust reverse proxy (Render / Vercel / UptimeRobot) for accurate rate limiting
app.set('trust proxy', 1);

app.use(helmet());

const allowedOrigins = env.frontendUrl
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (curl, UptimeRobot, Meta webhooks) or configured frontend origins
      if (!origin || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('CORS origin not allowed'));
    },
    credentials: true,
  })
);

app.use(
  express.json({
    limit: '2mb',
    verify: (req, _res, buf) => {
      // Preserve raw body buffer for Meta X-Hub-Signature-256 verification
      req.rawBody = buf;
    },
  })
);

// Health check endpoint for UptimeRobot keep-alive ping
app.get('/api/health', async (_req, res) => {
  try {
    await testConnection();
    return res.json({
      status: 'ok',
      service: 'auhiro-crm-api',
      db: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    return res.status(503).json({
      status: 'degraded',
      service: 'auhiro-crm-api',
      db: 'disconnected',
      timestamp: new Date().toISOString(),
    });
  }
});

// Meta Webhooks (public, verified via VERIFY_TOKEN and X-Hub-Signature-256)
app.use('/webhook', webhookRoutes);

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadsRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/users', usersRoutes);

// 404 fallback
app.use((_req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

app.use(errorHandler);

export default app;
