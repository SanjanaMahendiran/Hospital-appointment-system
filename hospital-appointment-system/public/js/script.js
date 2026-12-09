// MediCare Hospital frontend (connected to the backend API)

// ===================== SHARED HELPERS =====================

const $ = id => document.getElementById(id);

// Makes text safe to put inside HTML (stops people injecting code through names, etc.)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Today's date as YYYY-MM-DD in the visitor's own timezone
function todayLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Talks to the backend. Sends the login token automatically and throws an
// Error (with .message and .status) if the server says something went wrong.
async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = 'Bearer ' + token;

  const res = await fetch(path, { ...options, headers });
  let data = {};
  try { data = await res.json(); } catch (e) { /* response had no JSON body */ }

  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

// ===================== DOCTORS (loaded from MongoDB) =====================

let doctors = [];

async function ensureDoctors() {
  if (doctors.length) return doctors;
  const data = await api('/api/doctors');
  doctors = data.doctors;
  return doctors;
}

function doctorCard(d) {
  return `<div class="col-md-6 col-xl-4"><article class="card doctor-card p-4"><div class="d-flex gap-3 align-items-center"><div class="doctor-avatar">${esc(d.initials)}</div><div><h5 class="mb-1">${esc(d.name)}</h5><span class="badge text-bg-light text-success">${esc(d.specialization)}</span></div></div><hr><p class="doctor-meta mb-2"><i class="bi bi-briefcase me-2"></i>${d.experience} years experience</p><p class="doctor-meta mb-2"><span class="rating"><i class="bi bi-star-fill"></i> ${d.rating}</span> rating</p><p class="doctor-meta mb-3"><i class="bi bi-calendar3 me-2"></i>${esc(d.availability)}</p><div class="d-flex align-items-center justify-content-between"><span class="fee">₹${d.fee}</span><div><button class="btn btn-sm btn-outline-primary profile-btn" data-id="${d._id}">View Profile</button> <a class="btn btn-sm btn-primary" href="appointment.html?doctor=${d._id}">Book</a></div></div></article></div>`;
}

function loadDoctors() {
  const list = $('doctorList'); if (!list) return;
  const search = $('doctorSearch').value.toLowerCase(), spec = $('specFilter').value, exp = $('expFilter').value;
  let result = doctors.filter(d => (!search || `${d.name} ${d.specialization}`.toLowerCase().includes(search)) && (!spec || d.specialization === spec));
  if (exp === '0-5') result = result.filter(d => d.experience <= 5);
  if (exp === '5-10') result = result.filter(d => d.experience > 5 && d.experience <= 10);
  if (exp === '10+') result = result.filter(d => d.experience > 10);
  $('resultText').textContent = `${result.length} doctor${result.length !== 1 ? 's' : ''} found`;
  list.innerHTML = result.length ? result.map(doctorCard).join('') : '<div class="col-12"><div class="empty-state">No doctors match the selected filters.</div></div>';
  document.querySelectorAll('.profile-btn').forEach(b => b.onclick = () => showProfile(b.dataset.id));
}

function showProfile(id) {
  const d = doctors.find(x => x._id === id); if (!d) return;
  $('profileContent').innerHTML = `<div class="text-center"><div class="doctor-avatar mx-auto mb-3">${esc(d.initials)}</div><h4>${esc(d.name)}</h4><p class="text-success">${esc(d.specialization)}</p></div><div class="row small"><div class="col-6 mb-2"><strong>Experience</strong><br>${d.experience} years</div><div class="col-6 mb-2"><strong>Rating</strong><br><span class="rating">★ ${d.rating}</span></div><div class="col-6"><strong>Consultation Fee</strong><br>₹${d.fee}</div><div class="col-6"><strong>Available Days</strong><br>${esc(d.availability)}</div></div><hr><p>${esc(d.bio)}</p><p class="mb-0"><strong>Consultation:</strong> ${esc(d.type)}</p>`;
  bootstrap.Modal.getOrCreateInstance($('profileModal')).show();
}

