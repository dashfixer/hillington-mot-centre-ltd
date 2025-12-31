import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export default function BulkMaintenanceScheduler({ open, onOpenChange, vehicles, templates }) {
    const [selectedVehicles, setSelectedVehicles] = useState([]);
    const [selectedTemplateId, setSelectedTemplateId] = useState("");
    const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split('T')[0]);

    const queryClient = useQueryClient();

    const bulkScheduleMutation = useMutation({
        mutationFn: async (schedules) => {
            const promises = schedules.map(s => base44.entities.MaintenanceSchedule.create(s));
            return Promise.all(promises);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-schedules'] });
            onOpenChange(false);
            setSelectedVehicles([]);
            setSelectedTemplateId("");
            toast.success("Maintenance scheduled for all vehicles");
        }
    });

    const handleSchedule = () => {
        const template = templates.find(t => t.id === selectedTemplateId);
        if (!template || selectedVehicles.length === 0) return;

        const schedules = selectedVehicles.map(vehicleId => {
            const vehicle = vehicles.find(v => v.id === vehicleId);
            return {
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
            };
        });

        bulkScheduleMutation.mutate(schedules);
    };

    const toggleVehicle = (vehicleId) => {
        setSelectedVehicles(prev =>
            prev.includes(vehicleId)
                ? prev.filter(id => id !== vehicleId)
                : [...prev, vehicleId]
        );
    };

    const toggleAll = () => {
        if (selectedVehicles.length === vehicles.length) {
            setSelectedVehicles([]);
        } else {
            setSelectedVehicles(vehicles.map(v => v.id));
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Calendar className="w-5 h-5" />
                        Bulk Schedule Maintenance
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>Maintenance Template *</Label>
                        <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select template" />
                            </SelectTrigger>
                            <SelectContent>
                                {templates.filter(t => t.is_active).map(template => (
                                    <SelectItem key={template.id} value={template.id}>
                                        {template.name}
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

                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label>Select Vehicles ({selectedVehicles.length})</Label>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={toggleAll}
                            >
                                {selectedVehicles.length === vehicles.length ? "Deselect All" : "Select All"}
                            </Button>
                        </div>
                        <div className="border rounded-lg max-h-64 overflow-y-auto">
                            {vehicles.map(vehicle => (
                                <div
                                    key={vehicle.id}
                                    className="flex items-center gap-3 p-3 hover:bg-slate-50 border-b last:border-b-0"
                                >
                                    <Checkbox
                                        checked={selectedVehicles.includes(vehicle.id)}
                                        onCheckedChange={() => toggleVehicle(vehicle.id)}
                                    />
                                    <div className="flex-1">
                                        <p className="font-medium text-slate-900">
                                            {vehicle.registration_number}
                                        </p>
                                        <p className="text-sm text-slate-500">
                                            {vehicle.make} {vehicle.model}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex gap-3 justify-end pt-4">
                        <Button variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSchedule}
                            disabled={!selectedTemplateId || selectedVehicles.length === 0 || bulkScheduleMutation.isPending}
                        >
                            {bulkScheduleMutation.isPending
                                ? "Scheduling..."
                                : `Schedule for ${selectedVehicles.length} Vehicle${selectedVehicles.length !== 1 ? 's' : ''}`
                            }
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}