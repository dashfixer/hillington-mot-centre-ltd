import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, Trophy, TrendingUp, Car, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const conditionScore = { good: 5, fair: 3, poor: 1, critical: 0 };
const tyreScore = { good: 5, wear: 3, replace: 1 };

function StarRow({ score, max = 5 }) {
    const filled = Math.round(score);
    return (
        <div className="flex items-center gap-0.5">
            {Array.from({ length: max }, (_, i) => (
                <Star key={i} className={cn("w-3.5 h-3.5", i < filled ? "fill-amber-400 text-amber-400" : "text-slate-200")} />
            ))}
        </div>
    );
}

function RankBadge({ rank }) {
    if (rank === 1) return <span className="text-xl">🥇</span>;
    if (rank === 2) return <span className="text-xl">🥈</span>;
    if (rank === 3) return <span className="text-xl">🥉</span>;
    return <span className="text-sm font-bold text-slate-400">#{rank}</span>;
}

function ScorePill({ label, score, icon: Icon }) {
    const pct = Math.min((score / 5) * 100, 100);
    const color = pct >= 70 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-400" : "bg-red-400";
    return (
        <div className="flex items-center gap-2 text-xs text-slate-600">
            <Icon className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
            <span className="w-20 flex-shrink-0">{label}</span>
            <div className="flex-1 bg-slate-100 rounded-full h-1.5">
                <div className={cn("h-1.5 rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
            </div>
            <span className="w-8 text-right font-medium">{score.toFixed(1)}</span>
        </div>
    );
}

export default function DriverPerformance() {
    const { data: drivers = [] } = useQuery({
        queryKey: ["drivers-perf"],
        queryFn: () => base44.entities.Driver.filter({ status: "active" }),
    });

    const { data: ratings = [] } = useQuery({
        queryKey: ["ratings-perf"],
        queryFn: () => base44.entities.DriverRating.list(),
    });

    const { data: walkarounds = [] } = useQuery({
        queryKey: ["walkarounds-perf"],
        queryFn: () => base44.entities.VehicleWalkAround.list(),
    });

    const { data: damageReports = [] } = useQuery({
        queryKey: ["damage-reports-perf"],
        queryFn: () => base44.entities.DamageReport.list(),
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ["assignments-perf"],
        queryFn: () => base44.entities.DriverAssignment.list(),
    });

    // Build a set of vehicle IDs ever assigned to each driver
    const driverVehicleIds = {};
    assignments.forEach(a => {
        if (!driverVehicleIds[a.driver_id]) driverVehicleIds[a.driver_id] = new Set();
        driverVehicleIds[a.driver_id].add(a.vehicle_id);
    });

    const ranked = drivers.map(driver => {
        const driverRatings = ratings.filter(r => r.driver_id === driver.id);
        const avgRating = driverRatings.length
            ? driverRatings.reduce((s, r) => s + r.rating, 0) / driverRatings.length
            : null;

        const driverWalkarounds = walkarounds.filter(w => w.driver_id === driver.id);
        let condScore = null;
        if (driverWalkarounds.length) {
            const scores = driverWalkarounds.map(w => {
                const overall = conditionScore[w.overall_condition] ?? 3;
                const tyres = [w.tyre_front_left, w.tyre_front_right, w.tyre_rear_left, w.tyre_rear_right]
                    .filter(Boolean).map(t => tyreScore[t] ?? 3);
                const tyreAvg = tyres.length ? tyres.reduce((a, b) => a + b, 0) / tyres.length : 3;
                return (overall + tyreAvg) / 2;
            });
            condScore = scores.reduce((a, b) => a + b, 0) / scores.length;
        }

        // Count damage reports on vehicles ever assigned to this driver
        const assignedVehicles = driverVehicleIds[driver.id] || new Set();
        const damageCount = damageReports.filter(d => assignedVehicles.has(d.vehicle_id)).length;

        let combined = null;
        if (avgRating !== null && condScore !== null) {
            combined = avgRating * 0.6 + condScore * 0.4;
        } else if (avgRating !== null) {
            combined = avgRating;
        } else if (condScore !== null) {
            combined = condScore;
        }

        return { ...driver, avgRating, condScore, combined, damageCount, ratingCount: driverRatings.length, inspectionCount: driverWalkarounds.length };
    })
    .filter(d => d.combined !== null || d.damageCount > 0)
    .sort((a, b) => {
        // Primary: combined score desc; secondary: damage count asc
        if (b.combined !== a.combined) return (b.combined ?? 0) - (a.combined ?? 0);
        return a.damageCount - b.damageCount;
    });

    const noData = drivers.filter(d => !ranked.find(r => r.id === d.id) && d.status === "active");

    return (
        <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
            <div className="flex items-center gap-3">
                <div className="p-3 bg-amber-50 rounded-xl">
                    <Trophy className="w-6 h-6 text-amber-500" />
                </div>
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Driver Performance</h1>
                    <p className="text-sm text-slate-500">Ranked by average rating and damage reports on assigned vehicles</p>
                </div>
            </div>

            {ranked.length === 0 ? (
                <Card className="border-0 shadow-sm">
                    <CardContent className="py-16 text-center">
                        <TrendingUp className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                        <p className="text-slate-500">No performance data yet.</p>
                        <p className="text-sm text-slate-400 mt-1">Add driver ratings or walk-around inspections to see rankings.</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-3">
                    {ranked.map((driver, idx) => (
                        <Card key={driver.id} className={cn("border-0 shadow-sm overflow-hidden", idx === 0 && "ring-2 ring-amber-300")}>
                            <CardContent className="p-4">
                                <div className="flex items-start gap-4">
                                    <div className="flex-shrink-0 flex items-center justify-center w-8 pt-1">
                                        <RankBadge rank={idx + 1} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <div>
                                                <p className="font-bold text-slate-900 truncate">{driver.full_name}</p>
                                                <div className="flex items-center gap-1 mt-0.5">
                                                    <StarRow score={driver.combined} />
                                                    <span className="text-xs text-slate-500 ml-1">{driver.combined.toFixed(2)} / 5</span>
                                                </div>
                                            </div>
                                            <Badge className={cn(
                                                "text-xs font-semibold border flex-shrink-0",
                                                driver.combined >= 4 ? "bg-emerald-100 text-emerald-700 border-emerald-200"
                                                : driver.combined >= 2.5 ? "bg-amber-100 text-amber-700 border-amber-200"
                                                : "bg-red-100 text-red-700 border-red-200"
                                            )}>
                                                {driver.combined >= 4 ? "Excellent" : driver.combined >= 2.5 ? "Average" : "Needs Improvement"}
                                            </Badge>
                                        </div>
                                        <div className="space-y-2">
                                            {driver.avgRating !== null && <ScorePill label="Driver rating" score={driver.avgRating} icon={Star} />}
                                            {driver.condScore !== null && <ScorePill label="Vehicle care" score={driver.condScore} icon={Car} />}
                                        </div>
                                        <div className="flex items-center gap-3 mt-3 flex-wrap">
                                            {driver.ratingCount > 0 && <span className="text-xs text-slate-400">{driver.ratingCount} rating{driver.ratingCount !== 1 ? "s" : ""}</span>}
                                            {driver.inspectionCount > 0 && <span className="text-xs text-slate-400">{driver.inspectionCount} inspection{driver.inspectionCount !== 1 ? "s" : ""}</span>}
                                            <span className={cn(
                                                "flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full",
                                                driver.damageCount === 0 ? "bg-emerald-50 text-emerald-600"
                                                : driver.damageCount <= 2 ? "bg-amber-50 text-amber-600"
                                                : "bg-red-50 text-red-600"
                                            )}>
                                                <AlertTriangle className="w-3 h-3" />
                                                {driver.damageCount} damage report{driver.damageCount !== 1 ? "s" : ""}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            {noData.length > 0 && (
                <div>
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                        No data yet — {noData.length} driver{noData.length !== 1 ? "s" : ""}
                    </p>
                    <div className="flex flex-wrap gap-2">
                        {noData.map(d => (
                            <span key={d.id} className="text-xs bg-slate-100 text-slate-500 px-2 py-1 rounded-full">{d.full_name}</span>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}