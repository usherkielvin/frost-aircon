/*
  FROST Aircon Services
  This script uses localStorage only for a classroom demo.
  There is no database connection.
*/

const ADMIN_ACCOUNT = {
  fullName: 'System Admin',
  email: 'admin@frost.com',
  password: 'admin123',
  role: 'admin',
  phone: '',
  address: ''
};

const DATA_VERSION = 'frost-clean-v1';

function setupDemoData() {
  if (localStorage.getItem('frost_version') !== DATA_VERSION) {
    localStorage.setItem('frost_users', JSON.stringify([ADMIN_ACCOUNT]));
    localStorage.setItem('frost_bookings', JSON.stringify([]));
    localStorage.setItem('frost_version', DATA_VERSION);
  }
}

function getUsers() {
  return JSON.parse(localStorage.getItem('frost_users')) || [];
}

function saveUsers(users) {
  localStorage.setItem('frost_users', JSON.stringify(users));
}

function getBookings() {
  return JSON.parse(localStorage.getItem('frost_bookings')) || [];
}

function saveBookings(bookings) {
  localStorage.setItem('frost_bookings', JSON.stringify(bookings));
}

function getSession() {
  const user = sessionStorage.getItem('frost_session');
  return user ? JSON.parse(user) : null;
}

function saveSession(user) {
  sessionStorage.setItem('frost_session', JSON.stringify(user));
}

function showMessage(id, text) {
  const box = document.getElementById(id);
  if (!box) return;

  box.textContent = text;
  box.style.display = 'block';
}

function cleanEmail(email) {
  return email.trim().toLowerCase();
}

function signupUser(event) {
  event.preventDefault();

  const form = event.target;
  const fullName = form.fullName.value.trim();
  const email = cleanEmail(form.email.value);
  const phone = form.phone.value.trim();
  const address = form.address.value.trim();
  const password = form.password.value;
  const confirmPassword = form.confirmPassword.value;

  if (password !== confirmPassword) {
    showMessage('signup-error', 'Passwords do not match.');
    return;
  }

  if (password.length < 8) {
    showMessage('signup-error', 'Password must be at least 8 characters.');
    return;
  }

  const users = getUsers();
  const emailTaken = users.some(user => user.email === email);

  if (emailTaken) {
    showMessage('signup-error', 'Email is already registered.');
    return;
  }

  users.push({
    fullName,
    email,
    phone,
    address,
    password,
    role: 'customer'
  });

  saveUsers(users);
  showMessage('signup-success', 'Account created. Redirecting to login...');

  setTimeout(() => {
    window.location.href = 'login.html';
  }, 1000);
}

function loginUser(event) {
  event.preventDefault();

  const form = event.target;
  const email = cleanEmail(form.email.value);
  const password = form.password.value;
  const user = getUsers().find(account => account.email === email && account.password === password);

  if (!user) {
    showMessage('login-error', 'Incorrect email or password.');
    return;
  }

  saveSession(user);
  showMessage('login-success', 'Login successful. Redirecting...');

  setTimeout(() => {
    window.location.href = user.role === 'admin' ? 'admin.html' : 'dashboard.html';
  }, 800);
}

function logoutUser() {
  sessionStorage.removeItem('frost_session');
  window.location.href = 'index.html';
}

function requireRole(role) {
  const user = getSession();

  if (!user) {
    window.location.href = 'login.html';
    return null;
  }

  if (user.role !== role) {
    window.location.href = user.role === 'admin' ? 'admin.html' : 'dashboard.html';
    return null;
  }

  return user;
}

function loadCustomerDashboard() {
  const user = requireRole('customer');
  if (!user) return;

  document.getElementById('customer-name').textContent = user.fullName;
  document.getElementById('booking-name').value = user.fullName;
  document.getElementById('booking-email').value = user.email;
  document.getElementById('booking-phone').value = user.phone;
  document.getElementById('booking-address').value = user.address;

  const dateInput = document.getElementById('booking-date');
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  dateInput.value = tomorrow.toISOString().split('T')[0];
  dateInput.min = new Date().toISOString().split('T')[0];

  displayCustomerBookings(user.email);
}

