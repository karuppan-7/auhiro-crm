import { Router } from 'express';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { getClient, query } from '../config/db.js';
import { authenticate } from '../middleware/auth.js';
import { normalizePhone } from '../utils/phone.js';

const router = Router();

router.use(authenticate);

const SOURCES = ['Facebook', 'Instagram', 'WhatsApp', 'Manual'];
const LEAD_TYPES = ['Hot', 'Warm', 'Cold'];
const STATUSES = ['New', 'Contacted', 'Follow-up', 'Visited', 'Booked', 'Lost'];

const listQuerySchema = z.object({
  source: z.enum(SOURCES).optional().or(z.literal('')),
  type: z.enum(LEAD_TYPES).optional().or(z.literal('')),
  status: z.enum(STATUSES).optional().or(z.literal('')),
  from: z.string().optional().or(z.literal('')),
  to: z.string().optional().or(z.literal('')),
  search: z.string().optional().or(z.literal('')),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

const createLeadSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(150),
  phone: z.string().trim().min(7, 'Valid phone number is required').max(30),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')).nullable(),
  lead_type: z.enum(LEAD_TYPES).default('Warm'),
  campaign_name: z.string().trim().max(150).optional().nullable(),
  ad_name: z.string().trim().max(150).optional().nullable(),
  form_name: z.string().trim().max(150).optional().nullable(),
  status: z.enum(STATUSES).default('New'),
  remark: z.string().trim().max(1000).optional().nullable(),
  assigned_to: z.string().uuid().optional().nullable(),
});

const updateLeadSchema = z.object({
  name: z.string().trim().min(1).max(150).optional(),
  email: z.string().trim().email().optional().or(z.literal('')).nullable(),
  lead_type: z.enum(LEAD_TYPES).optional(),
  status: z.enum(STATUSES).optional(),
  remark: z.string().trim().max(1000).optional().nullable(),
  assigned_to: z.string().uuid().optional().nullable(),
  campaign_name: z.string().trim().max(150).optional().nullable(),
});

const createNoteSchema = z.object({
  note_text: z.string().trim().min(1, 'Note text is required').max(2000),
});

const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid lead ID'),
});

/**
 * Build parameterized WHERE clause shared by lead listing and Excel export.
 */
