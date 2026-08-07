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

  const signupLink = document.getElementById('signupLink');

  if (role === 'admin') {
    title.textContent = 'Admin Login';
    subtitle.textContent = 'Enter your admin credentials';
    usernameLabel.textContent = 'Username';
    roleIcon.className = 'bi bi-shield-lock';
    loginBtn.className = 'btn btn-success btn-lg w-100';
    if (signupLink) {
      signupLink.classList.add('d-none');
    }
  } else {
    title.textContent = 'Worker Login';
    subtitle.textContent = 'Enter your phone number and password';
    usernameLabel.textContent = 'Phone Number';
    roleIcon.className = 'bi bi-person-badge';
    loginBtn.className = 'btn btn-primary btn-lg w-100';
    if (signupLink) {
      signupLink.classList.remove('d-none');
    }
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

// Signup Form Handler
document.addEventListener('DOMContentLoaded', function() {
  const signupForm = document.getElementById('signupForm');
  if (!signupForm) return;

  signupForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    const errorAlert = document.getElementById('errorAlert');
    const successAlert = document.getElementById('successAlert');
    const signupBtn = document.getElementById('signupBtn');
    
    // Clear previous alerts
    errorAlert.classList.add('d-none');
    successAlert.classList.add('d-none');

    // Validate password match
    if (password !== confirmPassword) {
      errorAlert.textContent = 'Passwords do not match';
      errorAlert.classList.remove('d-none');
      return;
    }

    // Validate phone number
    if (!/^\d{10}$/.test(phone)) {
      errorAlert.textContent = 'Please enter a valid 10-digit phone number';
      errorAlert.classList.remove('d-none');
      return;
    }

    signupBtn.disabled = true;
    signupBtn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Signing up...';

    try {
      const res = await fetch('/api/worker/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, password })
      });

      const data = await res.json();

      if (data.success) {
        successAlert.textContent = data.message || 'Registration successful!';
        successAlert.classList.remove('d-none');
        signupForm.reset();
        // Redirect to login after 2 seconds
        setTimeout(() => {
          window.location.href = '/login.html?role=worker';
        }, 2000);
      } else {
        errorAlert.textContent = data.error || 'Sign up failed';
        errorAlert.classList.remove('d-none');
      }
    } catch (err) {
      errorAlert.textContent = 'Connection error. Please try again.';
      errorAlert.classList.remove('d-none');
    } finally {
      signupBtn.disabled = false;
      signupBtn.innerHTML = '<i class="bi bi-person-plus"></i> Sign Up';
    }
  });
});

// Logout
async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/index.html';
}
