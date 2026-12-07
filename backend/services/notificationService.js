const Notification = require('../model/Notification');
const NotificationPreference = require('../model/NotificationPreference');
const { sendEmail } = require('./emailService');

/**
 * Create an in-app notification for a user.
 * Duplicate notifications for the same user/type/data within 24h are collapsed
 * so retried jobs never spam users.
 */
async function createNotification({
  user, type, title, message, data = {}, channel = 'in_app',
}) {
  const exists = await Notification.findOne({
    user,
    type,
    'data.eventId': data.eventId || null,
    createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
  });
  if (exists) return exists;

  const notification = await Notification.create({
    user, type, title, message, data, channel,
  });
  return notification;
}

/**
 * Create notifications for many users (deduplicated individually).
 */
async function createNotifications(users, { type, title, message, data = {}, channel = 'in_app' }) {
  const results = [];
  for (const userId of users) {
    results.push(await createNotification({ user: userId, type, title, message, data, channel }));
  }
  return results;
}

/**
 * Email a user when they have email notifications enabled.
 */
async function notifyByEmail(userId, { subject, text, html }) {
  const preference = await NotificationPreference.findOne({ user: userId });
  if (preference && !preference.emailEnabled) return { sent: false, skipped: true };
  const user = (await require('../model/user').findById(userId));
  if (!user || !user.email) return { sent: false, skipped: true, reason: 'no email' };
  return sendEmail({ to: user.email, subject, text, html });
}

module.exports = { createNotification, createNotifications, notifyByEmail };