async function initDoctors() {
  if (!$('doctorList')) return;
  try {
    await ensureDoctors();
  } catch (err) {
    $('doctorList').innerHTML = '<div class="col-12"><div class="empty-state">Could not load doctors. Is the server running?</div></div>';
    return;
  }
  ['doctorSearch', 'specFilter', 'expFilter'].forEach(id => $(id).addEventListener(id === 'doctorSearch' ? 'input' : 'change', loadDoctors));
  $('clearFilters').onclick = () => { $('doctorSearch').value = ''; $('specFilter').value = ''; $('expFilter').value = ''; loadDoctors(); };
  loadDoctors();
}

// ===================== BOOKING PAGE =====================

let slotBox; // the <div> that holds the time buttons
const SLOT_HINT = '<span class="text-secondary small">Select a doctor and a date to see available times.</span>';

// Shows a message above the booking form
function showBookingMessage(html, type = 'danger') {
  let box = $('bookMessage');
  if (!box) {
    $('appointmentForm').insertAdjacentHTML('beforebegin', '<div id="bookMessage" class="alert"></div>');
    box = $('bookMessage');
  }
  box.className = `alert alert-${type}`;
  box.innerHTML = html;
  if (type === 'danger') box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function populateDoctors(dept = '') {
  const sel = $('doctorSelect'); if (!sel) return;
  sel.innerHTML = '<option value="">Choose a doctor</option>' + doctors.filter(d => !dept || d.specialization === dept).map(d => `<option value="${d._id}">${esc(d.name)}</option>`).join('');
}

function updateDoctorDetails() {
  const d = doctors.find(x => x._id === $('doctorSelect').value), box = $('doctorDetails');
  const radios = document.querySelectorAll('input[name=type]');

  if (!d) {
    box.style.display = 'none';
    radios.forEach(r => { r.disabled = false; });
    return;
  }

  $('doctorDetailText').innerHTML = `<strong>${esc(d.name)}</strong><br><span class="text-success">${esc(d.specialization)}</span> · ${d.experience} years experience · <strong>₹${d.fee}</strong><br><small>Available: ${esc(d.availability)}</small>`;
  box.style.display = 'block';

  // Only allow the consultation types this doctor offers
  radios.forEach(r => {
    r.disabled = !d.consultationTypes.includes(r.value);
    if (r.disabled) r.checked = false;
  });
  if (d.consultationTypes.length === 1) {
    const only = document.querySelector(`input[name=type][value="${d.consultationTypes[0]}"]`);
    if (only) only.checked = true;
  }
}

// Asks the server which times are free for the chosen doctor and date
async function refreshSlots() {
  if (!slotBox) return;
  $('appointmentTime').value = '';
  $('timeHelp').textContent = '';

  const doctorId = $('doctorSelect').value, date = $('appointmentDate').value;
  if (!doctorId || !date) { slotBox.innerHTML = SLOT_HINT; return; }

  slotBox.innerHTML = '<span class="text-secondary small">Loading times...</span>';
  try {
    const data = await api(`/api/doctors/${doctorId}/slots?date=${date}`);
    slotBox.innerHTML = data.slots.map(s =>
      `<button type="button" class="btn ${s.available ? 'btn-outline-primary' : 'btn-outline-secondary'} time-slot me-1 mb-2" data-time="${esc(s.time)}" ${s.available ? '' : 'disabled'}>${esc(s.time)}</button>`
    ).join('');
    if (data.message) $('timeHelp').textContent = data.message;
  } catch (err) {
    slotBox.innerHTML = SLOT_HINT;
    $('timeHelp').textContent = err.message;
  }
}

async function initAppointment() {
  if (!$('appointmentForm')) return;

  slotBox = document.querySelector('.time-slot').parentElement;
  slotBox.innerHTML = SLOT_HINT;
  $('appointmentDate').min = todayLocal();

  try {
    await ensureDoctors();
  } catch (err) {
    showBookingMessage('Could not load doctors. Is the server running?');
    return;
  }
  populateDoctors();

  // Must be logged in to book. If they are, fill in their details to save typing.
  if (!localStorage.getItem('token')) {
    showBookingMessage('Please <a href="login.html">log in</a> or register before booking an appointment.', 'warning');
  } else {
    const p = JSON.parse(localStorage.getItem('patient') || '{}');
    $('fullName').value = p.name || '';
    $('email').value = p.email || '';
    $('phone').value = p.phone || '';
    $('age').value = p.age || '';
    $('gender').value = p.gender || '';
  }

  // Coming from a "Book" button on the doctors page: ?doctor=<id>
  const query = new URLSearchParams(location.search).get('doctor');
  if (query) {
    const d = doctors.find(x => x._id === query);
    if (d) {
      $('department').value = d.specialization;
      populateDoctors(d.specialization);
      $('doctorSelect').value = d._id;
      updateDoctorDetails();
    }
  }

  $('department').onchange = () => {
    populateDoctors($('department').value);
    $('doctorDetails').style.display = 'none';
    updateDoctorDetails();
    refreshSlots();
  };
  $('doctorSelect').onchange = () => { updateDoctorDetails(); refreshSlots(); };
  $('appointmentDate').onchange = refreshSlots;

  // One click listener for all time buttons (they are re-created each time)
  slotBox.addEventListener('click', e => {
    const btn = e.target.closest('.time-slot');
    if (!btn || btn.disabled) return;
    slotBox.querySelectorAll('.time-slot').forEach(x => x.classList.remove('active'));
    btn.classList.add('active');
    $('appointmentTime').value = btn.dataset.time;
    $('timeHelp').textContent = '';
  });

  $('appointmentForm').addEventListener('submit', bookAppointment);
  refreshSlots();
}

async function bookAppointment(e) {
  e.preventDefault();
  const f = e.currentTarget;

  if (!f.checkValidity() || !$('appointmentTime').value) {
    f.classList.add('was-validated');
    if (!$('appointmentTime').value) $('timeHelp').textContent = 'Please select an appointment time.';
    return;
  }
  if (!localStorage.getItem('token')) {
    showBookingMessage('Please <a href="login.html">log in</a> or register before booking an appointment.', 'warning');
    return;
  }

  const btn = f.querySelector('button.btn-primary');
  btn.disabled = true;
  try {
    const data = await api('/api/appointments', {
      method: 'POST',
      body: JSON.stringify({
        doctorId: $('doctorSelect').value,
        date: $('appointmentDate').value,
        time: $('appointmentTime').value,
        consultationType: document.querySelector('input[name=type]:checked').value,
        reason: $('reason').value,
        notes: $('notes').value,
        patient: {
          name: $('fullName').value,
          email: $('email').value,
          phone: $('phone').value,
          age: +$('age').value,
          gender: $('gender').value
        }
      })
    });
    const apt = data.appointment;

    $('confirmBody').innerHTML = `<div class="text-center mb-3"><i class="bi bi-check-circle-fill text-success fs-1"></i><h3 class="mt-2">Appointment Confirmed</h3></div><p><strong>Appointment ID:</strong> ${esc(apt.appointmentId)}</p><p><strong>Patient:</strong> ${esc(apt.patient.name)}</p><p><strong>Doctor:</strong> ${esc(apt.doctorName)}</p><p><strong>Department:</strong> ${esc(apt.specialization)}</p><p><strong>Date:</strong> ${esc(apt.date)} &nbsp; <strong>Time:</strong> ${esc(apt.time)}</p><p><strong>Consultation:</strong> ${esc(apt.consultationType)}</p><p><strong>Status:</strong> <span class="badge text-bg-success">${esc(apt.status)}</span></p>`;
    $('appointmentForm').style.display = 'none';
    $('confirmation').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    if (err.status === 401) {
      showBookingMessage('Your login has expired. Please <a href="login.html">log in</a> again.');
    } else {
      showBookingMessage(esc(err.message));
      if (err.status === 409) refreshSlots(); // someone took the slot: show fresh availability
    }
  } finally {
    btn.disabled = false;
  }
}

// ===================== LOGIN / REGISTER =====================

// Saves the login token and the user's details in the browser
function saveSession(data) {
  localStorage.setItem('token', data.token);
  localStorage.setItem('loggedInUser', 'true');
  localStorage.setItem('patient', JSON.stringify(data.user)); // the dashboard reads this
}

// True if the logged-in user's role is admin
function isAdmin() {
  return JSON.parse(localStorage.getItem('patient') || '{}').role === 'admin';
}

function logoutUser() {
  ['token', 'loggedInUser', 'patient'].forEach(k => localStorage.removeItem(k));
  location.reload();
}

async function loginUser(e) {
  e.preventDefault();
  const f = e.currentTarget;
  if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
  $('loginError').classList.add('d-none');
  try {
    const data = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: $('loginEmail').value, password: $('loginPassword').value })
    });
    saveSession(data);
    if (data.user.role === 'admin') { location.href = 'admin.html'; return; }
    showDashboard();
  } catch (err) {
    $('loginError').textContent = err.status ? err.message : 'Cannot reach the server. Is it running?';
    $('loginError').classList.remove('d-none');
  }
}

