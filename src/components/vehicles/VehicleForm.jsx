import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Car, Save, X, Search, Loader2, CheckCircle, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Checkbox } from "@/components/ui/checkbox";
import TyreTracker from "./TyreTracker";

export default function VehicleForm({ vehicle, onSave, onCancel, isLoading }) {
    const [lookupState, setLookupState] = useState({ loading: false, result: null, error: null });

    const handleRegLookup = async () => {
        if (!formData.registration_number) return;
        setLookupState({ loading: true, result: null, error: null });
        try {
            const res = await base44.functions.invoke('vehicleRegLookup', { registration: formData.registration_number });
            const v = res.data.vehicle;
            setFormData(f => ({
                ...f,
                make: v.make || f.make,
                model: v.model || f.model,
                year: v.year ? String(v.year) : f.year,
                color: v.color || f.color,
                mot_due_date: v.mot_due_date || f.mot_due_date
            }));
            setLookupState({ loading: false, result: v, error: null });
        } catch (err) {
            setLookupState({ loading: false, result: null, error: err.response?.data?.error || err.message || 'Lookup failed' });
        }
    };

    const [formData, setFormData] = useState({
        registration_number: "",
        make: "",
        model: "",
        year: "",
        color: "",
        council_plate_number: "",
        council_area: "",
        base: "",
        insurance_expiry_date: "",
        road_tax_expiry_date: "",
        mot_due_date: "",
        council_test_date: "",
        plate_expiry_date: "",
        status: "active",
        camera_fitted: false,
        tyre_front_left_date: "",
        tyre_front_right_date: "",
        tyre_rear_left_date: "",
        tyre_rear_right_date: "",
        notes: ""
    });

    useEffect(() => {
        if (vehicle) {
            setFormData({
                registration_number: vehicle.registration_number || "",
                make: vehicle.make || "",
                model: vehicle.model || "",
                year: vehicle.year || "",
                color: vehicle.color || "",
                council_plate_number: vehicle.council_plate_number || "",
                council_area: vehicle.council_area || "",
                base: vehicle.base || "",
                insurance_expiry_date: vehicle.insurance_expiry_date || "",
                road_tax_expiry_date: vehicle.road_tax_expiry_date || "",
                mot_due_date: vehicle.mot_due_date || "",
                council_test_date: vehicle.council_test_date || "",
                plate_expiry_date: vehicle.plate_expiry_date || "",
                status: vehicle.status || "active",
                camera_fitted: vehicle.camera_fitted || false,
                tyre_front_left_date: vehicle.tyre_front_left_date || "",
                tyre_front_right_date: vehicle.tyre_front_right_date || "",
                tyre_rear_left_date: vehicle.tyre_rear_left_date || "",
                tyre_rear_right_date: vehicle.tyre_rear_right_date || "",
                notes: vehicle.notes || ""
            });
        }
    }, [vehicle]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const dataToSave = {
            ...formData,
            year: formData.year ? Number(formData.year) : null
        };
        onSave(dataToSave);
    };

    return (
        <Card className="border-0 shadow-lg">
            <CardHeader className="bg-slate-900 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-2">
                    <Car className="w-5 h-5" />
                    {vehicle ? "Edit Vehicle" : "Add New Vehicle"}
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="registration_number">Registration Number *</Label>
                            <div className="flex gap-2">
                                <Input
                                    id="registration_number"
                                    value={formData.registration_number}
                                    onChange={(e) => {
                                        setFormData({...formData, registration_number: e.target.value.toUpperCase()});
                                        setLookupState({ loading: false, result: null, error: null });
                                    }}
                                    placeholder="AB12 CDE"
                                    className="uppercase font-semibold text-lg flex-1"
                                    required
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleRegLookup}
                                    disabled={!formData.registration_number || lookupState.loading}
                                    className="shrink-0 border-blue-200 text-blue-700 hover:bg-blue-50"
                                    title="Lookup vehicle details from DVLA"
                                >
                                    {lookupState.loading
                                        ? <Loader2 className="w-4 h-4 animate-spin" />
                                        : <Search className="w-4 h-4" />
                                    }
                                    <span className="hidden sm:inline ml-1">Lookup</span>
                                </Button>
                            </div>
                            {lookupState.result && (
                                <div className="flex items-center gap-2 text-xs text-green-700 bg-green-50 border border-green-200 rounded-md px-3 py-2">
                                    <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                                    Vehicle found: <strong>{lookupState.result.make} {lookupState.result.model}</strong> ({lookupState.result.year}) · {lookupState.result.fuel_type} · Details auto-filled below
                                </div>
                            )}
                            {lookupState.error && (
                                <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                    {lookupState.error}
                                </div>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="status">Status</Label>
                            <Select
                                value={formData.status}
                                onValueChange={(value) => setFormData({...formData, status: value})}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">Active</SelectItem>
                                    <SelectItem value="inactive">Inactive</SelectItem>
                                    <SelectItem value="maintenance">Maintenance</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="make">Make</Label>
                            <Input
                                id="make"
                                value={formData.make}
                                onChange={(e) => setFormData({...formData, make: e.target.value})}
                                placeholder="Toyota"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="model">Model</Label>
                            <Input
                                id="model"
                                value={formData.model}
                                onChange={(e) => setFormData({...formData, model: e.target.value})}
                                placeholder="Prius"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="year">Year</Label>
                            <Input
                                id="year"
                                type="number"
                                value={formData.year}
                                onChange={(e) => setFormData({...formData, year: e.target.value})}
                                placeholder="2022"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="color">Color</Label>
                            <Input
                                id="color"
                                value={formData.color}
                                onChange={(e) => setFormData({...formData, color: e.target.value})}
                                placeholder="White"
                            />
                        </div>
                    </div>

                    <div className="border-t pt-6">
                        <h3 className="font-semibold text-slate-900 mb-4">Council & Base Information</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="council_plate_number">Council Plate Number</Label>
                                <Input
                                    id="council_plate_number"
                                    value={formData.council_plate_number}
                                    onChange={(e) => setFormData({...formData, council_plate_number: e.target.value.slice(0, 4)})}
                                    placeholder="1234"
                                    maxLength={4}
                                />
                                <p className="text-xs text-slate-500">Max 4 digits</p>
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="council_area">Council Area</Label>
                                <Input
                                    id="council_area"
                                    value={formData.council_area}
                                    onChange={(e) => setFormData({...formData, council_area: e.target.value})}
                                    placeholder="Glasgow, Renfrewshire, etc."
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="base">Base</Label>
                                <Input
                                    id="base"
                                    value={formData.base}
                                    onChange={(e) => setFormData({...formData, base: e.target.value})}
                                    placeholder="Uber, Bolt, etc."
                                />
                            </div>
                        </div>
                    </div>

                    <div className="border-t pt-6">
                        <h3 className="font-semibold text-slate-900 mb-4">Important Dates</h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="insurance_expiry_date">Insurance Expiry</Label>
                                <Input
                                    id="insurance_expiry_date"
                                    type="date"
                                    value={formData.insurance_expiry_date}
                                    onChange={(e) => setFormData({...formData, insurance_expiry_date: e.target.value})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="road_tax_expiry_date">Road Tax Expiry</Label>
                                <Input
                                    id="road_tax_expiry_date"
                                    type="date"
                                    value={formData.road_tax_expiry_date}
                                    onChange={(e) => setFormData({...formData, road_tax_expiry_date: e.target.value})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="mot_due_date">MOT Due Date</Label>
                                <Input
                                    id="mot_due_date"
                                    type="date"
                                    value={formData.mot_due_date}
                                    onChange={(e) => setFormData({...formData, mot_due_date: e.target.value})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="council_test_date">Council Test Date</Label>
                                <Input
                                    id="council_test_date"
                                    type="date"
                                    value={formData.council_test_date}
                                    onChange={(e) => setFormData({...formData, council_test_date: e.target.value})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="plate_expiry_date">Plate Expiry</Label>
                                <Input
                                    id="plate_expiry_date"
                                    type="date"
                                    value={formData.plate_expiry_date}
                                    onChange={(e) => setFormData({...formData, plate_expiry_date: e.target.value})}
                                />
                            </div>
                        </div>
                    </div>

                    <TyreTracker
                        vehicle={formData}
                        onChange={(updated) => setFormData(updated)}
                    />

                    <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-lg border">
                        <Checkbox
                            id="camera_fitted"
                            checked={formData.camera_fitted}
                            onCheckedChange={(checked) => setFormData({...formData, camera_fitted: checked})}
                        />
                        <Label htmlFor="camera_fitted" className="cursor-pointer font-medium">Camera Fitted</Label>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Any additional notes..."
                            rows={3}
                        />
                    </div>

                    <div className="flex gap-3 pt-4 border-t">
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={onCancel}
                            className="flex-1"
                        >
                            <X className="w-4 h-4 mr-2" />
                            Cancel
                        </Button>
                        <Button 
                            type="submit" 
                            className="flex-1 bg-slate-900 hover:bg-slate-800"
                            disabled={isLoading}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {isLoading ? "Saving..." : "Save Vehicle"}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}