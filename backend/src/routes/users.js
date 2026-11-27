import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireAdmin);

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['admin', 'telecaller']).default('telecaller'),
});

/**
 * GET /api/users
 * List all CRM users (admin only).
 */
router.get('/', async (_req, res, next) => {
  try {
    const result = await query(
      'SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC'
    );
    return res.json({ users: result.rows });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/users
 * Create a new admin or telecaller user (admin only).
 */
router.post('/', async (req, res, next) => {
  try {
    const { name, email, password, role } = createUserSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 10);

    const result = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, LOWER($2), $3, $4)
       RETURNING id, name, email, role, created_at`,
      [name, email, passwordHash, role]
    );

    return res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

/**
 * DELETE /api/users/:id
 * Delete a user by ID (admin only, prevents self-deletion).
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = z.object({ id: z.string().uuid('Invalid user ID') }).parse(req.params);

    if (id === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    const result = await query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ message: 'User deleted', id });
  } catch (err) {
    return next(err);
  }
});

export default router;
