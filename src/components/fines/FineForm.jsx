import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertCircle, Save } from "lucide-react";

export default function FineForm({ open, onOpenChange, fine, driver, vehicles, onSave, isLoading }) {
    const [formData, setFormData] = useState({
        fine_type: "parking",
        description: "",
        incident_date: new Date().toISOString().split('T')[0],
        total_amount: "",
        reference_number: "",
        vehicle_registration: "",
        notes: ""
    });

    useEffect(() => {
        if (fine) {
            setFormData({
                fine_type: fine.fine_type || "parking",
                description: fine.description || "",
                incident_date: fine.incident_date || "",
                total_amount: fine.total_amount || "",
                reference_number: fine.reference_number || "",
                vehicle_registration: fine.vehicle_registration || "",
                notes: fine.notes || ""
            });
        } else {
            setFormData({
                fine_type: "parking",
                description: "",
                incident_date: new Date().toISOString().split('T')[0],
                total_amount: "",
                reference_number: "",
                vehicle_registration: "",
                notes: ""
            });
        }
    }, [fine, open]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const dataToSave = {
            driver_id: driver.id,
            driver_name: driver.full_name,
            ...formData,
            total_amount: Number(formData.total_amount),
            amount_paid: fine?.amount_paid || 0,
            amount_outstanding: Number(formData.total_amount) - (fine?.amount_paid || 0),
            status: fine?.status || "outstanding"
        };
        onSave(dataToSave);
    };

    const fineTypes = [
        { value: "parking", label: "Parking Fine" },
        { value: "speeding", label: "Speeding Fine" },
        { value: "bus_lane", label: "Bus Lane Violation" },
        { value: "insurance_excess", label: "Insurance Excess" },
        { value: "other", label: "Other Charge" }
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 text-red-600" />
                        {fine ? "Edit Fine/Charge" : "Add Fine/Charge"} - {driver?.full_name}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label>Type *</Label>
                        <Select
                            value={formData.fine_type}
                            onValueChange={(value) => setFormData({...formData, fine_type: value})}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {fineTypes.map(type => (
                                    <SelectItem key={type.value} value={type.value}>
                                        {type.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Description</Label>
                        <Input
                            value={formData.description}
                            onChange={(e) => setFormData({...formData, description: e.target.value})}
                            placeholder="e.g., Parking in restricted zone"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Incident Date *</Label>
                            <Input
                                type="date"
                                value={formData.incident_date}
                                onChange={(e) => setFormData({...formData, incident_date: e.target.value})}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Total Amount (£) *</Label>
                            <Input
                                type="number"
                                step="0.01"
                                value={formData.total_amount}
                                onChange={(e) => setFormData({...formData, total_amount: e.target.value})}
                                placeholder="150.00"
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Reference Number</Label>
                            <Input
                                value={formData.reference_number}
                                onChange={(e) => setFormData({...formData, reference_number: e.target.value})}
                                placeholder="PCN12345"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Vehicle</Label>
                            <Select
                                value={formData.vehicle_registration}
                                onValueChange={(value) => setFormData({...formData, vehicle_registration: value})}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select vehicle" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={null}>None</SelectItem>
                                    {vehicles?.map(vehicle => (
                                        <SelectItem key={vehicle.id} value={vehicle.registration_number}>
                                            {vehicle.registration_number}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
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
                            className="flex-1 bg-red-600 hover:bg-red-700"
                            disabled={isLoading}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {isLoading ? "Saving..." : "Save"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}