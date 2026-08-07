# Attendance Management System

A web-based attendance management system for tracking worker check-ins, check-outs, and generating reports.

## Features

- **Worker Login** - Workers can login using their phone number
- **Check-in / Check-out** - Workers can mark their attendance
- **Worker Reports** - Workers can view their attendance history
- **Admin Dashboard** - Live view of worker attendance status
- **Admin Reports** - Generate attendance reports for all workers
- **Worker Management** - Add, activate/deactivate, delete workers

## Default Credentials

- **Admin**: username: `admin`, password: `admin123`
- **Workers**: Phone numbers: `9876543210` to `9876543214`, password: `worker123`

## Deployment Options

This app uses Node.js backend, so it cannot be deployed on GitHub Pages (static hosting only).

### Free Deployment Options:

1. **Render.com** (Recommended - Free)
   - Create account at https://render.com
   - Connect your GitHub repository
   - Create a new Web Service
   - Build command: `npm install`
   - Start command: `node server.js`
   - Set environment variable: `NODE_ENV=production`

2. **Railway.app** (Free tier)
   - Create account at https://railway.app
   - Connect GitHub repository
   - Deploy with Node.js template

3. **Vercel** (with serverless functions)
   - May require additional configuration

## Local Development

1. Install dependencies:
   
```bash
   npm install
   
```

2. Start the server:
   
```
bash
   npm start
   
```

3. Open http://localhost:3000 in your browser

## Tech Stack

- Node.js + Express.js
- SQLite (better-sqlite3)
- Bootstrap 5
- Vanilla JavaScript
