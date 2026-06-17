import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { User, Save, X, Upload, Image, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function DriverForm({ driver, onSave, onCancel, onDelete, isLoading }) {
    const [formData, setFormData] = useState({
        full_name: "",
        profile_photo: "",
        phone: "",
        email: "",
        address: "",
        national_insurance_number: "",
        drivers_licence_number: "",
        drivers_licence_expiry: "",
        drivers_licence_image: "",
        taxi_badge_number: "",
        taxi_badge_expiry: "",
        taxi_badge_image: "",
        bank_payment_reference: "",
        status: "active",
        notes: ""
    });
    const [uploading, setUploading] = useState({});

    useEffect(() => {
        if (driver) {
            setFormData({
                full_name: driver.full_name || "",
                profile_photo: driver.profile_photo || "",
                phone: driver.phone || "",
                email: driver.email || "",
                address: driver.address || "",
                national_insurance_number: driver.national_insurance_number || "",
                drivers_licence_number: driver.drivers_licence_number || "",
                drivers_licence_expiry: driver.drivers_licence_expiry || "",
                drivers_licence_image: driver.drivers_licence_image || "",
                taxi_badge_number: driver.taxi_badge_number || "",
                taxi_badge_expiry: driver.taxi_badge_expiry || "",
                taxi_badge_image: driver.taxi_badge_image || "",
                bank_payment_reference: driver.bank_payment_reference || "",
                status: driver.status || "active",
                notes: driver.notes || ""
            });
        }
    }, [driver]);

    const handleFileUpload = async (e, field) => {
        const file = e.target.files[0];
        if (!file) return;
        
        setUploading(prev => ({ ...prev, [field]: true }));
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        setFormData(prev => ({ ...prev, [field]: file_url }));
        setUploading(prev => ({ ...prev, [field]: false }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
    };

    return (
        <Card className="border-0 shadow-lg">
            <CardHeader className="bg-blue-600 text-white rounded-t-lg">
                <CardTitle className="flex items-center gap-2">
                    <User className="w-5 h-5" />
                    {driver ? "Edit Driver" : "Add New Driver"}
                </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Profile Photo */}
                    <div className="flex items-center gap-4">
                        <div className="w-20 h-20 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center shrink-0 border-2 border-slate-200">
                            {formData.profile_photo
                                ? <img src={formData.profile_photo} alt="Profile" className="w-full h-full object-cover" />
                                : <User className="w-8 h-8 text-blue-400" />}
                        </div>
                        <div>
                            <Label className="block mb-1">Profile Photo</Label>
                            <Input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handleFileUpload(e, "profile_photo")}
                                className="hidden"
                                id="profile_photo_upload"
                            />
                            <label htmlFor="profile_photo_upload" className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors text-sm">
                                <Upload className="w-4 h-4" />
                                {uploading.profile_photo ? "Uploading..." : "Upload Photo"}
                            </label>
                            {formData.profile_photo && (
                                <button type="button" onClick={() => setFormData(p => ({...p, profile_photo: ""}))} className="mt-1 text-xs text-red-500 hover:underline">Remove</button>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label htmlFor="full_name">Full Name *</Label>
                            <Input
                                id="full_name"
                                value={formData.full_name}
                                onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                                placeholder="John Smith"
                                required
                            />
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
                                </SelectContent>
                            </Select>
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
                            <p className="text-xs text-slate-500">Phone number must be unique</p>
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
                            <Label htmlFor="national_insurance_number">National Insurance Number</Label>
                            <Input
                                id="national_insurance_number"
                                value={formData.national_insurance_number}
                                onChange={(e) => setFormData({...formData, national_insurance_number: e.target.value})}
                                placeholder="AB123456C"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="bank_payment_reference">Bank Payment Reference</Label>
                            <Input
                                id="bank_payment_reference"
                                value={formData.bank_payment_reference}
                                onChange={(e) => setFormData({...formData, bank_payment_reference: e.target.value})}
                                placeholder="JSMITH TAXI"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="address">Address</Label>
                        <Textarea
                            id="address"
                            value={formData.address}
                            onChange={(e) => setFormData({...formData, address: e.target.value})}
                            placeholder="Full address..."
                            rows={2}
                        />
                    </div>

                    <div className="border-t pt-6">
                        <h3 className="font-semibold text-slate-900 mb-4">Driving Licence Details</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="drivers_licence_number">Licence Number</Label>
                                <Input
                                    id="drivers_licence_number"
                                    value={formData.drivers_licence_number}
                                    onChange={(e) => setFormData({...formData, drivers_licence_number: e.target.value})}
                                    placeholder="SMITH123456AB1CD"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="drivers_licence_expiry">Licence Expiry</Label>
                                <Input
                                    id="drivers_licence_expiry"
                                    type="date"
                                    value={formData.drivers_licence_expiry || ""}
                                    onChange={(e) => setFormData({...formData, drivers_licence_expiry: e.target.value || ""})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Licence Image</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        type="file"
                                        accept="image/*,.pdf"
                                        onChange={(e) => handleFileUpload(e, "drivers_licence_image")}
                                        className="hidden"
                                        id="licence_upload"
                                    />
                                    <label 
                                        htmlFor="licence_upload" 
                                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors text-sm"
                                    >
                                        <Upload className="w-4 h-4" />
                                        {uploading.drivers_licence_image ? "Uploading..." : "Upload"}
                                    </label>
                                    {formData.drivers_licence_image && (
                                        <a 
                                            href={formData.drivers_licence_image} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-1 text-blue-600 text-sm hover:underline"
                                        >
                                            <Image className="w-4 h-4" />
                                            View
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="border-t pt-6">
                        <h3 className="font-semibold text-slate-900 mb-4">Taxi Badge Details</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="taxi_badge_number">Badge Number</Label>
                                <Input
                                    id="taxi_badge_number"
                                    value={formData.taxi_badge_number}
                                    onChange={(e) => setFormData({...formData, taxi_badge_number: e.target.value})}
                                    placeholder="PCO12345"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="taxi_badge_expiry">Badge Expiry</Label>
                                <Input
                                    id="taxi_badge_expiry"
                                    type="date"
                                    value={formData.taxi_badge_expiry || ""}
                                    onChange={(e) => setFormData({...formData, taxi_badge_expiry: e.target.value || ""})}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Badge Image</Label>
                                <div className="flex items-center gap-2">
                                    <Input
                                        type="file"
                                        accept="image/*,.pdf"
                                        onChange={(e) => handleFileUpload(e, "taxi_badge_image")}
                                        className="hidden"
                                        id="badge_upload"
                                    />
                                    <label 
                                        htmlFor="badge_upload" 
                                        className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors text-sm"
                                    >
                                        <Upload className="w-4 h-4" />
                                        {uploading.taxi_badge_image ? "Uploading..." : "Upload"}
                                    </label>
                                    {formData.taxi_badge_image && (
                                        <a 
                                            href={formData.taxi_badge_image} 
                                            target="_blank" 
                                            rel="noopener noreferrer"
                                            className="flex items-center gap-1 text-blue-600 text-sm hover:underline"
                                        >
                                            <Image className="w-4 h-4" />
                                            View
                                        </a>
                                    )}
                                </div>
                            </div>
                        </div>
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
                        {onDelete && (
                            <Button 
                                type="button" 
                                variant="destructive" 
                                onClick={onDelete}
                                disabled={isLoading}
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                            </Button>
                        )}
                        <Button 
                            type="submit" 
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
                            disabled={isLoading}
                        >
                            <Save className="w-4 h-4 mr-2" />
                            {isLoading ? "Saving..." : "Save Driver"}
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}