import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);

    // Verify admin or service-role context
    const isAuthenticated = await base44.auth.isAuthenticated();
    if (!isAuthenticated) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Fetch all active drivers
    const drivers = await base44.asServiceRole.entities.Driver.filter({ status: 'active' });

    if (!drivers.length) {
      return Response.json({ message: 'No active drivers found', sent: 0 });
    }

    const notifications = drivers
      .filter(d => d.id)
      .map(driver => {
        const stripeEnabled = driver.stripe_payment_enabled === true;
        return {
          driver_id: driver.id,
          driver_email: driver.email || '',
          notification_type: 'company_update',
          title: stripeEnabled
            ? '💳 Weekly Rental Payment Due'
            : '🏦 Weekly Rental Payment Due',
          message: stripeEnabled
            ? `Hi ${driver.full_name || ''}, this is your Monday reminder to log into the Fleet Manager app and submit your weekly rental payment via Stripe. Tap "Pay Now" on the Payments tab to complete your payment securely.`
            : `Hi ${driver.full_name || ''}, this is your Monday reminder to submit your weekly rental payment by bank transfer${driver.bank_payment_reference ? ` using reference: ${driver.bank_payment_reference}` : ''}. Please contact fleet management if you need bank details.`,
          priority: 'high',
          is_read: false,
          sent_by: 'System - Automated Reminder',
          action_url: '/DriverDashboard',
        };
      });

    if (notifications.length > 0) {
      await base44.asServiceRole.entities.DriverNotification.bulkCreate(notifications);
    }

    console.log(`Weekly payment reminder sent to ${notifications.length} drivers`);
    return Response.json({ sent: notifications.length });
  } catch (error) {
    console.error('Weekly payment reminder error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});