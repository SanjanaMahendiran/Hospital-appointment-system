const router = require('express').Router();
const { protect, adminOnly } = require('../middleware/auth');
const c = require('../controllers/doctorController');

// Public: anyone can browse doctors
router.get('/', c.listDoctors);
router.get('/:id', c.getDoctor);
router.get('/:id/slots', c.getSlots);

// Admin only: protect checks the login, adminOnly checks the role
router.post('/', protect, adminOnly, c.createDoctor);
router.put('/:id', protect, adminOnly, c.updateDoctor);
router.delete('/:id', protect, adminOnly, c.deleteDoctor);

module.exports = router;