import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
    Wrench, Calendar, DollarSign, MapPin, Pencil, CheckCircle 
} from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

export default function MaintenanceCard({ maintenance, onEdit, onComplete, showActions = true }) {
    const statusColors = {
        scheduled: "bg-blue-100 text-blue-700",
        completed: "bg-green-100 text-green-700",
        cancelled: "bg-slate-100 text-slate-600",
        overdue: "bg-red-100 text-red-700"
    };

    const typeLabels = {
        oil_change: "Oil Change",
        tire_rotation: "Tire Rotation",
        brake_service: "Brake Service",
        air_filter: "Air Filter",
        transmission_service: "Transmission Service",
        coolant_flush: "Coolant Flush",
        spark_plugs: "Spark Plugs",
        battery_replacement: "Battery Replacement",
        alignment: "Wheel Alignment",
        general_inspection: "General Inspection",
        other: maintenance.custom_maintenance_type || "Other"
    };

    const scheduledDate = new Date(maintenance.scheduled_date);
    const isOverdue = isPast(scheduledDate) && maintenance.status === "scheduled";
    const daysUntil = differenceInDays(scheduledDate, new Date());

    return (
        <Card className="p-4 bg-white border-0 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1">
                    <div className={cn(
                        "p-2.5 rounded-lg",
                        maintenance.status === "completed" ? "bg-green-100" :
                        isOverdue ? "bg-red-100" : "bg-blue-100"
                    )}>
                        <Wrench className={cn(
                            "w-4 h-4",
                            maintenance.status === "completed" ? "text-green-600" :
                            isOverdue ? "text-red-600" : "text-blue-600"
                        )} />
                    </div>
                    <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                            <h3 className="font-semibold text-slate-900">
                                {typeLabels[maintenance.maintenance_type]}
                            </h3>
                            <Badge className={cn("font-medium", statusColors[isOverdue ? "overdue" : maintenance.status])}>
                                {isOverdue ? "Overdue" : maintenance.status}
                            </Badge>
                        </div>
                        <div className="space-y-1.5 text-sm text-slate-600">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>
                                    {maintenance.status === "completed" && maintenance.completed_date
                                        ? `Completed: ${format(new Date(maintenance.completed_date), "dd MMM yyyy")}`
                                        : `Scheduled: ${format(scheduledDate, "dd MMM yyyy")}`
                                    }
                                </span>
                                {maintenance.status === "scheduled" && !isOverdue && daysUntil >= 0 && (
                                    <span className="text-xs text-slate-500">({daysUntil} days)</span>
                                )}
                            </div>
                            {maintenance.service_provider && (
                                <div className="flex items-center gap-2">
                                    <MapPin className="w-3.5 h-3.5" />
                                    <span>{maintenance.service_provider}</span>
                                </div>
                            )}
                            {maintenance.cost && (
                                <div className="flex items-center gap-2">
                                    <DollarSign className="w-3.5 h-3.5" />
                                    <span>£{maintenance.cost.toFixed(2)}</span>
                                </div>
                            )}
                        </div>
                        {maintenance.notes && (
                            <p className="text-xs text-slate-500 mt-2 pt-2 border-t">{maintenance.notes}</p>
                        )}
                    </div>
                </div>
                {showActions && maintenance.status === "scheduled" && (
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onEdit?.(maintenance)}
                        >
                            <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                            size="sm"
                            className="bg-green-600 hover:bg-green-700"
                            onClick={() => onComplete?.(maintenance)}
                        >
                            <CheckCircle className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                )}
            </div>
        </Card>
    );
}