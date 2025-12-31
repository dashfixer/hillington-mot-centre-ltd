import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, Calendar, DollarSign, AlertCircle, Gauge } from "lucide-react";
import { addDays, format, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

export default function MaintenanceForecast({ 
    vehicles, 
    schedules, 
    templates,
    mileageRecords = [] 
}) {
    // Calculate forecasted maintenance for next 90 days
    const getForecast = () => {
        const forecast = [];
        const today = new Date();

        vehicles.forEach(vehicle => {
            // Get vehicle's active templates (from recurring schedules)
            const vehicleSchedules = schedules.filter(s => 
                s.vehicle_id === vehicle.id && 
                s.is_recurring && 
                s.status === "scheduled"
            );

            // Get last maintenance dates
            const completedMaintenance = schedules.filter(s => 
                s.vehicle_id === vehicle.id && 
                s.status === "completed"
            );

            // Get latest mileage
            const latestMileage = mileageRecords
                .filter(m => m.vehicle_id === vehicle.id)
                .sort((a, b) => new Date(b.recorded_date) - new Date(a.recorded_date))[0];

            vehicleSchedules.forEach(schedule => {
                // Time-based prediction
                if (schedule.recurrence_interval_days) {
                    const lastCompleted = completedMaintenance
                        .filter(m => m.maintenance_type === schedule.maintenance_type)
                        .sort((a, b) => new Date(b.completed_date) - new Date(a.completed_date))[0];

                    if (lastCompleted) {
                        const nextDue = addDays(new Date(lastCompleted.completed_date), schedule.recurrence_interval_days);
                        const daysUntil = differenceInDays(nextDue, today);

                        if (daysUntil <= 90 && daysUntil > 0) {
                            forecast.push({
                                vehicle_id: vehicle.id,
                                vehicle_registration: vehicle.registration_number,
                                maintenance_type: schedule.maintenance_type,
                                custom_type: schedule.custom_maintenance_type,
                                predicted_date: nextDue,
                                days_until: daysUntil,
                                predicted_cost: schedule.cost || 0,
                                service_provider: schedule.service_provider,
                                prediction_type: "time",
                                confidence: "high"
                            });
                        }
                    }
                }

                // Mileage-based prediction
                if (schedule.recurrence_interval_miles && latestMileage) {
                    const lastMaintenanceMileage = completedMaintenance
                        .filter(m => m.maintenance_type === schedule.maintenance_type && m.mileage)
                        .sort((a, b) => b.mileage - a.mileage)[0]?.mileage || 0;

                    const milesSinceMaintenance = latestMileage.mileage - lastMaintenanceMileage;
                    const milesUntilDue = schedule.recurrence_interval_miles - milesSinceMaintenance;

                    if (milesUntilDue <= 1000 && milesUntilDue > 0) {
                        // Estimate days until due (assuming 50 miles/day average)
                        const estimatedDays = Math.round(milesUntilDue / 50);

                        forecast.push({
                            vehicle_id: vehicle.id,
                            vehicle_registration: vehicle.registration_number,
                            maintenance_type: schedule.maintenance_type,
                            custom_type: schedule.custom_maintenance_type,
                            predicted_date: addDays(today, estimatedDays),
                            days_until: estimatedDays,
                            predicted_cost: schedule.cost || 0,
                            service_provider: schedule.service_provider,
                            prediction_type: "mileage",
                            miles_until: milesUntilDue,
                            confidence: "medium"
                        });
                    }
                }
            });
        });

        return forecast.sort((a, b) => a.days_until - b.days_until);
    };

    const forecast = getForecast();
    const totalPredictedCost = forecast.reduce((sum, f) => sum + f.predicted_cost, 0);
    const criticalItems = forecast.filter(f => f.days_until <= 14);

    const typeLabel = (item) => {
        const labels = {
            oil_change: "Oil Change",
            tire_rotation: "Tire Rotation",
            brake_service: "Brake Service",
            air_filter: "Air Filter",
            transmission_service: "Transmission Service",
            other: item.custom_type || "Other"
        };
        return labels[item.maintenance_type] || item.maintenance_type;
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-blue-600" />
                        90-Day Forecast
                    </CardTitle>
                    {totalPredictedCost > 0 && (
                        <Badge className="bg-blue-100 text-blue-700 font-bold">
                            £{totalPredictedCost.toFixed(2)} projected
                        </Badge>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                {forecast.length === 0 ? (
                    <div className="text-center py-8">
                        <TrendingUp className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-sm text-slate-600">No upcoming maintenance predicted</p>
                        <p className="text-xs text-slate-500 mt-1">Set up recurring maintenance to enable forecasting</p>
                    </div>
                ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                        {forecast.slice(0, 10).map((item, idx) => (
                            <div 
                                key={idx} 
                                className={cn(
                                    "p-3 rounded-lg border",
                                    item.days_until <= 7 ? "bg-red-50 border-red-200" :
                                    item.days_until <= 14 ? "bg-amber-50 border-amber-200" :
                                    "bg-slate-50 border-slate-200"
                                )}
                            >
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <p className="font-bold text-slate-900">
                                                {item.vehicle_registration}
                                            </p>
                                            <Badge variant="secondary" className="text-xs">
                                                {typeLabel(item)}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-3 text-xs">
                                            <div className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3 text-slate-500" />
                                                <span className={cn(
                                                    "font-medium",
                                                    item.days_until <= 7 ? "text-red-600" :
                                                    item.days_until <= 14 ? "text-amber-600" :
                                                    "text-slate-700"
                                                )}>
                                                    {item.days_until} days
                                                </span>
                                                <span className="text-slate-500">
                                                    ({format(item.predicted_date, "dd MMM")})
                                                </span>
                                            </div>
                                            {item.prediction_type === "mileage" && item.miles_until && (
                                                <div className="flex items-center gap-1">
                                                    <Gauge className="w-3 h-3 text-purple-600" />
                                                    <span className="text-slate-700">{item.miles_until} mi</span>
                                                </div>
                                            )}
                                            {item.predicted_cost > 0 && (
                                                <div className="flex items-center gap-1">
                                                    <DollarSign className="w-3 h-3 text-green-600" />
                                                    <span className="text-slate-700">£{item.predicted_cost.toFixed(2)}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <Badge 
                                        variant="outline" 
                                        className={cn(
                                            "text-xs",
                                            item.confidence === "high" ? "border-green-300 text-green-700" :
                                            "border-amber-300 text-amber-700"
                                        )}
                                    >
                                        {item.confidence}
                                    </Badge>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}