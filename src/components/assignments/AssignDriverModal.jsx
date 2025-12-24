import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserPlus, Save } from "lucide-react";

export default function AssignDriverModal({ 
    open, 
    onOpenChange, 
    vehicle, 
    drivers, 
    onAssign, 
    isLoading 
}) {
    const [formData, setFormData] = useState({
        driver_id: "",
        start_date: new Date().toISOString().split('T')[0],
        notes: ""
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        onAssign({
            vehicle_id: vehicle.id,
            ...formData,
            is_current: true
        });
        setFormData({ driver_id: "", start_date: new Date().toISOString().split('T')[0], notes: "" });
    };

    const activeDrivers = drivers?.filter(d => d.status === "active") || [];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <UserPlus className="w-5 h-5 text-blue-600" />
                        Assign Driver to {vehicle?.registration_number}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label htmlFor="driver_id">Select Driver *</Label>
                        <Select
                            value={formData.driver_id}
                            onValueChange={(value) => setFormData({...formData, driver_id: value})}
                            required
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Choose a driver" />
                            </SelectTrigger>
                            <SelectContent>
                                {activeDrivers.map(driver => (
                                    <SelectItem key={driver.id} value={driver.id}>
                                        {driver.full_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="start_date">Start Date *</Label>
                        <Input
                            id="start_date"
                            type="date"
                            value={formData.start_date}
                            onChange={(e) => setFormData({...formData, start_date: e.target.value})}
                            required
                        />
                    </div>
                    <div className="space-y-2">
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Any notes about this assignment..."
                            rows={2}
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
                            disabled={isLoading || !formData.driver_id}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {isLoading ? "Assigning..." : "Assign Driver"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}