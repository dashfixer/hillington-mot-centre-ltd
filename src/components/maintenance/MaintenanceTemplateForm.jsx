import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Repeat } from "lucide-react";

export default function MaintenanceTemplateForm({ open, onOpenChange, template, onSave, isLoading }) {
    const [formData, setFormData] = useState({
        name: "",
        maintenance_type: "oil_change",
        custom_maintenance_type: "",
        interval_type: "time",
        interval_days: 90,
        interval_miles: 3000,
        estimated_cost: "",
        default_service_provider: "",
        description: "",
        is_active: true
    });

    useEffect(() => {
        if (template) {
            setFormData(template);
        } else {
            setFormData({
                name: "",
                maintenance_type: "oil_change",
                custom_maintenance_type: "",
                interval_type: "time",
                interval_days: 90,
                interval_miles: 3000,
                estimated_cost: "",
                default_service_provider: "",
                description: "",
                is_active: true
            });
        }
    }, [template, open]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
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
        { value: "alignment", label: "Alignment" },
        { value: "general_inspection", label: "General Inspection" },
        { value: "other", label: "Other" }
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Repeat className="w-5 h-5" />
                        {template ? "Edit Template" : "Create Maintenance Template"}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="space-y-2">
                        <Label>Template Name *</Label>
                        <Input
                            value={formData.name}
                            onChange={(e) => setFormData({...formData, name: e.target.value})}
                            placeholder="e.g., Standard Oil Change"
                            required
                        />
                    </div>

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
                            <Label>Custom Type</Label>
                            <Input
                                value={formData.custom_maintenance_type}
                                onChange={(e) => setFormData({...formData, custom_maintenance_type: e.target.value})}
                                placeholder="Specify maintenance type"
                            />
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label>Recurrence Type *</Label>
                        <Select
                            value={formData.interval_type}
                            onValueChange={(value) => setFormData({...formData, interval_type: value})}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="time">Time-based</SelectItem>
                                <SelectItem value="mileage">Mileage-based</SelectItem>
                                <SelectItem value="both">Both (Time & Mileage)</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {(formData.interval_type === "time" || formData.interval_type === "both") && (
                        <div className="space-y-2">
                            <Label>Time Interval (Days) *</Label>
                            <Input
                                type="number"
                                value={formData.interval_days || ""}
                                onChange={(e) => setFormData({...formData, interval_days: parseInt(e.target.value) || 0})}
                                placeholder="e.g., 90"
                                min="1"
                                required={formData.interval_type !== "mileage"}
                            />
                        </div>
                    )}

                    {(formData.interval_type === "mileage" || formData.interval_type === "both") && (
                        <div className="space-y-2">
                            <Label>Mileage Interval (Miles) *</Label>
                            <Input
                                type="number"
                                value={formData.interval_miles || ""}
                                onChange={(e) => setFormData({...formData, interval_miles: parseInt(e.target.value) || 0})}
                                placeholder="e.g., 3000"
                                min="1"
                                required={formData.interval_type !== "time"}
                            />
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label>Estimated Cost</Label>
                        <Input
                            type="number"
                            step="0.01"
                            value={formData.estimated_cost || ""}
                            onChange={(e) => setFormData({...formData, estimated_cost: parseFloat(e.target.value) || ""})}
                            placeholder="£0.00"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Default Service Provider</Label>
                        <Input
                            value={formData.default_service_provider}
                            onChange={(e) => setFormData({...formData, default_service_provider: e.target.value})}
                            placeholder="e.g., Quick Lube"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Description</Label>
                        <Textarea
                            value={formData.description}
                            onChange={(e) => setFormData({...formData, description: e.target.value})}
                            placeholder="Additional details about this maintenance task..."
                            rows={3}
                        />
                    </div>

                    <div className="flex gap-3 justify-end pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            {isLoading ? "Saving..." : template ? "Update Template" : "Create Template"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}