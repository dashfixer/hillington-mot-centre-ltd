import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, Save, X, Upload, Image, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function DamageReportForm({ report, vehicles, onSave, onCancel, isLoading, isClientMode = false }) {
    const [formData, setFormData] = useState({
        vehicle_id: "",
        vehicle_registration: "",
        driver_name: "",
        report_type: "damage",
        incident_date: new Date().toISOString().split('T')[0],
        description: "",
        location_on_vehicle: "",
        photos: [],
        repair_status: "pending",
        repair_cost: "",
        repair_date: "",
        notes: ""
    });
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (report) {
            setFormData({
                vehicle_id: report.vehicle_id || "",
                vehicle_registration: report.vehicle_registration || "",
                driver_name: report.driver_name || "",
                report_type: report.report_type || "damage",
                incident_date: report.incident_date || "",
                description: report.description || "",
                location_on_vehicle: report.location_on_vehicle || "",
                photos: report.photos || [],
                repair_status: report.repair_status || "pending",
                repair_cost: report.repair_cost || "",
                repair_date: report.repair_date || "",
                notes: report.notes || ""
            });
        }
    }, [report]);

    const handleVehicleChange = (vehicleId) => {
        const vehicle = vehicles?.find(v => v.id === vehicleId);
        setFormData({
            ...formData, 
            vehicle_id: vehicleId,
            vehicle_registration: vehicle?.registration_number || ""
        });
    };

    const handlePhotoUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        
        setUploading(true);
        const uploadedUrls = [];
        
        for (const file of files) {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            uploadedUrls.push(file_url);
        }
        
        setFormData(prev => ({ 
            ...prev, 
            photos: [...prev.photos, ...uploadedUrls] 
        }));
        setUploading(false);
    };

    const removePhoto = (index) => {
        setFormData(prev => ({
            ...prev,
            photos: prev.photos.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        const dataToSave = {
            ...formData,
            repair_cost: formData.repair_cost ? Number(formData.repair_cost) : null
        };
        onSave(dataToSave);
    };

    return (
        <Card className="border-0 shadow-lg">
            <CardHeader className="bg-amber-500 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5" />
                    {report ? "Edit Report" : "Report Damage / Accident"}
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="vehicle_id">Vehicle *</Label>
                            {isClientMode ? (
                                <Input
                                    value={formData.vehicle_registration}
                                    onChange={(e) => setFormData({...formData, vehicle_registration: e.target.value.toUpperCase()})}
                                    placeholder="Enter registration number"
                                    className="uppercase font-semibold"
                                    required
                                />
                            ) : (
                                <Select
                                    value={formData.vehicle_id}
                                    onValueChange={handleVehicleChange}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select vehicle" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {vehicles?.map(v => (
                                            <SelectItem key={v.id} value={v.id}>
                                                {v.registration_number} - {v.make} {v.model}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="driver_name">Driver Name</Label>
                            <Input
                                id="driver_name"
                                value={formData.driver_name}
                                onChange={(e) => setFormData({...formData, driver_name: e.target.value})}
                                placeholder="Driver at time of incident"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="report_type">Type *</Label>
                            <Select
                                value={formData.report_type}
                                onValueChange={(value) => setFormData({...formData, report_type: value})}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="damage">Damage</SelectItem>
                                    <SelectItem value="accident">Accident</SelectItem>
                                    <SelectItem value="servicing">Servicing</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="incident_date">Date *</Label>
                            <Input
                                id="incident_date"
                                type="date"
                                value={formData.incident_date}
                                onChange={(e) => setFormData({...formData, incident_date: e.target.value})}
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="location_on_vehicle">Location on Vehicle</Label>
                            <Input
                                id="location_on_vehicle"
                                value={formData.location_on_vehicle}
                                onChange={(e) => setFormData({...formData, location_on_vehicle: e.target.value})}
                                placeholder="e.g., Front bumper, rear left door"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="description">Description *</Label>
                        <Textarea
                            id="description"
                            value={formData.description}
                            onChange={(e) => setFormData({...formData, description: e.target.value})}
                            placeholder="Describe the damage or incident in detail..."
                            rows={4}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Photos</Label>
                        <div className="flex flex-wrap gap-3">
                            {formData.photos.map((photo, index) => (
                                <div key={index} className="relative group">
                                    <img 
                                        src={photo} 
                                        alt={`Photo ${index + 1}`}
                                        className="w-24 h-24 object-cover rounded-lg border"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => removePhoto(index)}
                                        className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                </div>
                            ))}
                            <Input
                                type="file"
                                accept="image/*"
                                multiple
                                onChange={handlePhotoUpload}
                                className="hidden"
                                id="photo_upload"
                            />
                            <label 
                                htmlFor="photo_upload" 
                                className="w-24 h-24 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors border-2 border-dashed border-slate-300"
                            >
                                <Upload className="w-5 h-5 text-slate-500" />
                                <span className="text-xs text-slate-500">
                                    {uploading ? "Uploading..." : "Add Photo"}
                                </span>
                            </label>
                        </div>
                    </div>

                    {!isClientMode && (
                        <div className="border-t pt-6">
                            <h3 className="font-semibold text-slate-900 mb-4">Repair Information</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="repair_status">Repair Status</Label>
                                    <Select
                                        value={formData.repair_status}
                                        onValueChange={(value) => setFormData({...formData, repair_status: value})}
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="pending">Pending</SelectItem>
                                            <SelectItem value="in_progress">In Progress</SelectItem>
                                            <SelectItem value="repaired">Repaired</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="repair_cost">Repair Cost (£)</Label>
                                    <Input
                                        id="repair_cost"
                                        type="number"
                                        step="0.01"
                                        value={formData.repair_cost}
                                        onChange={(e) => setFormData({...formData, repair_cost: e.target.value})}
                                        placeholder="0.00"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="repair_date">Repair Date</Label>
                                    <Input
                                        id="repair_date"
                                        type="date"
                                        value={formData.repair_date}
                                        onChange={(e) => setFormData({...formData, repair_date: e.target.value})}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label htmlFor="notes">Additional Notes</Label>
                        <Textarea
                            id="notes"
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Any additional notes..."
                            rows={2}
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
                            className="flex-1 bg-amber-500 hover:bg-amber-600"
                            disabled={isLoading}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {isLoading ? "Saving..." : "Save Report"}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}