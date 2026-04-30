import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useOfflineQueue } from "@/hooks/useOfflineQueue";
import { Wifi, WifiOff, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
    Camera, Video, Upload, CheckCircle, AlertTriangle, Car, Trash2, Loader2
} from "lucide-react";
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

export default function WalkAroundForm({ vehicles, mechanic, onComplete }) {
    const queryClient = useQueryClient();
    const [submitted, setSubmitted] = useState(false);
    const [submittedQueued, setSubmittedQueued] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [currentDriver, setCurrentDriver] = useState(null);
    const { isOnline, queue, syncing, submitInspection, syncQueue } = useOfflineQueue();
    const [form, setForm] = useState({
        vehicle_id: "",
        vehicle_registration: "",
        inspection_type: "general",
        overall_condition: "good",
        tyre_front_left: "good",
        tyre_front_right: "good",
        tyre_rear_left: "good",
        tyre_rear_right: "good",
        damage_notes: "",
        service_notes: "",
        odometer: "",
        photos: [],
        videos: [],
        issues_found: false,
        requires_action: false,
        status: "completed"
    });

    const submitMutation = useMutation({
        mutationFn: async (data) => {
            const hasIssues = data.tyre_front_left === "replace" || data.tyre_front_right === "replace" ||
                data.tyre_rear_left === "replace" || data.tyre_rear_right === "replace" ||
                data.overall_condition === "poor" || data.overall_condition === "critical" ||
                data.damage_notes?.trim();

            const payload = {
                ...data,
                mechanic_name: mechanic.full_name,
                mechanic_email: mechanic.email,
                driver_name: currentDriver?.full_name || null,
                driver_id: currentDriver?.id || null,
                odometer: data.odometer ? Number(data.odometer) : undefined,
                issues_found: !!hasIssues,
                requires_action: data.overall_condition === "poor" || data.overall_condition === "critical",
                status: hasIssues ? "action_required" : "completed"
            };

            return await submitInspection(payload);
        },
        onSuccess: (result) => {
            queryClient.invalidateQueries({ queryKey: ['walk-arounds'] });
            if (result.queued) {
                setSubmittedQueued(true);
                toast.success("Saved offline — will sync when connected");
            } else {
                setSubmitted(true);
                toast.success("Walk-around inspection submitted");
            }
        },
        onError: (err) => toast.error("Failed to submit: " + err.message)
    });

    const handleVehicleChange = async (vehicleId) => {
        const v = vehicles.find(v => v.id === vehicleId);
        // Full reset of all inspection fields when switching vehicle
        setForm({
            vehicle_id: vehicleId,
            vehicle_registration: v?.registration_number || "",
            inspection_type: "general",
            overall_condition: "good",
            tyre_front_left: "good",
            tyre_front_right: "good",
            tyre_rear_left: "good",
            tyre_rear_right: "good",
            damage_notes: "",
            service_notes: "",
            odometer: "",
            photos: [],
            videos: [],
            issues_found: false,
            requires_action: false,
            status: "completed"
        });
        setCurrentDriver(null);
        try {
            const assignments = await base44.entities.DriverAssignment.filter({ vehicle_id: vehicleId, is_current: true });
            if (assignments.length > 0) {
                const drivers = await base44.entities.Driver.filter({ id: assignments[0].driver_id });
                if (drivers.length > 0) {
                    setCurrentDriver(drivers[0]);
                }
            }
        } catch {
            // silent fail
        }
    };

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

    const resetForm = () => {
        setSubmitted(false);
        setSubmittedQueued(false);
        setCurrentDriver(null);
        setForm({ vehicle_id: "", vehicle_registration: "", inspection_type: "general", overall_condition: "good", tyre_front_left: "good", tyre_front_right: "good", tyre_rear_left: "good", tyre_rear_right: "good", damage_notes: "", service_notes: "", odometer: "", photos: [], videos: [], issues_found: false, requires_action: false, status: "completed" });
    };

    if (submitted) {
        return (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                <Card className="border-0 shadow-lg">
                    <CardContent className="pt-12 pb-8 text-center">
                        <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <CheckCircle className="w-10 h-10 text-emerald-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">Inspection Submitted</h2>
                        <p className="text-slate-500 mb-8">Walk-around inspection has been recorded successfully.</p>
                        <div className="flex gap-3 justify-center">
                            <Button onClick={resetForm}>New Inspection</Button>
                            {onComplete && <Button variant="outline" onClick={onComplete}>Done</Button>}
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        );
    }

    if (submittedQueued) {
        return (
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                <Card className="border-0 shadow-lg">
                    <CardContent className="pt-12 pb-8 text-center">
                        <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
                            <WifiOff className="w-10 h-10 text-amber-600" />
                        </div>
                        <h2 className="text-2xl font-bold text-slate-900 mb-2">Saved Offline</h2>
                        <p className="text-slate-500 mb-2">Your inspection has been saved to this device.</p>
                        <p className="text-sm text-amber-600 mb-8">It will automatically sync to the server once you're back online.</p>
                        <div className="flex gap-3 justify-center">
                            <Button onClick={resetForm}>New Inspection</Button>
                            {onComplete && <Button variant="outline" onClick={onComplete}>Done</Button>}
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        );
    }

    return (
        <Card className="border-0 shadow-lg">
            <CardHeader className="bg-gradient-to-r from-slate-800 to-slate-700 text-white rounded-t-xl">
                <div className="flex items-start justify-between">
                    <div>
                        <CardTitle className="flex items-center gap-2">
                            <Car className="w-5 h-5" />
                            Vehicle Walk-Around Inspection
                        </CardTitle>
                        <p className="text-slate-300 text-sm mt-1">Signed by: {mechanic.full_name}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                        {isOnline ? (
                            <span className="flex items-center gap-1 text-xs bg-emerald-500/20 text-emerald-300 px-2 py-1 rounded-full">
                                <Wifi className="w-3 h-3" /> Online
                            </span>
                        ) : (
                            <span className="flex items-center gap-1 text-xs bg-amber-500/20 text-amber-300 px-2 py-1 rounded-full">
                                <WifiOff className="w-3 h-3" /> Offline
                            </span>
                        )}
                        {queue.length > 0 && (
                            <button
                                onClick={syncQueue}
                                disabled={!isOnline || syncing}
                                className="flex items-center gap-1 text-xs bg-blue-500/20 text-blue-300 px-2 py-1 rounded-full hover:bg-blue-500/30 disabled:opacity-50 transition-colors"
                            >
                                <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin' : ''}`} />
                                {syncing ? 'Syncing...' : `${queue.length} pending`}
                            </button>
                        )}
                    </div>
                </div>
            </CardHeader>
            <CardContent className="p-5 space-y-5">
                {/* Vehicle & Type */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label>Vehicle *</Label>
                        <Select value={form.vehicle_id} onValueChange={handleVehicleChange}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select vehicle..." />
                            </SelectTrigger>
                            <SelectContent>
                                {vehicles.map(v => (
                                    <SelectItem key={v.id} value={v.id}>
                                        {v.registration_number} {v.make && `— ${v.make} ${v.model || ''}`}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {form.vehicle_id && (
                            <p className="text-xs text-slate-500">
                                Current driver: <span className="font-medium text-slate-700">{currentDriver ? currentDriver.full_name : "None assigned"}</span>
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label>Inspection Type *</Label>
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
                <div className="space-y-3">
                    <Label className="flex items-center gap-2 font-semibold">Tyre Conditions</Label>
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

                {/* Photo Upload */}
                <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                        <Camera className="w-4 h-4" /> Photos
                    </Label>
                    <div className="flex flex-wrap gap-2">
                        <AnimatePresence>
                            {form.photos.map((url, i) => (
                                <motion.div key={url} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="relative group">
                                    <img src={url} alt="" className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200" />
                                    <button type="button" onClick={() => removeMedia("photos", i)}
                                        className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                        <input type="file" accept="image/*" multiple capture="environment" id="photo_upload" className="hidden" onChange={e => handleMediaUpload(e, "photos")} disabled={uploading} />
                        <label htmlFor="photo_upload" className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 border-2 border-dashed border-slate-300 transition-colors">
                            <Upload className="w-5 h-5 text-slate-500" />
                            <span className="text-xs text-slate-500">Photo</span>
                        </label>
                    </div>
                </div>

                {/* Video Upload */}
                <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                        <Video className="w-4 h-4" /> Videos
                    </Label>
                    <div className="flex flex-wrap gap-2">
                        <AnimatePresence>
                            {form.videos.map((url, i) => (
                                <motion.div key={url} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="relative group">
                                    <video src={url} className="w-20 h-20 object-cover rounded-lg border-2 border-slate-200" />
                                    <button type="button" onClick={() => removeMedia("videos", i)}
                                        className="absolute -top-1 -right-1 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Trash2 className="w-3 h-3" />
                                    </button>
                                </motion.div>
                            ))}
                        </AnimatePresence>
                        <input type="file" accept="video/*" multiple capture="environment" id="video_upload" className="hidden" onChange={e => handleMediaUpload(e, "videos")} disabled={uploading} />
                        <label htmlFor="video_upload" className="w-20 h-20 flex flex-col items-center justify-center gap-1 bg-slate-100 rounded-lg cursor-pointer hover:bg-slate-200 border-2 border-dashed border-slate-300 transition-colors">
                            <Video className="w-5 h-5 text-slate-500" />
                            <span className="text-xs text-slate-500">Video</span>
                        </label>
                    </div>
                    {form.videos.length > 0 && (
                        <p className="text-xs text-slate-400">{form.videos.length} video(s) attached</p>
                    )}
                </div>

                {uploading && (
                    <div className="flex items-center gap-2 text-blue-600 text-sm">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Uploading media...
                    </div>
                )}

                <Button
                    onClick={() => submitMutation.mutate(form)}
                    disabled={!form.vehicle_id || submitMutation.isPending || uploading}
                    className="w-full bg-slate-900 hover:bg-slate-800"
                    size="lg"
                >
                    {submitMutation.isPending ? (
                        <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Submitting...</>
                    ) : (
                        <><CheckCircle className="w-5 h-5 mr-2" />Submit Inspection</>
                    )}
                </Button>
            </CardContent>
        </Card>
    );
}