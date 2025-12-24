import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function StatCard({ title, value, subtitle, icon: Icon, trend, color = "blue" }) {
    const colorClasses = {
        blue: "bg-blue-50 text-blue-600",
        green: "bg-emerald-50 text-emerald-600",
        amber: "bg-amber-50 text-amber-600",
        red: "bg-red-50 text-red-600",
        purple: "bg-purple-50 text-purple-600"
    };

    return (
        <Card className="p-6 bg-white border-0 shadow-sm hover:shadow-md transition-shadow duration-300">
            <div className="flex items-start justify-between">
                <div className="space-y-1">
                    <p className="text-sm font-medium text-slate-500 tracking-wide uppercase">{title}</p>
                    <p className="text-3xl font-bold text-slate-900 tracking-tight">{value}</p>
                    {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
                    {trend && (
                        <p className={cn(
                            "text-sm font-medium",
                            trend > 0 ? "text-emerald-600" : "text-red-500"
                        )}>
                            {trend > 0 ? "↑" : "↓"} {Math.abs(trend)}%
                        </p>
                    )}
                </div>
                {Icon && (
                    <div className={cn("p-3 rounded-xl", colorClasses[color])}>
                        <Icon className="w-6 h-6" />
                    </div>
                )}
            </div>
        </Card>
    );
}