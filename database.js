const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// PostgreSQL connection pool
// Local default: postgres://postgres:postgres@localhost:5432/attendance
// Online: set DATABASE_URL in .env (e.g. Neon database URL)
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/attendance',
  ssl: process.env.DATABASE_URL ? { rejectUnauthorized: false } : false
});

async function initDatabase() {
  // Create tables
  await pool.query(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS workers (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS attendance (
      id SERIAL PRIMARY KEY,
      worker_id INTEGER NOT NULL,
      check_in TIMESTAMPTZ,
      check_out TIMESTAMPTZ,
      date TEXT NOT NULL,
      status TEXT DEFAULT 'present',
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    )
  `);

  // Seed default admin if not exists
  const adminRes = await pool.query(`SELECT id FROM admins WHERE username = 'admin'`);
  if (adminRes.rows.length === 0) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    await pool.query('INSERT INTO admins (username, password) VALUES ($1, $2)', ['admin', hashedPassword]);
    console.log('Default admin created: admin / admin123');
  }

  // Seed sample workers if none exist
  const workerRes = await pool.query('SELECT COUNT(*) as count FROM workers');
  const workerCount = parseInt(workerRes.rows[0].count);

  if (workerCount === 0) {
    const sampleWorkers = [
      { name: 'Rajesh Patel', phone: '9876543210', password: 'worker123' },
      { name: 'Amit Shah', phone: '9876543211', password: 'worker123' },
      { name: 'Vikram Singh', phone: '9876543212', password: 'worker123' },
      { name: 'Dinesh Kumar', phone: '9876543213', password: 'worker123' },
      { name: 'Suresh Reddy', phone: '9876543214', password: 'worker123' }
    ];

    const today = new Date().toISOString().split('T')[0];

    for (let i = 0; i < sampleWorkers.length; i++) {
      const worker = sampleWorkers[i];
      const hashedPassword = bcrypt.hashSync(worker.password, 10);
      const insertRes = await pool.query(
        'INSERT INTO workers (name, phone, password) VALUES ($1, $2, $3) RETURNING id',
        [worker.name, worker.phone, hashedPassword]
      );
      const workerId = insertRes.rows[0].id;

      // Add sample attendance for today (some checked in, some not)
      if (i < 3) {
        const checkIn = new Date();
        checkIn.setHours(8 + i, 30, 0);
        await pool.query(
          'INSERT INTO attendance (worker_id, check_in, check_out, date, status) VALUES ($1, $2, NULL, $3, $4)',
          [workerId, checkIn.toISOString(), today, 'present']
        );
      }
    }

    console.log('Sample workers created with password: worker123');
  }

  console.log('Database initialized successfully!');
}

module.exports = { initDatabase, pool };

