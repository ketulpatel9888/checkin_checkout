const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'attendance.db');

let db = null;

async function initDatabase() {
  const SQL = await initSqlJs();
  
  // Load existing database or create new one
  if (fs.existsSync(dbPath)) {
    const buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS workers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      worker_id INTEGER NOT NULL,
      check_in DATETIME,
      check_out DATETIME,
      check_in_lat REAL,
      check_in_lng REAL,
      check_out_lat REAL,
      check_out_lng REAL,
      date TEXT NOT NULL,
      status TEXT DEFAULT 'present',
      FOREIGN KEY (worker_id) REFERENCES workers(id)
    )
  `);

  // Migration: Add missing location columns to attendance table if they don't exist
  const attendanceColumns = db.exec("PRAGMA table_info(attendance)");
  if (attendanceColumns.length > 0) {
    const columns = attendanceColumns[0].values.map(row => row[1]);
    if (!columns.includes('check_in_lat')) {
      db.run("ALTER TABLE attendance ADD COLUMN check_in_lat REAL");
    }
    if (!columns.includes('check_in_lng')) {
      db.run("ALTER TABLE attendance ADD COLUMN check_in_lng REAL");
    }
    if (!columns.includes('check_out_lat')) {
      db.run("ALTER TABLE attendance ADD COLUMN check_out_lat REAL");
    }
    if (!columns.includes('check_out_lng')) {
      db.run("ALTER TABLE attendance ADD COLUMN check_out_lng REAL");
    }
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT UNIQUE NOT NULL,
      value TEXT NOT NULL
    )
  `);

  // Seed default settings if not exists
  const breakSetting = db.exec("SELECT id FROM settings WHERE key = 'break_duration'");
  if (breakSetting.length === 0 || breakSetting[0].values.length === 0) {
    db.run("INSERT INTO settings (key, value) VALUES (?, ?)", ['break_duration', '30']);
  }

  // Seed default admin if not exists
  const adminResult = db.exec('SELECT id FROM admins WHERE username = \'admin\'');
  if (adminResult.length === 0 || adminResult[0].values.length === 0) {
    const hashedPassword = bcrypt.hashSync('admin123', 10);
    db.run('INSERT INTO admins (username, password) VALUES (?, ?)', ['admin', hashedPassword]);
    console.log('Default admin created: admin / admin123');
  }

  // Seed sample workers if none exist
  const workerResult = db.exec('SELECT COUNT(*) as count FROM workers');
  const workerCount = workerResult[0].values[0][0];
  
  if (workerCount === 0) {
    const sampleWorkers = [
      { name: 'Rajesh Patel', phone: '9876543210', password: 'worker123' },
      { name: 'Amit Shah', phone: '9876543211', password: 'worker123' },
      { name: 'Vikram Singh', phone: '9876543212', password: 'worker123' },
      { name: 'Dinesh Kumar', phone: '9876543213', password: 'worker123' },
      { name: 'Suresh Reddy', phone: '9876543214', password: 'worker123' }
    ];

    const today = new Date().toISOString().split('T')[0];

    sampleWorkers.forEach((worker, index) => {
      const hashedPassword = bcrypt.hashSync(worker.password, 10);
      db.run('INSERT INTO workers (name, phone, password) VALUES (?, ?, ?)', [worker.name, worker.phone, hashedPassword]);
      
      // Get the last inserted id
      const result = db.exec('SELECT last_insert_rowid()');
      const workerId = result[0].values[0][0];

      // Add sample attendance for today (some checked in, some not)
      if (index < 3) {
        const checkIn = new Date();
        checkIn.setHours(8 + index, 30, 0);
        db.run('INSERT INTO attendance (worker_id, check_in, check_out, date, status) VALUES (?, ?, ?, ?, ?)', 
          [workerId, checkIn.toISOString(), null, today, 'present']);
      }
    });

    console.log('Sample workers created with password: worker123');
  }

  // Save database to file
  saveDatabase();
  console.log('Database initialized successfully!');
  
  return db;
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  }
}

// Helper functions for database operations
function prepare(sql) {
  return {
    get: function(params) {
      const stmt = db.prepare(sql);
      if (params) {
        stmt.bind(params);
      }
      if (stmt.step()) {
        const columns = stmt.getColumnNames();
        const values = stmt.get();
        const result = {};
        columns.forEach((col, i) => {
          result[col] = values[i];
        });
        stmt.free();
        return result;
      }
      stmt.free();
      return undefined;
    },
    all: function(params) {
      const results = [];
      const stmt = db.prepare(sql);
      if (params) {
        stmt.bind(params);
      }
      while (stmt.step()) {
        const columns = stmt.getColumnNames();
        const values = stmt.get();
        const result = {};
        columns.forEach((col, i) => {
          result[col] = values[i];
        });
        results.push(result);
      }
      stmt.free();
      return results;
    },
    run: function(params) {
      if (params) {
        db.run(sql, params);
      } else {
        db.run(sql);
      }
      saveDatabase();
      return { lastInsertRowid: db.exec('SELECT last_insert_rowid()')[0].values[0][0] };
    }
  };
}

module.exports = { initDatabase, saveDatabase, prepare };
