// Worker Dashboard
let workerData = null;

document.addEventListener('DOMContentLoaded', async function() {
  // Check auth
  const user = await checkAuth();
  if (!user || user.role !== 'worker') {
    window.location.href = '/login.html?role=worker';
    return;
  }
  
  workerData = user;
  document.getElementById('workerName').textContent = user.name;
  document.getElementById('workerDisplayName').textContent = user.name;
  document.getElementById('workerPhone').textContent = `Phone: ${user.phone}`;
  
  // Load today's status
  loadTodayStatus();
});

async function loadTodayStatus() {
  try {
    const res = await fetch('/api/worker/today');
    const data = await res.json();
    
    updateTodayUI(data);
  } catch (err) {
    console.error('Failed to load today status:', err);
  }
}

function updateTodayUI(data) {
  const statusBadge = document.getElementById('todayStatus');
  const checkInEl = document.getElementById('todayCheckIn');
  const checkOutEl = document.getElementById('todayCheckOut');
  const hoursEl = document.getElementById('todayHours');
  const checkinBtn = document.getElementById('checkinBtn');
  const checkoutBtn = document.getElementById('checkoutBtn');
  const locationEl = document.getElementById('todayLocation');
  
  // Show location info if available
  let locationText = 'Not captured';
  if (data.checkInLat && data.checkInLng) {
    locationText = `Check-in: ${data.checkInLat.toFixed(4)}, ${data.checkInLng.toFixed(4)}`;
    if (data.checkOutLat && data.checkOutLng) {
      locationText += ` | Check-out: ${data.checkOutLat.toFixed(4)}, ${data.checkOutLng.toFixed(4)}`;
    }
  }
  if (locationEl) {
    locationEl.textContent = locationText;
  }

  switch(data.status) {
    case 'not_checked_in':
      statusBadge.textContent = 'Not Checked In';
      statusBadge.className = 'badge bg-secondary';
      checkinBtn.disabled = false;
      checkoutBtn.disabled = true;
      break;
    case 'checked_in':
      statusBadge.textContent = 'Checked In';
      statusBadge.className = 'badge bg-primary';
      checkinBtn.disabled = true;
      checkinBtn.className = 'checkin-btn btn btn-success checked-in';
      checkinBtn.innerHTML = '<i class="bi bi-check-circle fs-1"></i><span>Checked In</span>';
      checkoutBtn.disabled = false;
      break;
    case 'checked_out':
      statusBadge.textContent = 'Checked Out';
      statusBadge.className = 'badge bg-warning text-dark';
      checkinBtn.disabled = true;
      checkoutBtn.disabled = true;
      checkoutBtn.className = 'checkin-btn btn btn-secondary';
      checkoutBtn.innerHTML = '<i class="bi bi-check-circle fs-1"></i><span>Completed</span>';
      break;
  }

  if (data.checkInTime) {
    const d = new Date(data.checkInTime);
    checkInEl.textContent = d.toLocaleTimeString();
  }
  if (data.checkOutTime) {
    const d = new Date(data.checkOutTime);
    checkOutEl.textContent = d.toLocaleTimeString();
  }
  if (data.hoursWorked) {
    hoursEl.textContent = data.hoursWorked;
  }
}

// Helper function to get current location
function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        });
      },
      (error) => {
        console.warn('Geolocation error:', error.message);
        resolve(null);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  });
}

async function checkIn() {
  const btn = document.getElementById('checkinBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Getting location...';

  try {
    // Get location first
    const location = await getCurrentLocation();
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Processing...';

    const body = location ? { latitude: location.latitude, longitude: location.longitude } : {};
    const res = await fetch('/api/worker/checkin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    
    const msgEl = document.getElementById('statusMessage');
    if (data.success) {
      msgEl.className = 'alert alert-success';
      msgEl.textContent = location ? '✅ Check-in successful! Location captured.' : '✅ Check-in successful! (Location not available)';
      msgEl.classList.remove('d-none');
      loadTodayStatus();
    } else {
      msgEl.className = 'alert alert-warning';
      msgEl.textContent = data.error || 'Check-in failed';
      msgEl.classList.remove('d-none');
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-box-arrow-in-right fs-1"></i><span>Check In</span>';
    }
  } catch (err) {
    const msgEl = document.getElementById('statusMessage');
    msgEl.className = 'alert alert-danger';
    msgEl.textContent = 'Connection error. Please try again.';
    msgEl.classList.remove('d-none');
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-box-arrow-in-right fs-1"></i><span>Check In</span>';
  }
}

async function checkOut() {
  const btn = document.getElementById('checkoutBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Getting location...';

  try {
    // Get location first
    const location = await getCurrentLocation();
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Processing...';

    const body = location ? { latitude: location.latitude, longitude: location.longitude } : {};
    const res = await fetch('/api/worker/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    
    const msgEl = document.getElementById('statusMessage');
    if (data.success) {
      msgEl.className = 'alert alert-success';
      msgEl.textContent = `✅ Check-out successful! Total hours worked: ${data.hours} hours`;
      msgEl.classList.remove('d-none');
      loadTodayStatus();
    } else {
      msgEl.className = 'alert alert-warning';
      msgEl.textContent = data.error || 'Check-out failed';
      msgEl.classList.remove('d-none');
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-box-arrow-right fs-1"></i><span>Check Out</span>';
    }
  } catch (err) {
    const msgEl = document.getElementById('statusMessage');
    msgEl.className = 'alert alert-danger';
    msgEl.textContent = 'Connection error. Please try again.';
    msgEl.classList.remove('d-none');
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-box-arrow-right fs-1"></i><span>Check Out</span>';
  }
}
