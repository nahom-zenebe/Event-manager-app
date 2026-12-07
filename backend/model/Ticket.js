const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  ticketType: { type: mongoose.Schema.Types.ObjectId, ref: 'TicketType', required: true },
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  bookingReference: { type: String, unique: true },
  status: {
    type: String,
    enum: ['reserved', 'paid', 'cancelled', 'used', 'expired', 'transferred'],
    default: 'reserved',
  },
  qrCode: { type: String, unique: true },
  pricePaid: { type: Number, min: 0 },
  currency: { type: String, default: 'USD', uppercase: true },
  reservedUntil: { type: Date },
  purchasedAt: { type: Date },
  usedAt: { type: Date },
  cancelledAt: { type: Date },
  transferredFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  transferredTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  transferToken: { type: String },
  couponCode: { type: String, trim: true },
  discountAmount: { type: Number, default: 0, min: 0 },
}, { timestamps: true });

ticketSchema.index({ qrCode: 1 }, { unique: true });
ticketSchema.index({ buyer: 1, status: 1 });
ticketSchema.index({ event: 1, status: 1 });
ticketSchema.index({ reservedUntil: 1 });

const Ticket = mongoose.model('Ticket', ticketSchema);
module.exports = Ticket;
