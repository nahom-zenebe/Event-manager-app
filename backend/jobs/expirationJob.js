const cron = require('node-cron');
const mongoose = require('mongoose');
const Ticket = require('../model/Ticket');
const TicketType = require('../model/TicketType');

let task = null;

/**
 * Release unpaid reservations whose TTL has expired.
 * Runs every minute. Uses atomic updates so it is safe to retry.
 */
function startExpirationJob({ ttlMinutes = parseInt(process.env.RESERVATION_TTL_MINUTES || '15', 10) } = {}) {
  if (task) task.stop();
  const cutoff = () => new Date(Date.now() - ttlMinutes * 60 * 1000);
  task = cron.schedule('* * * * *', async () => {
    const nowCutoff = cutoff();
    const expired = await Ticket.find({
      status: 'reserved',
      reservedUntil: { $lt: nowCutoff },
    }).select('event ticketType buyer reservedUntil');
    for (const ticket of expired) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          const current = await Ticket.findById(ticket._id).session(session);
          if (!current || current.status !== 'reserved') return;
          current.status = 'expired';
          await current.save({ session });
          await TicketType.findByIdAndUpdate(current.ticketType, {
            $inc: { availableQuantity: 1 },
          }, { session });
        });
      } finally {
        await session.endSession();
      }
    }
  });
  return task;
}

function stopExpirationJob() {
  if (task) task.stop();
}

module.exports = { startExpirationJob, stopExpirationJob };
