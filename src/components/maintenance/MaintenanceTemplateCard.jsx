import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Repeat, Calendar, Gauge, DollarSign, Pencil, Trash2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

export default function MaintenanceTemplateCard({ template, vehicles, onEdit, onDelete }) {
    const [applyModalOpen, setApplyModalOpen] = useState(false);
    const [selectedVehicleId, setSelectedVehicleId] = useState("");
    const [scheduledDate, setScheduledDate] = useState(
        new Date(Date.now() + template.interval_days * 24 * 60 * 60 * 1000)
            .toISOString()
            .split('T')[0]
    );

    const queryClient = useQueryClient();

    const scheduleMaintenanceMutation = useMutation({
        mutationFn: async (data) => {
            return base44.entities.MaintenanceSchedule.create(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-schedules'] });
            setApplyModalOpen(false);
            toast.success("Maintenance scheduled");
        }
    });

    const handleApply = () => {
        const vehicle = vehicles.find(v => v.id === selectedVehicleId);
        if (!vehicle) return;

        scheduleMaintenanceMutation.mutate({
            vehicle_id: vehicle.id,
            vehicle_registration: vehicle.registration_number,
            maintenance_type: template.maintenance_type,
            custom_maintenance_type: template.custom_maintenance_type,
            scheduled_date: scheduledDate,
            status: "scheduled",
            service_provider: template.default_service_provider,
            cost: template.estimated_cost,
            is_recurring: true,
            recurrence_interval_days: template.interval_days,
            recurrence_interval_miles: template.interval_miles,
            template_id: template.id
        });
    };

    const typeLabel = {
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
        other: template.custom_maintenance_type || "Other"
    }[template.maintenance_type] || template.maintenance_type;

    return (
        <>
            <Card className="border-0 shadow-sm hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                    <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                            <h3 className="font-bold text-lg text-slate-900 mb-1">
                                {template.name}
                            </h3>
                            <Badge variant="secondary" className="text-xs">
                                {typeLabel}
                            </Badge>
                        </div>
                        <div className="flex gap-1">
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onEdit(template)}
                            >
                                <Pencil className="w-4 h-4" />
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => onDelete(template)}
                            >
                                <Trash2 className="w-4 h-4 text-red-600" />
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-2 mb-4">
                        <div className="flex items-center gap-2 text-sm">
                            <Repeat className="w-4 h-4 text-blue-600" />
                            <span className="text-slate-600 capitalize">{template.interval_type}</span>
                        </div>
                        
                        {(template.interval_type === "time" || template.interval_type === "both") && (
                            <div className="flex items-center gap-2 text-sm">
                                <Calendar className="w-4 h-4 text-green-600" />
                                <span className="text-slate-900 font-medium">
                                    Every {template.interval_days} days
                                </span>
                            </div>
                        )}

                        {(template.interval_type === "mileage" || template.interval_type === "both") && (
                            <div className="flex items-center gap-2 text-sm">
                                <Gauge className="w-4 h-4 text-purple-600" />
                                <span className="text-slate-900 font-medium">
                                    Every {template.interval_miles} miles
                                </span>
                            </div>
                        )}

                        {template.estimated_cost && (
                            <div className="flex items-center gap-2 text-sm">
                                <DollarSign className="w-4 h-4 text-amber-600" />
                                <span className="text-slate-900 font-medium">
                                    £{template.estimated_cost.toFixed(2)}
                                </span>
                            </div>
                        )}
                    </div>

                    {template.description && (
                        <p className="text-xs text-slate-500 mb-4 line-clamp-2">
                            {template.description}
                        </p>
                    )}

                    <Button 
                        className="w-full" 
                        variant="outline"
                        onClick={() => setApplyModalOpen(true)}
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Apply to Vehicle
                    </Button>
                </CardContent>
            </Card>

            <Dialog open={applyModalOpen} onOpenChange={setApplyModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Schedule Maintenance</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-sm font-medium text-slate-900">{template.name}</p>
                            <p className="text-xs text-slate-500">{typeLabel}</p>
                        </div>

                        <div className="space-y-2">
                            <Label>Vehicle *</Label>
                            <Select value={selectedVehicleId} onValueChange={setSelectedVehicleId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select vehicle" />
                                </SelectTrigger>
                                <SelectContent>
                                    {vehicles.map(vehicle => (
                                        <SelectItem key={vehicle.id} value={vehicle.id}>
                                            {vehicle.registration_number} - {vehicle.make} {vehicle.model}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Scheduled Date *</Label>
                            <Input
                                type="date"
                                value={scheduledDate}
                                onChange={(e) => setScheduledDate(e.target.value)}
                            />
                        </div>

                        <div className="flex gap-3 justify-end">
                            <Button variant="outline" onClick={() => setApplyModalOpen(false)}>
                                Cancel
                            </Button>
                            <Button 
                                onClick={handleApply}
                                disabled={!selectedVehicleId || scheduleMaintenanceMutation.isPending}
                            >
                                {scheduleMaintenanceMutation.isPending ? "Scheduling..." : "Schedule"}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}