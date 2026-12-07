const mongoose = require('mongoose');

const refundSchema = new mongoose.Schema({
  payment: { type: mongoose.Schema.Types.ObjectId, ref: 'Payment', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tickets: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' }],
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'USD', uppercase: true },
  reason: { type: String, trim: true },
  status: {
    type: String,
    enum: ['requested', 'approved', 'rejected', 'processed', 'failed'],
    default: 'requested',
  },
  providerRefundId: { type: String },
  processedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  processedAt: { type: Date },
}, { timestamps: true });

refundSchema.index({ payment: 1, status: 1 });
refundSchema.index({ user: 1, status: 1 });

const Refund = mongoose.model('Refund', refundSchema);
module.exports = Refund;
