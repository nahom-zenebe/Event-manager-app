const mongoose = require('mongoose');

const organizerProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  businessName: { type: String, trim: true },
  taxId: { type: String, trim: true },
  description: { type: String, trim: true },
  website: { type: String, trim: true },
  phone: { type: String, trim: true },
  address: { type: String, trim: true },
  contactEmail: { type: String, trim: true, lowercase: true },
  logo: { type: String },
  verificationStatus: {
    type: String,
    enum: ['pending', 'verified', 'rejected'],
    default: 'pending',
  },
  verificationDocuments: [
    {
      url: { type: String, required: true },
      type: {
        type: String,
        enum: ['identity', 'business_license', 'other'],
        default: 'other',
      },
      uploadedAt: { type: Date, default: Date.now },
    },
  ],
  submittedAt: { type: Date },
  reviewedAt: { type: Date },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  rejectionReason: { type: String },
}, { timestamps: true });

organizerProfileSchema.index({ user: 1 }, { unique: true });

const OrganizerProfile = mongoose.model('OrganizerProfile', organizerProfileSchema);
module.exports = OrganizerProfile;
