const router = require('express').Router();
const { protect, adminOnly } = require('../middleware/auth');
const c = require('../controllers/appointmentController');

// Any logged-in user
router.post('/', protect, c.bookAppointment);
router.get('/mine', protect, c.myAppointments);
router.patch('/:id/cancel', protect, c.cancelAppointment);

// Admin only (keep /stats above /:id routes)
router.get('/stats', protect, adminOnly, c.stats);
router.get('/', protect, adminOnly, c.allAppointments);
router.patch('/:id/status', protect, adminOnly, c.updateStatus);

module.exports = router;