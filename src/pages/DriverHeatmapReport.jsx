import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MapPin, Activity, Clock, TrendingUp } from "lucide-react";
import DriverHeatmap from "@/components/maps/DriverHeatmap";

export default function DriverHeatmapReport() {
    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => base44.entities.Driver.list()
    });

    const { data: pings = [] } = useQuery({
        queryKey: ['heatmap-pings'],
        queryFn: () => base44.entities.DriverLocation.list('-pinged_at', 2000),
        staleTime: 5 * 60 * 1000
    });

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const recentPings = pings.filter(p => new Date(p.pinged_at || p.created_date) >= sevenDaysAgo && p.latitude && p.longitude);

    const uniqueDriversActive = new Set(recentPings.map(p => p.driver_id)).size;

    // Find busiest day
    const pingsByDay = {};
    recentPings.forEach(p => {
        const day = new Date(p.pinged_at || p.created_date).toLocaleDateString('en-GB', { weekday: 'long' });
        pingsByDay[day] = (pingsByDay[day] || 0) + 1;
    });
    const busiestDay = Object.entries(pingsByDay).sort((a, b) => b[1] - a[1])[0];

    // Find busiest hour
    const pingsByHour = {};
    recentPings.forEach(p => {
        const hour = new Date(p.pinged_at || p.created_date).getHours();
        pingsByHour[hour] = (pingsByHour[hour] || 0) + 1;
    });
    const busiestHour = Object.entries(pingsByHour).sort((a, b) => b[1] - a[1])[0];
    const formatHour = h => {
        const n = parseInt(h);
        return `${n === 0 ? 12 : n > 12 ? n - 12 : n}${n < 12 ? 'am' : 'pm'}`;
    };

    return (
        <div className="p-6 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                    <MapPin className="w-6 h-6 text-indigo-600" />
                    Driver Movement Heatmap
                </h1>
                <p className="text-slate-500 mt-1">Where your drivers have spent the most time over the last 7 days</p>
            </div>

            {/* Summary Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="border-0 shadow-sm">
                    <CardContent className="pt-5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-indigo-50 rounded-lg">
                                <Activity className="w-4 h-4 text-indigo-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-slate-900">{recentPings.length}</p>
                                <p className="text-xs text-slate-500">Location pings (7d)</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardContent className="pt-5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-green-50 rounded-lg">
                                <MapPin className="w-4 h-4 text-green-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-slate-900">{uniqueDriversActive}</p>
                                <p className="text-xs text-slate-500">Active drivers</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardContent className="pt-5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-amber-50 rounded-lg">
                                <TrendingUp className="w-4 h-4 text-amber-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-slate-900">{busiestDay?.[0] ?? "—"}</p>
                                <p className="text-xs text-slate-500">Busiest day</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardContent className="pt-5">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-50 rounded-lg">
                                <Clock className="w-4 h-4 text-blue-600" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-slate-900">{busiestHour ? formatHour(busiestHour[0]) : "—"}</p>
                                <p className="text-xs text-slate-500">Busiest hour</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Heatmap */}
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <CardTitle className="text-base font-semibold text-slate-800">
                        Movement Density Map — Last 7 Days
                    </CardTitle>
                    <p className="text-sm text-slate-500">
                        Larger, redder circles = more time spent in that area. Click any circle to see details.
                    </p>
                </CardHeader>
                <CardContent>
                    <DriverHeatmap drivers={drivers} />
                </CardContent>
            </Card>
        </div>
    );
}