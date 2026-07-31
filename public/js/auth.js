// Auth Check
async function checkAuth() {
  try {
    const res = await fetch('/api/me');
    const data = await res.json();
    return data.user;
  } catch (err) {
    console.error('Auth check failed:', err);
    return null;
  }
}

// Login Form Handler
document.addEventListener('DOMContentLoaded', function() {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  // Get role from URL
  const params = new URLSearchParams(window.location.search);
  const role = params.get('role') || 'admin';

  // Update UI based on role
  const title = document.getElementById('loginTitle');
  const subtitle = document.getElementById('loginSubtitle');
  const usernameLabel = document.getElementById('usernameLabel');
  const roleIcon = document.getElementById('roleIcon');
  const loginBtn = document.getElementById('loginBtn');

  if (role === 'admin') {
    title.textContent = 'Admin Login';
    subtitle.textContent = 'Enter your admin credentials';
    usernameLabel.textContent = 'Username';
    roleIcon.className = 'bi bi-shield-lock';
    loginBtn.className = 'btn btn-success btn-lg w-100';
  } else {
    title.textContent = 'Worker Login';
    subtitle.textContent = 'Enter your phone number and password';
    usernameLabel.textContent = 'Phone Number';
    roleIcon.className = 'bi bi-person-badge';
    loginBtn.className = 'btn btn-primary btn-lg w-100';
  }

  loginForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();
    const errorAlert = document.getElementById('errorAlert');
    
    loginBtn.disabled = true;
    loginBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Logging in...';

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, role })
      });

      const data = await res.json();

      if (data.success) {
        if (data.role === 'admin') {
          window.location.href = '/admin/dashboard.html';
        } else {
          window.location.href = '/worker/dashboard.html';
        }
      } else {
        errorAlert.textContent = data.error || 'Login failed';
        errorAlert.classList.remove('d-none');
      }
    } catch (err) {
      errorAlert.textContent = 'Connection error. Please try again.';
      errorAlert.classList.remove('d-none');
    } finally {
      loginBtn.disabled = false;
      loginBtn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i> Login';
    }
  });
});

// Logout
async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/index.html';
}
