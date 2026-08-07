# Worker Sign-Up Feature - TODO

## Steps to Complete

- [x] 1. Add `POST /api/worker/signup` endpoint in `server.js`
- [x] 2. Create `public/register.html` - worker registration page
- [x] 3. Add signup form handler in `public/js/auth.js`
- [x] 4. Add "Worker Sign Up" link in `public/index.html`
- [x] 5. Add "Sign up here" link in `public/login.html`
- [x] 6. Test the signup flow
- [x] 7. Fix database migration for missing location columns (check_in_lat, check_in_lng, check_out_lat, check_out_lng)
- [x] 8. Verify admin live, admin reports, worker checkin/checkout work after migration

## Report & Settings Fixes

- [x] 1. Add breakDuration to admin reports API response in `server.js`
- [x] 2. Add break duration display card in `public/admin/reports.html`
- [x] 3. Auto-calculate date range days in admin reports page
- [x] 4. Improve error handling in admin reports `loadReports()`
- [x] 5. Auto-calculate date range days in worker report page
- [x] 6. Improve error handling in worker report `loadReport()`
