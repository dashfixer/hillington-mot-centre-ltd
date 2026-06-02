import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        // Use service role for scheduled/admin operations
        const rentals = await base44.asServiceRole.entities.WeeklyRental.list("-week_start_date", 500);
        const drivers = await base44.asServiceRole.entities.Driver.list();

        const driverMap = {};
        drivers.forEach(d => { driverMap[d.id] = d; });

        const now = new Date();
        const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

        // Only rentals from 2026-06-01 onwards
        const CUTOFF = "2026-06-01";

        const overdueRentals = rentals.filter(r => {
            if (r.week_start_date < CUTOFF) return false;
            if (r.status === "paid") return false;
            const weekDate = new Date(r.week_start_date);
            const msOverdue = now - weekDate;
            return msOverdue > TWO_DAYS_MS;
        });

        // Group by driver to send one combined email per driver
        const byDriver = {};
        overdueRentals.forEach(r => {
            if (!byDriver[r.driver_id]) byDriver[r.driver_id] = [];
            byDriver[r.driver_id].push(r);
        });

        const results = [];

        for (const [driverId, driverRentals] of Object.entries(byDriver)) {
            const driver = driverMap[driverId];
            if (!driver || !driver.email) {
                results.push({ driver_id: driverId, skipped: true, reason: "no email" });
                continue;
            }

            // Skip drivers with £0 weekly rate
            if (!driver.weekly_rent_amount || driver.weekly_rent_amount <= 0) {
                results.push({ driver_id: driverId, skipped: true, reason: "zero rate" });
                continue;
            }

            const weekList = driverRentals.map(r => {
                const d = new Date(r.week_start_date);
                const label = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
                return `• Week of ${label} — £${r.amount_due} (${r.status})`;
            }).join("\n");

            const totalOwed = driverRentals.reduce((s, r) => s + (r.amount_due || 0), 0);

            const body = `Dear ${driver.full_name},

This is a friendly reminder that the following weekly rental payment(s) are overdue:

${weekList}

Total outstanding: £${totalOwed.toFixed(2)}

Please arrange payment as soon as possible. If you have already paid or have any queries, please contact us directly by replying to this email or via the messaging feature in your Driver App.

Thank you,
Fleet Management Team`;

            await base44.asServiceRole.integrations.Core.SendEmail({
                to: driver.email,
                subject: `⚠️ Overdue Rental Payment Reminder — £${totalOwed.toFixed(2)} Outstanding`,
                body,
            });

            // Mark that we have alerted admin
            for (const r of driverRentals) {
                if (!r.admin_alerted_overdue) {
                    await base44.asServiceRole.entities.WeeklyRental.update(r.id, {
                        admin_alerted_overdue: true,
                        status: "late",
                    });
                }
            }

            results.push({ driver: driver.full_name, email: driver.email, weeks: driverRentals.length, totalOwed });
        }

        return Response.json({
            success: true,
            checked: overdueRentals.length,
            driversNotified: results.filter(r => !r.skipped).length,
            results,
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});