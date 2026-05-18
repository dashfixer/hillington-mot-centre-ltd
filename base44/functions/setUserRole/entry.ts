import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user || user.role !== 'admin') {
            return Response.json({ error: 'Forbidden' }, { status: 403 });
        }

        const { user_id, role } = await req.json();
        if (!user_id || !role) {
            return Response.json({ error: 'user_id and role are required' }, { status: 400 });
        }

        await base44.asServiceRole.entities.User.update(user_id, { role });
        return Response.json({ success: true, message: `User ${user_id} role set to ${role}` });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});