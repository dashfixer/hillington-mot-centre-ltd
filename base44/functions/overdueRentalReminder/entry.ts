import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        const rentals = await base44.asServiceRole.entities.WeeklyRental.list("-week_start_date", 500);
        const drivers = await base44.asServiceRole.entities.Driver.list();

        const driverMap = {};
        drivers.forEach(d => { driverMap[d.id] = d; });

        const now = new Date();
        const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;
        const CUTOFF = "2026-06-01";

        const overdueRentals = rentals.filter(r => {
            if (r.week_start_date < CUTOFF) return false;
            if (r.status === "paid" || r.status === "cancelled") return false;
            if (!r.amount_due || r.amount_due <= 0) return false;
            const msOverdue = now - new Date(r.week_start_date);
            return msOverdue > TWO_DAYS_MS;
        });

        // Group by driver
        const byDriver = {};
        overdueRentals.forEach(r => {
            if (!byDriver[r.driver_id]) byDriver[r.driver_id] = [];
            byDriver[r.driver_id].push(r);
        });

        // Mark all overdue rentals as late and flag them
        for (const [driverId, driverRentals] of Object.entries(byDriver)) {
            for (const r of driverRentals) {
                if (!r.admin_alerted_overdue) {
                    await base44.asServiceRole.entities.WeeklyRental.update(r.id, {
                        admin_alerted_overdue: true,
                        status: "late",
                    });
                }
            }
        }

        // Build in-app notifications for each driver (accessible via Driver Dashboard)
        const notificationResults = [];
        for (const [driverId, driverRentals] of Object.entries(byDriver)) {
            const driver = driverMap[driverId];
            if (!driver) continue;
            if (!driver.weekly_rent_amount || driver.weekly_rent_amount <= 0) continue;

            const totalOwed = driverRentals.reduce((s, r) => s + (r.amount_due || 0), 0);
            const weekLabels = driverRentals.map(r => {
                const d = new Date(r.week_start_date);
                return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
            }).join(", ");

            // Create in-app notification for the driver
            await base44.asServiceRole.entities.DriverNotification.create({
                driver_id: driverId,
                driver_email: driver.email || "",
                notification_type: "general",
                title: "⚠️ Overdue Rental Payment",
                message: `Your rental payment(s) for week(s) of ${weekLabels} totalling £${totalOwed.toFixed(2)} are overdue. Please arrange payment immediately.`,
                priority: "urgent",
                is_read: false,
                sent_by: "Fleet Management"
            });

            notificationResults.push({ driver: driver.full_name, weeks: driverRentals.length, totalOwed });
        }

        // Send a single admin digest email listing all overdue drivers
        const adminUsers = await base44.asServiceRole.entities.User.filter({ role: "admin" });

        if (overdueRentals.length > 0 && adminUsers.length > 0) {
            const driverSummary = Object.entries(byDriver).map(([driverId, driverRentals]) => {
                const driver = driverMap[driverId];
                if (!driver || !driver.weekly_rent_amount || driver.weekly_rent_amount <= 0) return null;
                const totalOwed = driverRentals.reduce((s, r) => s + (r.amount_due || 0), 0);
                const weekLabels = driverRentals.map(r => {
                    const d = new Date(r.week_start_date);
                    return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
                }).join(", ");
                return `• ${driver.full_name} (${driver.bank_payment_reference || driver.phone || "no ref"}) — £${totalOwed.toFixed(2)} overdue — week(s): ${weekLabels}`;
            }).filter(Boolean).join("\n");

            const grandTotal = overdueRentals.reduce((s, r) => s + (r.amount_due || 0), 0);
            const today = now.toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" });

            const adminBody = `Overdue Rental Payment Report — ${today}

The following drivers have rental payments more than 2 days overdue:

${driverSummary}

Total outstanding across all drivers: £${grandTotal.toFixed(2)}

Drivers have been notified via in-app alerts. Please follow up as necessary.

Fleet Management System`;

            for (const admin of adminUsers) {
                if (admin.email) {
                    await base44.asServiceRole.integrations.Core.SendEmail({
                        to: admin.email,
                        subject: `⚠️ ${Object.keys(byDriver).length} Driver(s) With Overdue Rental Payments — £${grandTotal.toFixed(2)} Outstanding`,
                        body: adminBody,
                    });
                }
            }
        }

        return Response.json({
            success: true,
            overdueCount: overdueRentals.length,
            driversAffected: notificationResults.length,
            results: notificationResults,
        });

    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});