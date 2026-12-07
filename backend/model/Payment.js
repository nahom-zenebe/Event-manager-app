const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
  tickets: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Ticket' }],
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'USD', uppercase: true },
  platformFee: { type: Number, default: 0, min: 0 },
  organizerEarned: { type: Number, default: 0, min: 0 },
  provider: { type: String, default: 'stripe' },
  providerPaymentIntentId: { type: String },
  providerPaymentId: { type: String },
  providerChargeId: { type: String },
  status: {
    type: String,
    enum: ['pending', 'succeeded', 'failed', 'refunded', 'partially_refunded'],
    default: 'pending',
  },
  idempotencyKey: { type: String, unique: true, sparse: true },
  metadata: mongoose.Schema.Types.Mixed,
  failureReason: { type: String },
}, { timestamps: true });

paymentSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
paymentSchema.index({ user: 1, status: 1 });
paymentSchema.index({ status: 1, createdAt: 1 });

const Payment = mongoose.model('Payment', paymentSchema);
module.exports = Payment;
