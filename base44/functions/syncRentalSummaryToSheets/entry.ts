import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const SHEET_NAME = 'Hillington Fleet - Weekly Rental Summary';
const TABS = ['Weekly Summary', 'Driver Status'];

const STATUS_LABELS = {
  paid: 'Paid',
  late: 'Late',
  pending: 'Due',
  cancelled: 'Off Road',
  car_swap: 'Car Swap',
  new_start: 'New Start'
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getWeekStarts(n) {
  const weeks = [];
  const today = new Date();
  const dow = today.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  const thisMonday = new Date(today);
  thisMonday.setDate(today.getDate() + diff);
  thisMonday.setHours(12, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const d = new Date(thisMonday);
    d.setDate(thisMonday.getDate() - i * 7);
    weeks.push(toDateStr(d));
  }
  return weeks;
}

function formatWeek(ws) {
  const [y, m, d] = ws.split('-');
  return `${d} ${MONTHS[Number(m) - 1]} ${y}`;
}

function money(value) {
  return value === null || value === undefined || value === '' ? '' : `£${value}`;
}

async function sheetFetch(url, accessToken, init = {}) {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    },
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) {
    const body = await res.text();
    console.error('Sheets API error', res.status, url, body);
    throw new Error(`Sheets API ${res.status}: ${body.slice(0, 300)}`);
  }
  return res.json();
}

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('googlesheets');

    const weekStarts = getWeekStarts(10).filter((ws) => ws >= '2026-06-01');
    const oldestWeek = weekStarts[weekStarts.length - 1];

    const [drivers, vehicles, assignments] = await Promise.all([
      base44.entities.Driver.list(),
      base44.entities.Vehicle.list(),
      base44.entities.DriverAssignment.filter({ is_current: true })
    ]);

    const rentals = [];
    let cursor = null;
    for (let page = 0; page < 10; page++) {
      const options = { limit: 500 };
      if (cursor) options.cursor = cursor;
      const result = await base44.entities.WeeklyRental.filter(
        { week_start_date: { $gte: oldestWeek } },
        options
      );
      rentals.push(...result.items);
      if (!result.has_more) break;
      cursor = result.next_cursor;
    }

    const driverById = Object.fromEntries(drivers.map((d) => [d.id, d]));
    const vehicleById = Object.fromEntries(vehicles.map((v) => [v.id, v]));

    const assigned = assignments
      .map((a) => ({ assignment: a, driver: driverById[a.driver_id], vehicle: vehicleById[a.vehicle_id] }))
      .filter((row) => row.driver)
      .sort((a, b) => (a.driver.full_name || '').localeCompare(b.driver.full_name || ''));

    const currentWeek = weekStarts[0];

    const summaryRows = assigned.map(({ driver, vehicle }) => {
      const byWeek = {};
      rentals.filter((r) => r.driver_id === driver.id).forEach((r) => {
        byWeek[r.week_start_date] = r;
      });
      const weekCells = weekStarts.map((ws) => {
        const r = byWeek[ws];
        if (!r) return 'Pending';
        return `${STATUS_LABELS[r.status] || 'Pending'} ${money(r.amount_due)}`;
      });
      return [
        driver.full_name || '',
        driver.bank_payment_reference || '',
        vehicle?.registration_number || '',
        money(driver.weekly_rent_amount),
        ...weekCells
      ];
    });

    const statusRows = assigned.map(({ driver, vehicle }) => {
      const driverRentals = rentals.filter((r) => r.driver_id === driver.id);
      const thisWeek = driverRentals.find((r) => r.week_start_date === currentWeek);
      const paid = driverRentals
        .filter((r) => r.paid_date || r.status === 'paid')
        .sort((a, b) => String(b.paid_date || '').localeCompare(String(a.paid_date || '')))[0];
      const vehicleLabel = vehicle ? [vehicle.make, vehicle.model].filter(Boolean).join(' ') : '';
      return [
        driver.full_name || '',
        vehicleLabel,
        vehicle?.registration_number || '',
        driver.status || 'active',
        driver.phone || '',
        money(driver.weekly_rent_amount),
        thisWeek ? `${STATUS_LABELS[thisWeek.status] || 'Pending'} ${money(thisWeek.amount_due)}` : 'Pending',
        paid ? money(paid.amount_paid ?? paid.amount_due) : '',
        paid?.paid_date || ''
      ];
    });

    const summaryHeaders = ['Driver', 'Bank Ref', 'Vehicle', 'Weekly Rate (£)', ...weekStarts.map(formatWeek)];
    const statusHeaders = ['Driver', 'Vehicle', 'Registration', 'Driver Status', 'Phone', 'Weekly Rate (£)', 'This Week', 'Last Payment', 'Last Paid Date'];

    // Find or create the persistent spreadsheet
    const query = encodeURIComponent(`name = '${SHEET_NAME}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`);
    const search = await sheetFetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)&pageSize=1`,
      accessToken
    );

    let spreadsheetId = search.files?.[0]?.id;

    if (!spreadsheetId) {
      const created = await sheetFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
        method: 'POST',
        body: JSON.stringify({
          properties: { title: SHEET_NAME },
          sheets: TABS.map((title) => ({ properties: { title } }))
        })
      });
      spreadsheetId = created.spreadsheetId;
      console.log('Created spreadsheet', spreadsheetId);
    }

    // Make sure both tabs exist
    let meta = await sheetFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
      accessToken
    );
    const existingTitles = (meta.sheets || []).map((s) => s.properties.title);
    const missing = TABS.filter((t) => !existingTitles.includes(t));

    if (missing.length) {
      await sheetFetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, accessToken, {
        method: 'POST',
        body: JSON.stringify({
          requests: missing.map((title) => ({ addSheet: { properties: { title } } }))
        })
      });
      meta = await sheetFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}?fields=sheets.properties`,
        accessToken
      );
    }

    const sheetIds = {};
    (meta.sheets || []).forEach((s) => {
      sheetIds[s.properties.title] = s.properties.sheetId;
    });

    const tabs = [
      { title: 'Weekly Summary', values: [summaryHeaders, ...summaryRows] },
      { title: 'Driver Status', values: [statusHeaders, ...statusRows] }
    ];

    for (const tab of tabs) {
      const quoted = `'${tab.title}'`;
      await sheetFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`${quoted}!A1:Z1000`)}:clear`,
        accessToken,
        { method: 'POST', body: JSON.stringify({}) }
      );
      await sheetFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(`${quoted}!A1`)}?valueInputOption=USER_ENTERED`,
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify({ range: `${quoted}!A1`, majorDimension: 'ROWS', values: tab.values })
        }
      );
    }

    await sheetFetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          ...tabs.map((tab) => ({
            repeatCell: {
              range: { sheetId: sheetIds[tab.title], startRowIndex: 0, endRowIndex: 1 },
              cell: {
                userEnteredFormat: {
                  textFormat: { bold: true },
                  backgroundColor: { red: 0.15, green: 0.15, blue: 0.15 },
                  horizontalAlignment: 'CENTER'
                }
              },
              fields: 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)'
            }
          })),
          ...tabs.map((tab) => ({
            updateSheetProperties: {
              properties: { sheetId: sheetIds[tab.title], gridProperties: { frozenRowCount: 1 } },
              fields: 'gridProperties.frozenRowCount'
            }
          }))
        ]
      })
    });

    const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
    console.log('Synced', assigned.length, 'drivers to', url);

    return Response.json({
      url,
      spreadsheetId,
      drivers: assigned.length,
      weeks: weekStarts.length,
      syncedAt: new Date().toISOString()
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    console.error('Sheet sync failed:', error.message);
    return Response.json({ error: error.message }, { status: 500 });
  }
}