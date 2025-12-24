import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Wrench, Save } from "lucide-react";

export default function MaintenanceForm({ open, onOpenChange, maintenance, vehicle, onSave, isLoading }) {
    const [formData, setFormData] = useState({
        maintenance_type: "oil_change",
        custom_maintenance_type: "",
        scheduled_date: new Date().toISOString().split('T')[0],
        mileage: "",
        cost: "",
        service_provider: "",
        notes: ""
    });

    useEffect(() => {
        if (maintenance) {
            setFormData({
                maintenance_type: maintenance.maintenance_type || "oil_change",
                custom_maintenance_type: maintenance.custom_maintenance_type || "",
                scheduled_date: maintenance.scheduled_date || "",
                mileage: maintenance.mileage || "",
                cost: maintenance.cost || "",
                service_provider: maintenance.service_provider || "",
                notes: maintenance.notes || ""
            });
        }
    }, [maintenance]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const dataToSave = {
            vehicle_id: vehicle.id,
            vehicle_registration: vehicle.registration_number,
            ...formData,
            mileage: formData.mileage ? Number(formData.mileage) : null,
            cost: formData.cost ? Number(formData.cost) : null,
            status: "scheduled"
        };
        onSave(dataToSave);
    };

    const maintenanceTypes = [
        { value: "oil_change", label: "Oil Change" },
        { value: "tire_rotation", label: "Tire Rotation" },
        { value: "brake_service", label: "Brake Service" },
        { value: "air_filter", label: "Air Filter" },
        { value: "transmission_service", label: "Transmission Service" },
        { value: "coolant_flush", label: "Coolant Flush" },
        { value: "spark_plugs", label: "Spark Plugs" },
        { value: "battery_replacement", label: "Battery Replacement" },
        { value: "alignment", label: "Wheel Alignment" },
        { value: "general_inspection", label: "General Inspection" },
        { value: "other", label: "Other" }
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Wrench className="w-5 h-5 text-blue-600" />
                        Schedule Maintenance - {vehicle?.registration_number}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label>Maintenance Type *</Label>
                        <Select
                            value={formData.maintenance_type}
                            onValueChange={(value) => setFormData({...formData, maintenance_type: value})}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {maintenanceTypes.map(type => (
                                    <SelectItem key={type.value} value={type.value}>
                                        {type.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {formData.maintenance_type === "other" && (
                        <div className="space-y-2">
                            <Label>Specify Maintenance Type</Label>
                            <Input
                                value={formData.custom_maintenance_type}
                                onChange={(e) => setFormData({...formData, custom_maintenance_type: e.target.value})}
                                placeholder="e.g., Exhaust repair"
                            />
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Scheduled Date *</Label>
                            <Input
                                type="date"
                                value={formData.scheduled_date}
                                onChange={(e) => setFormData({...formData, scheduled_date: e.target.value})}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Mileage</Label>
                            <Input
                                type="number"
                                value={formData.mileage}
                                onChange={(e) => setFormData({...formData, mileage: e.target.value})}
                                placeholder="45000"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Cost (£)</Label>
                            <Input
                                type="number"
                                step="0.01"
                                value={formData.cost}
                                onChange={(e) => setFormData({...formData, cost: e.target.value})}
                                placeholder="150.00"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Service Provider</Label>
                            <Input
                                value={formData.service_provider}
                                onChange={(e) => setFormData({...formData, service_provider: e.target.value})}
                                placeholder="ABC Garage"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Notes</Label>
                        <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Any additional information..."
                            rows={3}
                        />
                    </div>

                    <div className="flex gap-3 pt-4">
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => onOpenChange(false)}
                            className="flex-1"
                        >
                            Cancel
                        </Button>
                        <Button 
                            type="submit" 
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
                            disabled={isLoading}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {isLoading ? "Saving..." : "Schedule"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}