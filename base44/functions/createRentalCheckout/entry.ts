import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';
import Stripe from 'npm:stripe@17.7.0';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY"));
    const body = await req.json();
    const { rental_ids, return_url } = body;

    if (!rental_ids || !rental_ids.length) {
      return Response.json({ error: 'No rental IDs provided' }, { status: 400 });
    }

    // Fetch the specific rentals
    const allRentals = await base44.entities.WeeklyRental.filter({});
    const rentals = allRentals.filter(r => rental_ids.includes(r.id) && r.status !== 'paid');

    if (!rentals.length) {
      return Response.json({ error: 'No outstanding rentals found' }, { status: 400 });
    }

    const totalPence = Math.round(rentals.reduce((sum, r) => sum + (r.amount_due || 0), 0) * 100);
    const weekLabels = rentals.map(r => r.week_start_date).join(', ');

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: [{
        price_data: {
          currency: 'gbp',
          product: 'prod_UmwWj2zFhD2iXy',
          unit_amount: totalPence,
        },
        quantity: 1,
      }],
      metadata: {
        base44_app_id: Deno.env.get("BASE44_APP_ID"),
        driver_id: rentals[0].driver_id,
        driver_name: rentals[0].driver_name || '',
        rental_ids: JSON.stringify(rental_ids),
        weeks: weekLabels,
      },
      success_url: return_url || 'https://example.com/success',
      cancel_url: return_url || 'https://example.com/cancel',
    });

    console.log(`Checkout session created for driver ${rentals[0].driver_name}, amount: £${(totalPence/100).toFixed(2)}, rentals: ${rental_ids.join(',')}`);

    return Response.json({ url: session.url });
  } catch (error) {
    console.error('Stripe checkout error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});