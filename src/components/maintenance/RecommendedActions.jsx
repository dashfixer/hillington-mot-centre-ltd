import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle, Calendar, DollarSign, ArrowRight } from "lucide-react";
import { differenceInDays, isPast, format } from "date-fns";
import { cn } from "@/lib/utils";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function RecommendedActions({ vehicles, schedules, templates }) {
    const queryClient = useQueryClient();

    const scheduleMaintenanceMutation = useMutation({
        mutationFn: (data) => base44.entities.MaintenanceSchedule.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-schedules'] });
            toast.success("Maintenance scheduled");
        }
    });

    // Analyze and generate recommendations
    const getRecommendations = () => {
        const recommendations = [];

        // 1. Overdue maintenance
        schedules.forEach(schedule => {
            if (schedule.status === "scheduled" && isPast(new Date(schedule.scheduled_date))) {
                const daysOverdue = Math.abs(differenceInDays(new Date(schedule.scheduled_date), new Date()));
                recommendations.push({
                    type: "overdue",
                    priority: "critical",
                    vehicle_id: schedule.vehicle_id,
                    vehicle_registration: schedule.vehicle_registration,
                    title: `Overdue: ${schedule.maintenance_type.replace('_', ' ')}`,
                    description: `${daysOverdue} days overdue`,
                    action_label: "Review Now",
                    schedule_id: schedule.id,
                    cost: schedule.cost || 0
                });
            }
        });

        // 2. Vehicles without scheduled maintenance
        vehicles.forEach(vehicle => {
            const hasScheduled = schedules.some(s => 
                s.vehicle_id === vehicle.id && 
                s.status === "scheduled"
            );

            if (!hasScheduled && templates.filter(t => t.is_active).length > 0) {
                recommendations.push({
                    type: "no_schedule",
                    priority: "medium",
                    vehicle_id: vehicle.id,
                    vehicle_registration: vehicle.registration_number,
                    title: "No Scheduled Maintenance",
                    description: "Set up maintenance schedule",
                    action_label: "Schedule Now",
                    templates_available: templates.filter(t => t.is_active).length
                });
            }
        });

        // 3. Upcoming critical maintenance (within 7 days)
        schedules.forEach(schedule => {
            if (schedule.status === "scheduled") {
                const daysUntil = differenceInDays(new Date(schedule.scheduled_date), new Date());
                if (daysUntil > 0 && daysUntil <= 7) {
                    const isCritical = ["brake_service", "transmission_service"].includes(schedule.maintenance_type);
                    if (isCritical) {
                        recommendations.push({
                            type: "upcoming_critical",
                            priority: "high",
                            vehicle_id: schedule.vehicle_id,
                            vehicle_registration: schedule.vehicle_registration,
                            title: `Critical: ${schedule.maintenance_type.replace('_', ' ')}`,
                            description: `Due in ${daysUntil} days`,
                            action_label: "Confirm",
                            schedule_id: schedule.id,
                            scheduled_date: schedule.scheduled_date,
                            cost: schedule.cost || 0
                        });
                    }
                }
            }
        });

        // Sort by priority
        const priorityOrder = { critical: 0, high: 1, medium: 2, low: 3 };
        return recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
    };

    const recommendations = getRecommendations();

    const handleAction = (rec) => {
        if (rec.type === "no_schedule" && templates.length > 0) {
            // Auto-schedule basic maintenance
            const oilChangeTemplate = templates.find(t => t.maintenance_type === "oil_change");
            if (oilChangeTemplate) {
                const vehicle = vehicles.find(v => v.id === rec.vehicle_id);
                const scheduledDate = new Date();
                scheduledDate.setDate(scheduledDate.getDate() + 30);

                scheduleMaintenanceMutation.mutate({
                    vehicle_id: vehicle.id,
                    vehicle_registration: vehicle.registration_number,
                    maintenance_type: oilChangeTemplate.maintenance_type,
                    scheduled_date: scheduledDate.toISOString().split('T')[0],
                    status: "scheduled",
                    service_provider: oilChangeTemplate.default_service_provider,
                    cost: oilChangeTemplate.estimated_cost,
                    is_recurring: true,
                    recurrence_interval_days: oilChangeTemplate.interval_days,
                    template_id: oilChangeTemplate.id
                });
            }
        }
    };

    const priorityConfig = {
        critical: { icon: AlertTriangle, color: "text-red-600", bg: "bg-red-50", border: "border-red-200" },
        high: { icon: AlertTriangle, color: "text-amber-600", bg: "bg-amber-50", border: "border-amber-200" },
        medium: { icon: Calendar, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200" },
        low: { icon: CheckCircle, color: "text-slate-600", bg: "bg-slate-50", border: "border-slate-200" }
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                    Recommended Actions
                </CardTitle>
            </CardHeader>
            <CardContent>
                {recommendations.length === 0 ? (
                    <div className="text-center py-8">
                        <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                        <p className="text-sm font-medium text-slate-900">All Good!</p>
                        <p className="text-xs text-slate-500 mt-1">No immediate actions needed</p>
                    </div>
                ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                        {recommendations.map((rec, idx) => {
                            const config = priorityConfig[rec.priority];
                            const Icon = config.icon;

                            return (
                                <div 
                                    key={idx}
                                    className={cn(
                                        "p-4 rounded-lg border-2",
                                        config.bg,
                                        config.border
                                    )}
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-start gap-3 flex-1">
                                            <div className={cn("p-2 rounded-lg", config.bg)}>
                                                <Icon className={cn("w-4 h-4", config.color)} />
                                            </div>
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <p className="font-bold text-slate-900 text-sm">
                                                        {rec.vehicle_registration}
                                                    </p>
                                                    <Badge 
                                                        className={cn(
                                                            "text-xs",
                                                            rec.priority === "critical" ? "bg-red-600" :
                                                            rec.priority === "high" ? "bg-amber-600" :
                                                            "bg-blue-600"
                                                        )}
                                                    >
                                                        {rec.priority}
                                                    </Badge>
                                                </div>
                                                <p className="text-sm font-medium text-slate-700 mb-1">
                                                    {rec.title}
                                                </p>
                                                <p className="text-xs text-slate-600">
                                                    {rec.description}
                                                </p>
                                                {rec.cost > 0 && (
                                                    <div className="flex items-center gap-1 mt-2">
                                                        <DollarSign className="w-3 h-3 text-green-600" />
                                                        <span className="text-xs font-medium text-slate-700">
                                                            £{rec.cost.toFixed(2)}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                        <Button
                                            size="sm"
                                            variant={rec.priority === "critical" ? "default" : "outline"}
                                            className={rec.priority === "critical" ? "bg-red-600 hover:bg-red-700" : ""}
                                            onClick={() => handleAction(rec)}
                                        >
                                            {rec.action_label}
                                            <ArrowRight className="w-3 h-3 ml-1" />
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}