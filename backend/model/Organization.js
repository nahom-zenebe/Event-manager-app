const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, unique: true, trim: true },
  description: { type: String, trim: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  organizerProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'OrganizerProfile' },
  email: { type: String, trim: true, lowercase: true },
  phone: { type: String, trim: true },
  address: { type: String, trim: true },
  website: { type: String, trim: true },
  logo: { type: String },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

organizationSchema.index({ slug: 1 }, { unique: true });
organizationSchema.index({ owner: 1 });

const Organization = mongoose.model('Organization', organizationSchema);
module.exports = Organization;
