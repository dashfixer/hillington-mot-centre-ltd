import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
    AlertTriangle, Upload, Save, CheckCircle, 
    Camera, Trash2
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const DamageReport = base44.entities.DamageReport;

export default function DamageReportForm({ driver, vehicle }) {
    const [submitted, setSubmitted] = useState(false);
    const [uploading, setUploading] = useState(false);
    
    const [form, setForm] = useState({
        vehicle_registration: vehicle?.registration_number || "",
        driver_name: driver?.full_name || "",
        report_type: "damage",
        incident_date: new Date().toISOString().split('T')[0],
        description: "",
        location_on_vehicle: "",
        photos: [],
        notes: ""
    });

    const queryClient = useQueryClient();

    const submitMutation = useMutation({
        mutationFn: async (data) => {
            const report = await DamageReport.create(data);
            
            // Send notification
            try {
                const settings = await base44.entities.NotificationSettings.list();
                for (const setting of settings) {
                    if (setting.damage_report_alert) {
                        const message = `New damage report submitted for vehicle ${data.vehicle_registration}. Driver: ${data.driver_name}. Type: ${data.report_type}. Description: ${data.description}`;
                        
                        if (setting.notification_method === "email" || setting.notification_method === "both") {
                            await base44.integrations.Core.SendEmail({
                                to: setting.user_email,
                                subject: `🚨 New Damage Report - ${data.vehicle_registration}`,
                                body: message
                            });
                            
                            await base44.entities.NotificationLog.create({
                                notification_type: "damage_report",
                                recipient: setting.user_email,
                                method: "email",
                                subject: `New Damage Report - ${data.vehicle_registration}`,
                                message: message,
                                related_entity_id: report.id,
                                related_entity_type: "DamageReport",
                                status: "sent",
                                sent_at: new Date().toISOString()
                            });
                        }
                    }
                }
            } catch (error) {
                console.error("Failed to send notification:", error);
            }
            
            return report;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['damage-reports'] });
            setSubmitted(true);
            toast.success("Report submitted successfully");
        }
    });

    const handlePhotoUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        
        setUploading(true);
        const uploadedUrls = [];
        
        for (const file of files) {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            uploadedUrls.push(file_url);
        }
        
        setForm(prev => ({ 
            ...prev, 
            photos: [...prev.photos, ...uploadedUrls] 
        }));
        setUploading(false);
    };

    const removePhoto = (index) => {
        setForm(prev => ({
            ...prev,
            photos: prev.photos.filter((_, i) => i !== index)
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitMutation.mutate({
            ...form,
            vehicle_id: vehicle?.id,
            repair_status: "pending"
        });
    };

    const resetForm = () => {
        setForm({
            vehicle_registration: vehicle?.registration_number || "",
            driver_name: driver?.full_name || "",
            report_type: "damage",
            incident_date: new Date().toISOString().split('T')[0],
            description: "",
            location_on_vehicle: "",
            photos: [],
            notes: ""
        });
        setSubmitted(false);
    };

    if (submitted) {
        return (
            <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
            >
                <Card className="border-0 shadow-lg">
                    <CardContent className="pt-12 pb-8 text-center">
                        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle className="w-10 h-10 text-emerald-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">Report Submitted</h2>
                        <p className="text-slate-500 mb-8">
                            Your damage report has been received and management has been notified.
                        </p>
                        <Button onClick={resetForm} className="w-full">
                            Submit Another Report
                        </Button>
                    </CardContent>
                </Card>
            </motion.div>
        );
    }

    return (
        <Card className="border-0 shadow-lg overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-amber-500 to-orange-500 text-white">
                <CardTitle className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5" />
                    Report Damage or Accident
                </CardTitle>
            </CardHeader>
            <CardContent className="p-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Type & Date */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                            <Label htmlFor="report_type">Type *</Label>
                            <Select
                                value={form.report_type}
                                onValueChange={(value) => setForm({...form, report_type: value})}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="damage">Damage</SelectItem>
                                    <SelectItem value="accident">Accident</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="incident_date">Date *</Label>
                            <Input
                                id="incident_date"
                                type="date"
                                value={form.incident_date}
                                onChange={(e) => setForm({...form, incident_date: e.target.value})}
                                required
                            />
                        </div>
                    </div>

                    {/* Location */}
                    <div className="space-y-2">
                        <Label htmlFor="location_on_vehicle">Location on Vehicle</Label>
                        <Input
                            id="location_on_vehicle"
                            value={form.location_on_vehicle}
                            onChange={(e) => setForm({...form, location_on_vehicle: e.target.value})}
                            placeholder="e.g., Front bumper, Driver door"
                        />
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                        <Label htmlFor="description">Description *</Label>
                        <Textarea
                            id="description"
                            value={form.description}
                            onChange={(e) => setForm({...form, description: e.target.value})}
                            placeholder="Describe what happened and the extent of damage..."
                            rows={4}
                            className="resize-none"
                            required
                        />
                    </div>

                    {/* Photos */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                            <Camera className="w-4 h-4" />
                            Photos
                        </Label>
                        <div className="flex flex-wrap gap-2">
                            <AnimatePresence>
                                {form.photos.map((photo, index) => (
                                    <motion.div
                                        key={photo}
                                        initial={{ scale: 0, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0, opacity: 0 }}
                                        className="relative group"
                                    >
                                        <img 
                                            src={photo} 
                                            alt={`Damage ${index + 1}`}
                                            className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removePhoto(index)}
                                            className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                            <Input
                                type="file"
                                accept="image/*"
                                multiple
                                capture="environment"
                                onChange={handlePhotoUpload}
                                className="hidden"
                                id="photo_upload"
                            />
                            <label 
                                htmlFor="photo_upload" 
                                className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors border-2 border-dashed border-slate-300"
                            >
                                <Upload className="w-5 h-5 text-slate-500" />
                                <span className="text-xs text-slate-500 text-center">
                                    {uploading ? "..." : "Add"}
                                </span>
                            </label>
                        </div>
                    </div>

                    {/* Notes */}
                    <div className="space-y-2">
                        <Label htmlFor="notes">Additional Notes</Label>
                        <Textarea
                            id="notes"
                            value={form.notes}
                            onChange={(e) => setForm({...form, notes: e.target.value})}
                            placeholder="Any other information..."
                            rows={2}
                            className="resize-none"
                        />
                    </div>

                    {/* Submit */}
                    <Button 
                        type="submit" 
                        className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
                        disabled={submitMutation.isPending}
                    >
                        <Save className="w-4 h-4 mr-2" />
                        {submitMutation.isPending ? "Submitting..." : "Submit Report"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}