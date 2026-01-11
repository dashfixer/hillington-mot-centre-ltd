import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
    ClipboardCheck, Camera, Video, Loader2, 
    AlertTriangle, CheckCircle2, Upload, X
} from "lucide-react";
import { toast } from "sonner";

export default function TripInspectionForm({ driver, vehicle, type, onComplete }) {
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [inspection, setInspection] = useState({
        inspection_type: type,
        mileage: "",
        exterior_condition: "good",
        interior_condition: "good",
        tire_condition: "good",
        lights_working: true,
        brakes_working: true,
        fluid_levels_ok: true,
        cleanliness: "good",
        issues_found: [],
        photos: [],
        videos: [],
        location: "",
        notes: ""
    });
    const [newIssue, setNewIssue] = useState("");

    const handleFileUpload = async (e, type) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        setUploading(true);
        try {
            const uploadedUrls = [];
            for (const file of files) {
                const { file_url } = await base44.integrations.Core.UploadFile({ file });
                uploadedUrls.push(file_url);
            }
            
            setInspection(prev => ({
                ...prev,
                [type]: [...prev[type], ...uploadedUrls]
            }));
            toast.success(`${files.length} ${type === 'photos' ? 'photo(s)' : 'video(s)'} uploaded`);
        } catch (error) {
            toast.error("Upload failed");
        } finally {
            setUploading(false);
        }
    };

    const removeMedia = (type, index) => {
        setInspection(prev => ({
            ...prev,
            [type]: prev[type].filter((_, i) => i !== index)
        }));
    };

    const addIssue = () => {
        if (newIssue.trim()) {
            setInspection(prev => ({
                ...prev,
                issues_found: [...prev.issues_found, newIssue.trim()]
            }));
            setNewIssue("");
        }
    };

    const removeIssue = (index) => {
        setInspection(prev => ({
            ...prev,
            issues_found: prev.issues_found.filter((_, i) => i !== index)
        }));
    };

    const getCurrentLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const coords = `${position.coords.latitude},${position.coords.longitude}`;
                    setInspection(prev => ({ ...prev, location: coords }));
                    toast.success("Location captured");
                },
                () => {
                    toast.error("Could not get location");
                }
            );
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!inspection.mileage) {
            toast.error("Please enter current mileage");
            return;
        }

        setLoading(true);
        try {
            await base44.entities.TripInspection.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                vehicle_id: vehicle.id,
                vehicle_registration: vehicle.registration_number,
                inspection_date: new Date().toISOString(),
                ...inspection,
                mileage: parseFloat(inspection.mileage)
            });

            // If issues found, create notifications
            if (inspection.issues_found.length > 0) {
                await base44.integrations.Core.SendEmail({
                    to: "admin@fleet.com",
                    subject: `Vehicle Inspection Issues - ${vehicle.registration_number}`,
                    body: `${type === 'pre_trip' ? 'Pre-trip' : 'Post-trip'} inspection by ${driver.full_name} found issues:\n\n${inspection.issues_found.map(i => `• ${i}`).join('\n')}\n\nVehicle: ${vehicle.registration_number}\nMileage: ${inspection.mileage}\n\nPlease review and take necessary action.`
                });
            }

            toast.success("Inspection logged successfully");
            onComplete?.();
        } catch (error) {
            toast.error("Failed to log inspection");
        } finally {
            setLoading(false);
        }
    };

    const hasIssues = inspection.exterior_condition !== 'good' || 
                      inspection.interior_condition !== 'good' || 
                      inspection.tire_condition !== 'good' ||
                      !inspection.lights_working ||
                      !inspection.brakes_working ||
                      !inspection.fluid_levels_ok ||
                      inspection.issues_found.length > 0;

    return (
        <Card className="border-2">
            <CardHeader className="bg-gradient-to-r from-blue-50 to-blue-100">
                <CardTitle className="flex items-center gap-2">
                    <ClipboardCheck className="w-5 h-5 text-blue-600" />
                    {type === 'pre_trip' ? 'Pre-Trip' : 'Post-Trip'} Inspection
                </CardTitle>
                <p className="text-sm text-slate-600">
                    {vehicle.registration_number} • {vehicle.make} {vehicle.model}
                </p>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Mileage & Location */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <Label>Current Mileage *</Label>
                            <Input
                                type="number"
                                value={inspection.mileage}
                                onChange={(e) => setInspection(prev => ({...prev, mileage: e.target.value}))}
                                placeholder="Enter mileage"
                                required
                            />
                        </div>
                        <div>
                            <Label>Location</Label>
                            <div className="flex gap-2">
                                <Input
                                    value={inspection.location}
                                    onChange={(e) => setInspection(prev => ({...prev, location: e.target.value}))}
                                    placeholder="Enter location"
                                />
                                <Button type="button" size="icon" variant="outline" onClick={getCurrentLocation}>
                                    📍
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Condition Checks */}
                    <div className="space-y-4">
                        <h3 className="font-semibold text-slate-900">Vehicle Condition</h3>
                        
                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <Label>Exterior</Label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={inspection.exterior_condition}
                                    onChange={(e) => setInspection(prev => ({...prev, exterior_condition: e.target.value}))}
                                >
                                    <option value="good">Good</option>
                                    <option value="minor_issues">Minor Issues</option>
                                    <option value="major_issues">Major Issues</option>
                                </select>
                            </div>
                            <div>
                                <Label>Interior</Label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={inspection.interior_condition}
                                    onChange={(e) => setInspection(prev => ({...prev, interior_condition: e.target.value}))}
                                >
                                    <option value="good">Good</option>
                                    <option value="minor_issues">Minor Issues</option>
                                    <option value="major_issues">Major Issues</option>
                                </select>
                            </div>
                            <div>
                                <Label>Tires</Label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={inspection.tire_condition}
                                    onChange={(e) => setInspection(prev => ({...prev, tire_condition: e.target.value}))}
                                >
                                    <option value="good">Good</option>
                                    <option value="minor_issues">Minor Issues</option>
                                    <option value="major_issues">Major Issues</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={inspection.lights_working}
                                    onChange={(e) => setInspection(prev => ({...prev, lights_working: e.target.checked}))}
                                    className="w-4 h-4"
                                />
                                <span className="text-sm">All lights working</span>
                            </label>
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={inspection.brakes_working}
                                    onChange={(e) => setInspection(prev => ({...prev, brakes_working: e.target.checked}))}
                                    className="w-4 h-4"
                                />
                                <span className="text-sm">Brakes working</span>
                            </label>
                            <label className="flex items-center gap-2">
                                <input
                                    type="checkbox"
                                    checked={inspection.fluid_levels_ok}
                                    onChange={(e) => setInspection(prev => ({...prev, fluid_levels_ok: e.target.checked}))}
                                    className="w-4 h-4"
                                />
                                <span className="text-sm">Fluid levels OK</span>
                            </label>
                            <div>
                                <Label>Cleanliness</Label>
                                <select
                                    className="w-full border rounded-md p-2 text-sm"
                                    value={inspection.cleanliness}
                                    onChange={(e) => setInspection(prev => ({...prev, cleanliness: e.target.value}))}
                                >
                                    <option value="excellent">Excellent</option>
                                    <option value="good">Good</option>
                                    <option value="needs_cleaning">Needs Cleaning</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Issues */}
                    <div className="space-y-3">
                        <Label>Issues Found</Label>
                        <div className="flex gap-2">
                            <Input
                                value={newIssue}
                                onChange={(e) => setNewIssue(e.target.value)}
                                placeholder="Describe any issue..."
                                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addIssue())}
                            />
                            <Button type="button" onClick={addIssue} variant="outline">
                                Add
                            </Button>
                        </div>
                        {inspection.issues_found.length > 0 && (
                            <div className="space-y-2">
                                {inspection.issues_found.map((issue, idx) => (
                                    <div key={idx} className="flex items-center justify-between bg-red-50 p-2 rounded">
                                        <span className="text-sm text-red-700">{issue}</span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={() => removeIssue(idx)}
                                        >
                                            <X className="w-4 h-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Media Upload */}
                    <div className="space-y-3">
                        <Label>Photos & Videos</Label>
                        <div className="flex gap-2">
                            <label className="flex-1">
                                <Button type="button" variant="outline" className="w-full" disabled={uploading}>
                                    <Camera className="w-4 h-4 mr-2" />
                                    Add Photos
                                </Button>
                                <input
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => handleFileUpload(e, 'photos')}
                                />
                            </label>
                            <label className="flex-1">
                                <Button type="button" variant="outline" className="w-full" disabled={uploading}>
                                    <Video className="w-4 h-4 mr-2" />
                                    Add Videos
                                </Button>
                                <input
                                    type="file"
                                    accept="video/*"
                                    multiple
                                    className="hidden"
                                    onChange={(e) => handleFileUpload(e, 'videos')}
                                />
                            </label>
                        </div>
                        {uploading && (
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Uploading...
                            </div>
                        )}
                        <div className="flex gap-2 flex-wrap">
                            {inspection.photos.map((url, idx) => (
                                <div key={idx} className="relative group">
                                    <img src={url} alt="Inspection" className="w-20 h-20 object-cover rounded" />
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        className="absolute top-0 right-0 opacity-0 group-hover:opacity-100"
                                        onClick={() => removeMedia('photos', idx)}
                                    >
                                        <X className="w-3 h-3" />
                                    </Button>
                                </div>
                            ))}
                            {inspection.videos.map((url, idx) => (
                                <div key={idx} className="relative group">
                                    <video src={url} className="w-20 h-20 object-cover rounded" />
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        className="absolute top-0 right-0 opacity-0 group-hover:opacity-100"
                                        onClick={() => removeMedia('videos', idx)}
                                    >
                                        <X className="w-3 h-3" />
                                    </Button>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Notes */}
                    <div>
                        <Label>Additional Notes</Label>
                        <Textarea
                            value={inspection.notes}
                            onChange={(e) => setInspection(prev => ({...prev, notes: e.target.value}))}
                            placeholder="Any other observations..."
                            rows={3}
                        />
                    </div>

                    {/* Status Alert */}
                    {hasIssues && (
                        <Alert className="bg-amber-50 border-amber-200">
                            <AlertTriangle className="h-4 w-4 text-amber-600" />
                            <AlertDescription className="text-amber-800">
                                Issues detected. Admin will be notified upon submission.
                            </AlertDescription>
                        </Alert>
                    )}

                    {/* Submit */}
                    <Button 
                        type="submit" 
                        className="w-full" 
                        size="lg"
                        disabled={loading}
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                Submitting...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="w-5 h-5 mr-2" />
                                Submit Inspection
                            </>
                        )}
                    </Button>
                </form>
            </CardContent>
        </Card>
    );
}