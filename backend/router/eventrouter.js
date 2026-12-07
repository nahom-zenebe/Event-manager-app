const express = require('express');
const router = express.Router();
const eventController = require('../controller/eventcontroller');

router.post('/createevent', eventController.createEvent);
router.get('/getallevents', eventController.getAllEvents);
router.get('/searchevent', eventController.searchEvents); // must be before /:id
router.get('/:id', eventController.getEventById);
router.put('/:id', eventController.updateEvent);
router.delete('/:id', eventController.deleteEvent);

module.exports = router;
