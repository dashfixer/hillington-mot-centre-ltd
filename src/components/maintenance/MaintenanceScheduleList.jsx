import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
    Wrench, Calendar, DollarSign, MapPin, CheckCircle, 
    Clock, AlertTriangle
} from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function MaintenanceScheduleList({ schedules, vehicles, showOverdueOnly, showCompleted }) {
    const queryClient = useQueryClient();

    const updateScheduleMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.MaintenanceSchedule.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-schedules'] });
            toast.success("Maintenance updated");
        }
    });

    const markComplete = (schedule) => {
        const updatedData = {
            ...schedule,
            status: "completed",
            completed_date: new Date().toISOString().split('T')[0]
        };
        updateScheduleMutation.mutate({ id: schedule.id, data: updatedData });

        // Create next recurring task if applicable
        if (schedule.is_recurring && schedule.recurrence_interval_days) {
            const nextDate = new Date();
            nextDate.setDate(nextDate.getDate() + schedule.recurrence_interval_days);
            
            base44.entities.MaintenanceSchedule.create({
                vehicle_id: schedule.vehicle_id,
                vehicle_registration: schedule.vehicle_registration,
                maintenance_type: schedule.maintenance_type,
                custom_maintenance_type: schedule.custom_maintenance_type,
                scheduled_date: nextDate.toISOString().split('T')[0],
                status: "scheduled",
                service_provider: schedule.service_provider,
                cost: schedule.cost,
                is_recurring: true,
                recurrence_interval_days: schedule.recurrence_interval_days,
                recurrence_interval_miles: schedule.recurrence_interval_miles,
                template_id: schedule.template_id
            }).then(() => {
                queryClient.invalidateQueries({ queryKey: ['maintenance-schedules'] });
            });
        }
    };

    const typeLabel = (schedule) => {
        const labels = {
            oil_change: "Oil Change",
            tire_rotation: "Tire Rotation",
            brake_service: "Brake Service",
            air_filter: "Air Filter",
            transmission_service: "Transmission Service",
            coolant_flush: "Coolant Flush",
            spark_plugs: "Spark Plugs",
            battery_replacement: "Battery Replacement",
            alignment: "Alignment",
            general_inspection: "General Inspection",
            other: schedule.custom_maintenance_type || "Other"
        };
        return labels[schedule.maintenance_type] || schedule.maintenance_type;
    };

    if (schedules.length === 0) {
        return (
            <Card className="p-12 text-center">
                <Wrench className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-slate-900 mb-2">
                    {showCompleted ? "No Completed Maintenance" : "No Scheduled Maintenance"}
                </h3>
                <p className="text-slate-500">
                    {showCompleted 
                        ? "Completed maintenance will appear here" 
                        : "Schedule maintenance tasks to keep your fleet running smoothly"
                    }
                </p>
            </Card>
        );
    }

    return (
        <div className="space-y-3">
            {schedules.map(schedule => {
                const isOverdue = schedule.status === "scheduled" && isPast(new Date(schedule.scheduled_date));
                const daysUntil = differenceInDays(new Date(schedule.scheduled_date), new Date());
                
                return (
                    <Card key={schedule.id} className={cn(
                        "p-4 border-0 shadow-sm",
                        isOverdue && "border-2 border-red-200 bg-red-50"
                    )}>
                        <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className={cn(
                                        "p-2 rounded-lg",
                                        isOverdue ? "bg-red-100" : 
                                        schedule.status === "completed" ? "bg-green-100" : "bg-blue-100"
                                    )}>
                                        <Wrench className={cn(
                                            "w-4 h-4",
                                            isOverdue ? "text-red-600" :
                                            schedule.status === "completed" ? "text-green-600" : "text-blue-600"
                                        )} />
                                    </div>
                                    <div className="flex-1">
                                        <div className="flex items-center gap-2 mb-1">
                                            <h3 className="font-bold text-slate-900">
                                                {schedule.vehicle_registration}
                                            </h3>
                                            {schedule.is_recurring && (
                                                <Badge variant="secondary" className="text-xs">
                                                    Recurring
                                                </Badge>
                                            )}
                                        </div>
                                        <p className="text-sm text-slate-600">{typeLabel(schedule)}</p>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-slate-400" />
                                        <div>
                                            <p className="text-xs text-slate-500">
                                                {schedule.status === "completed" ? "Completed" : "Scheduled"}
                                            </p>
                                            <p className={cn(
                                                "font-medium",
                                                isOverdue ? "text-red-600" : "text-slate-900"
                                            )}>
                                                {schedule.status === "completed" && schedule.completed_date
                                                    ? format(new Date(schedule.completed_date), "dd MMM yyyy")
                                                    : format(new Date(schedule.scheduled_date), "dd MMM yyyy")
                                                }
                                            </p>
                                        </div>
                                    </div>

                                    {isOverdue && (
                                        <div className="flex items-center gap-2">
                                            <AlertTriangle className="w-4 h-4 text-red-600" />
                                            <div>
                                                <p className="text-xs text-red-600">Overdue</p>
                                                <p className="font-medium text-red-600">
                                                    {Math.abs(daysUntil)} days
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {!isOverdue && schedule.status === "scheduled" && (
                                        <div className="flex items-center gap-2">
                                            <Clock className="w-4 h-4 text-amber-600" />
                                            <div>
                                                <p className="text-xs text-slate-500">In</p>
                                                <p className="font-medium text-slate-900">
                                                    {daysUntil} days
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {schedule.cost && (
                                        <div className="flex items-center gap-2">
                                            <DollarSign className="w-4 h-4 text-green-600" />
                                            <div>
                                                <p className="text-xs text-slate-500">Cost</p>
                                                <p className="font-medium text-slate-900">
                                                    £{schedule.cost.toFixed(2)}
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {schedule.service_provider && (
                                        <div className="flex items-center gap-2">
                                            <MapPin className="w-4 h-4 text-blue-600" />
                                            <div>
                                                <p className="text-xs text-slate-500">Provider</p>
                                                <p className="font-medium text-slate-900">
                                                    {schedule.service_provider}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {schedule.notes && (
                                    <p className="text-xs text-slate-500 mt-3 pt-3 border-t">
                                        {schedule.notes}
                                    </p>
                                )}
                            </div>

                            {schedule.status === "scheduled" && (
                                <Button
                                    size="sm"
                                    onClick={() => markComplete(schedule)}
                                    disabled={updateScheduleMutation.isPending}
                                    className="bg-green-600 hover:bg-green-700"
                                >
                                    <CheckCircle className="w-4 h-4 mr-1" />
                                    Complete
                                </Button>
                            )}
                        </div>
                    </Card>
                );
            })}
        </div>
    );
}