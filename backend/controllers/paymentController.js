const Payment = require('../model/Payment');
const Ticket = require('../model/Ticket');
const TicketType = require('../model/TicketType');
const Event = require('../model/Event');
const Refund = require('../model/Refund');
const User = require('../model/user');
const { createNotification, notifyByEmail } = require('../services/notificationService');
const { verifyPaymentIntent, requireStripe } = require('../services/paymentService');

const PLATFORM_FEE_PERCENT = parseInt(process.env.PLATFORM_FEE_PERCENT || '5', 10);

/**
 * Server-side payment intent creation. The client must never be trusted to
 * declare a payment successful.
 */
exports.createPaymentIntent = async (req, res) => {
  try {
    const { amount, currency = 'usd', metadata = {} } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid amount is required' });
    }

    const { clientSecret, id, status } = await require('../services/paymentService').createPaymentIntent({
      amount, currency, metadata: { ...metadata, userId: req.userId },
    });

    const platformFee = Math.round((amount * PLATFORM_FEE_PERCENT) / 100);
    const payment = await Payment.create({
      user: req.userId,
      amount,
      currency,
      platformFee,
      organizerEarned: Math.max(0, amount - platformFee),
      provider: 'stripe',
      providerPaymentIntentId: id,
      status: 'pending',
      metadata,
    });

    return res.status(201).json({
      message: 'Payment intent created',
      paymentId: payment._id,
      clientSecret,
      status,
      amount,
      currency,
      platformFee,
    });
  } catch (error) {
    if (error.statusCode === 503) {
      return res.status(503).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

/**
 * Verify a payment with Stripe and update the local record. Idempotent:
 * repeating the same verification produces the same result without side effects.
 */
exports.verifyPayment = async (req, res) => {
  try {
    const { paymentIntentId } = req.params;
    const payment = await Payment.findOne({ providerPaymentIntentId: paymentIntentId, user: req.userId });
    if (!payment) return res.status(404).json({ message: 'Payment not found' });

    const verified = await verifyPaymentIntent(paymentIntentId);
    const previousStatus = payment.status;

    if (verified.status === 'succeeded' && payment.status !== 'succeeded') {
      payment.status = 'succeeded';
      payment.providerPaymentId = verified.latestCharge;
      await payment.save();

      await Ticket.updateMany(
        { _id: { $in: payment.tickets }, status: 'reserved' },
        { status: 'paid', purchasedAt: new Date() },
      );
      const ticketTypes = await Ticket.distinct('ticketType', { _id: { $in: payment.tickets } });
      await TicketType.updateMany(
        { _id: { $in: ticketTypes } },
        { $inc: { soldQuantity: payment.tickets.length } },
      );

      await createNotification({
        user: req.userId, type: 'payment',
        title: 'Payment successful',
        message: `Your payment of ${payment.amount} ${payment.currency} was successful.`,
        data: { paymentId: payment._id.toString(), eventId: payment.event ? payment.event.toString() : undefined },
        channel: 'in_app',
      });
    } else if (verified.status === 'failed' || verified.status === 'canceled') {
      payment.status = 'failed';
      payment.failureReason = verified.status;
      await payment.save();
    }

    return res.status(200).json({
      message: 'Payment verified',
      paymentId: payment._id,
      status: payment.status,
      previousStatus,
    });
  } catch (error) {
    if (error.statusCode === 503) {
      return res.status(503).json({ message: error.message });
    }

/**
 * Stripe webhook endpoint. Must be idempotent - Stripe may deliver the same
 * event more than once.
 */
exports.stripeWebhook = async (req, res) => {
  try {
    requireStripe();
    const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
    const sig = req.headers['stripe-signature'];
    let event;
    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET || '');
    } catch (err) {
      return res.status(400).json({ message: `Webhook error: ${err.message}` });
    }

    if (event.type === 'payment_intent.succeeded' || event.type === 'payment_intent.payment_failed') {
      const intent = event.data.object;
      const payment = await Payment.findOne({ providerPaymentIntentId: intent.id });
      if (!payment) return res.status(200).json({ received: true });

      const targetStatus = event.type === 'payment_intent.succeeded' ? 'succeeded' : 'failed';
      if (payment.status === targetStatus) return res.status(200).json({ received: true });

      payment.status = targetStatus;
      if (targetStatus === 'succeeded') {
        payment.providerPaymentId = intent.latest_charge;
        await Ticket.updateMany(
          { _id: { $in: payment.tickets }, status: 'reserved' },
          { status: 'paid', purchasedAt: new Date() },
        );
      } else {
        payment.failureReason = intent.last_payment_error ? intent.last_payment_error.message : 'payment failed';
      }
      await payment.save();

      const user = await User.findById(payment.user).select('name email');
      await createNotification({
        user: payment.user, type: 'payment',
        title: targetStatus === 'succeeded' ? 'Payment successful' : 'Payment failed',
        message: targetStatus === 'succeeded'
          ? `Your payment of ${payment.amount} ${payment.currency} was successful.`
          : `Your payment of ${payment.amount} ${payment.currency} failed.`,
        data: { paymentId: payment._id.toString() },
        channel: 'in_app',
      });
      if (user && user.email) {
        await notifyByEmail(payment.user, {
          subject: `Payment ${targetStatus}`,
          text: `Hi ${user.name}, your payment of ${payment.amount} ${payment.currency} is ${targetStatus}.`,
        });
      }
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    if (error.statusCode === 503) {
      return res.status(503).json({ message: error.message });
    }
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getMyPayments = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = { user: req.userId };
    if (status) filter.status = status;
    const payments = await Payment.find(filter).populate('event', 'title').sort({ createdAt: -1 });
    return res.status(200).json(payments);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getEventPayments = async (req, res) => {
  try {
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });
    const { canManageEvent } = require('./ticketController');
    if (!canManageEvent(event, req.userId, req.user)) {
      return res.status(403).json({ message: 'Not authorized for this event' });
    }
    const payments = await Payment.find({ event: eventId, status: 'succeeded' })
      .populate('user', 'name email').sort({ createdAt: -1 });
    const totals = await Payment.aggregate([
      { $match: { event: event._id, status: 'succeeded' } },
      { $group: { _id: null, total: { $sum: '$amount' }, fees: { $sum: '$platformFee' }, earned: { $sum: '$organizerEarned' } } },
    ]);
    return res.status(200).json({ payments, summary: totals[0] || { total: 0, fees: 0, earned: 0 } });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};


exports.requestRefund = async (req, res) => {
  try {
    const { paymentId } = req.params;
    const { amount, reason } = req.body;
    const payment = await Payment.findById(paymentId);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (payment.user.toString() !== req.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not your payment' });
    }
    if (payment.status !== 'succeeded') {
      return res.status(400).json({ message: 'Only successful payments can be refunded' });
    }
    const refundAmount = amount || payment.amount;
    if (refundAmount > payment.amount) {
      return res.status(400).json({ message: 'Refund amount exceeds payment amount' });
    }

    const refund = await Refund.create({
      payment: payment._id, user: req.userId,
      tickets: payment.tickets, amount: refundAmount, currency: payment.currency,
      reason, status: 'requested',
    });
    return res.status(201).json({ message: 'Refund requested', refund });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.processRefund = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Admin only' });
    }
    const { refundId } = req.params;
    const { approved } = req.body;
    const refund = await Refund.findById(refundId).populate('payment');
    if (!refund) return res.status(404).json({ message: 'Refund not found' });
    if (refund.status !== 'requested') {
      return res.status(400).json({ message: `Refund already ${refund.status}` });
    }

    if (approved) {
      let providerRefundId = null;
      try {
        const { createRefund } = require('../services/paymentService');
        const result = await createRefund({
          paymentIntentId: refund.payment.providerPaymentIntentId,
          amount: refund.amount,
          reason: refund.reason,
        });
        providerRefundId = result.id;
      } catch (_) {
        refund.status = 'failed';
        refund.processedBy = req.userId;
        refund.processedAt = new Date();
        await refund.save();
        return res.status(200).json({ message: 'Provider refund failed', refund });
      }

      refund.status = 'processed';
      refund.providerRefundId = providerRefundId;
      refund.processedBy = req.userId;
      refund.processedAt = new Date();
      await refund.save();

      const payment = refund.payment;
      payment.status = refund.amount >= payment.amount ? 'refunded' : 'partially_refunded';
      await payment.save();

      await Ticket.updateMany(
        { _id: { $in: refund.tickets }, status: { $in: ['paid', 'used'] } },
        { status: 'cancelled' },
      );
    } else {
      refund.status = 'rejected';
      refund.processedBy = req.userId;
      refund.processedAt = new Date();
      await refund.save();
    }
    return res.status(200).json({ message: `Refund ${refund.status}`, refund });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getRefunds = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { user: req.userId };
    const refunds = await Refund.find(filter).populate('payment').sort({ createdAt: -1 });
    return res.status(200).json(refunds);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.createPayout = async (req, res) => {
  try {
    if (req.user.role !== 'organizer' && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Organizers only' });
    }
    const PayoutModel = require('../model/Payout');
    const { amount, organization, periodStart, periodEnd } = req.body;
    const payout = await PayoutModel.create({
      organizer: req.userId, organization,
      amount, currency: 'USD',
      periodStart: periodStart ? new Date(periodStart) : undefined,
      periodEnd: periodEnd ? new Date(periodEnd) : undefined,
      status: 'pending',
    });
    return res.status(201).json({ message: 'Payout created', payout });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getPayouts = async (req, res) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { organizer: req.userId };
    const PayoutModel = require('../model/Payout');
    const payouts = await PayoutModel.find(filter).populate('organization').sort({ createdAt: -1 });
    return res.status(200).json(payouts);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
