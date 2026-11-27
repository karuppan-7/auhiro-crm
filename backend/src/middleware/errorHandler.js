import { ZodError } from 'zod';
import { env } from '../config/env.js';

/**
 * Centralized Express error handler.
 */
export function errorHandler(err, req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  // PostgreSQL unique violation
  if (err?.code === '23505') {
    return res.status(409).json({
      error: 'Resource already exists',
      detail: err.detail || 'Duplicate value violates unique constraint',
    });
  }

  // PostgreSQL invalid UUID syntax
  if (err?.code === '22P02') {
    return res.status(400).json({ error: 'Invalid identifier format' });
  }

  const status = err.statusCode || err.status || 500;
  const message =
    status >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  if (status >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);
  }

  return res.status(status).json({ error: message });
}
