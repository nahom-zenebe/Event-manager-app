const mongoose = require('mongoose');

const notificationPreferenceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  emailEnabled: { type: Boolean, default: true },
  pushEnabled: { type: Boolean, default: true },
  inAppEnabled: { type: Boolean, default: true },
  bookingNotifications: { type: Boolean, default: true },
  reminderNotifications: { type: Boolean, default: true },
  announcementNotifications: { type: Boolean, default: true },
  marketingNotifications: { type: Boolean, default: false },
}, { timestamps: true });

notificationPreferenceSchema.index({ user: 1 }, { unique: true });

const NotificationPreference = mongoose.model('NotificationPreference', notificationPreferenceSchema);
module.exports = NotificationPreference;
