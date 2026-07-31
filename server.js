const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();
const { initDatabase, pool } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'attendance-app-secret-key-2024',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));

// Initialize database
let dbReady = false;
initDatabase().then(() => {
  dbReady = true;
  console.log('Database ready');
}).catch(err => {
  console.error('Database initialization failed:', err);
});

// Auth middleware
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== 'admin') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
}

// ============ AUTH ROUTES ============

app.post('/api/login', async (req, res) => {
  try {
    const { username, password, role } = req.body;

    if (role === 'admin') {
      const adminRes = await pool.query('SELECT * FROM admins WHERE username = $1', [username]);
      const admin = adminRes.rows[0];
      if (!admin) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      const validPass = bcrypt.compareSync(password, admin.password);
      if (!validPass) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      req.session.user = { id: admin.id, username: admin.username, role: 'admin' };
      return res.json({ success: true, role: 'admin', user: req.session.user });
    } else {
      // Worker login by phone
      const workerRes = await pool.query('SELECT * FROM workers WHERE phone = $1 AND is_active = 1', [username]);
      const worker = workerRes.rows[0];
      if (!worker) {
        return res.status(401).json({ error: 'Invalid credentials or worker not found' });
      }
      const validPass = bcrypt.compareSync(password, worker.password);
      if (!validPass) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      req.session.user = { id: worker.id, name: worker.name, phone: worker.phone, role: 'worker' };
      return res.json({ success: true, role: 'worker', user: req.session.user });
    }
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.post('/api/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});

app.get('/api/me', (req, res) => {
  if (req.session.user) {
    res.json({ user: req.session.user });
  } else {
    res.json({ user: null });
  }
});

// ============ WORKER ROUTES ============

// Check-in
app.post('/api/worker/checkin', requireAuth, async (req, res) => {
  try {
    if (req.session.user.role !== 'worker') {
      return res.status(403).json({ error: 'Only workers can check in' });
    }

    const workerId = req.session.user.id;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();

    // Check if already checked in today
    const existingRes = await pool.query('SELECT * FROM attendance WHERE worker_id = $1 AND date = $2', [workerId, today]);
    const existing = existingRes.rows[0];
    if (existing) {
      if (existing.check_in && !existing.check_out) {
        return res.json({ error: 'You are already checked in', status: 'checked_in' });
      }
      if (existing.check_in && existing.check_out) {
        return res.json({ error: 'You have already checked out today', status: 'completed' });
      }
    }

    // Insert or update attendance
    if (existing) {
      await pool.query('UPDATE attendance SET check_in = $1 WHERE id = $2', [now, existing.id]);
    } else {
      await pool.query('INSERT INTO attendance (worker_id, check_in, date, status) VALUES ($1, $2, $3, $4)', [workerId, now, today, 'present']);
    }

    res.json({ success: true, message: 'Check-in successful!', time: now });
  } catch (err) {
    console.error('Check-in error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Check-out
app.post('/api/worker/checkout', requireAuth, async (req, res) => {
  try {
    if (req.session.user.role !== 'worker') {
      return res.status(403).json({ error: 'Only workers can check out' });
    }

    const workerId = req.session.user.id;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date().toISOString();

    const recordRes = await pool.query('SELECT * FROM attendance WHERE worker_id = $1 AND date = $2', [workerId, today]);
    const record = recordRes.rows[0];
    if (!record) {
      return res.json({ error: 'You have not checked in today' });
    }
    if (record.check_out) {
      return res.json({ error: 'You have already checked out today' });
    }

    await pool.query('UPDATE attendance SET check_out = $1 WHERE id = $2', [now, record.id]);

    // Calculate hours worked
    const checkIn = new Date(record.check_in);
    const checkOut = new Date(now);
    const hours = ((checkOut - checkIn) / (1000 * 60 * 60)).toFixed(2);

    res.json({ success: true, message: 'Check-out successful!', hours: hours, time: now });
  } catch (err) {
    console.error('Check-out error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Worker's today status
app.get('/api/worker/today', requireAuth, async (req, res) => {
  try {
    if (req.session.user.role !== 'worker') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const workerId = req.session.user.id;
    const today = new Date().toISOString().split('T')[0];

    const recordRes = await pool.query('SELECT * FROM attendance WHERE worker_id = $1 AND date = $2', [workerId, today]);
    const record = recordRes.rows[0];

    let status = 'not_checked_in';
    let checkInTime = null;
    let checkOutTime = null;
    let hoursWorked = null;

    if (record) {
      if (record.check_in) {
        status = 'checked_in';
        checkInTime = record.check_in;
      }
      if (record.check_out) {
        status = 'checked_out';
        checkOutTime = record.check_out;
        const checkIn = new Date(record.check_in);
        const checkOut = new Date(record.check_out);
        hoursWorked = ((checkOut - checkIn) / (1000 * 60 * 60)).toFixed(2);
      }
    }

    res.json({ status, checkInTime, checkOutTime, hoursWorked });
  } catch (err) {
    console.error('Today status error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Worker's attendance report
app.get('/api/worker/report', requireAuth, async (req, res) => {
  try {
    if (req.session.user.role !== 'worker') {
      return res.status(403).json({ error: 'Unauthorized' });
    }

    const workerId = req.session.user.id;
    const { startDate, endDate } = req.query;

    let query = 'SELECT * FROM attendance WHERE worker_id = $1';
    let params = [workerId];
    let paramIndex = 2;

    if (startDate && endDate) {
      query += ` AND date BETWEEN $${paramIndex} AND $${paramIndex + 1}`;
      params.push(startDate, endDate);
      paramIndex += 2;
    }

    query += ' ORDER BY date DESC, check_in DESC';

    const recordsRes = await pool.query(query, params);
    const records = recordsRes.rows;

    const report = records.map(record => {
      let hours = null;
      if (record.check_in && record.check_out) {
        const checkIn = new Date(record.check_in);
        const checkOut = new Date(record.check_out);
        hours = ((checkOut - checkIn) / (1000 * 60 * 60)).toFixed(2);
      }
      return {
        id: record.id,
        date: record.date,
        checkIn: record.check_in,
        checkOut: record.check_out,
        hoursWorked: hours,
        status: record.status
      };
    });

    // Calculate total hours
    const totalHours = report.reduce((sum, r) => sum + (parseFloat(r.hoursWorked) || 0), 0).toFixed(2);

    res.json({ records: report, totalHours });
  } catch (err) {
    console.error('Worker report error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ============ ADMIN ROUTES ============

// Get all workers
app.get('/api/admin/workers', requireAdmin, async (req, res) => {
  try {
    const workersRes = await pool.query('SELECT id, name, phone, is_active, created_at FROM workers ORDER BY name');
    res.json({ workers: workersRes.rows });
  } catch (err) {
    console.error('Get workers error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add new worker
app.post('/api/admin/workers', requireAdmin, async (req, res) => {
  const { name, phone, password } = req.body;
  if (!name || !phone || !password) {
    return res.status(400).json({ error: 'All fields required' });
  }
  try {
    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = await pool.query(
      'INSERT INTO workers (name, phone, password) VALUES ($1, $2, $3) RETURNING id',
      [name, phone, hashedPassword]
    );
    res.json({ success: true, id: result.rows[0].id });
  } catch (err) {
    if (err.code === '23505') {
      res.status(400).json({ error: 'Phone number already exists' });
    } else {
      console.error('Add worker error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
});

// Toggle worker active status
app.put('/api/admin/workers/:id/toggle', requireAdmin, async (req, res) => {
  try {
    const workerRes = await pool.query('SELECT is_active FROM workers WHERE id = $1', [req.params.id]);
    const worker = workerRes.rows[0];
    if (!worker) return res.status(404).json({ error: 'Worker not found' });

    await pool.query('UPDATE workers SET is_active = $1 WHERE id = $2', [worker.is_active ? 0 : 1, req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Toggle worker error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete worker
app.delete('/api/admin/workers/:id', requireAdmin, async (req, res) => {
  try {
    await pool.query('DELETE FROM attendance WHERE worker_id = $1', [req.params.id]);
    await pool.query('DELETE FROM workers WHERE id = $1', [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    console.error('Delete worker error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Admin reports - attendance of all workers
app.get('/api/admin/reports', requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    let query = `
      SELECT w.id as worker_id, w.name, w.phone,
             a.id as attendance_id, a.check_in, a.check_out, a.date, a.status
      FROM workers w
      LEFT JOIN attendance a ON w.id = a.worker_id
      WHERE 1=1
    `;
    let params = [];
    let paramIndex = 1;

    if (startDate && endDate) {
      query += ` AND a.date BETWEEN $${paramIndex} AND $${paramIndex + 1}`;
      params.push(startDate, endDate);
      paramIndex += 2;
    }

    query += ' ORDER BY w.name, a.date DESC';

    const rowsRes = await pool.query(query, params);
    const rows = rowsRes.rows;

    // Group by worker
    const workerMap = {};
    rows.forEach(row => {
      if (!workerMap[row.worker_id]) {
        workerMap[row.worker_id] = {
          id: row.worker_id,
          name: row.name,
          phone: row.phone,
          totalHours: 0,
          totalDays: 0,
          records: []
        };
      }
      if (row.attendance_id) {
        let hours = null;
        if (row.check_in && row.check_out) {
          const checkIn = new Date(row.check_in);
          const checkOut = new Date(row.check_out);
          hours = ((checkOut - checkIn) / (1000 * 60 * 60)).toFixed(2);
          workerMap[row.worker_id].totalHours += parseFloat(hours);
        }
        workerMap[row.worker_id].totalDays++;
        workerMap[row.worker_id].records.push({
          date: row.date,
          checkIn: row.check_in,
          checkOut: row.check_out,
          hoursWorked: hours,
          status: row.status
        });
      }
    });

    Object.values(workerMap).forEach(w => {
      w.totalHours = w.totalHours.toFixed(2);
    });

    res.json({ workers: Object.values(workerMap) });
  } catch (err) {
    console.error('Admin reports error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// Live attendance status
app.get('/api/admin/live', requireAdmin, async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];

    const totalRes = await pool.query('SELECT COUNT(*) as count FROM workers WHERE is_active = 1');
    const checkedInRes = await pool.query(`
      SELECT COUNT(DISTINCT worker_id) as count
      FROM attendance
      WHERE date = $1 AND check_in IS NOT NULL AND check_out IS NULL
    `, [today]);
    const checkedOutRes = await pool.query(`
      SELECT COUNT(DISTINCT worker_id) as count
      FROM attendance
      WHERE date = $1 AND check_in IS NOT NULL AND check_out IS NOT NULL
    `, [today]);

    const totalWorkers = parseInt(totalRes.rows[0].count);
    const checkedInToday = parseInt(checkedInRes.rows[0].count);
    const checkedOutToday = parseInt(checkedOutRes.rows[0].count);
    const notArrived = totalWorkers - checkedInToday - checkedOutToday;

    const workersRes = await pool.query(`
      SELECT w.id, w.name, w.phone,
             a.check_in, a.check_out, a.status as attendance_status
      FROM workers w
      LEFT JOIN attendance a ON w.id = a.worker_id AND a.date = $1
      WHERE w.is_active = 1
      ORDER BY w.name
    `, [today]);

    const workerStatus = workersRes.rows.map(w => {
      let status = 'not_arrived';
      let checkIn = null;
      let checkOut = null;
      if (w.check_in) {
        status = 'checked_in';
        checkIn = w.check_in;
      }
      if (w.check_out) {
        status = 'checked_out';
        checkOut = w.check_out;
      }
      return {
        id: w.id,
        name: w.name,
        phone: w.phone,
        status,
        checkIn,
        checkOut
      };
    });

    res.json({
      totalWorkers,
      checkedIn: checkedInToday,
      checkedOut: checkedOutToday,
      notArrived,
      workers: workerStatus
    });
  } catch (err) {
    console.error('Live status error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// ============ START SERVER ============

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Admin login: admin / admin123`);
  console.log(`Worker login: Use phone number (9876543210 to 9876543214) / worker123`);
});

