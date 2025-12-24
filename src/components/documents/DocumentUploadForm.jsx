import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Upload, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";

export default function DocumentUploadForm({ 
    open, 
    onOpenChange, 
    entityType, 
    entityId, 
    entityName, 
    onUploadComplete,
    documentTypes 
}) {
    const [formData, setFormData] = useState({
        document_type: documentTypes[0].value,
        document_name: "",
        expiry_date: "",
        notes: ""
    });
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    const handleFileChange = (e) => {
        const selectedFile = e.target.files?.[0];
        if (selectedFile) {
            setFile(selectedFile);
            if (!formData.document_name) {
                setFormData({ ...formData, document_name: selectedFile.name });
            }
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file) return;

        setUploading(true);
        try {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            
            const documentData = {
                ...formData,
                file_url,
                upload_date: new Date().toISOString().split('T')[0],
                ...(entityType === "vehicle" 
                    ? { vehicle_id: entityId, vehicle_registration: entityName }
                    : { driver_id: entityId, driver_name: entityName }
                )
            };

            onUploadComplete(documentData);
            
            setFormData({
                document_type: documentTypes[0].value,
                document_name: "",
                expiry_date: "",
                notes: ""
            });
            setFile(null);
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
                        Upload Document - {entityName}
                    </DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                    <div className="space-y-2">
                        <Label>Document Type *</Label>
                        <Select
                            value={formData.document_type}
                            onValueChange={(value) => setFormData({...formData, document_type: value})}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {documentTypes.map(type => (
                                    <SelectItem key={type.value} value={type.value}>
                                        {type.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Document Name *</Label>
                        <Input
                            value={formData.document_name}
                            onChange={(e) => setFormData({...formData, document_name: e.target.value})}
                            placeholder="e.g., MOT Certificate 2024"
                            required
                        />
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
                            Supported: PDF, JPG, PNG, DOC, DOCX (Max 10MB)
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label>Expiry Date</Label>
                        <Input
                            type="date"
                            value={formData.expiry_date}
                            onChange={(e) => setFormData({...formData, expiry_date: e.target.value})}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Notes</Label>
                        <Textarea
                            value={formData.notes}
                            onChange={(e) => setFormData({...formData, notes: e.target.value})}
                            placeholder="Any additional information..."
                            rows={2}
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
                                <>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Upload
                                </>
                            )}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}