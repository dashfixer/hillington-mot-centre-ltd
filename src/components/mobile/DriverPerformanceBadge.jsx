import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Star, Trophy, Car, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const conditionScore = { good: 5, fair: 3, poor: 1, critical: 0 };
const tyreScore = { good: 5, wear: 3, replace: 1 };

function StarRow({ score, max = 5 }) {
    const filled = Math.round(score);
    return (
        <div className="flex gap-0.5">
            {Array.from({ length: max }, (_, i) => (
                <Star key={i} className={cn("w-4 h-4", i < filled ? "fill-amber-400 text-amber-400" : "text-slate-200")} />
            ))}
        </div>
    );
}

const awardConfig = [
    { min: 4.5, emoji: "🏆", label: "Gold Award", color: "from-amber-50 to-yellow-50", ring: "ring-amber-300" },
    { min: 3.5, emoji: "🥈", label: "Silver Award", color: "from-slate-50 to-gray-50", ring: "ring-slate-300" },
    { min: 2.5, emoji: "🥉", label: "Bronze Award", color: "from-orange-50 to-amber-50", ring: "ring-orange-300" },
    { min: 0,   emoji: "📈", label: "Keep Improving", color: "from-blue-50 to-slate-50", ring: "ring-blue-200" },
];

export default function DriverPerformanceBadge({ driver }) {
    const { data: ratings = [] } = useQuery({
        queryKey: ["my-ratings", driver.id],
        queryFn: () => base44.entities.DriverRating.filter({ driver_id: driver.id }),
        enabled: !!driver,
    });

    const { data: walkarounds = [] } = useQuery({
        queryKey: ["my-walkarounds", driver.id],
        queryFn: () => base44.entities.VehicleWalkAround.filter({ driver_id: driver.id }),
        enabled: !!driver,
    });

    const avgRating = ratings.length
        ? ratings.reduce((s, r) => s + r.rating, 0) / ratings.length
        : null;

    let condScore = null;
    if (walkarounds.length) {
        const scores = walkarounds.map(w => {
            const overall = conditionScore[w.overall_condition] ?? 3;
            const tyres = [w.tyre_front_left, w.tyre_front_right, w.tyre_rear_left, w.tyre_rear_right]
                .filter(Boolean).map(t => tyreScore[t] ?? 3);
            const tyreAvg = tyres.length ? tyres.reduce((a, b) => a + b, 0) / tyres.length : 3;
            return (overall + tyreAvg) / 2;
        });
        condScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    }

    const combined = avgRating !== null && condScore !== null
        ? avgRating * 0.6 + condScore * 0.4
        : avgRating ?? condScore;

    if (combined === null) return null;

    const award = awardConfig.find(a => combined >= a.min);

    return (
        <Card className={cn("border-0 shadow-sm ring-2 overflow-hidden bg-gradient-to-br", award.color, award.ring)}>
            <CardContent className="p-4">
                <div className="flex items-center gap-4">
                    <div className="text-4xl flex-shrink-0">{award.emoji}</div>
                    <div className="flex-1 min-w-0">
                        <p className="font-bold text-slate-900 text-base">{award.label}</p>
                        <div className="flex items-center gap-2 mt-1">
                            <StarRow score={combined} />
                            <span className="text-xs text-slate-500 font-medium">{combined.toFixed(2)} / 5</span>
                        </div>
                        <div className="flex gap-3 mt-2">
                            {avgRating !== null && (
                                <div className="flex items-center gap-1 text-xs text-slate-500">
                                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                    <span>Rating: {avgRating.toFixed(1)}</span>
                                </div>
                            )}
                            {condScore !== null && (
                                <div className="flex items-center gap-1 text-xs text-slate-500">
                                    <Car className="w-3 h-3 text-blue-400" />
                                    <span>Vehicle: {condScore.toFixed(1)}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}