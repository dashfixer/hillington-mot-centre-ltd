import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { Clock, TrendingUp, Users, ChevronDown, ChevronUp } from "lucide-react";
import { startOfWeek, endOfWeek, subWeeks, format, eachDayOfInterval, startOfDay, endOfDay } from "date-fns";

const WEEK_OPTIONS = [
    { label: "This week", offset: 0 },
    { label: "Last week", offset: 1 },
    { label: "2 weeks ago", offset: 2 },
    { label: "3 weeks ago", offset: 3 },
];

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// Given sorted pings, calculate active hours.
// We treat a "session" as pings within 15 min of each other.
// Any gap > 15 min = new session. Sum session durations.
function calcActiveHours(sortedPings) {
    if (sortedPings.length === 0) return 0;
    const SESSION_GAP_MS = 15 * 60 * 1000;
    let totalMs = 0;
    let sessionStart = new Date(sortedPings[0].pinged_at);
    let sessionEnd = new Date(sortedPings[0].pinged_at);

    for (let i = 1; i < sortedPings.length; i++) {
        const ts = new Date(sortedPings[i].pinged_at);
        if (ts - sessionEnd <= SESSION_GAP_MS) {
            sessionEnd = ts;
        } else {
            totalMs += sessionEnd - sessionStart;
            sessionStart = ts;
            sessionEnd = ts;
        }
    }
    totalMs += sessionEnd - sessionStart;
    return totalMs / (1000 * 60 * 60);
}

