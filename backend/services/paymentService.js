const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || null);

/**
 * Throws a clear configuration error when Stripe credentials are missing.
 * Payments are never faked.
 */
function requireStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    const err = new Error('Payment gateway is not configured on the server');
    err.statusCode = 503;
    throw err;
  }
}

/**
 * Create a Stripe Payment Intent for a booking.
 * Returns the client secret to be confirmed on the client and the intent id.
 */
async function createPaymentIntent({ amount, currency = 'usd', metadata = {}, idempotencyKey }) {
  requireStripe();
  const intent = await stripe.paymentIntents.create({
    amount: Math.round(amount * 100), // cents
    currency,
    metadata,
    automatic_payment_methods: { enabled: true },
  }, idempotencyKey ? { idempotencyKey } : undefined);
  return {
    id: intent.id,
    clientSecret: intent.client_secret,
    status: intent.status,
    amount: intent.amount / 100,
    currency: intent.currency,
  };
}

/**
 * Verify a payment intent directly with Stripe (server-side source of truth).
 * Never trust client-supplied payment success.
 */
async function verifyPaymentIntent(paymentIntentId) {
  requireStripe();
  const intent = await stripe.paymentIntents.retrieve(paymentIntentId);
  return {
    id: intent.id,
    status: intent.status, // succeeded, requires_payment_method, requires_confirmation, canceled, etc.
    amount: intent.amount / 100,
    currency: intent.currency,
    metadata: intent.metadata,
    latestCharge: intent.latest_charge,
  };
}

/**
 * Create a refund via Stripe (optional provider refund).
 */
async function createRefund({ paymentIntentId, amount, reason }) {
  requireStripe();
  const refund = await stripe.refunds.create({
    payment_intent: paymentIntentId,
    amount: amount ? Math.round(amount * 100) : undefined,
    reason: reason || null,
    metadata: { reason: reason || 'requested_by_user' },
  });
  return {
    id: refund.id,
    status: refund.status,
    amount: refund.amount / 100,
    currency: refund.currency,
  };
}

module.exports = { createPaymentIntent, verifyPaymentIntent, createRefund, requireStripe };
