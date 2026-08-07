// Admin Dashboard
let adminData = null;

document.addEventListener('DOMContentLoaded', async function() {
  const user = await checkAuth();
  if (!user || user.role !== 'admin') {
    window.location.href = '/login.html?role=admin';
    return;
  }
  
  adminData = user;
  document.getElementById('adminName').textContent = user.username;
  
  // Load live preview stats
  loadLivePreview();
});

async function loadLivePreview() {
  try {
    const res = await fetch('/api/admin/live');
    const data = await res.json();
    
    document.getElementById('totalWorkers').textContent = data.totalWorkers;
    document.getElementById('checkedIn').textContent = data.checkedIn;
    document.getElementById('notArrived').textContent = data.notArrived;
    document.getElementById('checkedOut').textContent = data.checkedOut;
  } catch (err) {
    console.error('Failed to load preview:', err);
  }
}
