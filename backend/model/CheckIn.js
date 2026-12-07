const mongoose = require('mongoose');

const checkInSchema = new mongoose.Schema({
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true },
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  checkedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  method: { type: String, enum: ['qr', 'manual'], default: 'qr' },
  checkedInAt: { type: Date, default: Date.now },
  checkedOutAt: { type: Date },
}, { timestamps: true });

checkInSchema.index({ ticket: 1 }, { unique: true });
checkInSchema.index({ event: 1, checkedInAt: -1 });
checkInSchema.index({ user: 1 });

const CheckIn = mongoose.model('CheckIn', checkInSchema);
module.exports = CheckIn;
