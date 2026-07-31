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

## Tech Stack

- Node.js + Express.js
- PostgreSQL (via `pg` driver)
- Bootstrap 5
- Vanilla JavaScript

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Set up PostgreSQL database (local):
   - Install PostgreSQL on your computer
   - Create a database named `attendance`
   - Default connection: `postgres://postgres:postgres@localhost:5432/attendance`
   - OR copy `.env.example` to `.env` and set your own `DATABASE_URL`

3. Start the server:
   ```bash
   npm start
   ```

4. Open http://localhost:3000 in your browser

## Online Deployment (Free - Data Safe)

The app now uses **PostgreSQL** so your data stays permanent even when the server restarts.

### Step 1: Create Free PostgreSQL Database (Neon - no credit card needed)

1. Go to **https://neon.tech** and sign up (free)
2. Click **"Create a project"**
   - Name: `attendance-db`
   - Region: choose closest to you
3. After creation, you will see a **connection string** like:
   ```
   postgresql://user:password@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
   ```
4. **Copy this connection string** — you will need it in Step 3

### Step 2: Put Code Online (GitHub)

1. Create a free account at **https://github.com**
2. Click **"New Repository"**, name it `attendance-app`, keep it **Public**
3. In VSCode Terminal, run:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/attendance-app.git
   git push -u origin main
   ```

### Step 3: Deploy App (Render - free)

1. Go to **https://render.com** and sign up
2. Click **"New +"** → **"Web Service"** → connect your GitHub repo
3. Configure:
   - **Build Command**: `npm install`
   - **Start Command**: `node server.js`
4. Click **"Environment"** tab → **"Add Environment Variable"**:
   - Key: `DATABASE_URL`
   - Value: *(paste the Neon connection string from Step 1)*
   - Add another: `SESSION_SECRET` = any long random text
5. Click **"Deploy"**
6. Wait 2-5 minutes → your app is live at `https://attendance-app.onrender.com`

Your data is stored in the Neon PostgreSQL database, so it will **never be lost** even when the server restarts.

## Project Structure

- `server.js` - Express server with all API routes
- `database.js` - PostgreSQL connection pool + table setup
- `public/` - Frontend HTML/CSS/JS files

