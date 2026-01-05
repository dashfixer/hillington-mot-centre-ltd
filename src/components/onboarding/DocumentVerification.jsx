import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
    Upload, Loader2, CheckCircle2, AlertTriangle, FileCheck, 
    Eye, XCircle, RefreshCw
} from "lucide-react";
import { toast } from "sonner";

export default function DocumentVerification({ driverId, driverName, onVerificationComplete }) {
    const [licenceFile, setLicenceFile] = useState(null);
    const [badgeFile, setBadgeFile] = useState(null);
    const [verifying, setVerifying] = useState(false);
    const [licenceResult, setLicenceResult] = useState(null);
    const [badgeResult, setBadgeResult] = useState(null);

    const handleFileUpload = async (file, type) => {
        try {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            
            if (type === 'licence') {
                setLicenceFile({ file, url: file_url });
            } else {
                setBadgeFile({ file, url: file_url });
            }
            
            toast.success(`${type === 'licence' ? 'Licence' : 'Badge'} uploaded`);
        } catch (error) {
            toast.error("Upload failed");
        }
    };

    const verifyDocuments = async () => {
        if (!licenceFile && !badgeFile) {
            toast.error("Please upload at least one document");
            return;
        }

        setVerifying(true);
        try {
            // Verify Driving Licence
            if (licenceFile) {
                const licenceData = await base44.integrations.Core.InvokeLLM({
                    prompt: `Analyze this UK driving licence image and extract the following information in JSON format:
                    - licence_number: The licence number
                    - full_name: Driver's full name
                    - date_of_birth: Date of birth (YYYY-MM-DD)
                    - expiry_date: Expiry date (YYYY-MM-DD)
                    - address: Address on licence
                    - categories: Driving categories/entitlements
                    - issuing_authority: DVLA or other
                    
                    Also identify any issues:
                    - is_expired: boolean (check expiry date)
                    - is_blurry: boolean (image quality)
                    - missing_information: array of missing fields
                    - has_category_B: boolean (required for taxi driving)
                    - confidence_score: number 0-1 (how confident you are in the extraction)
                    
                    If the image is not a valid UK driving licence, set "is_valid_document" to false.`,
                    file_urls: [licenceFile.url],
                    response_json_schema: {
                        type: "object",
                        properties: {
                            is_valid_document: { type: "boolean" },
                            licence_number: { type: "string" },
                            full_name: { type: "string" },
                            date_of_birth: { type: "string" },
                            expiry_date: { type: "string" },
                            address: { type: "string" },
                            categories: { type: "array", items: { type: "string" } },
                            issuing_authority: { type: "string" },
                            is_expired: { type: "boolean" },
                            is_blurry: { type: "boolean" },
                            missing_information: { type: "array", items: { type: "string" } },
                            has_category_B: { type: "boolean" },
                            confidence_score: { type: "number" }
                        }
                    }
                });

                setLicenceResult(licenceData);

                // Create driver document record
                await base44.entities.DriverDocument.create({
                    driver_id: driverId,
                    driver_name: driverName,
                    document_type: "driving_licence",
                    document_name: `Driving Licence - ${licenceData.licence_number || 'Verified'}`,
                    file_url: licenceFile.url,
                    expiry_date: licenceData.expiry_date || null,
                    upload_date: new Date().toISOString().split('T')[0],
                    notes: `AI Verified - Confidence: ${Math.round(licenceData.confidence_score * 100)}%`
                });
            }

            // Verify Taxi Badge
            if (badgeFile) {
                const badgeData = await base44.integrations.Core.InvokeLLM({
                    prompt: `Analyze this taxi badge/PCO licence image and extract the following information in JSON format:
                    - badge_number: The badge or licence number
                    - holder_name: Name on the badge
                    - expiry_date: Expiry date (YYYY-MM-DD)
                    - issuing_authority: Council or TfL
                    - badge_type: Private Hire or Hackney
                    - vehicle_type: Type of vehicle authorized
                    
                    Also identify any issues:
                    - is_expired: boolean (check expiry date)
                    - is_blurry: boolean (image quality)
                    - missing_information: array of missing fields
                    - confidence_score: number 0-1
                    
                    If the image is not a valid taxi badge, set "is_valid_document" to false.`,
                    file_urls: [badgeFile.url],
                    response_json_schema: {
                        type: "object",
                        properties: {
                            is_valid_document: { type: "boolean" },
                            badge_number: { type: "string" },
                            holder_name: { type: "string" },
                            expiry_date: { type: "string" },
                            issuing_authority: { type: "string" },
                            badge_type: { type: "string" },
                            vehicle_type: { type: "string" },
                            is_expired: { type: "boolean" },
                            is_blurry: { type: "boolean" },
                            missing_information: { type: "array", items: { type: "string" } },
                            confidence_score: { type: "number" }
                        }
                    }
                });

                setBadgeResult(badgeData);

                // Create driver document record
                await base44.entities.DriverDocument.create({
                    driver_id: driverId,
                    driver_name: driverName,
                    document_type: "taxi_badge",
                    document_name: `Taxi Badge - ${badgeData.badge_number || 'Verified'}`,
                    file_url: badgeFile.url,
                    expiry_date: badgeData.expiry_date || null,
                    upload_date: new Date().toISOString().split('T')[0],
                    notes: `AI Verified - Confidence: ${Math.round(badgeData.confidence_score * 100)}%`
                });
            }

            // Check for issues
            const hasIssues = 
                (licenceResult?.is_expired || licenceResult?.is_blurry || !licenceResult?.has_category_B || licenceResult?.confidence_score < 0.7) ||
                (badgeResult?.is_expired || badgeResult?.is_blurry || badgeResult?.confidence_score < 0.7);

            if (onVerificationComplete) {
                onVerificationComplete({
                    verified: true,
                    hasIssues,
                    licenceData: licenceResult,
                    badgeData: badgeResult
                });
            }

            toast.success("Documents verified successfully");
        } catch (error) {
            console.error("Verification error:", error);
            toast.error("Verification failed");
        } finally {
            setVerifying(false);
        }
    };

    const getStatusBadge = (result) => {
        if (!result) return null;
        
        const issues = [];
        if (result.is_expired) issues.push("Expired");
        if (result.is_blurry) issues.push("Poor Quality");
        if (result.missing_information?.length > 0) issues.push("Missing Data");
        if (result.confidence_score < 0.7) issues.push("Low Confidence");
        if (result.has_category_B === false) issues.push("Missing Category B");

        if (!result.is_valid_document) {
            return <Badge className="bg-red-100 text-red-700">Invalid Document</Badge>;
        }
        if (issues.length > 0) {
            return <Badge className="bg-amber-100 text-amber-700">Requires Review</Badge>;
        }
        return <Badge className="bg-green-100 text-green-700">Verified</Badge>;
    };

    return (
        <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Driving Licence Upload */}
                <Card>
                    <CardContent className="pt-6">
                        <h3 className="font-semibold mb-4 flex items-center gap-2">
                            <FileCheck className="w-5 h-5 text-blue-600" />
                            Driving Licence
                        </h3>
                        <div className="space-y-3">
                            <input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => handleFileUpload(e.target.files[0], 'licence')}
                                className="hidden"
                                id="licence-upload"
                            />
                            <label
                                htmlFor="licence-upload"
                                className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-50 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors"
                            >
                                <Upload className="w-5 h-5 text-blue-600" />
                                <span className="text-sm font-medium text-blue-900">
                                    {licenceFile ? "Change File" : "Upload Licence"}
                                </span>
                            </label>
                            {licenceFile && (
                                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                    <span className="text-sm truncate">{licenceFile.file.name}</span>
                                    {licenceResult && getStatusBadge(licenceResult)}
                                </div>
                            )}
                            {licenceResult && (
                                <div className="space-y-2 text-sm">
                                    {licenceResult.is_valid_document ? (
                                        <>
                                            <p><strong>Name:</strong> {licenceResult.full_name}</p>
                                            <p><strong>Licence:</strong> {licenceResult.licence_number}</p>
                                            <p><strong>Expiry:</strong> {licenceResult.expiry_date}</p>
                                            <p><strong>Confidence:</strong> {Math.round(licenceResult.confidence_score * 100)}%</p>
                                        </>
                                    ) : (
                                        <Alert className="bg-red-50 border-red-200">
                                            <XCircle className="h-4 w-4 text-red-600" />
                                            <AlertDescription className="text-red-800">
                                                Not a valid driving licence
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Taxi Badge Upload */}
                <Card>
                    <CardContent className="pt-6">
                        <h3 className="font-semibold mb-4 flex items-center gap-2">
                            <FileCheck className="w-5 h-5 text-blue-600" />
                            Taxi Badge
                        </h3>
                        <div className="space-y-3">
                            <input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => handleFileUpload(e.target.files[0], 'badge')}
                                className="hidden"
                                id="badge-upload"
                            />
                            <label
                                htmlFor="badge-upload"
                                className="flex items-center justify-center gap-2 px-4 py-3 bg-blue-50 rounded-lg cursor-pointer hover:bg-blue-100 transition-colors"
                            >
                                <Upload className="w-5 h-5 text-blue-600" />
                                <span className="text-sm font-medium text-blue-900">
                                    {badgeFile ? "Change File" : "Upload Badge"}
                                </span>
                            </label>
                            {badgeFile && (
                                <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                                    <span className="text-sm truncate">{badgeFile.file.name}</span>
                                    {badgeResult && getStatusBadge(badgeResult)}
                                </div>
                            )}
                            {badgeResult && (
                                <div className="space-y-2 text-sm">
                                    {badgeResult.is_valid_document ? (
                                        <>
                                            <p><strong>Name:</strong> {badgeResult.holder_name}</p>
                                            <p><strong>Badge:</strong> {badgeResult.badge_number}</p>
                                            <p><strong>Expiry:</strong> {badgeResult.expiry_date}</p>
                                            <p><strong>Confidence:</strong> {Math.round(badgeResult.confidence_score * 100)}%</p>
                                        </>
                                    ) : (
                                        <Alert className="bg-red-50 border-red-200">
                                            <XCircle className="h-4 w-4 text-red-600" />
                                            <AlertDescription className="text-red-800">
                                                Not a valid taxi badge
                                            </AlertDescription>
                                        </Alert>
                                    )}
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Verify Button */}
            <Button
                onClick={verifyDocuments}
                disabled={verifying || (!licenceFile && !badgeFile)}
                className="w-full bg-blue-600 hover:bg-blue-700"
                size="lg"
            >
                {verifying ? (
                    <>
                        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                        Verifying Documents...
                    </>
                ) : (
                    <>
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                        Verify Documents with AI
                    </>
                )}
            </Button>

            {/* Issues Alert */}
            {(licenceResult || badgeResult) && (
                <Alert className="bg-amber-50 border-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <AlertDescription className="text-amber-800">
                        {licenceResult?.is_expired || badgeResult?.is_expired ? (
                            <p>⚠️ One or more documents are expired and require manual review.</p>
                        ) : licenceResult?.confidence_score < 0.7 || badgeResult?.confidence_score < 0.7 ? (
                            <p>⚠️ Low confidence score detected. Manual verification recommended.</p>
                        ) : licenceResult?.is_blurry || badgeResult?.is_blurry ? (
                            <p>⚠️ Image quality is poor. Please upload clearer images.</p>
                        ) : (
                            <p>✓ All documents verified successfully.</p>
                        )}
                    </AlertDescription>
                </Alert>
            )}
        </div>
    );
}