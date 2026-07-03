import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

function getWeekStart() {
  const now = new Date();
  const day = now.getUTCDay();
  const diff = now.getUTCDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), diff));
  return monday.toISOString().split('T')[0];
}

function buildEmailBody(report) {
  const { summary, paid_via_stripe, outstanding_balances, no_rental_record, week_start_date } = report;

  let html = `<div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto;">
    <h2 style="color: #1e293b;">💳 Stripe Payment Report</h2>
    <p style="color: #64748b;">Week starting <strong>${week_start_date}</strong></p>

    <div style="display: flex; gap: 16px; margin: 20px 0;">
      <div style="background: #f0fdf4; padding: 15px; border-radius: 8px; flex: 1;">
        <p style="margin: 0; color: #166534; font-size: 13px;">Collected (Stripe)</p>
        <p style="margin: 4px 0 0; font-size: 22px; font-weight: bold; color: #166534;">&pound;${summary.total_collected.toFixed(2)}</p>
        <p style="margin: 2px 0 0; font-size: 12px; color: #166534;">${summary.drivers_paid} driver(s) paid</p>
      </div>
      <div style="background: #fef2f2; padding: 15px; border-radius: 8px; flex: 1;">
        <p style="margin: 0; color: #991b1b; font-size: 13px;">Outstanding</p>
        <p style="margin: 4px 0 0; font-size: 22px; font-weight: bold; color: #991b1b;">&pound;${summary.total_outstanding.toFixed(2)}</p>
        <p style="margin: 2px 0 0; font-size: 12px; color: #991b1b;">${summary.drivers_outstanding} driver(s) outstanding</p>
      </div>
    </div>`;

  html += `<h3 style="color: #166534; border-bottom: 2px solid #dcfce7; padding-bottom: 6px;">Paid via Stripe (${paid_via_stripe.length})</h3>`;
  if (paid_via_stripe.length > 0) {
    html += `<table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
      <tr style="background: #f8fafc;">
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Driver</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Vehicle</th>
        <th style="padding: 8px; text-align: right; border: 1px solid #e2e8f0; font-size: 13px;">Amount</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Paid Date</th>
      </tr>`;
    for (const p of paid_via_stripe) {
      html += `<tr>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${p.driver_name || '\u2014'}</td>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${p.vehicle_registration || '\u2014'}</td>
        <td style="padding: 8px; text-align: right; border: 1px solid #e2e8f0; font-size: 13px; color: #166534; font-weight: bold;">&pound;${(p.amount_paid || 0).toFixed(2)}</td>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${p.paid_date || '\u2014'}</td>
      </tr>`;
    }
    html += `</table>`;
  } else {
    html += `<p style="color: #64748b; font-size: 13px;">No Stripe payments received yet this week.</p>`;
  }

  html += `<h3 style="color: #991b1b; border-bottom: 2px solid #fecaca; padding-bottom: 6px;">Outstanding Balances (${outstanding_balances.length})</h3>`;
  if (outstanding_balances.length > 0) {
    html += `<table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
      <tr style="background: #f8fafc;">
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Driver</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Vehicle</th>
        <th style="padding: 8px; text-align: right; border: 1px solid #e2e8f0; font-size: 13px;">Amount Due</th>
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Status</th>
        <th style="padding: 8px; text-align: center; border: 1px solid #e2e8f0; font-size: 13px;">Stripe</th>
      </tr>`;
    for (const o of outstanding_balances) {
      html += `<tr>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${o.driver_name || '\u2014'}</td>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${o.vehicle_registration || '\u2014'}</td>
        <td style="padding: 8px; text-align: right; border: 1px solid #e2e8f0; font-size: 13px; color: #991b1b; font-weight: bold;">&pound;${(o.amount_due || 0).toFixed(2)}</td>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${o.status}</td>
        <td style="padding: 8px; text-align: center; border: 1px solid #e2e8f0; font-size: 13px;">${o.stripe_enabled ? '\u2705' : '\u274c'}</td>
      </tr>`;
    }
    html += `</table>`;
  } else {
    html += `<p style="color: #166534; font-size: 13px;">All drivers have paid this week!</p>`;
  }

  if (no_rental_record.length > 0) {
    html += `<h3 style="color: #64748b; border-bottom: 2px solid #e2e8f0; padding-bottom: 6px;">Stripe-enabled drivers with no rental record (${no_rental_record.length})</h3>`;
    html += `<table style="width: 100%; border-collapse: collapse;">
      <tr style="background: #f8fafc;">
        <th style="padding: 8px; text-align: left; border: 1px solid #e2e8f0; font-size: 13px;">Driver</th>
        <th style="padding: 8px; text-align: right; border: 1px solid #e2e8f0; font-size: 13px;">Weekly Rent</th>
      </tr>`;
    for (const d of no_rental_record) {
      html += `<tr>
        <td style="padding: 8px; border: 1px solid #e2e8f0; font-size: 13px;">${d.driver_name}</td>
        <td style="padding: 8px; text-align: right; border: 1px solid #e2e8f0; font-size: 13px;">&pound;${(d.weekly_rent_amount || 0).toFixed(2)}</td>
      </tr>`;
    }
    html += `</table>`;
  }

  html += `<p style="color: #94a3b8; font-size: 11px; margin-top: 30px; border-top: 1px solid #e2e8f0; padding-top: 10px;">This report was generated automatically. View the full report in the Fleet Manager admin dashboard.</p>`;
  html += `</div>`;
  return html;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const weekStart = getWeekStart();

    // Fetch all rentals for the current week
    const rentals = await base44.asServiceRole.entities.WeeklyRental.filter({ week_start_date: weekStart });

    // Fetch all active drivers
    const drivers = await base44.asServiceRole.entities.Driver.filter({ status: 'active' });
    const driverMap = new Map(drivers.map(d => [d.id, d]));

    // Categorize
    const stripePaid = rentals.filter(r => r.status === 'paid' && r.notes && r.notes.toLowerCase().includes('stripe'));
    const outstanding = rentals.filter(r => r.status !== 'paid' && r.status !== 'cancelled');

    // Stripe-enabled drivers with no rental record for this week
    const stripeDrivers = drivers.filter(d => d.stripe_payment_enabled);
    const rentalDriverIds = new Set(rentals.map(r => r.driver_id));
    const noRentalRecord = stripeDrivers.filter(d => !rentalDriverIds.has(d.id));

    const totalCollected = stripePaid.reduce((sum, r) => sum + (r.amount_paid || 0), 0);
    const totalOutstanding = outstanding.reduce((sum, r) => sum + (r.amount_due || 0), 0);

    const report = {
      week_start_date: weekStart,
      generated_at: new Date().toISOString(),
      summary: {
        total_collected: totalCollected,
        total_outstanding: totalOutstanding,
        drivers_paid: stripePaid.length,
        drivers_outstanding: outstanding.length,
        drivers_no_record: noRentalRecord.length,
      },
      paid_via_stripe: stripePaid.map(r => ({
        driver_name: r.driver_name,
        driver_id: r.driver_id,
        amount_paid: r.amount_paid,
        paid_date: r.paid_date,
        vehicle_registration: r.vehicle_registration,
      })),
      outstanding_balances: outstanding.map(r => ({
        driver_name: r.driver_name,
        driver_id: r.driver_id,
        amount_due: r.amount_due,
        status: r.status,
        vehicle_registration: r.vehicle_registration,
        stripe_enabled: driverMap.get(r.driver_id)?.stripe_payment_enabled || false,
      })),
      no_rental_record: noRentalRecord.map(d => ({
        driver_name: d.full_name,
        driver_id: d.id,
        weekly_rent_amount: d.weekly_rent_amount,
      })),
    };

    // Determine if this is a scheduler call (no auth user) or an admin viewing the page
    let user = null;
    try {
      user = await base44.auth.me();
    } catch {
      // No authenticated user — scheduler call
    }

    if (!user) {
      // Scheduler call — email the report to all admins
      const admins = await base44.asServiceRole.entities.User.filter({ role: 'admin' });
      const emailBody = buildEmailBody(report);

      let emailed = 0;
      for (const admin of admins) {
        if (admin.email) {
          try {
            await base44.asServiceRole.integrations.Core.SendEmail({
              to: admin.email,
              subject: `Stripe Payment Report — Week of ${weekStart}`,
              body: emailBody,
            });
            emailed++;
          } catch (e) {
            console.error(`Failed to email ${admin.email}:`, e.message);
          }
        }
      }

      console.log(`Stripe payment report emailed to ${emailed} admin(s) for week ${weekStart}`);
      return Response.json({ ...report, emailed_to: emailed });
    }

    // Admin viewing the page — verify admin role
    if (user.role !== 'admin') {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    return Response.json(report);
  } catch (error) {
    console.error('Stripe payment report error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});