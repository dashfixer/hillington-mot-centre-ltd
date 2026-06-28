import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import Stripe from 'npm:stripe@17.7.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY"));
    const body = await req.text();
    const sig = req.headers.get('stripe-signature');
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

    let event;
    if (webhookSecret && sig) {
      event = await stripe.webhooks.constructEventAsync(body, sig, webhookSecret);
    } else {
      event = JSON.parse(body);
    }

    if (event.type === 'checkout.session.completed') {
      const session = event.data.object;
      const rentalIdsStr = session.metadata?.rental_ids;

      if (rentalIdsStr) {
        const rentalIds = JSON.parse(rentalIdsStr);
        const today = new Date().toISOString().split('T')[0];

        for (const rentalId of rentalIds) {
          await base44.asServiceRole.entities.WeeklyRental.update(rentalId, {
            status: 'paid',
            paid_date: today,
            amount_paid: (session.amount_total || 0) / 100,
            notes: `Paid via Stripe (${session.payment_intent})`,
          });
        }
        console.log(`Marked ${rentalIds.length} rentals as paid for driver ${session.metadata?.driver_name}`);
      }
    }

    return Response.json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error.message);
    return Response.json({ error: error.message }, { status: 400 });
  }
});