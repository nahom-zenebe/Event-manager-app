const mongoose = require('mongoose');

const ticketTypeSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  name: { type: String, required: true, trim: true },
  type: {
    type: String,
    enum: ['vip', 'regular', 'early_bird', 'custom'],
    required: true,
  },
  price: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'USD', uppercase: true },
  totalQuantity: { type: Number, required: true, min: 0 },
  availableQuantity: { type: Number, min: 0 },
  reservedQuantity: { type: Number, default: 0, min: 0 },
  soldQuantity: { type: Number, default: 0, min: 0 },
  salesStart: { type: Date },
  salesEnd: { type: Date },
  perOrderLimit: { type: Number, default: 10, min: 1 },
  description: { type: String, trim: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

ticketTypeSchema.index({ event: 1 });
ticketTypeSchema.index({ event: 1, type: 1 });

const TicketType = mongoose.model('TicketType', ticketTypeSchema);
module.exports = TicketType;
