import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user || user.role !== 'admin') {
      return Response.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { accessToken } = await base44.asServiceRole.connectors.getConnection("googlesheets");
    const { rows, weekDates } = await req.json();

    // Create a new spreadsheet
    const title = `Rental Payments - ${new Date().toLocaleDateString('en-GB')}`;
    const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        properties: { title },
        sheets: [{ properties: { title: 'Weekly Summary' } }]
      })
    });

    if (!createRes.ok) {
      const err = await createRes.text();
      console.error('Failed to create spreadsheet:', err);
      return Response.json({ error: 'Failed to create spreadsheet' }, { status: 500 });
    }

    const spreadsheet = await createRes.json();
    const spreadsheetId = spreadsheet.spreadsheetId;
    const sheetUrl = spreadsheet.spreadsheetUrl;

    // Build header row
    const headers = ['Driver', 'Bank Ref', 'Vehicle', 'Weekly Rate (£)', ...weekDates];

    // Build data rows from the payload
    const dataRows = rows.map(r => [
      r.driverName,
      r.bankRef || '',
      r.vehicleReg || '',
      r.weeklyRate || '',
      ...r.weekStatuses
    ]);

    // Add a totals summary row
    const allValues = [headers, ...dataRows];

    // Write all data in one batch
    const updateRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/A1?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          range: 'A1',
          majorDimension: 'ROWS',
          values: allValues
        })
      }
    );

    if (!updateRes.ok) {
      const err = await updateRes.text();
      console.error('Failed to write data:', err);
      return Response.json({ error: 'Failed to write data to spreadsheet' }, { status: 500 });
    }

    // Bold the header row and auto-resize
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: { sheetId: 0, startRowIndex: 0, endRowIndex: 1 },
                cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.15, green: 0.15, blue: 0.15 }, horizontalAlignment: 'CENTER' } },
                fields: 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)'
              }
            },
            {
              updateSheetProperties: {
                properties: { sheetId: 0, gridProperties: { frozenRowCount: 1 } },
                fields: 'gridProperties.frozenRowCount'
              }
            },
            {
              autoResizeDimensions: {
                dimensions: { sheetId: 0, dimension: 'COLUMNS', startIndex: 0, endIndex: headers.length }
              }
            }
          ]
        })
      }
    );

    console.log('Spreadsheet created:', sheetUrl);
    return Response.json({ url: sheetUrl, title });
  } catch (error) {
    console.error('Export error:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
});