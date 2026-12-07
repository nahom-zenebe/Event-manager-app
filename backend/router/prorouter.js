const express = require('express');
const router = express.Router();
const { register, login, logout, saveEvent, unsaveEvent, getSavedEvents } = require('../controller/authcontroller');
const verifyToken = require('../middleware/Authmiddleware');

router.post('/register', register);
router.post('/login', login);
router.post('/logout', verifyToken, logout);
router.post('/saved-events', verifyToken, saveEvent);
router.delete('/saved-events/:eventId', verifyToken, unsaveEvent);
router.get('/saved-events', verifyToken, getSavedEvents);

module.exports = router;
