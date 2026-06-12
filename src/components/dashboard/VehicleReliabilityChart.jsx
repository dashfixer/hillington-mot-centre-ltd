import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { AlertTriangle } from "lucide-react";

export default function VehicleReliabilityChart({ vehicles }) {
    const { data: allDamageReports = [] } = useQuery({
        queryKey: ['all-damage-reports-reliability'],
        queryFn: () => base44.entities.DamageReport.list('-created_date', 500),
    });

    const { data: allMaintenance = [] } = useQuery({
        queryKey: ['all-maintenance-reliability'],
        queryFn: () => base44.entities.MaintenanceSchedule.list('-created_date', 500),
    });

    // Build chart data: count damage reports + completed/in-progress repairs per vehicle
    const vehicleMap = {};
    vehicles.forEach(v => {
        vehicleMap[v.id] = v.registration_number || v.id;
    });

    const counts = {};
    allDamageReports.forEach(r => {
        const reg = r.vehicle_registration || vehicleMap[r.vehicle_id] || r.vehicle_id;
        if (!reg) return;
        if (!counts[reg]) counts[reg] = { damage: 0, repairs: 0 };
        counts[reg].damage += 1;
    });

    allMaintenance.forEach(m => {
        const reg = m.vehicle_registration || vehicleMap[m.vehicle_id] || m.vehicle_id;
        if (!reg) return;
        if (!counts[reg]) counts[reg] = { damage: 0, repairs: 0 };
        counts[reg].repairs += 1;
    });

    const chartData = Object.entries(counts)
        .map(([reg, { damage, repairs }]) => ({
            reg,
            damage,
            repairs,
            total: damage + repairs,
        }))
        .filter(d => d.total > 0)
        .sort((a, b) => b.total - a.total)
        .slice(0, 10);

    const maxTotal = chartData[0]?.total || 1;

    const getBarColor = (total) => {
        const ratio = total / maxTotal;
        if (ratio >= 0.75) return "#ef4444"; // red
        if (ratio >= 0.4) return "#f97316";  // orange
        return "#22c55e";                     // green
    };

    const CustomTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        const d = payload[0]?.payload;
        return (
            <div className="bg-white border border-slate-200 rounded-lg shadow-lg p-3 text-sm">
                <p className="font-semibold text-slate-900 mb-1">{label}</p>
                <p className="text-red-500">Damage reports: {d.damage}</p>
                <p className="text-blue-500">Maintenance jobs: {d.repairs}</p>
                <p className="text-slate-700 font-medium">Total: {d.total}</p>
            </div>
        );
    };

    return (
        <Card className="p-6 bg-white border-0 shadow-sm">
            <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="w-5 h-5 text-slate-600" />
                <h3 className="font-semibold text-slate-900">Vehicle Reliability</h3>
            </div>
            <p className="text-xs text-slate-500 mb-5">
                Damage reports + maintenance jobs per vehicle — higher bars may indicate unreliable vehicles
            </p>

            {chartData.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-8">No data available yet</p>
            ) : (
                <>
                    <ResponsiveContainer width="100%" height={260}>
                        <BarChart data={chartData} margin={{ top: 4, right: 8, left: -10, bottom: 4 }}>
                            <XAxis
                                dataKey="reg"
                                tick={{ fontSize: 11, fill: "#64748b" }}
                                interval={0}
                                angle={-30}
                                textAnchor="end"
                                height={50}
                            />
                            <YAxis tick={{ fontSize: 11, fill: "#64748b" }} allowDecimals={false} />
                            <Tooltip content={<CustomTooltip />} />
                            <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                                {chartData.map((entry, index) => (
                                    <Cell key={index} fill={getBarColor(entry.total)} />
                                ))}
                            </Bar>
                        </BarChart>
                    </ResponsiveContainer>
                    <div className="flex items-center gap-4 mt-3 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-green-500 inline-block" /> Low</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-orange-500 inline-block" /> Moderate</span>
                        <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" /> High concern</span>
                    </div>
                </>
            )}
        </Card>
    );
}