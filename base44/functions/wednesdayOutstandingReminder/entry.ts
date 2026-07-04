import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    const isAuthenticated = await base44.auth.isAuthenticated();
    if (!isAuthenticated) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get this week's Monday
    const now = new Date();
    const dow = now.getDay();
    const diff = dow === 0 ? -6 : 1 - dow;
    const thisMonday = new Date(now);
    thisMonday.setDate(now.getDate() + diff);
    thisMonday.setHours(0, 0, 0, 0);
    const mondayStr = thisMonday.toISOString().split("T")[0];

    // Fetch all rentals for this week that are unpaid
    const rentals = await base44.asServiceRole.entities.WeeklyRental.filter({ week_start_date: mondayStr, status: "pending" });
    // Also include "late" status in case already flagged
    const lateRentals = await base44.asServiceRole.entities.WeeklyRental.filter({ week_start_date: mondayStr, status: "late" });
    const outstanding = [...rentals, ...lateRentals];

    if (!outstanding.length) {
      return Response.json({ message: 'No outstanding balances this week', sent: 0 });
    }

    // Fetch active drivers
    const drivers = await base44.asServiceRole.entities.Driver.filter({ status: 'active' });
    const driverMap = {};
    drivers.forEach(d => { driverMap[d.id] = d; });

    const sentEmails = [];

    for (const rental of outstanding) {
      const driver = driverMap[rental.driver_id];
      if (!driver || !driver.email) {
        console.log(`Skipping rental ${rental.id} — no driver or email`);
        continue;
      }

      const amountDue = rental.amount_due || 0;
      const weekLabel = thisMonday.toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

      const stripeEnabled = driver.stripe_payment_enabled === true;
      const payInstruction = stripeEnabled
        ? `You can pay securely by card via the Fleet Manager app — just open the Payments tab and tap "Pay Now".`
        : `Please arrange payment by bank transfer${driver.bank_payment_reference ? ` using reference: ${driver.bank_payment_reference}` : ''}. If you've already paid, please report it in the app's Payments tab so we can update our records.`;

      const subject = `Friendly reminder: weekly rental payment due (£${amountDue.toFixed(2)})`;
      const body = `Hi ${driver.full_name || ''},

Just a gentle reminder that your weekly rental payment of £${amountDue.toFixed(2)} for the week starting ${weekLabel} is still outstanding.

${payInstruction}

If you have any questions or need help, please don't hesitate to contact the office.

Thank you,
Fleet Management`;

      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: driver.email,
          subject,
          body,
        });
        sentEmails.push({ driver: driver.full_name, email: driver.email, amount: amountDue });
      } catch (emailErr) {
        console.error(`Failed to email ${driver.email}:`, emailErr.message);
      }
    }

    console.log(`Wednesday outstanding-balance reminder: sent ${sentEmails.length} email(s)`);
    return Response.json({ sent: sentEmails.length, details: sentEmails });
  } catch (error) {
    console.error('Wednesday reminder error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});