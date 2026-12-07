const mongoose = require('mongoose');

const organizationMemberSchema = new mongoose.Schema({
  organization: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: {
    type: String,
    enum: ['owner', 'admin', 'member', 'staff'],
    default: 'member',
  },
  status: {
    type: String,
    enum: ['pending', 'active', 'left', 'removed'],
    default: 'pending',
  },
  invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  invitedAt: { type: Date },
  joinedAt: { type: Date },
}, { timestamps: true });

organizationMemberSchema.index({ organization: 1, user: 1 }, { unique: true });
organizationMemberSchema.index({ user: 1, status: 1 });

const OrganizationMember = mongoose.model('OrganizationMember', organizationMemberSchema);
module.exports = OrganizationMember;
