const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');
const Event = require('../model/Event');
const TicketType = require('../model/TicketType');
const Ticket = require('../model/Ticket');
const Coupon = require('../model/Coupon');
const Payment = require('../model/Payment');
const User = require('../model/user');
const { createNotification } = require('../services/notificationService');

const TTL_MINUTES = parseInt(process.env.RESERVATION_TTL_MINUTES || '15', 10);

function canManageEvent(event, userId, user) {
  return (
    event.orgnaizer.toString() === userId ||
    (event.collaborators && event.collaborators.some((c) => c.toString() === userId)) ||
    user.role === 'admin'
  );
}

exports.getTicketTypes = async (req, res) => {
  try {
    const { eventId } = req.params;
    const types = await TicketType.find({ event: eventId, isActive: true }).sort({ price: 1 });
    return res.status(200).json(types);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.createTicketType = async (req, res) => {
  try {
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (!canManageEvent(event, req.userId, req.user)) {
      return res.status(403).json({ message: 'Not authorized for this event' });
    }

    const {
      name, type, price, currency, totalQuantity, salesStart, salesEnd,
      perOrderLimit, description,
    } = req.body;
    if (!name || !type || price === undefined || !totalQuantity) {
      return res.status(400).json({ message: 'Name, type, price and total quantity are required' });
    }
    if (!['vip', 'regular', 'early_bird', 'custom'].includes(type)) {
      return res.status(400).json({ message: 'Invalid ticket type' });
    }

    const ticketType = await TicketType.create({
      event: eventId, name, type, price, currency: currency || 'USD',
      totalQuantity, availableQuantity: totalQuantity,
      salesStart: salesStart ? new Date(salesStart) : undefined,
      salesEnd: salesEnd ? new Date(salesEnd) : undefined,
      perOrderLimit: perOrderLimit || 10,
      description,
    });
    return res.status(201).json({ message: 'Ticket type created', ticketType });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateTicketType = async (req, res) => {
  try {
    const { ticketTypeId } = req.params;
    const ticketType = await TicketType.findById(ticketTypeId);
    if (!ticketType) return res.status(404).json({ message: 'Ticket type not found' });

    const event = await Event.findById(ticketType.event);
    if (!canManageEvent(event, req.userId, req.user)) {
      return res.status(403).json({ message: 'Not authorized for this event' });
    }

    const fields = ['name', 'type', 'price', 'currency', 'totalQuantity',
      'salesStart', 'salesEnd', 'perOrderLimit', 'description', 'isActive'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) ticketType[f] = req.body[f];
    });
    if (req.body.salesStart) ticketType.salesStart = new Date(req.body.salesStart);
    if (req.body.salesEnd) ticketType.salesEnd = new Date(req.body.salesEnd);

    await ticketType.save();
    return res.status(200).json({ message: 'Ticket type updated', ticketType });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.deleteTicketType = async (req, res) => {
  try {
    const { ticketTypeId } = req.params;
    const ticketType = await TicketType.findById(ticketTypeId);
    if (!ticketType) return res.status(404).json({ message: 'Ticket type not found' });
    const event = await Event.findById(ticketType.event);
    if (!canManageEvent(event, req.userId, req.user)) {
      return res.status(403).json({ message: 'Not authorized for this event' });
    }
    await ticketType.deleteOne();
    return res.status(200).json({ message: 'Ticket type deleted' });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
