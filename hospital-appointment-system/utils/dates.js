// Dates are stored as "YYYY-MM-DD" strings and times as "09:00 AM" strings
// (the same formats your frontend already uses).

const TZ = () => process.env.HOSPITAL_TZ || 'Asia/Kolkata';

// The 6 daily slots (same as the buttons on appointment.html)
const TIME_SLOTS = ['09:00 AM', '10:00 AM', '11:00 AM', '02:00 PM', '03:00 PM', '04:00 PM'];

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// Today's date in the hospital timezone, as "YYYY-MM-DD"
function todayString() {
  return new Date().toLocaleDateString('en-CA', { timeZone: TZ() });
}

// Minutes since midnight right now, in the hospital timezone
function nowMinutes() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ(), hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === 'hour').value) % 24;
  const m = Number(parts.find((p) => p.type === 'minute').value);
  return h * 60 + m;
}

// "02:00 PM" -> 840
function slotMinutes(slot) {
  const [, hh, mm, ap] = /^(\d{2}):(\d{2}) (AM|PM)$/.exec(slot);
  let h = Number(hh) % 12;
  if (ap === 'PM') h += 12;
  return h * 60 + Number(mm);
}

// Is this a real calendar date written as YYYY-MM-DD?
function isValidDateString(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

// "2026-11-02" -> "Mon"
function weekdayOf(dateStr) {
  return DAY_NAMES[new Date(`${dateStr}T00:00:00Z`).getUTCDay()];
}

// Has this slot already started? Only matters for today's date.
function isSlotInPast(dateStr, slot) {
  const today = todayString();
  if (dateStr < today) return true;
  if (dateStr > today) return false;
  return slotMinutes(slot) <= nowMinutes();
}

module.exports = { TIME_SLOTS, DAY_NAMES, todayString, isValidDateString, weekdayOf, isSlotInPast };