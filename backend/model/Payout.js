const mongoose = require('mongoose');

const payoutSchema = new mongoose.Schema({
  organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization' },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'USD', uppercase: true },
  platformFee: { type: Number, default: 0, min: 0 },
  status: {
    type: String,
    enum: ['pending', 'paid', 'failed'],
    default: 'pending',
  },
  providerPayoutId: { type: String },
  periodStart: { type: Date },
  periodEnd: { type: Date },
  paidAt: { type: Date },
}, { timestamps: true });

payoutSchema.index({ organizer: 1, status: 1 });

const Payout = mongoose.model('Payout', payoutSchema);
module.exports = Payout;
