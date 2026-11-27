import { Router } from 'express';
import { query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

/**
 * GET /api/stats
 * Aggregated lead counts by period, source, status, and lead type.
 */
router.get('/', async (_req, res, next) => {
  try {
    const [summaryRes, sourceRes, statusRes, typeRes] = await Promise.all([
      query(`
        SELECT
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE created_at >= DATE_TRUNC('day', NOW()))::int AS today,
          COUNT(*) FILTER (WHERE created_at >= DATE_TRUNC('week', NOW()))::int AS this_week,
          COUNT(*) FILTER (WHERE created_at >= DATE_TRUNC('month', NOW()))::int AS this_month,
          COUNT(*) FILTER (WHERE status = 'Booked')::int AS booked
        FROM leads
      `),
      query(`
        SELECT source, COUNT(*)::int AS count
        FROM leads
        GROUP BY source
        ORDER BY count DESC
      `),
      query(`
        SELECT status, COUNT(*)::int AS count
        FROM leads
        GROUP BY status
        ORDER BY count DESC
      `),
      query(`
        SELECT lead_type, COUNT(*)::int AS count
        FROM leads
        GROUP BY lead_type
        ORDER BY count DESC
      `),
    ]);

    const summary = summaryRes.rows[0];
    const conversionRate =
      summary.total > 0 ? Number(((summary.booked / summary.total) * 100).toFixed(1)) : 0;

    return res.json({
      total: summary.total,
      today: summary.today,
      thisWeek: summary.this_week,
      thisMonth: summary.this_month,
      booked: summary.booked,
      conversionRate,
      bySource: sourceRes.rows,
      byStatus: statusRes.rows,
      byType: typeRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
