import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MapPin, Clock, Gauge, DollarSign, Calendar } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function RouteCard({ route }) {
    const trafficColors = {
        light: "bg-green-100 text-green-700",
        moderate: "bg-amber-100 text-amber-700",
        heavy: "bg-red-100 text-red-700"
    };

    return (
        <Card className="p-4 border-0 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                        <MapPin className="w-4 h-4 text-green-600" />
                        <p className="font-medium text-slate-900">{route.origin}</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-red-600" />
                        <p className="font-medium text-slate-900">{route.destination}</p>
                    </div>
                </div>
                {route.traffic_conditions && (
                    <Badge className={cn("capitalize", trafficColors[route.traffic_conditions])}>
                        {route.traffic_conditions}
                    </Badge>
                )}
            </div>

            <div className="grid grid-cols-4 gap-3 text-sm">
                <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span className="text-slate-700">{format(new Date(route.date), "dd MMM")}</span>
                </div>
                {route.distance_miles && (
                    <div className="flex items-center gap-1">
                        <Gauge className="w-3 h-3 text-blue-600" />
                        <span className="text-slate-700">{route.distance_miles.toFixed(1)} mi</span>
                    </div>
                )}
                {route.duration_minutes && (
                    <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-amber-600" />
                        <span className="text-slate-700">{route.duration_minutes} min</span>
                    </div>
                )}
                {route.fuel_cost && (
                    <div className="flex items-center gap-1">
                        <DollarSign className="w-3 h-3 text-green-600" />
                        <span className="text-slate-700">£{route.fuel_cost.toFixed(2)}</span>
                    </div>
                )}
            </div>
        </Card>
    );
}