function submitBooking(event) {
  event.preventDefault();

  const user = getSession();
  const form = event.target;
  const bookings = getBookings();

  const newBooking = {
    id: 'FROST-' + Math.floor(1000 + Math.random() * 9000),
    customerName: user.fullName,
    email: user.email,
    phone: form.phone.value.trim(),
    address: form.address.value.trim(),
    serviceType: form.serviceType.value,
    airconType: form.airconType.value,
    date: form.date.value,
    time: form.time.value,
    description: form.description.value.trim() || 'No notes.',
    status: 'Pending'
  };

  bookings.unshift(newBooking);
  saveBookings(bookings);

  showMessage('booking-message', 'Your request has been submitted. Please wait for admin confirmation.');
  form.reset();
  loadCustomerDashboard();
}

function displayCustomerBookings(email) {
  const tableBody = document.getElementById('customer-bookings');
  const bookings = getBookings().filter(booking => booking.email === email);

  if (bookings.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="5" class="empty">No service requests yet.</td></tr>';
    return;
  }

  tableBody.innerHTML = bookings.map(booking => `
    <tr>
      <td><strong>${escapeText(booking.id)}</strong></td>
      <td>${escapeText(booking.serviceType)}<br><small>${escapeText(booking.airconType)}</small></td>
      <td>${formatDate(booking.date)}<br><small>${escapeText(booking.time)}</small></td>
      <td><span class="badge badge-${booking.status.toLowerCase()}">${escapeText(booking.status)}</span></td>
      <td><button class="button danger" type="button" onclick="deleteBooking('${booking.id}')">Delete</button></td>
    </tr>
  `).join('');
}

function deleteBooking(id) {
  const updatedBookings = getBookings().filter(booking => booking.id !== id);
  saveBookings(updatedBookings);

  const user = getSession();
  if (user) displayCustomerBookings(user.email);
}

function loadAdminDashboard() {
  const user = requireRole('admin');
  if (!user) return;

  displayAdminBookings();
}

function displayAdminBookings() {
  const bookings = getBookings();
  const tableBody = document.getElementById('admin-bookings');

  updateCounts(bookings);

  if (bookings.length === 0) {
    tableBody.innerHTML = '<tr><td colspan="6" class="empty">No service requests yet.</td></tr>';
    return;
  }

  tableBody.innerHTML = bookings.map(booking => `
    <tr>
      <td><strong>${escapeText(booking.id)}</strong></td>
      <td>
        <strong>${escapeText(booking.customerName)}</strong><br>
        <small>${escapeText(booking.email)}</small><br>
        <small>${escapeText(booking.phone)}</small>
      </td>
      <td>${escapeText(booking.serviceType)}<br><small>${escapeText(booking.airconType)}</small></td>
      <td>${formatDate(booking.date)}<br><small>${escapeText(booking.time)}</small></td>
      <td>${escapeText(booking.description)}</td>
      <td>
        <select onchange="updateBookingStatus('${booking.id}', this.value)">
          <option value="Pending" ${booking.status === 'Pending' ? 'selected' : ''}>Pending</option>
          <option value="Scheduled" ${booking.status === 'Scheduled' ? 'selected' : ''}>Scheduled</option>
          <option value="Completed" ${booking.status === 'Completed' ? 'selected' : ''}>Completed</option>
        </select>
      </td>
    </tr>
  `).join('');
}

function updateBookingStatus(id, status) {
  const bookings = getBookings();
  const booking = bookings.find(item => item.id === id);

  if (booking) {
    booking.status = status;
    saveBookings(bookings);
    displayAdminBookings();
  }
}

function updateCounts(bookings) {
  const pending = bookings.filter(booking => booking.status === 'Pending').length;
  const scheduled = bookings.filter(booking => booking.status === 'Scheduled').length;
  const completed = bookings.filter(booking => booking.status === 'Completed').length;

  document.getElementById('count-total').textContent = bookings.length;
  document.getElementById('count-pending').textContent = pending;
  document.getElementById('count-scheduled').textContent = scheduled;
  document.getElementById('count-completed').textContent = completed;
}

function formatDate(dateText) {
  const date = new Date(dateText);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

function escapeText(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

setupDemoData();
