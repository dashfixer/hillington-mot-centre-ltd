import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Clock, Navigation, Zap, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { format, isToday, isYesterday, startOfDay } from "date-fns";

const STATUS_BADGE = {
    available: "bg-green-100 text-green-700",
    en_route: "bg-blue-100 text-blue-700",
    arrived: "bg-indigo-100 text-indigo-700",
    on_job: "bg-amber-100 text-amber-700",
    break: "bg-slate-100 text-slate-700",
    completed: "bg-teal-100 text-teal-700",
    offline: "bg-gray-100 text-gray-500"
};

const STATUS_LABELS = {
    available: "Available",
    en_route: "En Route",
    arrived: "Arrived",
    on_job: "On Job",
    break: "Break",
    completed: "Completed",
    offline: "Offline"
};

const STATUS_DOT = {
    available: "bg-green-500",
    en_route: "bg-blue-500",
    arrived: "bg-indigo-500",
    on_job: "bg-amber-500",
    break: "bg-slate-400",
    completed: "bg-teal-500",
    offline: "bg-gray-300"
};

function groupByDay(entries) {
    const groups = {};
    entries.forEach(entry => {
        const day = startOfDay(new Date(entry.recorded_at)).toISOString();
        if (!groups[day]) groups[day] = [];
        groups[day].push(entry);
    });
    return Object.entries(groups)
        .sort(([a], [b]) => new Date(b) - new Date(a))
        .map(([day, items]) => ({ day: new Date(day), items }));
}

function dayLabel(date) {
    if (isToday(date)) return "Today";
    if (isYesterday(date)) return "Yesterday";
    return format(date, "EEEE, d MMM yyyy");
}

export default function DriverMovementLog({ driverId }) {
    const [expandedDays, setExpandedDays] = useState({ 0: true }); // first day open by default
    const [showAll, setShowAll] = useState(false);

    const { data: history = [], isLoading } = useQuery({
        queryKey: ['driver-movement-log', driverId],
        queryFn: () => base44.entities.DriverStatusHistory.filter({ driver_id: driverId }),
        enabled: !!driverId
    });

    const sorted = [...history].sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at));
    const grouped = groupByDay(sorted);
    const visibleGroups = showAll ? grouped : grouped.slice(0, 7);

    const toggleDay = (idx) => {
        setExpandedDays(prev => ({ ...prev, [idx]: !prev[idx] }));
    };

    const mapsUrl = (lat, lng) =>
        `https://www.google.com/maps?q=${lat},${lng}`;

    if (isLoading) {
        return (
            <Card className="border-0 shadow-sm">
                <CardContent className="py-8 text-center text-slate-400">Loading movement log…</CardContent>
            </Card>
        );
    }

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Navigation className="w-5 h-5 text-indigo-600" />
                    Movement Log
                    <Badge variant="outline" className="font-normal ml-1">{history.length} entries</Badge>
                </CardTitle>
                <p className="text-sm text-slate-500">Every location ping and status update recorded from the driver's app</p>
            </CardHeader>
            <CardContent>
                {grouped.length === 0 ? (
                    <div className="text-center py-10">
                        <MapPin className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                        <p className="text-slate-500 font-medium">No movement data yet</p>
                        <p className="text-xs text-slate-400 mt-1">Movement is logged when the driver updates their status or shares their location</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {visibleGroups.map(({ day, items }, idx) => (
                            <div key={idx} className="border border-slate-200 rounded-xl overflow-hidden">
                                {/* Day header */}
                                <button
                                    onClick={() => toggleDay(idx)}
                                    className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 hover:bg-slate-100 transition-colors"
                                >
                                    <div className="flex items-center gap-3">
                                        <Clock className="w-4 h-4 text-slate-500" />
                                        <span className="font-semibold text-slate-800">{dayLabel(day)}</span>
                                        <Badge variant="outline" className="text-xs font-normal">{items.length} updates</Badge>
                                    </div>
                                    {expandedDays[idx]
                                        ? <ChevronUp className="w-4 h-4 text-slate-400" />
                                        : <ChevronDown className="w-4 h-4 text-slate-400" />
                                    }
                                </button>

                                {/* Timeline entries */}
                                {expandedDays[idx] && (
                                    <div className="divide-y divide-slate-100">
                                        {items.map((entry, eIdx) => (
                                            <div key={eIdx} className="px-4 py-3 flex gap-3 items-start hover:bg-slate-50 transition-colors">
                                                {/* Timeline dot */}
                                                <div className="flex flex-col items-center pt-1">
                                                    <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STATUS_DOT[entry.status] || "bg-slate-300"}`} />
                                                    {eIdx < items.length - 1 && (
                                                        <div className="w-px flex-1 bg-slate-200 mt-1 min-h-[16px]" />
                                                    )}
                                                </div>

                                                <div className="flex-1 min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="text-xs text-slate-500 font-mono">
                                                            {format(new Date(entry.recorded_at), "HH:mm:ss")}
                                                        </span>
                                                        <Badge className={`text-xs ${STATUS_BADGE[entry.status] || "bg-slate-100 text-slate-600"}`}>
                                                            {STATUS_LABELS[entry.status] || entry.status}
                                                        </Badge>
                                                        {entry.source === "auto_ping" ? (
                                                            <span className="flex items-center gap-1 text-xs text-slate-400">
                                                                <Zap className="w-3 h-3" /> Auto GPS
                                                            </span>
                                                        ) : (
                                                            <span className="flex items-center gap-1 text-xs text-slate-400">
                                                                <Navigation className="w-3 h-3" /> Manual
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="mt-1 flex flex-wrap items-center gap-3">
                                                        {entry.latitude && entry.longitude ? (
                                                            <a
                                                                href={mapsUrl(entry.latitude, entry.longitude)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
                                                            >
                                                                <MapPin className="w-3 h-3" />
                                                                {entry.latitude.toFixed(5)}, {entry.longitude.toFixed(5)}
                                                                <ExternalLink className="w-3 h-3" />
                                                            </a>
                                                        ) : entry.location_label ? (
                                                            <span className="flex items-center gap-1 text-xs text-slate-500">
                                                                <MapPin className="w-3 h-3" />
                                                                {entry.location_label}
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-slate-400 italic">No location recorded</span>
                                                        )}

                                                        {entry.vehicle_registration && (
                                                            <span className="text-xs text-slate-400">
                                                                🚗 {entry.vehicle_registration}
                                                            </span>
                                                        )}

                                                        {entry.accuracy && (
                                                            <span className="text-xs text-slate-400">
                                                                ±{Math.round(entry.accuracy)}m
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}

                        {grouped.length > 7 && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full"
                                onClick={() => setShowAll(v => !v)}
                            >
                                {showAll ? "Show less" : `Show all ${grouped.length} days`}
                            </Button>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}