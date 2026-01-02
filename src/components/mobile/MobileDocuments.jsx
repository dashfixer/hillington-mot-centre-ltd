import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileText, Upload, BadgeCheck, Calendar, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const DriverDocument = base44.entities.DriverDocument;

export default function MobileDocuments({ driver }) {
    const [uploading, setUploading] = useState(false);
    const [uploadForm, setUploadForm] = useState({
        document_type: "",
        document_name: "",
        expiry_date: "",
        file: null
    });
    const queryClient = useQueryClient();

    const { data: documents = [] } = useQuery({
        queryKey: ['driver-documents', driver?.id],
        queryFn: () => DriverDocument.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const uploadMutation = useMutation({
        mutationFn: async (data) => {
            const { file_url } = await base44.integrations.Core.UploadFile({ file: data.file });
            return await DriverDocument.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                document_type: data.document_type,
                document_name: data.document_name,
                file_url: file_url,
                expiry_date: data.expiry_date || null,
                upload_date: new Date().toISOString().split('T')[0]
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-documents'] });
            toast.success("Document uploaded");
            setUploadForm({ document_type: "", document_name: "", expiry_date: "", file: null });
        }
    });

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!uploadForm.document_type || !uploadForm.document_name || !uploadForm.file) {
            toast.error("Please fill all required fields");
            return;
        }
        uploadMutation.mutate(uploadForm);
    };

    const getExpiryStatus = (date) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        if (isPast(new Date(date))) return "expired";
        if (days <= 30) return "warning";
        return "ok";
    };

    const licenceStatus = getExpiryStatus(driver?.drivers_licence_expiry);
    const badgeStatus = getExpiryStatus(driver?.taxi_badge_expiry);

    const documentTypes = [
        { value: "driving_licence", label: "Driving Licence" },
        { value: "taxi_badge", label: "Taxi Badge" },
        { value: "pco_licence", label: "PCO Licence" },
        { value: "dbs_check", label: "DBS Check" },
        { value: "medical_certificate", label: "Medical Certificate" },
        { value: "proof_of_address", label: "Proof of Address" },
        { value: "other", label: "Other" }
    ];

    return (
        <div className="space-y-4">
            {/* Key Documents */}
            <Card className="border-0 shadow-sm">
                <CardContent className="p-4">
                    <h3 className="font-semibold text-slate-900 mb-3">Your Documents</h3>
                    
                    <div className={cn(
                        "p-4 rounded-xl mb-3",
                        licenceStatus === "expired" ? "bg-red-50 border-2 border-red-200" :
                        licenceStatus === "warning" ? "bg-amber-50 border-2 border-amber-200" : 
                        "bg-slate-50"
                    )}>
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <BadgeCheck className="w-5 h-5 text-slate-600" />
                                <span className="font-medium text-slate-900">Driving Licence</span>
                            </div>
                            {licenceStatus && (
                                <Badge className={cn(
                                    licenceStatus === "expired" ? "bg-red-100 text-red-700" :
                                    licenceStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                    "bg-emerald-100 text-emerald-700"
                                )}>
                                    {licenceStatus === "expired" ? "Expired" : 
                                     licenceStatus === "warning" ? "Expiring Soon" : "Valid"}
                                </Badge>
                            )}
                        </div>
                        {driver?.drivers_licence_number && (
                            <p className="text-sm text-slate-600">{driver.drivers_licence_number}</p>
                        )}
                        {driver?.drivers_licence_expiry && (
                            <p className={cn(
                                "text-sm font-semibold mt-1",
                                licenceStatus === "expired" ? "text-red-600" :
                                licenceStatus === "warning" ? "text-amber-600" : "text-slate-700"
                            )}>
                                Expires: {format(new Date(driver.drivers_licence_expiry), "dd MMM yyyy")}
                            </p>
                        )}
                    </div>

                    <div className={cn(
                        "p-4 rounded-xl",
                        badgeStatus === "expired" ? "bg-red-50 border-2 border-red-200" :
                        badgeStatus === "warning" ? "bg-amber-50 border-2 border-amber-200" : 
                        "bg-slate-50"
                    )}>
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <Calendar className="w-5 h-5 text-slate-600" />
                                <span className="font-medium text-slate-900">Taxi Badge</span>
                            </div>
                            {badgeStatus && (
                                <Badge className={cn(
                                    badgeStatus === "expired" ? "bg-red-100 text-red-700" :
                                    badgeStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                    "bg-emerald-100 text-emerald-700"
                                )}>
                                    {badgeStatus === "expired" ? "Expired" : 
                                     badgeStatus === "warning" ? "Expiring Soon" : "Valid"}
                                </Badge>
                            )}
                        </div>
                        {driver?.taxi_badge_number && (
                            <p className="text-sm text-slate-600">{driver.taxi_badge_number}</p>
                        )}
                        {driver?.taxi_badge_expiry && (
                            <p className={cn(
                                "text-sm font-semibold mt-1",
                                badgeStatus === "expired" ? "text-red-600" :
                                badgeStatus === "warning" ? "text-amber-600" : "text-slate-700"
                            )}>
                                Expires: {format(new Date(driver.taxi_badge_expiry), "dd MMM yyyy")}
                            </p>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Upload Document */}
            <Card className="border-0 shadow-sm">
                <CardContent className="p-4">
                    <h3 className="font-semibold text-slate-900 mb-3">Upload New Document</h3>
                    <form onSubmit={handleUpload} className="space-y-3">
                        <div className="space-y-2">
                            <Label className="text-sm">Document Type</Label>
                            <Select
                                value={uploadForm.document_type}
                                onValueChange={(value) => setUploadForm(prev => ({ ...prev, document_type: value }))}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select type" />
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
                            <Label className="text-sm">Document Name</Label>
                            <Input
                                value={uploadForm.document_name}
                                onChange={(e) => setUploadForm(prev => ({ ...prev, document_name: e.target.value }))}
                                placeholder="e.g., Updated Driving Licence"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-sm">Expiry Date (optional)</Label>
                            <Input
                                type="date"
                                value={uploadForm.expiry_date}
                                onChange={(e) => setUploadForm(prev => ({ ...prev, expiry_date: e.target.value }))}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label className="text-sm">File</Label>
                            <Input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => setUploadForm(prev => ({ ...prev, file: e.target.files[0] }))}
                            />
                        </div>

                        <Button 
                            type="submit" 
                            className="w-full"
                            disabled={uploadMutation.isPending}
                        >
                            {uploadMutation.isPending ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Uploading...
                                </>
                            ) : (
                                <>
                                    <Upload className="w-4 h-4 mr-2" />
                                    Upload Document
                                </>
                            )}
                        </Button>
                    </form>
                </CardContent>
            </Card>

            {/* Uploaded Documents */}
            {documents.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">Uploaded Documents</h3>
                        <div className="space-y-2">
                            {documents
                                .sort((a, b) => new Date(b.upload_date) - new Date(a.upload_date))
                                .map(doc => {
                                    const docStatus = getExpiryStatus(doc.expiry_date);
                                    return (
                                        <div key={doc.id} className="p-3 bg-slate-50 rounded-lg">
                                            <div className="flex items-start justify-between">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <FileText className="w-4 h-4 text-slate-600" />
                                                        <span className="text-sm font-medium text-slate-900">
                                                            {doc.document_name}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-500 capitalize">
                                                        {doc.document_type.replace('_', ' ')}
                                                    </p>
                                                    {doc.expiry_date && (
                                                        <p className={cn(
                                                            "text-xs mt-1 font-medium",
                                                            docStatus === "expired" ? "text-red-600" :
                                                            docStatus === "warning" ? "text-amber-600" : "text-slate-600"
                                                        )}>
                                                            Expires: {format(new Date(doc.expiry_date), "dd MMM yyyy")}
                                                        </p>
                                                    )}
                                                </div>
                                                <a 
                                                    href={doc.file_url} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="text-blue-600 text-xs hover:underline"
                                                >
                                                    View
                                                </a>
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}