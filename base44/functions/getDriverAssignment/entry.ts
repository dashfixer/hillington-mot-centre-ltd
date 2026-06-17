import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

        // Find the driver record matching this user's email
        const drivers = await base44.asServiceRole.entities.Driver.filter({ email: user.email });
        if (!drivers || drivers.length === 0) {
            return Response.json({ driver: null, assignment: null, vehicle: null });
        }
        const driver = drivers[0];

        // Get the current assignment using service role (bypasses RLS mismatch)
        const assignments = await base44.asServiceRole.entities.DriverAssignment.filter({ driver_id: driver.id, is_current: true });
        const assignment = assignments[0] || null;

        let vehicle = null;
        if (assignment?.vehicle_id) {
            const vehicles = await base44.asServiceRole.entities.Vehicle.filter({ id: assignment.vehicle_id });
            vehicle = vehicles[0] || null;
        }

        return Response.json({ driver, assignment, vehicle });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});