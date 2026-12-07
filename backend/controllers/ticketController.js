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


/**
 * Book one or more tickets atomically.
 * Prevents overselling via MongoDB transactions and atomic $inc on availableQuantity.
 */
exports.bookTickets = async (req, res) => {
  const session = await mongoose.startSession();
  try {
    const { ticketTypeId, quantity, couponCode } = req.body;
    const qty = parseInt(quantity, 10);
    if (!ticketTypeId || !qty || qty < 1) {
      return res.status(400).json({ message: 'Valid ticket type and quantity are required' });
    }

    const ticketType = await TicketType.findById(ticketTypeId);
    if (!ticketType) return res.status(404).json({ message: 'Ticket type not found' });
    const event = await Event.findById(ticketType.event);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    const now = new Date();
    if (ticketType.salesStart && now < ticketType.salesStart) {
      return res.status(400).json({ message: 'Ticket sales have not started yet' });
    }
    if (ticketType.salesEnd && now > ticketType.salesEnd) {
      return res.status(400).json({ message: 'Ticket sales have ended' });
    }
    if (qty > ticketType.perOrderLimit) {
      return res.status(400).json({ message: `Maximum ${ticketType.perOrderLimit} tickets per order` });
    }

    let discountAmount = 0;
    let coupon = null;
    if (couponCode) {
      coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
      if (!coupon) return res.status(404).json({ message: 'Invalid coupon code' });
      if ((coupon.event && coupon.event.toString() !== event._id.toString())) {
        return res.status(400).json({ message: 'Coupon is not valid for this event' });
      }
      if (coupon.expiresAt && now > coupon.expiresAt) {
        return res.status(400).json({ message: 'Coupon has expired' });
      }
      if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
        return res.status(400).json({ message: 'Coupon usage limit reached' });
      }
      const subtotal = ticketType.price * qty;
      if (coupon.minPurchase && subtotal < coupon.minPurchase) {
        return res.status(400).json({ message: `Minimum purchase of ${coupon.minPurchase} required` });
      }
      if (coupon.discountType === 'percentage') {
        discountAmount = subtotal * (coupon.discountValue / 100);
      } else {
        discountAmount = Math.min(coupon.discountValue, subtotal);
      }
    }

    const unitPrice = Math.max(0, ticketType.price - discountAmount / qty);
    const totalPrice = Math.max(0, ticketType.price * qty - discountAmount);

    await session.withTransaction(async () => {
      const updated = await TicketType.findByIdAndUpdate(
        ticketTypeId,
        { $inc: { availableQuantity: -qty } },
        { session, new: true },
      );
      if (!updated || updated.availableQuantity < 0) {
        const err = new Error('Not enough tickets available');
        err.statusCode = 409;
        throw err;
      }

      const reservedUntil = new Date(Date.now() + TTL_MINUTES * 60 * 1000);
      const tickets = [];
      for (let i = 0; i < qty; i++) {
        const ticket = await Ticket.create([{
          event: event._id,
          ticketType: ticketType._id,
          buyer: req.userId,
          bookingReference: `EVT-${uuidv4().slice(0, 8).toUpperCase()}`,
          status: 'reserved',
          qrCode: uuidv4(),
          pricePaid: unitPrice,
          currency: ticketType.currency,
          reservedUntil,
        }], { session });
        tickets.push(ticket[0]);
      }

      const idempotencyKey = `booking-${event._id}-${req.userId}-${Date.now()}`;
      await Payment.create([{
        user: req.userId,
        event: event._id,
        tickets: tickets.map((t) => t._id),
        amount: totalPrice,
        currency: ticketType.currency,
        platformFee: 0,
        organizerEarned: totalPrice,
        status: 'pending',
        idempotencyKey,
        metadata: { couponCode: coupon ? coupon.code : undefined },
      }], { session });

      if (coupon) {
        await Coupon.findByIdAndUpdate(coupon._id, { $inc: { usedCount: 1 } }, { session });
      }
    });

    const bookedTickets = await Ticket.find({ _id: { $in: tickets.map((t) => t._id) } })
      .populate('ticketType');
    const payment = await Payment.findOne({ user: req.userId, event: event._id })
      .sort({ createdAt: -1 });

    return res.status(201).json({
      message: 'Tickets reserved. Complete payment before the reservation expires.',
      tickets: bookedTickets,
      payment,
      expiresAt: new Date(Date.now() + TTL_MINUTES * 60 * 1000),
    });
  } catch (error) {
    if (error.statusCode === 409) {
      return res.status(409).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    await session.endSession();
  }
};


