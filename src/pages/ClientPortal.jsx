import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
    Car, AlertTriangle, Upload, Save, CheckCircle, 
    Camera, Trash2, User, Wrench, Clock
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";

const DamageReport = base44.entities.DamageReport;

export default function ClientPortal() {
    const [activeTab, setActiveTab] = useState("damage");
    const [submitted, setSubmitted] = useState(false);
    const [uploading, setUploading] = useState(false);
    
    const [damageForm, setDamageForm] = useState({
        vehicle_registration: "",
        driver_name: "",
        report_type: "damage",
        incident_date: new Date().toISOString().split('T')[0],
        description: "",
        location_on_vehicle: "",
        photos: [],
        notes: ""
    });

    const queryClient = useQueryClient();

    const { data: inspections = [] } = useQuery({
        queryKey: ['walk-arounds-portal'],
        queryFn: () => base44.entities.VehicleWalkAround.list('-created_date', 20)
    });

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
        
        setDamageForm(prev => ({ 
            ...prev, 
            photos: [...prev.photos, ...uploadedUrls] 
        }));
        setUploading(false);
    };

    const removePhoto = (index) => {
        setDamageForm(prev => ({
            ...prev,
            photos: prev.photos.filter((_, i) => i !== index)
        }));
    };

    const handleSubmitDamage = (e) => {
        e.preventDefault();
        submitMutation.mutate({
            ...damageForm,
            repair_status: "pending"
        });
    };

    const resetForm = () => {
        setDamageForm({
            vehicle_registration: "",
            driver_name: "",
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
            <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800 flex items-center justify-center p-4">
                <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.3 }}
                >
                    <Card className="max-w-md w-full border-0 shadow-2xl">
                        <CardContent className="pt-12 pb-8 text-center">
                            <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <CheckCircle className="w-10 h-10 text-emerald-600" />
                            </div>
                            <h2 className="text-2xl font-bold text-slate-900 mb-2">Report Submitted</h2>
                            <p className="text-slate-500 mb-8">
                                Your damage report has been received. We will review it shortly.
                            </p>
                            <Button onClick={resetForm} className="w-full">
                                Submit Another Report
                            </Button>
                        </CardContent>
                    </Card>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 to-slate-800">
            {/* Header */}
            <div className="bg-white/10 backdrop-blur-sm border-b border-white/10">
                <div className="max-w-4xl mx-auto px-4 py-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-amber-500 rounded-xl">
                            <Car className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-white">Driver Portal</h1>
                            <p className="text-white/60 text-sm">Report damage or accidents</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-4xl mx-auto px-4 py-8">
                <Tabs defaultValue="damage">
                    <TabsList className="w-full mb-6 bg-white/10">
                        <TabsTrigger value="damage" className="flex-1 text-white data-[state=active]:text-slate-900">
                            <AlertTriangle className="w-4 h-4 mr-2" /> Report Damage
                        </TabsTrigger>
                        <TabsTrigger value="mechanic" className="flex-1 text-white data-[state=active]:text-slate-900">
                            <Wrench className="w-4 h-4 mr-2" /> Mechanic Reports
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="mechanic">
                        <Card className="border-0 shadow-2xl overflow-hidden">
                            <CardHeader className="bg-gradient-to-r from-slate-700 to-slate-800 text-white">
                                <CardTitle className="flex items-center gap-2 text-xl">
                                    <Wrench className="w-6 h-6" />
                                    Mechanic Inspection Reports
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {inspections.length === 0 ? (
                                    <div className="text-center py-16 text-slate-400">
                                        <Wrench className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                        <p>No inspection reports yet</p>
                                    </div>
                                ) : (
                                    <div className="divide-y divide-slate-100">
                                        {inspections.map(insp => {
                                            const isAction = insp.status === "action_required";
                                            const conditionColors = { good: "text-green-600", fair: "text-yellow-600", poor: "text-orange-600", critical: "text-red-600" };
                                            return (
                                                <div key={insp.id} className="p-4 hover:bg-slate-50 transition-colors">
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="flex items-start gap-3">
                                                            <div className={`p-2 rounded-lg mt-0.5 ${isAction ? "bg-red-100" : "bg-green-100"}`}>
                                                                {isAction ? <AlertTriangle className="w-4 h-4 text-red-600" /> : <CheckCircle className="w-4 h-4 text-green-600" />}
                                                            </div>
                                                            <div>
                                                                <p className="font-semibold text-slate-900">{insp.vehicle_registration || "Unknown vehicle"}</p>
                                                                <p className="text-sm text-slate-500">{insp.mechanic_name} · <span className="capitalize">{insp.inspection_type?.replace("_", " ")}</span></p>
                                                                {insp.driver_name && <p className="text-xs text-slate-400">Driver: {insp.driver_name}</p>}
                                                                {insp.damage_notes && <p className="text-sm text-amber-700 bg-amber-50 rounded px-2 py-1 mt-1">{insp.damage_notes}</p>}
                                                                {insp.service_notes && <p className="text-sm text-slate-600 mt-1">{insp.service_notes}</p>}
                                                            </div>
                                                        </div>
                                                        <div className="text-right flex-shrink-0">
                                                            <Badge className={isAction ? "bg-red-100 text-red-700 border-0" : "bg-green-100 text-green-700 border-0"}>
                                                                {isAction ? "Action Required" : "Completed"}
                                                            </Badge>
                                                            <p className={`text-xs font-medium capitalize mt-1 ${conditionColors[insp.overall_condition]}`}>{insp.overall_condition}</p>
                                                            <p className="text-xs text-slate-400 mt-1 flex items-center gap-1 justify-end">
                                                                <Clock className="w-3 h-3" />
                                                                {insp.created_date ? format(new Date(insp.created_date), "dd MMM yyyy") : ""}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    {insp.photos?.length > 0 && (
                                                        <div className="flex gap-2 mt-3 ml-11">
                                                            {insp.photos.map((url, i) => (
                                                                <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                                                    <img src={url} alt="" className="w-14 h-14 object-cover rounded-lg border hover:opacity-80 transition-opacity" />
                                                                </a>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="damage">
                <Card className="border-0 shadow-2xl overflow-hidden">
                    <CardHeader className="bg-gradient-to-r from-amber-500 to-orange-500 text-white">
                        <CardTitle className="flex items-center gap-2 text-xl">
                            <AlertTriangle className="w-6 h-6" />
                            Report Damage or Accident
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="p-6">
                        <form onSubmit={handleSubmitDamage} className="space-y-6">
                            {/* Vehicle & Driver */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label htmlFor="vehicle_registration" className="flex items-center gap-2">
                                        <Car className="w-4 h-4" />
                                        Vehicle Registration *
                                    </Label>
                                    <Input
                                        id="vehicle_registration"
                                        value={damageForm.vehicle_registration}
                                        onChange={(e) => setDamageForm({...damageForm, vehicle_registration: e.target.value.toUpperCase()})}
                                        placeholder="AB12 CDE"
                                        className="uppercase font-semibold text-lg h-12"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="driver_name" className="flex items-center gap-2">
                                        <User className="w-4 h-4" />
                                        Your Name *
                                    </Label>
                                    <Input
                                        id="driver_name"
                                        value={damageForm.driver_name}
                                        onChange={(e) => setDamageForm({...damageForm, driver_name: e.target.value})}
                                        placeholder="Enter your full name"
                                        className="h-12"
                                        required
                                    />
                                </div>
                            </div>

                            {/* Type & Date */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="space-y-2">
                                    <Label htmlFor="report_type">Type of Report *</Label>
                                    <Select
                                        value={damageForm.report_type}
                                        onValueChange={(value) => setDamageForm({...damageForm, report_type: value})}
                                    >
                                        <SelectTrigger className="h-12">
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="damage">Damage</SelectItem>
                                            <SelectItem value="accident">Accident</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="incident_date">Date of Incident *</Label>
                                    <Input
                                        id="incident_date"
                                        type="date"
                                        value={damageForm.incident_date}
                                        onChange={(e) => setDamageForm({...damageForm, incident_date: e.target.value})}
                                        className="h-12"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="location_on_vehicle">Location on Vehicle</Label>
                                    <Input
                                        id="location_on_vehicle"
                                        value={damageForm.location_on_vehicle}
                                        onChange={(e) => setDamageForm({...damageForm, location_on_vehicle: e.target.value})}
                                        placeholder="e.g., Front bumper"
                                        className="h-12"
                                    />
                                </div>
                            </div>

                            {/* Description */}
                            <div className="space-y-2">
                                <Label htmlFor="description">
                                    Description of Damage/Incident *
                                </Label>
                                <Textarea
                                    id="description"
                                    value={damageForm.description}
                                    onChange={(e) => setDamageForm({...damageForm, description: e.target.value})}
                                    placeholder="Please describe in detail what happened and the extent of the damage..."
                                    rows={5}
                                    className="resize-none"
                                    required
                                />
                            </div>

                            {/* Photos */}
                            <div className="space-y-3">
                                <Label className="flex items-center gap-2">
                                    <Camera className="w-4 h-4" />
                                    Photos of Damage
                                </Label>
                                <div className="flex flex-wrap gap-3">
                                    <AnimatePresence>
                                        {damageForm.photos.map((photo, index) => (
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
                                                    className="w-28 h-28 object-cover rounded-xl border-2 border-slate-200"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removePhoto(index)}
                                                    className="absolute -top-2 -right-2 p-1.5 bg-red-500 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </motion.div>
                                        ))}
                                    </AnimatePresence>
                                    <Input
                                        type="file"
                                        accept="image/*"
                                        multiple
                                        onChange={handlePhotoUpload}
                                        className="hidden"
                                        id="photo_upload_client"
                                    />
                                    <label 
                                        htmlFor="photo_upload_client" 
                                        className="w-28 h-28 flex flex-col items-center justify-center gap-2 bg-slate-100 rounded-xl cursor-pointer hover:bg-slate-200 transition-colors border-2 border-dashed border-slate-300"
                                    >
                                        <Upload className="w-6 h-6 text-slate-500" />
                                        <span className="text-xs text-slate-500 text-center px-2">
                                            {uploading ? "Uploading..." : "Add Photo"}
                                        </span>
                                    </label>
                                </div>
                                <p className="text-sm text-slate-500">
                                    Upload clear photos of the damage from multiple angles
                                </p>
                            </div>

                            {/* Additional Notes */}
                            <div className="space-y-2">
                                <Label htmlFor="notes">Additional Notes</Label>
                                <Textarea
                                    id="notes"
                                    value={damageForm.notes}
                                    onChange={(e) => setDamageForm({...damageForm, notes: e.target.value})}
                                    placeholder="Any other information..."
                                    rows={3}
                                    className="resize-none"
                                />
                            </div>

                            {/* Submit */}
                            <Button 
                                type="submit" 
                                className="w-full h-14 text-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600"
                                disabled={submitMutation.isPending}
                            >
                                <Save className="w-5 h-5 mr-2" />
                                {submitMutation.isPending ? "Submitting..." : "Submit Report"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}