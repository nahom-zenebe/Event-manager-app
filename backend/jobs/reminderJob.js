const cron = require('node-cron');
const Event = require('../model/Event');
const Ticket = require('../model/Ticket');
const { createNotification, notifyByEmail } = require('../services/notificationService');

let task = null;

/**
 * Send event start reminders to ticket holders.
 * Runs every hour. Dedupes via createNotification so retries never duplicate.
 */
function startReminderJob() {
  if (task) task.stop();
  task = cron.schedule('0 * * * *', async () => {
    const windowStart = new Date(Date.now() + 20 * 60 * 60 * 1000);
    const windowEnd = new Date(Date.now() + 28 * 60 * 60 * 1000);
    const events = await Event.find({
      Startdate: { $gte: windowStart, $lte: windowEnd },
    }).select('_id title Startdate');
    for (const event of events) {
      const tickets = await Ticket.find({
        event: event._id,
        status: 'paid',
      }).select('buyer');
      const buyers = [...new Set(tickets.map((t) => t.buyer.toString()))];
      const startStr = event.Startdate ? event.Startdate.toLocaleString() : '';
      await createNotifications(buyers, {
        type: 'reminder',
        title: `Reminder: ${event.title} starts soon`,
        message: `${event.title} starts at ${startStr}. Don't miss it!`,
        data: { eventId: event._id.toString() },
        channel: 'in_app',
      });
      for (const buyerId of buyers) {
        const user = await require('../model/user').findById(buyerId).select('email name');
        if (user?.email) {
          await notifyByEmail(user._id, {
            subject: `Reminder: ${event.title} starts soon`,
            text: `Hi ${user.name}, ${event.title} starts at ${startStr}.`,
            html: `<p>Hi ${user.name},</p><p>${event.title} starts at ${startStr}.</p>`,
          });
        }
      }
    }
  });
  return task;
}

function stopReminderJob() {
  if (task) task.stop();
}

module.exports = { startReminderJob, stopReminderJob };
