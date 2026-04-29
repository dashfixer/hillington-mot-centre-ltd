import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Loader2, Pencil, Clock, Camera, Video, Upload, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const tyreOptions = [
    { value: "good", label: "Good", color: "bg-green-100 text-green-700" },
    { value: "wear", label: "Wear", color: "bg-amber-100 text-amber-700" },
    { value: "replace", label: "Replace", color: "bg-red-100 text-red-700" }
];

const conditionColors = {
    good: "bg-green-100 text-green-700 border-green-300",
    fair: "bg-yellow-100 text-yellow-700 border-yellow-300",
    poor: "bg-orange-100 text-orange-700 border-orange-300",
    critical: "bg-red-100 text-red-700 border-red-300"
};

export default function EditInspectionModal({ inspection, open, onClose, editorName }) {
    const queryClient = useQueryClient();
    const [form, setForm] = useState({});
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (inspection) {
            setForm({
                inspection_type: inspection.inspection_type || "general",
                overall_condition: inspection.overall_condition || "good",
                tyre_front_left: inspection.tyre_front_left || "good",
                tyre_front_right: inspection.tyre_front_right || "good",
                tyre_rear_left: inspection.tyre_rear_left || "good",
                tyre_rear_right: inspection.tyre_rear_right || "good",
                damage_notes: inspection.damage_notes || "",
                service_notes: inspection.service_notes || "",
                odometer: inspection.odometer || "",
                status: inspection.status || "completed",
                photos: inspection.photos || [],
                videos: inspection.videos || [],
            });
        }
    }, [inspection]);

    const updateMutation = useMutation({
        mutationFn: async (data) => {
            const hasIssues = data.tyre_front_left === "replace" || data.tyre_front_right === "replace" ||
                data.tyre_rear_left === "replace" || data.tyre_rear_right === "replace" ||
                data.overall_condition === "poor" || data.overall_condition === "critical" ||
                data.damage_notes?.trim();

            return await base44.entities.VehicleWalkAround.update(inspection.id, {
                ...data,
                odometer: data.odometer ? Number(data.odometer) : inspection.odometer,
                issues_found: !!hasIssues,
                requires_action: data.overall_condition === "poor" || data.overall_condition === "critical",
                status: hasIssues ? "action_required" : "completed",
                last_edited_at: new Date().toISOString(),
                last_edited_by: editorName || "Unknown",
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['walk-arounds'] });
            queryClient.invalidateQueries({ queryKey: ['walk-arounds-admin'] });
            queryClient.invalidateQueries({ queryKey: ['walk-arounds-all'] });
            toast.success("Report updated successfully");
            onClose();
        },
        onError: (err) => toast.error("Failed to update: " + err.message)
    });

    const handleMediaUpload = async (e, type) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;
        setUploading(true);
        try {
            const urls = [];
            for (const file of files) {
                const { file_url } = await base44.integrations.Core.UploadFile({ file });
                urls.push(file_url);
            }
            setForm(f => ({ ...f, [type]: [...f[type], ...urls] }));
            toast.success(`${urls.length} file(s) uploaded`);
        } catch {
            toast.error("Upload failed");
        } finally {
            setUploading(false);
        }
    };

    const removeMedia = (type, index) => {
        setForm(f => ({ ...f, [type]: f[type].filter((_, i) => i !== index) }));
    };

    const TyreButton = ({ position, label }) => (
        <div className="space-y-1">
            <Label className="text-xs text-slate-500">{label}</Label>
            <div className="flex gap-1">
                {tyreOptions.map(opt => (
                    <button
                        key={opt.value}
                        type="button"
                        onClick={() => setForm(f => ({ ...f, [position]: opt.value }))}
                        className={`flex-1 py-1 rounded text-xs font-medium border transition-all ${
                            form[position] === opt.value ? opt.color + " border-current" : "border-slate-200 text-slate-500"
                        }`}
                    >
                        {opt.label}
                    </button>
                ))}
            </div>
        </div>
    );

    if (!inspection) return null;

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Pencil className="w-5 h-5 text-blue-600" />
                        Edit Inspection — {inspection.vehicle_registration}
                    </DialogTitle>
                </DialogHeader>

                {/* Edit history banner */}
                {inspection.last_edited_at && (
                    <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
                        <Clock className="w-3.5 h-3.5" />
                        Last edited by <span className="font-medium text-slate-700">{inspection.last_edited_by}</span> on{" "}
                        {format(new Date(inspection.last_edited_at), "dd MMM yyyy 'at' HH:mm")}
                    </div>
                )}

                <div className="space-y-5 pt-2">
                    {/* Inspection Type */}
                    <div className="space-y-2">
                        <Label>Inspection Type</Label>
                        <Select value={form.inspection_type} onValueChange={v => setForm(f => ({ ...f, inspection_type: v }))}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="pre_service">Pre-Service</SelectItem>
                                <SelectItem value="post_service">Post-Service</SelectItem>
                                <SelectItem value="damage_check">Damage Check</SelectItem>
                                <SelectItem value="tyre_check">Tyre Check</SelectItem>
                                <SelectItem value="general">General</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Overall Condition */}
                    <div className="space-y-2">
                        <Label>Overall Condition</Label>
                        <div className="grid grid-cols-4 gap-2">
                            {["good", "fair", "poor", "critical"].map(c => (
                                <button
                                    key={c}
                                    type="button"
                                    onClick={() => setForm(f => ({ ...f, overall_condition: c }))}
                                    className={`py-2 rounded-lg border-2 text-sm font-medium capitalize transition-all ${
                                        form.overall_condition === c ? conditionColors[c] : "border-slate-200 text-slate-500"
                                    }`}
                                >
                                    {c}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tyre Conditions */}
                    <div className="space-y-2">
                        <Label className="font-semibold">Tyre Conditions</Label>
                        <div className="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-xl">
                            <TyreButton position="tyre_front_left" label="Front Left" />
                            <TyreButton position="tyre_front_right" label="Front Right" />
                            <TyreButton position="tyre_rear_left" label="Rear Left" />
                            <TyreButton position="tyre_rear_right" label="Rear Right" />
                        </div>
                    </div>

                    {/* Odometer */}
                    <div className="space-y-2">
                        <Label>Odometer Reading (miles)</Label>
                        <Input
                            type="number"
                            value={form.odometer}
                            onChange={e => setForm(f => ({ ...f, odometer: e.target.value }))}
                            placeholder="e.g. 45230"
                        />
                    </div>

                    {/* Damage Notes */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                            Damage / Issues Found
                        </Label>
                        <Textarea
                            value={form.damage_notes}
                            onChange={e => setForm(f => ({ ...f, damage_notes: e.target.value }))}
                            placeholder="Describe any damage, issues, or concerns..."
                            rows={3}
                            className="resize-none"
                        />
                    </div>

                    {/* Service Notes */}
                    <div className="space-y-2">
                        <Label>Service Work (performed or required)</Label>
                        <Textarea
                            value={form.service_notes}
                            onChange={e => setForm(f => ({ ...f, service_notes: e.target.value }))}
                            placeholder="Oil change, brake pads, filter replacement etc..."
                            rows={3}
                            className="resize-none"
                        />
                    </div>

                    {/* Photos */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2"><Camera className="w-4 h-4" /> Photos</Label>
                        <div className="flex flex-wrap gap-2">
                            <AnimatePresence>
                                {form.photos?.map((url, i) => (
                                    <motion.div key={url} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="relative group">
                                        <img src={url} alt="" className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200" />
                                        <button type="button" onClick={() => removeMedia("photos", i)}
                                            className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                            <input type="file" accept="image/*" multiple id="edit_photo_upload" className="hidden" onChange={e => handleMediaUpload(e, "photos")} disabled={uploading} />
                            <label htmlFor="edit_photo_upload" className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 border-2 border-dashed border-slate-300 transition-colors">
                                <Upload className="w-5 h-5 text-slate-500" />
                                <span className="text-xs text-slate-500">Add</span>
                            </label>
                        </div>
                    </div>

                    {/* Videos */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2"><Video className="w-4 h-4" /> Videos</Label>
                        <div className="flex flex-wrap gap-2">
                            <AnimatePresence>
                                {form.videos?.map((url, i) => (
                                    <motion.div key={url} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="relative group">
                                        <video src={url} className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200" />
                                        <button type="button" onClick={() => removeMedia("videos", i)}
                                            className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Trash2 className="w-3 h-3" />
                                        </button>
                                    </motion.div>
                                ))}
                            </AnimatePresence>
                            <input type="file" accept="video/*" multiple id="edit_video_upload" className="hidden" onChange={e => handleMediaUpload(e, "videos")} disabled={uploading} />
                            <label htmlFor="edit_video_upload" className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 border-2 border-dashed border-slate-300 transition-colors">
                                <Video className="w-5 h-5 text-slate-500" />
                                <span className="text-xs text-slate-500">Add</span>
                            </label>
                        </div>
                    </div>

                    {uploading && (
                        <div className="flex items-center gap-2 text-blue-600 text-sm">
                            <Loader2 className="w-4 h-4 animate-spin" />Uploading media...
                        </div>
                    )}

                    <div className="flex gap-3 pt-2">
                        <Button variant="outline" onClick={onClose} className="flex-1">Cancel</Button>
                        <Button
                            onClick={() => updateMutation.mutate(form)}
                            disabled={updateMutation.isPending || uploading}
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
                        >
                            {updateMutation.isPending ? (
                                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>
                            ) : (
                                <><Pencil className="w-4 h-4 mr-2" />Save Changes</>
                            )}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}