exports.getMyTickets = async (req, res) => {
  try {
    const { status, eventId } = req.query;
    const filter = { buyer: req.userId };
    if (status) filter.status = status;
    if (eventId) filter.event = eventId;
    const tickets = await Ticket.find(filter)
      .populate('ticketType')
      .populate('event', 'title Startdate Enddate location')
      .sort({ createdAt: -1 });
    return res.status(200).json(tickets);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate('ticketType')
      .populate('event')
      .populate('buyer', 'name email');
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    const owner = ticket.transferredTo || ticket.buyer;
    if (req.userId !== ticket.buyer.toString() &&
        req.userId !== (ticket.transferredTo ? ticket.transferredTo.toString() : null) &&
        req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not your ticket' });
    }
    return res.status(200).json(ticket);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.cancelTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id).populate('event');
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    const owner = ticket.transferredTo || ticket.buyer;
    if (owner.toString() !== req.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not your ticket' });
    }
    if (ticket.status === 'cancelled' || ticket.status === 'used' || ticket.status === 'expired') {
      return res.status(400).json({ message: `Cannot cancel a ${ticket.status} ticket` });
    }

    const event = ticket.event;
    if (event.Startdate && new Date(event.Startdate) <= new Date()) {
      return res.status(400).json({ message: 'Cannot cancel after the event has started' });
    }

    const session = await mongoose.startSession();
    await session.withTransaction(async () => {
      ticket.status = 'cancelled';
      ticket.cancelledAt = new Date();
      await ticket.save({ session });

      await TicketType.findByIdAndUpdate(ticket.ticketType, {
        $inc: { availableQuantity: 1 },
        $inc: { soldQuantity: -1 },
      }, { session });
    });
    await session.endSession();

    return res.status(200).json({ message: 'Ticket cancelled', ticket });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.createTransfer = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { toUserId } = req.body;
    if (!toUserId) return res.status(400).json({ message: 'toUserId is required' });

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (ticket.buyer.toString() !== req.userId) {
      return res.status(403).json({ message: 'Only the ticket owner can transfer it' });
    }
    if (ticket.status !== 'paid') {
      return res.status(400).json({ message: 'Only paid tickets can be transferred' });
    }

    const recipient = await User.findById(toUserId);
    if (!recipient) return res.status(404).json({ message: 'Recipient not found' });
    if (toUserId === req.userId) return res.status(400).json({ message: 'Cannot transfer to yourself' });

    ticket.transferredTo = toUserId;
    ticket.transferredFrom = req.userId;
    ticket.transferToken = uuidv4();
    ticket.status = 'transferred';
    await ticket.save();

    await createNotification({
      user: toUserId, type: 'booking',
      title: 'Ticket transferred to you',
      message: 'A ticket has been transferred to you.',
      data: { ticketId: ticket._id.toString(), eventId: ticket.event.toString() },
    });

    return res.status(200).json({
      message: 'Transfer created. Recipient must accept with the transfer token.',
      transferToken: ticket.transferToken,
      ticket,
    });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.acceptTransfer = async (req, res) => {
  try {
    const { ticketId } = req.params;
    const { transferToken } = req.body;
    if (!transferToken) return res.status(400).json({ message: 'Transfer token is required' });

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    if (ticket.transferredTo.toString() !== req.userId) {
      return res.status(403).json({ message: 'You are not the transfer recipient' });
    }
    if (ticket.transferToken !== transferToken) {
      return res.status(400).json({ message: 'Invalid transfer token' });
    }

    ticket.buyer = ticket.transferredTo;
    ticket.status = 'paid';
    ticket.transferToken = undefined;
    await ticket.save();

    return res.status(200).json({ message: 'Transfer accepted', ticket });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getEventTickets = async (req, res) => {
  try {
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    if (!canManageEvent(event, req.userId, req.user)) {
      return res.status(403).json({ message: 'Not authorized for this event' });
    }
    const tickets = await Ticket.find({ event: eventId })
      .populate('ticketType')
      .populate('buyer', 'name email')
      .sort({ createdAt: -1 });
    return res.status(200).json(tickets);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
