# TODO - PostgreSQL Migration Plan

## Steps
- [x] 1. Plan approved by user (PostgreSQL only)
- [x] 2. Update `package.json` - remove `sql.js`, add `pg` + `dotenv`
- [x] 3. Rewrite `database.js` - use PostgreSQL `Pool` (tables + seed data)
- [x] 4. Rewrite `server.js` - convert all routes to async/await PostgreSQL queries
- [x] 5. Add `.env` support for `DATABASE_URL`
- [x] 6. Update `README.md` with Neon + Glitch/Render deployment steps
- [x] 7. Run `npm install` to install new dependencies (pg + dotenv added, sql.js removed)
- [x] 8. Verify syntax of server.js and database.js
- [x] 9. Provide step-by-step free online deployment guide (Neon + Render)

