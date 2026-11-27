import bcrypt from 'bcryptjs';
import { pool, getClient } from './config/db.js';
import { normalizePhone } from './utils/phone.js';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@auhiro.com';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@1234';

const SAMPLE_LEADS = [
  {
    name: 'Aarav Sharma',
    phone: '+91 98101 23456',
    email: 'aarav.sharma@example.com',
    source: 'Facebook',
    lead_type: 'Hot',
    campaign_name: 'AUHIRO SUVFest Q4',
    ad_name: 'X7 Turbo Test Drive Carousel',
    form_name: 'SUV Test Drive Lead Form',
    status: 'New',
    remark: 'Interested in AUHIRO X7 AWD automatic',
    note: 'Submitted lead form at 10:15 AM requesting weekend test drive.',
  },
  {
    name: 'Priya Nair',
    phone: '+91 98202 34567',
    email: 'priya.nair@example.com',
    source: 'Instagram',
    lead_type: 'Hot',
    campaign_name: 'AUHIRO EV Launch',
    ad_name: 'Volt-E Zero Downpayment Reel',
    form_name: 'EV Launch Booking Form',
    status: 'Booked',
    remark: 'Booked Volt-E Pearl White, loan approved',
    note: 'Paid booking token of Rs 25,000. Delivery scheduled next Friday.',
  },
  {
    name: 'Rohan Verma',
    phone: '+91 98303 45678',
    email: 'rohan.verma@example.com',
    source: 'WhatsApp',
    lead_type: 'Warm',
    campaign_name: 'Click-to-WhatsApp Promo',
    ad_name: 'Sedan Exchange Bonus',
    form_name: null,
    status: 'Contacted',
    remark: 'Hi, what is the on-road price for AUHIRO Aura VX?',
    note: 'Sent brochure and EMI sheet on WhatsApp.',
  },
  {
    name: 'Sneha Kulkarni',
    phone: '+91 98404 56789',
    email: 'sneha.k@example.com',
    source: 'Manual',
    lead_type: 'Hot',
    campaign_name: 'Showroom Walk-in',
    ad_name: null,
    form_name: null,
    status: 'Visited',
    remark: 'Test drove Aura ZX with family',
    note: 'Evaluating exchange value for 2019 hatchback.',
  },
  {
    name: 'Vikram Patel',
    phone: '+91 98505 67890',
    email: 'vikram.patel@example.com',
    source: 'Facebook',
    lead_type: 'Warm',
    campaign_name: 'AUHIRO SUVFest Q4',
    ad_name: 'X7 Family Edition Video',
    form_name: 'SUV Test Drive Lead Form',
    status: 'Follow-up',
    remark: 'Asked to call back after salary credit on 1st',
    note: 'Follow-up call scheduled for 1st of next month at 11 AM.',
  },
  {
    name: 'Ananya Iyer',
    phone: '+91 98606 78901',
    email: 'ananya.iyer@example.com',
    source: 'Instagram',
    lead_type: 'Cold',
    campaign_name: 'AUHIRO Compact City',
    ad_name: 'Pulse Hatchback Story Ad',
    form_name: 'Compact City Inquiry',
    status: 'Lost',
    remark: 'Bought a used vehicle locally',
    note: 'Closed as Lost - purchased pre-owned car.',
  },
  {
    name: 'Kabir Mehta',
    phone: '+91 98707 89012',
    email: 'kabir.mehta@example.com',
    source: 'WhatsApp',
    lead_type: 'Hot',
    campaign_name: 'Click-to-WhatsApp EV',
    ad_name: 'Volt-E Range Showcase',
    form_name: null,
    status: 'Visited',
    remark: 'Can I test drive Volt-E today at 4 PM?',
    note: 'Completed 15km test drive. Very positive on regenerative braking.',
  },
  {
    name: 'Meera Reddy',
    phone: '+91 98808 90123',
    email: 'meera.reddy@example.com',
    source: 'Facebook',
    lead_type: 'Hot',
    campaign_name: 'Year-End Clearance',
    ad_name: 'Flat 60k Exchange Offer',
    form_name: 'Clearance Offer Form',
    status: 'Booked',
    remark: 'Booked AUHIRO X5 Diesel Manual',
    note: 'RC copy collected for exchange bonus.',
  },
  {
    name: 'Arjun Deshmukh',
    phone: '+91 98909 01234',
    email: 'arjun.d@example.com',
    source: 'Manual',
    lead_type: 'Warm',
    campaign_name: 'Corporate Tie-up',
    ad_name: null,
    form_name: null,
    status: 'Contacted',
    remark: 'Referred by existing AUHIRO owner',
    note: 'Shared corporate discount eligibility details.',
  },
  {
    name: 'Divya Krishnan',
    phone: '+91 97111 22334',
    email: 'divya.k@example.com',
    source: 'Instagram',
    lead_type: 'Warm',
    campaign_name: 'AUHIRO EV Launch',
    ad_name: 'Volt-E Charging Network',
    form_name: 'EV Launch Booking Form',
    status: 'Follow-up',
    remark: 'Checking apartment society charger installation',
    note: 'Shared home charger installation partner contact.',
  },
  {
    name: 'Siddharth Joshi',
    phone: '+91 97222 33445',
    email: 'siddharth.j@example.com',
    source: 'WhatsApp',
    lead_type: 'Cold',
    campaign_name: 'Click-to-WhatsApp Promo',
    ad_name: 'Pulse EMI 8999',
    form_name: null,
    status: 'New',
    remark: 'Send EMI breakup for Pulse base model',
    note: 'New WhatsApp inquiry awaiting telecaller call.',
  },
  {
    name: 'Neha Kapoor',
    phone: '+91 97333 44556',
    email: 'neha.kapoor@example.com',
    source: 'Facebook',
    lead_type: 'Hot',
    campaign_name: 'AUHIRO SUVFest Q4',
    ad_name: 'X7 Sunroof Edition',
    form_name: 'SUV Test Drive Lead Form',
    status: 'Booked',
    remark: 'Booked X7 Top Trim Midnight Black',
    note: 'Insurance and accessories finalized.',
  },
  {
    name: 'Rahul Bose',
    phone: '+91 97444 55667',
    email: 'rahul.bose@example.com',
    source: 'Manual',
    lead_type: 'Cold',
    campaign_name: 'Mall Kiosk',
    ad_name: null,
    form_name: null,
    status: 'Lost',
    remark: 'Postponed purchase by 6 months',
    note: 'Will re-engage in Q2.',
  },
  {
    name: 'Pooja Malhotra',
    phone: '+91 97555 66778',
    email: 'pooja.m@example.com',
    source: 'Instagram',
    lead_type: 'Hot',
    campaign_name: 'AUHIRO Aura Luxury',
    ad_name: 'Aura Leather Interior Reel',
    form_name: 'Aura VIP Preview',
    status: 'New',
    remark: 'Wants automatic transmission quote',
    note: 'Fresh Instagram Lead Ad submission.',
  },
  {
    name: 'Karan Singhania',
    phone: '+91 97666 77889',
    email: 'karan.s@example.com',
    source: 'WhatsApp',
    lead_type: 'Warm',
    campaign_name: 'Click-to-WhatsApp Fleet',
    ad_name: 'AUHIRO Fleet Solutions',
    form_name: null,
    status: 'Contacted',
    remark: 'Looking for 3 sedans for executive travel',
    note: 'Escalated to fleet sales desk.',
  },
  {
    name: 'Ishita Banerjee',
    phone: '+91 97777 88990',
    email: 'ishita.b@example.com',
    source: 'Facebook',
    lead_type: 'Warm',
    campaign_name: 'Year-End Clearance',
    ad_name: 'Aura Festive Offer',
    form_name: 'Clearance Offer Form',
    status: 'Follow-up',
    remark: 'Comparing Aura vs competitor sedan',
    note: 'Sent comparison sheet highlighting 6 airbags and ADAS.',
  },
  {
    name: 'Manish Tiwari',
    phone: '+91 97888 99001',
    email: 'manish.t@example.com',
    source: 'Manual',
    lead_type: 'Hot',
    campaign_name: 'Phone Inquiry',
    ad_name: null,
    form_name: null,
    status: 'Visited',
    remark: 'Visited showroom for X5 valuation',
    note: 'Ready to book if waiting period is under 2 weeks.',
  },
  {
    name: 'Riya Chatterjee',
    phone: '+91 97999 00112',
    email: 'riya.c@example.com',
    source: 'Instagram',
    lead_type: 'Warm',
    campaign_name: 'AUHIRO Compact City',
    ad_name: 'Pulse Mileage Challenge',
    form_name: 'Compact City Inquiry',
    status: 'New',
    remark: 'Interested in CNG variant availability',
    note: 'Fresh Instagram lead.',
  },
  {
    name: 'Aditya Rao',
    phone: '+91 96111 22334',
    email: 'aditya.rao@example.com',
    source: 'WhatsApp',
    lead_type: 'Hot',
    campaign_name: 'Click-to-WhatsApp EV',
    ad_name: 'Volt-E Subsidies',
    form_name: null,
    status: 'Booked',
    remark: 'Please reserve Volt-E Silver, coming with cheque',
    note: 'Booking confirmed via bank transfer.',
  },
  {
    name: 'Tanvi Saxena',
    phone: '+91 96222 33445',
    email: 'tanvi.s@example.com',
    source: 'Facebook',
    lead_type: 'Cold',
    campaign_name: 'AUHIRO Compact City',
    ad_name: 'Pulse Student Offer',
    form_name: 'Compact City Inquiry',
    status: 'Contacted',
    remark: 'Just checking prices for next year',
    note: 'Added to nurture list.',
  },
];

