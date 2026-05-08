import { createClientFromRequest } from 'npm:@base44/sdk@0.8.25';

Deno.serve(async (req) => {
    try {
        const base44 = createClientFromRequest(req);
        const user = await base44.auth.me();
        if (!user) {
            return Response.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { registration } = await req.json();
        if (!registration) {
            return Response.json({ error: 'Registration number required' }, { status: 400 });
        }

        const apiKey = Deno.env.get('VEHICLE_REG_API_KEY');
        if (!apiKey) {
            return Response.json({ error: 'API key not configured' }, { status: 500 });
        }

        // Clean the registration — remove spaces, uppercase
        const cleanReg = registration.replace(/\s+/g, '').toUpperCase();

        const response = await fetch('https://driver-vehicle-licensing.api.gov.uk/vehicle-enquiry/v1/vehicles', {
            method: 'POST',
            headers: {
                'x-api-key': apiKey,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ registrationNumber: cleanReg })
        });

        if (response.status === 404) {
            return Response.json({ error: 'Vehicle not found for this registration' }, { status: 404 });
        }

        if (!response.ok) {
            const err = await response.text();
            return Response.json({ error: `DVLA API error: ${response.status}` }, { status: 502 });
        }

        const data = await response.json();

        // Map DVLA fields to our vehicle schema
        const result = {
            make: data.make || '',
            model: data.model || '',
            year: data.yearOfManufacture || null,
            color: data.colour ? (data.colour.charAt(0) + data.colour.slice(1).toLowerCase()) : '',
            fuel_type: data.fuelType || '',
            mot_due_date: data.motExpiryDate || '',
            engine_capacity: data.engineCapacity || null,
            co2_emissions: data.co2Emissions || null,
            tax_status: data.taxStatus || '',
            mot_status: data.motStatus || ''
        };

        return Response.json({ vehicle: result });
    } catch (error) {
        return Response.json({ error: error.message }, { status: 500 });
    }
});