async function registerUser(e) {
  e.preventDefault();
  const f = e.currentTarget;
  if (!f.checkValidity()) { f.classList.add('was-validated'); return; }
  $('registerError').classList.add('d-none');

  // Only send the optional fields if the person filled them in
  const body = { name: $('regName').value, email: $('regEmail').value, password: $('regPassword').value };
  if ($('regPhone').value) body.phone = $('regPhone').value;
  if ($('regAge').value) body.age = +$('regAge').value;
  if ($('regGender').value) body.gender = $('regGender').value;

  try {
    const data = await api('/api/auth/register', { method: 'POST', body: JSON.stringify(body) });
    bootstrap.Modal.getOrCreateInstance($('registerModal')).hide();
    saveSession(data); // registering also logs the person in
    showDashboard();
  } catch (err) {
    $('registerError').textContent = err.status ? err.message : 'Cannot reach the server. Is it running?';
    $('registerError').classList.remove('d-none');
  }
}

// ===================== PATIENT DASHBOARD =====================

let myAppointments = [];

function showDashboard() {
  if (!$('loginScreen')) return;
  $('loginScreen').style.display = 'none';
  $('dashboard').style.display = 'block';
  loadDashboard();
}

async function loadDashboard() {
  const patient = JSON.parse(localStorage.getItem('patient') || '{}');
  $('welcomeName').textContent = patient.name || 'Patient';
  $('profileName').textContent = patient.name || '—';
  $('profileEmail').textContent = patient.email || '—';
  $('profilePhone').textContent = patient.phone || '—';
  $('profileAge').textContent = patient.age || '—';
  $('profileGender').textContent = patient.gender || '—';

  // Real appointments from MongoDB
  try {
    myAppointments = (await api('/api/appointments/mine')).appointments;
  } catch (err) {
    if (err.status === 401) { logoutUser(); return; } // token expired or invalid
    $('appointmentRows').innerHTML = '<tr><td colspan="7"><div class="empty-state">Could not load appointments. Is the server running?</div></td></tr>';
    return;
  }

  const all = myAppointments;
  const upcoming = all.filter(a => a.status === 'Confirmed');
  $('upcomingCount').textContent = upcoming.length;
  $('completedCount').textContent = all.filter(a => a.status === 'Completed').length;
  $('cancelledCount').textContent = all.filter(a => a.status === 'Cancelled').length;

  const badge = s => s === 'Confirmed' ? 'success' : s === 'Completed' ? 'primary' : 'secondary';
  const table = $('appointmentRows');
  if (!all.length) {
    table.innerHTML = '<tr><td colspan="7"><div class="empty-state">No appointments found.<br><a class="btn btn-primary btn-sm mt-2" href="appointment.html">Book Appointment</a></div></td></tr>';
  } else {
    table.innerHTML = all.map(a => `<tr><td>${esc(a.appointmentId)}</td><td>${esc(a.doctorName)}</td><td>${esc(a.specialization)}</td><td>${esc(a.date)}</td><td>${esc(a.time)}</td><td><span class="badge text-bg-${badge(a.status)}">${esc(a.status)}</span></td><td><button class="btn btn-sm btn-outline-primary view-apt" data-id="${esc(a.appointmentId)}">View</button> ${a.status === 'Confirmed' ? `<button class="btn btn-sm btn-outline-danger cancel-apt" data-id="${esc(a.appointmentId)}">Cancel</button>` : ''}</td></tr>`).join('');
  }

  $('upcomingBox').innerHTML = upcoming.length
    ? `<h5>${esc(upcoming[0].doctorName)}</h5><p class="mb-1 text-secondary">${esc(upcoming[0].specialization)} · ${esc(upcoming[0].date)} at ${esc(upcoming[0].time)}</p><span class="badge text-bg-success">Confirmed</span>`
    : '<p class="mb-0">No upcoming appointments. <a href="appointment.html">Book one now</a>.</p>';

  document.querySelectorAll('.cancel-apt').forEach(b => b.onclick = () => {
    $('cancelId').value = b.dataset.id;
    bootstrap.Modal.getOrCreateInstance($('cancelModal')).show();
  });
  document.querySelectorAll('.view-apt').forEach(b => b.onclick = () => {
    const a = myAppointments.find(x => x.appointmentId === b.dataset.id);
    if (!a) return;
    alert(`Appointment ${a.appointmentId}\n\nDoctor: ${a.doctorName} (${a.specialization})\nDate: ${a.date} at ${a.time}\nType: ${a.consultationType}\nReason: ${a.reason}\nStatus: ${a.status}`);
  });
}

