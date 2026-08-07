const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
const { initDatabase, prepare } = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: 'attendance-app-secret-key-2024',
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

// Worker signup
app.post('/api/worker/signup', (req, res) => {
  const { name, phone, password } = req.body;

  if (!name || !phone || !password) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  if (!/^\d{10}$/.test(phone)) {
    return res.status(400).json({ error: 'Phone number must be 10 digits' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    // Check if phone already exists
    const existing = prepare('SELECT id FROM workers WHERE phone = ?').get([phone]);
    if (existing) {
      return res.status(400).json({ error: 'This phone number is already registered' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = prepare('INSERT INTO workers (name, phone, password, is_active) VALUES (?, ?, ?, 1)')
      .run([name, phone, hashedPassword]);
    
    res.json({ success: true, message: 'Registration successful! Please login.', id: result.lastInsertRowid });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

app.post('/api/login', (req, res) => {
  const { username, password, role } = req.body;

  if (role === 'admin') {
    const admin = prepare('SELECT * FROM admins WHERE username = ?').get([username]);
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
    const worker = prepare('SELECT * FROM workers WHERE phone = ? AND is_active = 1').get([username]);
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

// Helper function to get break duration from settings
function getBreakDuration() {
  const setting = prepare("SELECT value FROM settings WHERE key = 'break_duration'").get();
  return setting ? parseInt(setting.value) || 0 : 0;
}

// Helper function to calculate hours with break deduction
function calculateHours(checkInTime, checkOutTime) {
  const checkIn = new Date(checkInTime);
  const checkOut = new Date(checkOutTime);
  const rawHours = (checkOut - checkIn) / (1000 * 60 * 60);
  const breakMinutes = getBreakDuration();
  const breakHours = breakMinutes / 60;
  const netHours = Math.max(0, rawHours - breakHours);
  return netHours.toFixed(2);
}

// Check-in
app.post('/api/worker/checkin', requireAuth, (req, res) => {
  if (req.session.user.role !== 'worker') {
    return res.status(403).json({ error: 'Only workers can check in' });
  }

  const workerId = req.session.user.id;
  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toISOString();
  const { latitude, longitude } = req.body;

  // Check if already checked in today
  const existing = prepare('SELECT * FROM attendance WHERE worker_id = ? AND date = ?').get([workerId, today]);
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
    prepare('UPDATE attendance SET check_in = ?, check_in_lat = ?, check_in_lng = ? WHERE id = ?').run([now, latitude || null, longitude || null, existing.id]);
  } else {
    prepare('INSERT INTO attendance (worker_id, check_in, check_in_lat, check_in_lng, date, status) VALUES (?, ?, ?, ?, ?, ?)').run([workerId, now, latitude || null, longitude || null, today, 'present']);
  }

  res.json({ success: true, message: 'Check-in successful!', time: now });
});

// Check-out
app.post('/api/worker/checkout', requireAuth, (req, res) => {
  if (req.session.user.role !== 'worker') {
    return res.status(403).json({ error: 'Only workers can check out' });
  }

  const workerId = req.session.user.id;
  const today = new Date().toISOString().split('T')[0];
  const now = new Date().toISOString();
  const { latitude, longitude } = req.body;

  const record = prepare('SELECT * FROM attendance WHERE worker_id = ? AND date = ?').get([workerId, today]);
  if (!record) {
    return res.json({ error: 'You have not checked in today' });
  }
  if (record.check_out) {
    return res.json({ error: 'You have already checked out today' });
  }

  prepare('UPDATE attendance SET check_out = ?, check_out_lat = ?, check_out_lng = ? WHERE id = ?').run([now, latitude || null, longitude || null, record.id]);

  // Calculate hours worked (with break deduction)
  const hours = calculateHours(record.check_in, now);

  res.json({ success: true, message: 'Check-out successful!', hours: hours, time: now });
});

// Worker's today status
app.get('/api/worker/today', requireAuth, (req, res) => {
  if (req.session.user.role !== 'worker') {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const workerId = req.session.user.id;
  const today = new Date().toISOString().split('T')[0];

  const record = prepare('SELECT * FROM attendance WHERE worker_id = ? AND date = ?').get([workerId, today]);
  
  let status = 'not_checked_in';
  let checkInTime = null;
  let checkOutTime = null;
  let hoursWorked = null;
  let checkInLat = null;
  let checkInLng = null;
  let checkOutLat = null;
  let checkOutLng = null;

  if (record) {
    if (record.check_in) {
      status = 'checked_in';
      checkInTime = record.check_in;
      checkInLat = record.check_in_lat;
      checkInLng = record.check_in_lng;
    }
    if (record.check_out) {
      status = 'checked_out';
      checkOutTime = record.check_out;
      checkOutLat = record.check_out_lat;
      checkOutLng = record.check_out_lng;
      hoursWorked = calculateHours(record.check_in, record.check_out);
    }
  }

  res.json({ status, checkInTime, checkOutTime, hoursWorked, checkInLat, checkInLng, checkOutLat, checkOutLng });
});

// Worker's attendance report
app.get('/api/worker/report', requireAuth, (req, res) => {
  if (req.session.user.role !== 'worker') {
    return res.status(403).json({ error: 'Unauthorized' });
  }

  const workerId = req.session.user.id;
  const { startDate, endDate } = req.query;

  let query = 'SELECT * FROM attendance WHERE worker_id = ?';
  let params = [workerId];

  if (startDate && endDate) {
    query += ' AND date BETWEEN ? AND ?';
    params.push(startDate, endDate);
  }

  query += ' ORDER BY date DESC, check_in DESC';

  const records = prepare(query).all(params);

  const report = records.map(record => {
    let hours = null;
    if (record.check_in && record.check_out) {
      hours = calculateHours(record.check_in, record.check_out);
    }
    return {
      id: record.id,
      date: record.date,
      checkIn: record.check_in,
      checkOut: record.check_out,
      checkInLat: record.check_in_lat,
      checkInLng: record.check_in_lng,
      checkOutLat: record.check_out_lat,
      checkOutLng: record.check_out_lng,
      hoursWorked: hours,
      status: record.status
    };
  });

  // Calculate total hours
  const totalHours = report.reduce((sum, r) => sum + (parseFloat(r.hoursWorked) || 0), 0).toFixed(2);

  res.json({ records: report, totalHours });
});

// ============ ADMIN ROUTES ============

// Get all workers
app.get('/api/admin/workers', requireAdmin, (req, res) => {
  const workers = prepare('SELECT id, name, phone, is_active, created_at FROM workers ORDER BY name').all();
  res.json({ workers });
});

// Add new worker
app.post('/api/admin/workers', requireAdmin, (req, res) => {
  const { name, phone, password } = req.body;
  if (!name || !phone || !password) {
    return res.status(400).json({ error: 'All fields required' });
  }
  try {
    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = prepare('INSERT INTO workers (name, phone, password) VALUES (?, ?, ?)').run([name, phone, hashedPassword]);
    res.json({ success: true, id: result.lastInsertRowid });
  } catch (err) {
    res.status(400).json({ error: 'Phone number already exists' });
  }
});

// Toggle worker active status
app.put('/api/admin/workers/:id/toggle', requireAdmin, (req, res) => {
  const worker = prepare('SELECT is_active FROM workers WHERE id = ?').get([req.params.id]);
  if (!worker) return res.status(404).json({ error: 'Worker not found' });
  
  prepare('UPDATE workers SET is_active = ? WHERE id = ?').run([worker.is_active ? 0 : 1, req.params.id]);
  res.json({ success: true });
});

// Delete worker
app.delete('/api/admin/workers/:id', requireAdmin, (req, res) => {
  prepare('DELETE FROM attendance WHERE worker_id = ?').run([req.params.id]);
  prepare('DELETE FROM workers WHERE id = ?').run([req.params.id]);
  res.json({ success: true });
});

// Admin reports - attendance of all workers
app.get('/api/admin/reports', requireAdmin, (req, res) => {
  const { startDate, endDate } = req.query;

  let query = `
    SELECT w.id as worker_id, w.name, w.phone, 
           a.id as attendance_id, a.check_in, a.check_out, a.check_in_lat, a.check_in_lng, a.check_out_lat, a.check_out_lng, a.date, a.status
    FROM workers w
    LEFT JOIN attendance a ON w.id = a.worker_id
    WHERE 1=1
  `;
  let params = [];

  if (startDate && endDate) {
    query += ' AND a.date BETWEEN ? AND ?';
    params.push(startDate, endDate);
  }

  query += ' ORDER BY w.name, a.date DESC';

  const rows = prepare(query).all(params);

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
        hours = calculateHours(row.check_in, row.check_out);
        workerMap[row.worker_id].totalHours += parseFloat(hours);
      }
      workerMap[row.worker_id].totalDays++;
      workerMap[row.worker_id].records.push({
        date: row.date,
        checkIn: row.check_in,
        checkOut: row.check_out,
        checkInLat: row.check_in_lat,
        checkInLng: row.check_in_lng,
        checkOutLat: row.check_out_lat,
        checkOutLng: row.check_out_lng,
        hoursWorked: hours,
        status: row.status
      });
    }
  });

  Object.values(workerMap).forEach(w => {
    w.totalHours = w.totalHours.toFixed(2);
  });

  const breakDuration = getBreakDuration();

  res.json({ workers: Object.values(workerMap), breakDuration });
});

// Live attendance status
app.get('/api/admin/live', requireAdmin, (req, res) => {
  const today = new Date().toISOString().split('T')[0];

  const totalWorkers = prepare('SELECT COUNT(*) as count FROM workers WHERE is_active = 1').get();
  const checkedInToday = prepare(`
    SELECT COUNT(DISTINCT worker_id) as count 
    FROM attendance 
    WHERE date = ? AND check_in IS NOT NULL AND check_out IS NULL
  `).get([today]);
  const checkedOutToday = prepare(`
    SELECT COUNT(DISTINCT worker_id) as count 
    FROM attendance 
    WHERE date = ? AND check_in IS NOT NULL AND check_out IS NOT NULL
  `).get([today]);
  const notArrived = totalWorkers.count - checkedInToday.count - checkedOutToday.count;

  const workers = prepare(`
    SELECT w.id, w.name, w.phone, 
           a.check_in, a.check_out, a.check_in_lat, a.check_in_lng, a.check_out_lat, a.check_out_lng, a.status as attendance_status
    FROM workers w
    LEFT JOIN attendance a ON w.id = a.worker_id AND a.date = ?
    WHERE w.is_active = 1
    ORDER BY w.name
  `).all([today]);

  const workerStatus = workers.map(w => {
    let status = 'not_arrived';
    let checkIn = null;
    let checkOut = null;
    let checkInLat = null;
    let checkInLng = null;
    let checkOutLat = null;
    let checkOutLng = null;
    if (w.check_in) {
      status = 'checked_in';
      checkIn = w.check_in;
      checkInLat = w.check_in_lat;
      checkInLng = w.check_in_lng;
    }
    if (w.check_out) {
      status = 'checked_out';
      checkOut = w.check_out;
      checkOutLat = w.check_out_lat;
      checkOutLng = w.check_out_lng;
    }
    return {
      id: w.id,
      name: w.name,
      phone: w.phone,
      status,
      checkIn,
      checkOut,
      checkInLat,
      checkInLng,
      checkOutLat,
      checkOutLng
    };
  });

  res.json({
    totalWorkers: totalWorkers.count,
    checkedIn: checkedInToday.count,
    checkedOut: checkedOutToday.count,
    notArrived: notArrived,
    workers: workerStatus
  });
});

// ============ SETTINGS ROUTES ============

// Get settings
app.get('/api/admin/settings', requireAdmin, (req, res) => {
  const settings = prepare('SELECT * FROM settings').all();
  const settingsObj = {};
  settings.forEach(s => {
    settingsObj[s.key] = s.value;
  });
  res.json({ settings: settingsObj });
});

// Update break duration setting
app.put('/api/admin/settings/break-duration', requireAdmin, (req, res) => {
  const { minutes } = req.body;
  const breakMinutes = parseInt(minutes);
  if (isNaN(breakMinutes) || breakMinutes < 0 || breakMinutes > 480) {
    return res.status(400).json({ error: 'Break duration must be between 0 and 480 minutes' });
  }
  
  const existing = prepare("SELECT id FROM settings WHERE key = 'break_duration'").get();
  if (existing) {
    prepare("UPDATE settings SET value = ? WHERE key = 'break_duration'").run([String(breakMinutes)]);
  } else {
    prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(['break_duration', String(breakMinutes)]);
  }
  res.json({ success: true, breakDuration: breakMinutes });
});

// ============ START SERVER ============

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Admin login: admin / admin123`);
  console.log(`Worker login: Use phone number (9876543210 to 9876543214) / worker123`);
});

