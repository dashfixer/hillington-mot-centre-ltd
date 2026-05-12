import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);

        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Forbidden' }, { status: 403 });
        }

        // Fetch all users and all drivers
        const allUsers = await base44.asServiceRole.entities.User.list();
        const allDrivers = await base44.asServiceRole.entities.Driver.list();

        // Build a map of driver email -> driver record
        const driverByEmail = {};
        for (const d of allDrivers) {
            if (d.email) {
                driverByEmail[d.email.toLowerCase().trim()] = d;
            }
        }

        let updated = 0;
        let skipped = 0;

        for (const u of allUsers) {
            if (!u.email) continue;
            const email = u.email.toLowerCase().trim();
            const matchedDriver = driverByEmail[email];
            if (matchedDriver) {
                const updateData = {};
                if (u.role !== 'driver') updateData.role = 'driver';
                // Update full_name if driver has one and user's name still looks like an email prefix
                if (matchedDriver.full_name) {
                    const looksLikeEmailPrefix = !u.full_name || u.full_name === email.split('@')[0];
                    if (looksLikeEmailPrefix) updateData.full_name = matchedDriver.full_name;
                }
                if (Object.keys(updateData).length > 0) {
                    await base44.asServiceRole.entities.User.update(u.id, updateData);
                    updated++;
                } else {
                    skipped++;
                }
            } else {
                skipped++;
            }
        }

        return Response.json({ message: `Done. ${updated} users updated to driver role, ${skipped} skipped.`, updated, skipped });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});