function initLogin() {
  if (!$('loginForm')) return;

  $('loginForm').onsubmit = loginUser;
  $('registerForm').onsubmit = registerUser;

  $('togglePassword').onclick = () => {
    $('loginPassword').type = $('loginPassword').type === 'password' ? 'text' : 'password';
  };

  $('logoutBtn').onclick = e => { e.preventDefault(); logoutUser(); };

  // Cancel an appointment (saved in the database)
  $('confirmCancel').onclick = async () => {
    try {
      await api(`/api/appointments/${$('cancelId').value}/cancel`, { method: 'PATCH' });
    } catch (err) {
      alert(err.message);
    }
    bootstrap.Modal.getOrCreateInstance($('cancelModal')).hide();
    loadDashboard();
  };

  // Edit profile: still only changes the copy in this browser (we can connect it to the database later)
  $('editProfile').onclick = () => {
    const p = JSON.parse(localStorage.getItem('patient') || '{}');
    ['name', 'email', 'phone', 'age', 'gender'].forEach(k => $('edit' + k[0].toUpperCase() + k.slice(1)).value = p[k] || '');
    bootstrap.Modal.getOrCreateInstance($('profileModal')).show();
  };
  $('profileForm').onsubmit = e => {
    e.preventDefault();
    const old = JSON.parse(localStorage.getItem('patient') || '{}');
    localStorage.setItem('patient', JSON.stringify({
      ...old,
      name: $('editName').value,
      email: $('editEmail').value,
      phone: $('editPhone').value,
      age: $('editAge').value,
      gender: $('editGender').value
    }));
    bootstrap.Modal.getOrCreateInstance($('profileModal')).hide();
    loadDashboard();
  };

  if (localStorage.getItem('token')) {
    if (isAdmin()) location.href = 'admin.html';
    else showDashboard();
  }
}

document.addEventListener('DOMContentLoaded', () => { initDoctors(); initAppointment(); initLogin(); });