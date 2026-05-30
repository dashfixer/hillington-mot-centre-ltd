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
    Camera, Video, Trash2, Car, Wrench, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const DamageReport = base44.entities.DamageReport;

const defaultForm = (driver, vehicle) => ({
    vehicle_id: vehicle?.id || "",
    vehicle_registration: vehicle?.registration_number || "",
    driver_name: driver?.full_name || "",
    report_type: "damage",
    incident_date: new Date().toISOString().split('T')[0],
    description: "",
    location_on_vehicle: "",
    photos: [],
    videos: [],
    notes: ""
});

export default function DamageReportForm({ driver, vehicle }) {
    const [submitted, setSubmitted] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [form, setForm] = useState(() => defaultForm(driver, vehicle));

    const queryClient = useQueryClient();

    const submitMutation = useMutation({
        mutationFn: async (data) => {
            // 1. Create the damage report
            const report = await DamageReport.create({
                ...data,
                repair_status: "pending"
            });

            // 2. Update vehicle status to 'maintenance' if we have a vehicle_id
            if (data.vehicle_id) {
                try {
                    await base44.entities.Vehicle.update(data.vehicle_id, { status: "maintenance" });
                } catch (err) {
                    console.error("Failed to update vehicle status:", err);
                }
            }

            // 3. Notify admins via email (best-effort)
            try {
                const settings = await base44.entities.NotificationSettings.list();
                for (const setting of settings) {
                    if (setting.damage_report_alert && (setting.notification_method === "email" || setting.notification_method === "both")) {
                        const subject = `🚨 Damage Report Filed — ${data.vehicle_registration || "Unknown Vehicle"}`;
                        const body = [
                            `A new damage report has been submitted and the vehicle status has been set to IN REPAIR.`,
                            ``,
                            `Vehicle: ${data.vehicle_registration || "N/A"}`,
                            `Driver: ${data.driver_name || "N/A"}`,
                            `Type: ${data.report_type}`,
                            `Date of Incident: ${data.incident_date}`,
                            `Location on Vehicle: ${data.location_on_vehicle || "N/A"}`,
                            ``,
                            `Description:`,
                            data.description,
                            data.notes ? `\nAdditional Notes:\n${data.notes}` : "",
                            ``,
                            `Photos attached: ${data.photos?.length || 0}`,
                                            `Videos attached: ${data.videos?.length || 0}`,
                            ``,
                            `Please review this report and arrange repairs.`
                        ].join("\n");

                        await base44.integrations.Core.SendEmail({ to: setting.user_email, subject, body });
                        await base44.entities.NotificationLog.create({
                            notification_type: "damage_report",
                            recipient: setting.user_email,
                            method: "email",
                            subject,
                            message: body,
                            related_entity_id: report.id,
                            related_entity_type: "DamageReport",
                            status: "sent",
                            sent_at: new Date().toISOString()
                        });
                    }
                }
            } catch (err) {
                console.error("Notification failed:", err);
            }

            return report;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['damage-reports'] });
            queryClient.invalidateQueries({ queryKey: ['vehicles'] });
            setSubmitted(true);
            toast.success("Report submitted — admins have been notified");
        },
        onError: (err) => {
            toast.error("Failed to submit report: " + err.message);
        }
    });

    const handleMediaUpload = async (e, type) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;
        setUploading(true);
        try {
            const urls = [];
            for (const file of files) {
                const { file_url } = await base44.integrations.Core.UploadFile({ file });
                urls.push(file_url);
            }
            setForm(prev => ({ ...prev, [type]: [...prev[type], ...urls] }));
        } catch {
            toast.error("Upload failed");
        } finally {
            setUploading(false);
        }
    };

    const removeMedia = (type, index) => {
        setForm(prev => ({ ...prev, [type]: prev[type].filter((_, i) => i !== index) }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.description.trim()) {
            toast.error("Please describe the damage");
            return;
        }
        if (!form.vehicle_registration.trim()) {
            toast.error("Please enter the vehicle registration");
            return;
        }
        submitMutation.mutate(form);
    };

    const resetForm = () => {
        setForm(defaultForm(driver, vehicle));
        setSubmitted(false);
    };

    if (submitted) {
        return (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3 }}>
                <Card className="border-0 shadow-lg">
                    <CardContent className="pt-12 pb-8 text-center">
                        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle className="w-10 h-10 text-emerald-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">Report Submitted</h2>
                        <p className="text-slate-500 mb-2">
                            Your damage report has been received and management has been notified.
                        </p>
                        <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2 mb-8">
                            <Wrench className="w-4 h-4 text-amber-600" />
                            <span className="text-sm font-medium text-amber-700">Vehicle status set to In Repair</span>
                        </div>
                        <Button onClick={resetForm} className="w-full">Submit Another Report</Button>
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
                <p className="text-amber-100 text-sm mt-1">
                    Submitting will set the vehicle to "In Repair" and notify admins.
                </p>
            </CardHeader>
            <CardContent className="p-4">
                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Driver + Vehicle */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label className="text-xs text-slate-500">Driver</Label>
                            <div className="px-3 py-2 bg-slate-100 rounded-md text-sm font-medium text-slate-700 truncate">
                                {driver?.full_name || "—"}
                            </div>
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs text-slate-500">Vehicle Reg *</Label>
                            {vehicle ? (
                                <div className="px-3 py-2 bg-slate-100 rounded-md text-sm font-medium text-slate-700 flex items-center gap-2">
                                    <Car className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    {vehicle.registration_number}
                                </div>
                            ) : (
                                <Input
                                    value={form.vehicle_registration}
                                    onChange={(e) => setForm({ ...form, vehicle_registration: e.target.value.toUpperCase() })}
                                    placeholder="e.g. AB12 CDE"
                                    className="uppercase font-semibold"
                                    required
                                />
                            )}
                        </div>
                    </div>

                    {/* Type & Date */}
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-2">
                            <Label>Incident Type</Label>
                            <Select
                                value={form.report_type}
                                onValueChange={(value) => setForm({ ...form, report_type: value })}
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
                            <Label>Date *</Label>
                            <Input
                                type="date"
                                value={form.incident_date}
                                onChange={(e) => setForm({ ...form, incident_date: e.target.value })}
                                required
                            />
                        </div>
                    </div>

                    {/* Location */}
                    <div className="space-y-2">
                        <Label>Location on Vehicle</Label>
                        <Input
                            value={form.location_on_vehicle}
                            onChange={(e) => setForm({ ...form, location_on_vehicle: e.target.value })}
                            placeholder="e.g. Front bumper, Driver door"
                        />
                    </div>

                    {/* Description */}
                    <div className="space-y-2">
                        <Label>Description *</Label>
                        <Textarea
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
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
                            {form.photos.length > 0 && (
                                <span className="text-xs text-slate-500">({form.photos.length} added)</span>
                            )}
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
                                            onClick={() => removeMedia("photos", index)}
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
                                onChange={(e) => handleMediaUpload(e, "photos")}
                                className="hidden"
                                id="damage_photo_upload"
                                disabled={uploading}
                            />
                            <label
                                htmlFor="damage_photo_upload"
                                className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors border-2 border-dashed border-slate-300"
                            >
                                <Upload className="w-5 h-5 text-slate-500" />
                                <span className="text-xs text-slate-500 text-center leading-tight">Add Photo</span>
                            </label>
                        </div>
                    </div>

                    {/* Videos */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                            <Video className="w-4 h-4" />
                            Videos
                            {form.videos.length > 0 && (
                                <span className="text-xs text-slate-500">({form.videos.length} added)</span>
                            )}
                        </Label>
                        <div className="flex flex-wrap gap-2">
                            <AnimatePresence>
                                {form.videos.map((url, index) => (
                                    <motion.div
                                        key={url}
                                        initial={{ scale: 0, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0, opacity: 0 }}
                                        className="relative group"
                                    >
                                        <video src={url} className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200" />
                                        <button
                                            type="button"
                                            onClick={() => removeMedia("videos", index)}
                                            className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                            <Input
                                type="file"
                                accept="video/*"
                                multiple
                                capture="environment"
                                onChange={(e) => handleMediaUpload(e, "videos")}
                                className="hidden"
                                id="damage_video_upload"
                                disabled={uploading}
                            />
                            <label
                                htmlFor="damage_video_upload"
                                className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 transition-colors border-2 border-dashed border-slate-300"
                            >
                                <Video className="w-5 h-5 text-slate-500" />
                                <span className="text-xs text-slate-500 text-center leading-tight">Add Video</span>
                            </label>
                        </div>
                    </div>

                    {uploading && (
                        <div className="flex items-center gap-2 text-blue-600 text-sm">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Uploading media...
                        </div>
                    )}

                    {/* Notes */}
                    <div className="space-y-2">
                        <Label>Additional Notes</Label>
                        <Textarea
                            value={form.notes}
                            onChange={(e) => setForm({ ...form, notes: e.target.value })}
                            placeholder="Any other information..."
                            rows={2}
                            className="resize-none"
                        />
                    </div>

                    {/* Warning banner */}
                    <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 text-sm text-amber-800">
                        <Wrench className="w-4 h-4 mt-0.5 shrink-0 text-amber-600" />
                        <span>Submitting will mark this vehicle as <strong>In Repair</strong> and notify fleet management immediately.</span>
                    </div>

                    {/* Submit */}
                    <Button
                    type="submit"
                    className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 h-12 text-base font-semibold"
                    disabled={submitMutation.isPending || uploading}
                    >
                        <Save className="w-5 h-5 mr-2" />
                        {submitMutation.isPending ? "Submitting..." : "Submit Report"}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}