function buildLeadWhereClause(filters) {
  const conditions = [];
  const params = [];

  if (filters.source) {
    params.push(filters.source);
    conditions.push(`l.source = $${params.length}`);
  }
  if (filters.type) {
    params.push(filters.type);
    conditions.push(`l.lead_type = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`l.status = $${params.length}`);
  }
  if (filters.from) {
    params.push(filters.from);
    conditions.push(`l.created_at >= $${params.length}::date`);
  }
  if (filters.to) {
    params.push(filters.to);
    // Inclusive through the end of the selected 'to' date
    conditions.push(`l.created_at < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (filters.search && filters.search.trim()) {
    params.push(`%${filters.search.trim()}%`);
    const idx = params.length;
    conditions.push(
      `(l.name ILIKE $${idx} OR l.phone ILIKE $${idx} OR COALESCE(l.email, '') ILIKE $${idx} OR COALESCE(l.campaign_name, '') ILIKE $${idx} OR COALESCE(l.remark, '') ILIKE $${idx})`
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereClause, params };
}

/**
 * GET /api/leads
 * List leads with filters, search, and pagination.
 */
router.get('/', async (req, res, next) => {
  try {
    const filters = listQuerySchema.parse(req.query);
    const { whereClause, params } = buildLeadWhereClause(filters);

    const countResult = await query(
      `SELECT COUNT(*)::int AS total FROM leads l ${whereClause}`,
      params
    );
    const total = countResult.rows[0].total;

    const offset = (filters.page - 1) * filters.limit;
    const dataParams = [...params, filters.limit, offset];

    const dataResult = await query(
      `SELECT
        l.*,
        u.name AS assigned_to_name
      FROM leads l
      LEFT JOIN users u ON l.assigned_to = u.id
      ${whereClause}
      ORDER BY l.created_at DESC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams
    );

    return res.json({
      data: dataResult.rows,
      pagination: {
        total,
        page: filters.page,
        limit: filters.limit,
        totalPages: Math.max(1, Math.ceil(total / filters.limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/leads/export/excel
 * Export filtered leads to an .xlsx file.
 */
router.get('/export/excel', async (req, res, next) => {
  try {
    const filters = listQuerySchema.parse(req.query);
    const { whereClause, params } = buildLeadWhereClause(filters);

    const result = await query(
      `SELECT
        l.id,
        l.name,
        l.phone,
        l.email,
        l.source,
        l.lead_type,
        l.campaign_name,
        l.status,
        l.remark,
        COALESCE(STRING_AGG(n.note_text, ' | ' ORDER BY n.created_at ASC), '') AS notes,
        l.created_at
      FROM leads l
      LEFT JOIN notes n ON n.lead_id = l.id
      ${whereClause}
      GROUP BY l.id
      ORDER BY l.created_at DESC`,
      params
    );

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'AUHIRO Motors CRM';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Leads');
    sheet.columns = [
      { header: 'ID', key: 'id', width: 38 },
      { header: 'Name', key: 'name', width: 24 },
      { header: 'Phone', key: 'phone', width: 18 },
      { header: 'Email', key: 'email', width: 26 },
      { header: 'Source', key: 'source', width: 14 },
      { header: 'Lead Type', key: 'lead_type', width: 12 },
      { header: 'Campaign', key: 'campaign_name', width: 24 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Remark', key: 'remark', width: 32 },
      { header: 'Notes', key: 'notes', width: 42 },
      { header: 'Created At', key: 'created_at', width: 22 },
    ];

    sheet.getRow(1).font = { bold: true };

    for (const row of result.rows) {
      sheet.addRow({
        id: row.id,
        name: row.name,
        phone: row.phone,
        email: row.email || '',
        source: row.source,
        lead_type: row.lead_type,
        campaign_name: row.campaign_name || '',
        status: row.status,
        remark: row.remark || '',
        notes: row.notes || '',
        created_at: new Date(row.created_at).toISOString(),
      });
    }

    const filename = `auhiro-leads-${new Date().toISOString().slice(0, 10)}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    return res.end();
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/leads/:id
 * Fetch a single lead along with its notes and status history.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = uuidParamSchema.parse(req.params);

    const [leadRes, notesRes, historyRes] = await Promise.all([
      query(
        `SELECT l.*, u.name AS assigned_to_name
         FROM leads l
         LEFT JOIN users u ON l.assigned_to = u.id
         WHERE l.id = $1`,
        [id]
      ),
      query(
        `SELECT n.*, u.name AS added_by_name
         FROM notes n
         LEFT JOIN users u ON n.added_by = u.id
         WHERE n.lead_id = $1
         ORDER BY n.created_at DESC`,
        [id]
      ),
      query(
        `SELECT sh.*, u.name AS changed_by_name
         FROM status_history sh
         LEFT JOIN users u ON sh.changed_by = u.id
         WHERE sh.lead_id = $1
         ORDER BY sh.changed_at DESC`,
        [id]
      ),
    ]);

    if (!leadRes.rows[0]) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    return res.json({
      lead: leadRes.rows[0],
      notes: notesRes.rows,
      status_history: historyRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/leads
 * Manual lead entry (source = "Manual").
 */
router.post('/', async (req, res, next) => {
  const client = await getClient();
  try {
    const data = createLeadSchema.parse(req.body);
    const normalizedPhone = normalizePhone(data.phone);

    if (normalizedPhone.length < 7) {
      return res.status(400).json({ error: 'Phone number must contain at least 7 digits' });
    }

    const existing = await client.query('SELECT id FROM leads WHERE phone = $1', [normalizedPhone]);
    if (existing.rows[0]) {
      return res.status(409).json({
        error: 'A lead with this phone number already exists',
        existingLeadId: existing.rows[0].id,
      });
    }

    await client.query('BEGIN');

    const insertRes = await client.query(
      `INSERT INTO leads (
        name, phone, email, source, lead_type,
        campaign_name, ad_name, form_name, status, remark, assigned_to
      ) VALUES ($1, $2, $3, 'Manual', $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        data.name,
        normalizedPhone,
        data.email || null,
        data.lead_type,
        data.campaign_name || null,
        data.ad_name || null,
        data.form_name || null,
        data.status,
        data.remark || null,
        data.assigned_to || null,
      ]
    );

    const lead = insertRes.rows[0];

    await client.query(
      `INSERT INTO status_history (lead_id, old_status, new_status, changed_by)
       VALUES ($1, NULL, $2, $3)`,
      [lead.id, lead.status, req.user.id]
    );

    await client.query('COMMIT');
    return res.status(201).json({ lead });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

/**
 * PUT /api/leads/:id
 * Update lead_type, status, remark, assigned_to (and record status history on change).
 */
router.put('/:id', async (req, res, next) => {
  const client = await getClient();
  try {
    const { id } = uuidParamSchema.parse(req.params);
    const updates = updateLeadSchema.parse(req.body);

    await client.query('BEGIN');

    const currentRes = await client.query('SELECT * FROM leads WHERE id = $1 FOR UPDATE', [id]);
    const current = currentRes.rows[0];
    if (!current) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Lead not found' });
    }

    const nextLeadType = updates.lead_type ?? current.lead_type;
    const nextStatus = updates.status ?? current.status;
    const nextRemark = updates.remark !== undefined ? updates.remark : current.remark;
    const nextAssignedTo =
      updates.assigned_to !== undefined ? updates.assigned_to : current.assigned_to;
    const nextName = updates.name ?? current.name;
    const nextEmail = updates.email !== undefined ? updates.email || null : current.email;
    const nextCampaign =
      updates.campaign_name !== undefined ? updates.campaign_name : current.campaign_name;

    const updatedRes = await client.query(
      `UPDATE leads
       SET name = $1,
           email = $2,
           lead_type = $3,
           status = $4,
           remark = $5,
           assigned_to = $6,
           campaign_name = $7
       WHERE id = $8
       RETURNING *`,
      [
        nextName,
        nextEmail,
        nextLeadType,
        nextStatus,
        nextRemark,
        nextAssignedTo,
        nextCampaign,
        id,
      ]
    );

    if (nextStatus !== current.status) {
      await client.query(
        `INSERT INTO status_history (lead_id, old_status, new_status, changed_by)
         VALUES ($1, $2, $3, $4)`,
        [id, current.status, nextStatus, req.user.id]
      );
    }

    await client.query('COMMIT');
    return res.json({ lead: updatedRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    return next(err);
  } finally {
    client.release();
  }
});

/**
 * POST /api/leads/:id/notes
 * Add a note to a lead.
 */
router.post('/:id/notes', async (req, res, next) => {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    const { note_text } = createNoteSchema.parse(req.body);

    const leadCheck = await query('SELECT id FROM leads WHERE id = $1', [id]);
    if (!leadCheck.rows[0]) {
      return res.status(404).json({ error: 'Lead not found' });
    }

    const insertRes = await query(
      `INSERT INTO notes (lead_id, note_text, added_by)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [id, note_text, req.user.id]
    );

    return res.status(201).json({
      note: {
        ...insertRes.rows[0],
        added_by_name: req.user.name,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/leads/:id/notes
 * Get all notes for a lead.
 */
router.get('/:id/notes', async (req, res, next) => {
  try {
    const { id } = uuidParamSchema.parse(req.params);
    const result = await query(
      `SELECT n.*, u.name AS added_by_name
       FROM notes n
       LEFT JOIN users u ON n.added_by = u.id
       WHERE n.lead_id = $1
       ORDER BY n.created_at DESC`,
      [id]
    );

    return res.json({ notes: result.rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