function HoursBar({ hours, maxHours }) {
    const pct = maxHours > 0 ? (hours / maxHours) * 100 : 0;
    const color = hours >= 40 ? "bg-emerald-500" : hours >= 20 ? "bg-blue-500" : hours >= 8 ? "bg-amber-400" : "bg-slate-300";
    return (
        <div className="flex items-center gap-3 flex-1">
            <div className="flex-1 bg-slate-100 rounded-full h-2">
                <div className={`${color} h-2 rounded-full transition-all`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-sm font-bold text-slate-700 w-16 text-right">{hours.toFixed(1)}h</span>
        </div>
    );
}

export default function DriverActivitySummary() {
    const [weekOffset, setWeekOffset] = useState(0);
    const [expandedDriver, setExpandedDriver] = useState(null);

    const weekStart = startOfWeek(subWeeks(new Date(), weekOffset), { weekStartsOn: 1 });
    const weekEnd = endOfWeek(subWeeks(new Date(), weekOffset), { weekStartsOn: 1 });
    const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd });

    const { data: drivers = [] } = useQuery({
        queryKey: ["drivers-activity"],
        queryFn: () => base44.entities.Driver.filter({ status: "active" }),
    });

    // Fetch 4 weeks of pings to cover all week offsets without re-fetching
    const cutoff = subWeeks(new Date(), 4);
    const { data: allPings = [], isLoading } = useQuery({
        queryKey: ["pings-activity"],
        queryFn: () => base44.entities.DriverLocation.list("-pinged_at", 5000),
        staleTime: 60000,
    });

    // Filter to selected week
    const weekPings = allPings.filter(p => {
        const ts = new Date(p.pinged_at || p.created_date);
        return ts >= weekStart && ts <= weekEnd && p.latitude && p.longitude;
    });

    // Group pings by driver
    const pingsByDriver = {};
    weekPings.forEach(p => {
        if (!pingsByDriver[p.driver_id]) pingsByDriver[p.driver_id] = [];
        pingsByDriver[p.driver_id].push(p);
    });
    Object.values(pingsByDriver).forEach(arr => arr.sort((a, b) => new Date(a.pinged_at) - new Date(b.pinged_at)));

    // Build per-driver summary
    const driverSummaries = drivers.map(driver => {
        const pings = pingsByDriver[driver.id] || [];
        const totalHours = calcActiveHours(pings);

        // Hours per day of the week
        const hoursPerDay = weekDays.map(day => {
            const dayPings = pings.filter(p => {
                const ts = new Date(p.pinged_at);
                return ts >= startOfDay(day) && ts <= endOfDay(day);
            }).sort((a, b) => new Date(a.pinged_at) - new Date(b.pinged_at));
            return calcActiveHours(dayPings);
        });

        const daysActive = hoursPerDay.filter(h => h > 0).length;
        const avgHoursPerActiveDay = daysActive > 0 ? totalHours / daysActive : 0;

        return { driver, pings, totalHours, hoursPerDay, daysActive, avgHoursPerActiveDay };
    }).filter(d => d.totalHours > 0 || d.pings.length >= 0)
      .sort((a, b) => b.totalHours - a.totalHours);

    const activeDrivers = driverSummaries.filter(d => d.totalHours > 0);
    const inactiveDrivers = driverSummaries.filter(d => d.totalHours === 0);
    const totalFleetHours = activeDrivers.reduce((s, d) => s + d.totalHours, 0);
    const maxHours = activeDrivers.length > 0 ? activeDrivers[0].totalHours : 1;

    // Chart data: fleet total hours per day
    const fleetDailyChart = weekDays.map((day, idx) => ({
        day: DAY_LABELS[idx],
        hours: parseFloat(driverSummaries.reduce((s, d) => s + d.hoursPerDay[idx], 0).toFixed(1))
    }));

    return (
        <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-blue-50 rounded-xl">
                        <Clock className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900">Driver Activity Summary</h1>
                        <p className="text-sm text-slate-500">Active hours based on GPS pings · {format(weekStart, "d MMM")} – {format(weekEnd, "d MMM yyyy")}</p>
                    </div>
                </div>
                {/* Week selector */}
                <div className="flex gap-1">
                    {WEEK_OPTIONS.map(opt => (
                        <button
                            key={opt.offset}
                            onClick={() => setWeekOffset(opt.offset)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                                weekOffset === opt.offset
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Summary stats */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-blue-50 rounded-lg"><TrendingUp className="w-5 h-5 text-blue-600" /></div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900">{totalFleetHours.toFixed(0)}h</p>
                            <p className="text-xs text-slate-500">Total fleet hours</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-emerald-50 rounded-lg"><Users className="w-5 h-5 text-emerald-600" /></div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900">{activeDrivers.length}</p>
                            <p className="text-xs text-slate-500">Active drivers this week</p>
                        </div>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4 flex items-center gap-3">
                        <div className="p-2 bg-amber-50 rounded-lg"><Clock className="w-5 h-5 text-amber-600" /></div>
                        <div>
                            <p className="text-2xl font-bold text-slate-900">
                                {activeDrivers.length > 0 ? (totalFleetHours / activeDrivers.length).toFixed(1) : "0"}h
                            </p>
                            <p className="text-xs text-slate-500">Avg per active driver</p>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Fleet daily activity chart */}
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <CardTitle className="text-base">Fleet Activity by Day</CardTitle>
                </CardHeader>
                <CardContent>
                    <ResponsiveContainer width="100%" height={180}>
                        <BarChart data={fleetDailyChart} barSize={32}>
                            <XAxis dataKey="day" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                            <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} unit="h" width={32} />
                            <Tooltip formatter={(v) => [`${v}h`, "Fleet hours"]} />
                            <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                                {fleetDailyChart.map((entry, idx) => (
                                    <Cell
                                        key={idx}
                                        fill={entry.hours === Math.max(...fleetDailyChart.map(d => d.hours)) ? "#2563eb" : "#bfdbfe"}
                                    />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                </CardContent>
            </Card>

            {/* Per-driver breakdown */}
            <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Driver Breakdown — {activeDrivers.length} active
                </p>

                {isLoading && (
                    <Card className="border-0 shadow-sm">
                        <CardContent className="py-12 text-center text-slate-400">Loading activity data...</CardContent>
                    </Card>
                )}

                {!isLoading && activeDrivers.length === 0 && (
                    <Card className="border-0 shadow-sm">
                        <CardContent className="py-12 text-center">
                            <Clock className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                            <p className="text-slate-500">No GPS activity recorded this week.</p>
                            <p className="text-xs text-slate-400 mt-1">Drivers need to be logged into the app for location tracking to work.</p>
                        </CardContent>
                    </Card>
                )}

                {activeDrivers.map((d, idx) => {
                    const isExpanded = expandedDriver === d.driver.id;
                    const rankColor = idx === 0 ? "bg-amber-100 text-amber-700" : idx === 1 ? "bg-slate-100 text-slate-600" : idx === 2 ? "bg-orange-100 text-orange-700" : "bg-slate-50 text-slate-500";

                    return (
                        <Card key={d.driver.id} className="border-0 shadow-sm overflow-hidden">
                            <CardContent className="p-4">
                                {/* Main row */}
                                <div className="flex items-center gap-3">
                                    <span className={`text-xs font-bold w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 ${rankColor}`}>
                                        #{idx + 1}
                                    </span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <p className="font-semibold text-slate-900 truncate">{d.driver.full_name}</p>
                                            <Badge className={`text-xs flex-shrink-0 ${d.totalHours >= 40 ? "bg-emerald-100 text-emerald-700" : d.totalHours >= 20 ? "bg-blue-100 text-blue-700" : "bg-slate-100 text-slate-600"}`}>
                                                {d.daysActive} day{d.daysActive !== 1 ? "s" : ""} active
                                            </Badge>
                                        </div>
                                        <HoursBar hours={d.totalHours} maxHours={maxHours} />
                                    </div>
                                    <button
                                        onClick={() => setExpandedDriver(isExpanded ? null : d.driver.id)}
                                        className="ml-2 p-1 rounded hover:bg-slate-100 text-slate-400"
                                    >
                                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                    </button>
                                </div>

                                {/* Expanded: daily bar chart per driver */}
                                {isExpanded && (
                                    <div className="mt-4 pt-4 border-t border-slate-100">
                                        <div className="flex items-center gap-4 mb-3 flex-wrap">
                                            <p className="text-xs text-slate-500">Avg <strong>{d.avgHoursPerActiveDay.toFixed(1)}h</strong> per active day · <strong>{d.pings.length}</strong> GPS pings</p>
                                        </div>
                                        <div className="grid grid-cols-7 gap-1">
                                            {d.hoursPerDay.map((h, dayIdx) => {
                                                const pct = maxHours > 0 ? (h / maxHours) * 100 : 0;
                                                const barColor = h >= 8 ? "bg-blue-500" : h >= 4 ? "bg-blue-300" : h > 0 ? "bg-blue-200" : "bg-slate-100";
                                                return (
                                                    <div key={dayIdx} className="flex flex-col items-center gap-1">
                                                        <div className="w-full flex flex-col justify-end h-14 relative">
                                                            <div
                                                                className={`w-full rounded-t ${barColor} transition-all`}
                                                                style={{ height: `${Math.max(pct, h > 0 ? 8 : 0)}%` }}
                                                                title={`${h.toFixed(1)}h`}
                                                            />
                                                        </div>
                                                        <span className="text-xs text-slate-400">{DAY_LABELS[dayIdx]}</span>
                                                        <span className="text-xs font-medium text-slate-600">{h > 0 ? `${h.toFixed(1)}h` : "–"}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    );
                })}

                {inactiveDrivers.length > 0 && (
                    <div className="pt-2">
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                            No activity this week — {inactiveDrivers.length} driver{inactiveDrivers.length !== 1 ? "s" : ""}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {inactiveDrivers.map(d => (
                                <span key={d.driver.id} className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full">{d.driver.full_name}</span>
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}