async function seed() {
  const client = await getClient();
  try {
    await client.query('BEGIN');

    // 1. Create Admin user
    const adminHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, LOWER($2), $3, 'admin')
       ON CONFLICT (email) DO NOTHING`,
      ['AUHIRO Admin', ADMIN_EMAIL, adminHash]
    );

    // 2. Create sample Telecaller user
    const teleHash = await bcrypt.hash('Tele@1234', 10);
    await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, LOWER($2), $3, 'telecaller')
       ON CONFLICT (email) DO NOTHING`,
      ['Alex Telecaller', 'telecaller@auhiro.com', teleHash]
    );

    const adminRes = await client.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [
      ADMIN_EMAIL,
    ]);
    const teleRes = await client.query(
      "SELECT id FROM users WHERE LOWER(email) = 'telecaller@auhiro.com'"
    );

    const adminId = adminRes.rows[0]?.id || null;
    const teleId = teleRes.rows[0]?.id || adminId;

    // 3. Insert 20 sample leads
    let insertedCount = 0;
    for (let i = 0; i < SAMPLE_LEADS.length; i++) {
      const item = SAMPLE_LEADS[i];
      const phone = normalizePhone(item.phone);
      const assignedTo = i % 2 === 0 ? teleId : adminId;

      const leadRes = await client.query(
        `INSERT INTO leads (
          name, phone, email, source, lead_type,
          campaign_name, ad_name, form_name, status, remark, assigned_to
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (phone) DO NOTHING
        RETURNING id, status`,
        [
          item.name,
          phone,
          item.email,
          item.source,
          item.lead_type,
          item.campaign_name,
          item.ad_name,
          item.form_name,
          item.status,
          item.remark,
          assignedTo,
        ]
      );

      if (leadRes.rows[0]) {
        insertedCount++;
        const lead = leadRes.rows[0];

        await client.query(
          `INSERT INTO status_history (lead_id, old_status, new_status, changed_by)
           VALUES ($1, NULL, $2, $3)`,
          [lead.id, lead.status, adminId]
        );

        if (item.note) {
          await client.query(
            `INSERT INTO notes (lead_id, note_text, added_by)
             VALUES ($1, $2, $3)`,
            [lead.id, item.note, assignedTo]
          );
        }
      }
    }

    await client.query('COMMIT');
    console.log(`Seed complete: admin=${ADMIN_EMAIL}, insertedLeads=${insertedCount}`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
