// MediCare admin page. Every request goes through the backend, which checks the
// admin role again, so this page's own check is only for convenience.

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = localStorage.getItem('token');
  if (token) headers.Authorization = 'Bearer ' + token;

  const res = await fetch(path, { ...options, headers });
  let data = {};
  try { data = await res.json(); } catch (e) { /* no JSON body */ }

  if (!res.ok) {
    const err = new Error(data.message || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

const STATUS_BADGE = { Confirmed: 'success', Completed: 'primary', Cancelled: 'secondary' };
let doctorList = [];
let editingDoctorId = null;

function logout() {
  ['token', 'loggedInUser', 'patient'].forEach(k => localStorage.removeItem(k));
  location.href = 'login.html';
}

function showMessage(text, type = 'danger') {
  const box = $('adminMessage');
  box.className = `alert alert-${type}`;
  box.textContent = text;
  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => box.classList.add('d-none'), 5000);
}

// Not logged in / not an admin -> back to the login page. Anything else -> show the message.
function handleError(err) {
  if (err.status === 401 || err.status === 403) { logout(); return; }
  showMessage(err.message);
}

// ---------- Totals ----------
async function loadStats() {
  try {
    const s = await api('/api/appointments/stats');
    $('statPatients').textContent = s.patients;
    $('statDoctors').textContent = s.doctors;
    $('statTotal').textContent = s.total;
    $('statConfirmed').textContent = s.confirmed;
    $('statCompleted').textContent = s.completed;
    $('statCancelled').textContent = s.cancelled;
  } catch (err) { handleError(err); }
}

// ---------- Appointments ----------
async function loadAppointments() {
  const status = $('statusFilter').value;
  try {
    const data = await api('/api/appointments' + (status ? `?status=${encodeURIComponent(status)}` : ''));
    const rows = data.appointments;
    $('appointmentRows').innerHTML = rows.length
      ? rows.map(a => `
        <tr>
          <td>${esc(a.appointmentId)}</td>
          <td>${esc(a.patient.name)}<br><small class="text-secondary">${esc(a.patient.phone)}</small></td>
          <td>${esc(a.doctorName)}<br><small class="text-secondary">${esc(a.specialization)}</small></td>
          <td>${esc(a.date)}<br><small class="text-secondary">${esc(a.time)}</small></td>
          <td>${esc(a.consultationType)}</td>
          <td style="max-width:200px">${esc(a.reason)}</td>
          <td><span class="badge text-bg-${STATUS_BADGE[a.status] || 'secondary'}">${esc(a.status)}</span></td>
          <td>${a.status === 'Confirmed'
            ? `<button class="btn btn-sm btn-outline-success" data-status="Completed" data-id="${esc(a.appointmentId)}">Complete</button>
               <button class="btn btn-sm btn-outline-danger" data-status="Cancelled" data-id="${esc(a.appointmentId)}">Cancel</button>`
            : '<span class="text-secondary">—</span>'}</td>
        </tr>`).join('')
      : '<tr><td colspan="8"><div class="empty-state">No appointments found.</div></td></tr>';
  } catch (err) { handleError(err); }
}

async function setStatus(id, status) {
  if (status === 'Cancelled' && !confirm(`Cancel appointment ${id}?`)) return;
  try {
    await api(`/api/appointments/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
    showMessage(`Appointment ${id} marked ${status}.`, 'success');
    loadAppointments();
    loadStats();
  } catch (err) { handleError(err); }
}

// ---------- Doctors ----------
async function loadDoctors() {
  try {
    doctorList = (await api('/api/doctors')).doctors;
    $('doctorRows').innerHTML = doctorList.length
      ? doctorList.map(d => `
        <tr>
          <td>${esc(d.name)}</td>
          <td>${esc(d.specialization)}</td>
          <td>${d.experience} yrs</td>
          <td>₹${d.fee}</td>
          <td>${esc(d.availability)}</td>
          <td>${esc((d.consultationTypes || []).join(', '))}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary" data-doc="edit" data-id="${d._id}">Edit</button>
            <button class="btn btn-sm btn-outline-danger" data-doc="remove" data-id="${d._id}">Remove</button>
          </td>
        </tr>`).join('')
      : '<tr><td colspan="7"><div class="empty-state">No doctors yet. Click "Add Doctor".</div></td></tr>';
  } catch (err) { handleError(err); }
}

function openDoctorForm(d) {
  editingDoctorId = d ? d._id : null;
  $('doctorModalTitle').textContent = d ? 'Edit Doctor' : 'Add Doctor';
  $('doctorError').classList.add('d-none');

  $('dName').value = d ? d.name : '';
  $('dSpec').value = d ? d.specialization : '';
  $('dExp').value = d ? d.experience : '';
  $('dFee').value = d ? d.fee : '';
  $('dRating').value = d ? d.rating : 4.5;
  $('dAvail').value = d ? d.availability : '';
  $('dBio').value = d ? d.bio : '';
  const types = d ? (d.consultationTypes || []) : ['In-person'];
  $('dInPerson').checked = types.includes('In-person');
  $('dOnline').checked = types.includes('Online');

  bootstrap.Modal.getOrCreateInstance($('doctorModal')).show();
}

async function saveDoctor(e) {
  e.preventDefault();
  const err = $('doctorError');
  err.classList.add('d-none');

  const consultationTypes = [];
  if ($('dInPerson').checked) consultationTypes.push('In-person');
  if ($('dOnline').checked) consultationTypes.push('Online');
  if (!consultationTypes.length) {
    err.textContent = 'Choose at least one consultation type.';
    err.classList.remove('d-none');
    return;
  }

  const body = {
    name: $('dName').value.trim(),
    specialization: $('dSpec').value,
    experience: +$('dExp').value,
    fee: +$('dFee').value,
    availability: $('dAvail').value.trim(),
    bio: $('dBio').value.trim(),
    consultationTypes
  };
  if ($('dRating').value !== '') body.rating = +$('dRating').value;

  const btn = e.currentTarget.querySelector('button.btn-primary');
  btn.disabled = true;
  try {
    await api(editingDoctorId ? `/api/doctors/${editingDoctorId}` : '/api/doctors', {
      method: editingDoctorId ? 'PUT' : 'POST',
      body: JSON.stringify(body)
    });
    bootstrap.Modal.getOrCreateInstance($('doctorModal')).hide();
    showMessage(editingDoctorId ? 'Doctor updated.' : 'Doctor added.', 'success');
    loadDoctors();
    loadStats();
  } catch (e2) {
    if (e2.status === 401 || e2.status === 403) { logout(); return; }
    err.textContent = e2.message;
    err.classList.remove('d-none');
  } finally {
    btn.disabled = false;
  }
}

async function removeDoctor(id) {
  const d = doctorList.find(x => x._id === id);
  if (!d || !confirm(`Remove ${d.name} from the doctors list? Their old appointments are kept.`)) return;
  try {
    await api(`/api/doctors/${id}`, { method: 'DELETE' });
    showMessage(`${d.name} was removed.`, 'success');
    loadDoctors();
    loadStats();
  } catch (err) { handleError(err); }
}

// ---------- Start ----------
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('patient') || '{}');
  if (!localStorage.getItem('token') || user.role !== 'admin') {
    location.href = 'login.html';
    return;
  }
  $('adminName').textContent = user.name || 'Admin';

  $('logoutBtn').onclick = e => { e.preventDefault(); logout(); };
  $('statusFilter').onchange = loadAppointments;
  $('addDoctorBtn').onclick = () => openDoctorForm(null);
  $('doctorForm').onsubmit = saveDoctor;

  // Buttons inside the tables are re-created on every load, so listen on the table body
  $('appointmentRows').addEventListener('click', e => {
    const b = e.target.closest('button[data-status]');
    if (b) setStatus(b.dataset.id, b.dataset.status);
  });
  $('doctorRows').addEventListener('click', e => {
    const b = e.target.closest('button[data-doc]');
    if (!b) return;
    if (b.dataset.doc === 'edit') openDoctorForm(doctorList.find(x => x._id === b.dataset.id));
    else removeDoctor(b.dataset.id);
  });

  loadStats();
  loadAppointments();
  loadDoctors();
});