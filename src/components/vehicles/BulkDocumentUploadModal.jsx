import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function BulkDocumentUploadModal({ 
    open, 
    onOpenChange, 
    selectedVehicles,
    onComplete
}) {
    const [documentType, setDocumentType] = useState("mot_certificate");
    const [expiryDate, setExpiryDate] = useState("");
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    const handleFileChange = (e) => {
        setFile(e.target.files?.[0]);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file) return;

        setUploading(true);
        try {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            
            const documents = selectedVehicles.map(vehicle => ({
                vehicle_id: vehicle.id,
                vehicle_registration: vehicle.registration_number,
                document_type: documentType,
                document_name: `${file.name} - ${vehicle.registration_number}`,
                file_url,
                expiry_date: expiryDate || null,
                upload_date: new Date().toISOString().split('T')[0]
            }));

            onComplete(documents);
        } catch (error) {
            console.error("Upload failed:", error);
        } finally {
            setUploading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Upload className="w-5 h-5 text-blue-600" />
                        Upload Document for {selectedVehicles.length} Vehicles
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label>Document Type</Label>
                        <Select value={documentType} onValueChange={setDocumentType}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="mot_certificate">MOT Certificate</SelectItem>
                                <SelectItem value="insurance_policy">Insurance Policy</SelectItem>
                                <SelectItem value="v5c_logbook">V5C Logbook</SelectItem>
                                <SelectItem value="service_history">Service History</SelectItem>
                                <SelectItem value="warranty">Warranty</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Upload File *</Label>
                        <Input
                            type="file"
                            onChange={handleFileChange}
                            accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                            required
                        />
                        <p className="text-xs text-slate-500">
                            Same document will be uploaded for all selected vehicles
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label>Expiry Date (Optional)</Label>
                        <Input
                            type="date"
                            value={expiryDate}
                            onChange={(e) => setExpiryDate(e.target.value)}
                        />
                    </div>

                    <div className="flex gap-3 pt-4">
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => onOpenChange(false)}
                            className="flex-1"
                            disabled={uploading}
                        >
                            Cancel
                        </Button>
                        <Button 
                            type="submit" 
                            className="flex-1 bg-blue-600 hover:bg-blue-700"
                            disabled={uploading || !file}
                        >
                            {uploading ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Uploading...
                                </>
                            ) : (
                                "Upload for All"
                            )}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}