import { useState, useEffect } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Save, X } from "lucide-react";

export default function WaitingListForm({ open, onOpenChange, entry, onSave, isLoading }) {
    const [formData, setFormData] = useState({
        driver_name: "",
        phone: "",
        email: "",
        enquiry_date: new Date().toISOString().split('T')[0],
        driver_licence_number: "",
        taxi_badge_number: "",
        preferred_vehicle_type: "",
        status: "waiting",
        notes: ""
    });

    useEffect(() => {
        if (entry) {
            setFormData({
                driver_name: entry.driver_name || "",
                phone: entry.phone || "",
                email: entry.email || "",
                enquiry_date: entry.enquiry_date || new Date().toISOString().split('T')[0],
                driver_licence_number: entry.driver_licence_number || "",
                taxi_badge_number: entry.taxi_badge_number || "",
                preferred_vehicle_type: entry.preferred_vehicle_type || "",
                status: entry.status || "waiting",
                notes: entry.notes || ""
            });
        } else {
            setFormData({
                driver_name: "",
                phone: "",
                email: "",
                enquiry_date: new Date().toISOString().split('T')[0],
                driver_licence_number: "",
                taxi_badge_number: "",
                preferred_vehicle_type: "",
                status: "waiting",
                notes: ""
            });
        }
    }, [entry, open]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {entry ? "Edit Waiting List Entry" : "Add to Waiting List"}
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="driver_name">Driver Name *</Label>
                            <Input
                                id="driver_name"
                                value={formData.driver_name}
                                onChange={(e) => setFormData({...formData, driver_name: e.target.value})}
                                placeholder="John Smith"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="enquiry_date">Enquiry Date *</Label>
                            <Input
                                id="enquiry_date"
                                type="date"
                                value={formData.enquiry_date}
                                onChange={(e) => setFormData({...formData, enquiry_date: e.target.value})}
                                required
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="phone">Phone</Label>
                            <Input
                                id="phone"
                                value={formData.phone}
                                onChange={(e) => setFormData({...formData, phone: e.target.value})}
                                placeholder="07123 456789"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({...formData, email: e.target.value})}
                                placeholder="john@example.com"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="driver_licence_number">Driving Licence Number</Label>
                            <Input
                                id="driver_licence_number"
                                value={formData.driver_licence_number}
                                onChange={(e) => setFormData({...formData, driver_licence_number: e.target.value})}
                                placeholder="SMITH123456AB1CD"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="taxi_badge_number">Taxi Badge Number</Label>
                            <Input
                                id="taxi_badge_number"
                                value={formData.taxi_badge_number}
                                onChange={(e) => setFormData({...formData, taxi_badge_number: e.target.value})}
                                placeholder="PCO12345"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="preferred_vehicle_type">Preferred Vehicle Type</Label>
                        <Input
                            id="preferred_vehicle_type"
                            value={formData.preferred_vehicle_type}
                            onChange={(e) => setFormData({...formData, preferred_vehicle_type: e.target.value})}
                            placeholder="e.g., Toyota Prius, Electric, Diesel"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Any additional information..."
                            rows={3}
                        />
                    </div>

                    <div className="flex gap-3">
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => onOpenChange(false)}
                            className="flex-1"
                        >
                            <X className="w-4 h-4 mr-2" />
                            Cancel
                        </Button>
                        <Button 
                            type="submit" 
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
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