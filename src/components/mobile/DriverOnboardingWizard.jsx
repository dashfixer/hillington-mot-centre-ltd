import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { 
    ChevronRight, ChevronLeft, Upload, CheckCircle2, 
    User, FileText, CreditCard, BookOpen, Trash2, AlertCircle
} from "lucide-react";
import { toast } from "sonner";
import { motion, AnimatePresence } from "framer-motion";

const Driver = base44.entities.Driver;
const DriverDocument = base44.entities.DriverDocument;
const OnboardingChecklist = base44.entities.OnboardingChecklist;

export default function DriverOnboardingWizard({ driver, onComplete }) {
    const [currentStep, setCurrentStep] = useState(1);
    const [uploading, setUploading] = useState(false);
    const queryClient = useQueryClient();

    // Form state
    const [formData, setFormData] = useState({
        // Personal Details
        full_name: driver?.full_name || "",
        phone: driver?.phone || "",
        email: driver?.email || "",
        address: driver?.address || "",
        national_insurance_number: driver?.national_insurance_number || "",
        
        // Driver's License
        drivers_licence_number: driver?.drivers_licence_number || "",
        drivers_licence_expiry: driver?.drivers_licence_expiry || "",
        drivers_licence_image: driver?.drivers_licence_image || "",
        
        // Taxi Badge
        taxi_badge_number: driver?.taxi_badge_number || "",
        taxi_badge_expiry: driver?.taxi_badge_expiry || "",
        taxi_badge_image: driver?.taxi_badge_image || "",
        
        // Bank Details
        bank_payment_reference: driver?.bank_payment_reference || "",
        
        // Policy Acceptance
        policies_accepted: false,
        excess_sheet_signed: false
    });

    const [uploadedDocs, setUploadedDocs] = useState([]);

    // Check if onboarding already started
    const { data: onboardingRecord } = useQuery({
        queryKey: ['driver-onboarding', driver?.id],
        queryFn: async () => {
            const records = await OnboardingChecklist.filter({ driver_id: driver.id });
            return records[0] || null;
        },
        enabled: !!driver
    });

    // Update driver mutation
    const updateDriverMutation = useMutation({
        mutationFn: (data) => Driver.update(driver.id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
        }
    });

    // Create/update onboarding checklist
    const updateOnboardingMutation = useMutation({
        mutationFn: async (data) => {
            if (onboardingRecord) {
                return await OnboardingChecklist.update(onboardingRecord.id, data);
            } else {
                return await OnboardingChecklist.create({
                    driver_id: driver.id,
                    driver_name: driver.full_name,
                    driver_email: driver.email,
                    ...data
                });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-onboarding'] });
        }
    });

    // Handle file upload
    const handleFileUpload = async (e, fieldName) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        try {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            setFormData(prev => ({ ...prev, [fieldName]: file_url }));
            toast.success("File uploaded successfully");
        } catch (error) {
            toast.error("Failed to upload file");
        } finally {
            setUploading(false);
        }
    };

    // Handle document upload for records
    const handleDocumentUpload = async (e, docType) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploading(true);
        try {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            
            await DriverDocument.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                document_type: docType,
                document_name: file.name,
                file_url: file_url,
                upload_date: new Date().toISOString().split('T')[0]
            });

            setUploadedDocs(prev => [...prev, { type: docType, url: file_url }]);
            toast.success("Document uploaded");
        } catch (error) {
            toast.error("Failed to upload document");
        } finally {
            setUploading(false);
        }
    };

    const steps = [
        { 
            number: 1, 
            title: "Personal Details", 
            icon: User,
            description: "Your basic information"
        },
        { 
            number: 2, 
            title: "Driving License", 
            icon: FileText,
            description: "License details and upload"
        },
        { 
            number: 3, 
            title: "Taxi Badge", 
            icon: FileText,
            description: "Badge details and upload"
        },
        { 
            number: 4, 
            title: "Bank Details", 
            icon: CreditCard,
            description: "Payment reference"
        },
        { 
            number: 5, 
            title: "Documents & Policies", 
            icon: BookOpen,
            description: "Upload docs and review policies"
        }
    ];

    const progress = (currentStep / steps.length) * 100;

    const validateStep = (step) => {
        switch(step) {
            case 1:
                return formData.full_name && formData.phone && formData.email && formData.address && formData.national_insurance_number;
            case 2:
                return formData.drivers_licence_number && formData.drivers_licence_expiry && formData.drivers_licence_image;
            case 3:
                return formData.taxi_badge_number && formData.taxi_badge_expiry && formData.taxi_badge_image;
            case 4:
                return formData.bank_payment_reference;
            case 5:
                return formData.policies_accepted && formData.excess_sheet_signed;
            default:
                return true;
        }
    };

    const handleNext = async () => {
        if (!validateStep(currentStep)) {
            toast.error("Please complete all required fields");
            return;
        }

        // Save progress after each step
        try {
            await updateDriverMutation.mutateAsync(formData);
            await updateOnboardingMutation.mutateAsync({
                onboarding_status: currentStep === steps.length ? 'completed' : 'in_progress',
                started_date: onboardingRecord?.started_date || new Date().toISOString().split('T')[0],
                completed_date: currentStep === steps.length ? new Date().toISOString().split('T')[0] : null,
                documents_uploaded: currentStep >= 5,
                company_policies_reviewed: formData.policies_accepted,
                excess_sheet_signed: formData.excess_sheet_signed,
                system_access_granted: currentStep === steps.length
            });
        } catch (error) {
            toast.error("Failed to save progress");
            return;
        }

        if (currentStep === steps.length) {
            toast.success("🎉 Onboarding completed successfully!");
            onComplete?.();
        } else {
            setCurrentStep(prev => prev + 1);
        }
    };

    const handleBack = () => {
        setCurrentStep(prev => prev - 1);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 p-4">
            <div className="max-w-2xl mx-auto py-6">
                {/* Header */}
                <Card className="mb-6 border-0 shadow-lg bg-gradient-to-r from-blue-600 to-blue-700 text-white">
                    <CardHeader>
                        <CardTitle className="text-2xl">Welcome to Fleet Onboarding!</CardTitle>
                        <p className="text-blue-100 mt-2">
                            Complete these steps to get started as a driver
                        </p>
                    </CardHeader>
                </Card>

                {/* Progress Bar */}
                <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-slate-700">
                            Step {currentStep} of {steps.length}
                        </span>
                        <span className="text-sm font-semibold text-blue-600">
                            {Math.round(progress)}% Complete
                        </span>
                    </div>
                    <Progress value={progress} className="h-2" />
                </div>

                {/* Step Indicators */}
                <div className="flex justify-between mb-8 overflow-x-auto pb-2">
                    {steps.map((step) => {
                        const StepIcon = step.icon;
                        const isActive = step.number === currentStep;
                        const isCompleted = step.number < currentStep;
                        
                        return (
                            <div key={step.number} className="flex flex-col items-center min-w-[80px]">
                                <div className={`
                                    w-12 h-12 rounded-full flex items-center justify-center mb-2 transition-all
                                    ${isActive ? 'bg-blue-600 text-white scale-110 shadow-lg' : 
                                      isCompleted ? 'bg-green-500 text-white' : 
                                      'bg-slate-200 text-slate-400'}
                                `}>
                                    {isCompleted ? (
                                        <CheckCircle2 className="w-6 h-6" />
                                    ) : (
                                        <StepIcon className="w-6 h-6" />
                                    )}
                                </div>
                                <p className={`text-xs text-center font-medium ${isActive ? 'text-blue-600' : 'text-slate-500'}`}>
                                    {step.title}
                                </p>
                            </div>
                        );
                    })}
                </div>

                {/* Step Content */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={currentStep}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.3 }}
                    >
                        <Card className="border-0 shadow-lg">
                            <CardHeader className="bg-slate-50">
                                <CardTitle className="text-xl">{steps[currentStep - 1].title}</CardTitle>
                                <p className="text-sm text-slate-600">{steps[currentStep - 1].description}</p>
                            </CardHeader>
                            <CardContent className="p-6 space-y-4">
                                {/* Step 1: Personal Details */}
                                {currentStep === 1 && (
                                    <>
                                        <div className="space-y-2">
                                            <Label htmlFor="full_name">Full Name *</Label>
                                            <Input
                                                id="full_name"
                                                value={formData.full_name}
                                                onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label htmlFor="phone">Phone Number *</Label>
                                                <Input
                                                    id="phone"
                                                    type="tel"
                                                    value={formData.phone}
                                                    onChange={(e) => setFormData({...formData, phone: e.target.value})}
                                                    required
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <Label htmlFor="email">Email *</Label>
                                                <Input
                                                    id="email"
                                                    type="email"
                                                    value={formData.email}
                                                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                                                    required
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="address">Home Address *</Label>
                                            <Textarea
                                                id="address"
                                                value={formData.address}
                                                onChange={(e) => setFormData({...formData, address: e.target.value})}
                                                rows={3}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="ni_number">National Insurance Number *</Label>
                                            <Input
                                                id="ni_number"
                                                value={formData.national_insurance_number}
                                                onChange={(e) => setFormData({...formData, national_insurance_number: e.target.value})}
                                                placeholder="AB123456C"
                                                required
                                            />
                                        </div>
                                    </>
                                )}

                                {/* Step 2: Driver's License */}
                                {currentStep === 2 && (
                                    <>
                                        <div className="space-y-2">
                                            <Label htmlFor="licence_number">Driving License Number *</Label>
                                            <Input
                                                id="licence_number"
                                                value={formData.drivers_licence_number}
                                                onChange={(e) => setFormData({...formData, drivers_licence_number: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="licence_expiry">License Expiry Date *</Label>
                                            <Input
                                                id="licence_expiry"
                                                type="date"
                                                value={formData.drivers_licence_expiry}
                                                onChange={(e) => setFormData({...formData, drivers_licence_expiry: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Upload License Photo/Scan *</Label>
                                            {formData.drivers_licence_image ? (
                                                <div className="relative">
                                                    <img 
                                                        src={formData.drivers_licence_image} 
                                                        alt="License"
                                                        className="w-full h-48 object-cover rounded-lg border"
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="destructive"
                                                        className="absolute top-2 right-2"
                                                        onClick={() => setFormData({...formData, drivers_licence_image: ""})}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div>
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        capture="environment"
                                                        onChange={(e) => handleFileUpload(e, 'drivers_licence_image')}
                                                        className="hidden"
                                                        id="licence_upload"
                                                    />
                                                    <label
                                                        htmlFor="licence_upload"
                                                        className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50"
                                                    >
                                                        <Upload className="w-8 h-8 text-slate-400 mb-2" />
                                                        <span className="text-sm text-slate-600">
                                                            {uploading ? "Uploading..." : "Tap to upload license"}
                                                        </span>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}

                                {/* Step 3: Taxi Badge */}
                                {currentStep === 3 && (
                                    <>
                                        <div className="space-y-2">
                                            <Label htmlFor="badge_number">Taxi Badge Number *</Label>
                                            <Input
                                                id="badge_number"
                                                value={formData.taxi_badge_number}
                                                onChange={(e) => setFormData({...formData, taxi_badge_number: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="badge_expiry">Badge Expiry Date *</Label>
                                            <Input
                                                id="badge_expiry"
                                                type="date"
                                                value={formData.taxi_badge_expiry}
                                                onChange={(e) => setFormData({...formData, taxi_badge_expiry: e.target.value})}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Upload Badge Photo/Scan *</Label>
                                            {formData.taxi_badge_image ? (
                                                <div className="relative">
                                                    <img 
                                                        src={formData.taxi_badge_image} 
                                                        alt="Badge"
                                                        className="w-full h-48 object-cover rounded-lg border"
                                                    />
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="destructive"
                                                        className="absolute top-2 right-2"
                                                        onClick={() => setFormData({...formData, taxi_badge_image: ""})}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <div>
                                                    <Input
                                                        type="file"
                                                        accept="image/*"
                                                        capture="environment"
                                                        onChange={(e) => handleFileUpload(e, 'taxi_badge_image')}
                                                        className="hidden"
                                                        id="badge_upload"
                                                    />
                                                    <label
                                                        htmlFor="badge_upload"
                                                        className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50"
                                                    >
                                                        <Upload className="w-8 h-8 text-slate-400 mb-2" />
                                                        <span className="text-sm text-slate-600">
                                                            {uploading ? "Uploading..." : "Tap to upload badge"}
                                                        </span>
                                                    </label>
                                                </div>
                                            )}
                                        </div>
                                    </>
                                )}

                                {/* Step 4: Bank Details */}
                                {currentStep === 4 && (
                                    <>
                                        <div className="p-4 bg-blue-50 rounded-lg border border-blue-200 mb-4">
                                            <p className="text-sm text-blue-900">
                                                <strong>Bank Payment Reference:</strong> This is used to identify your payments. 
                                                It could be your name, driver ID, or any reference you prefer.
                                            </p>
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="bank_ref">Bank Payment Reference *</Label>
                                            <Input
                                                id="bank_ref"
                                                value={formData.bank_payment_reference}
                                                onChange={(e) => setFormData({...formData, bank_payment_reference: e.target.value})}
                                                placeholder="e.g., JOHN_SMITH or DRV001"
                                                required
                                            />
                                        </div>
                                    </>
                                )}

                                {/* Step 5: Documents & Policies */}
                                {currentStep === 5 && (
                                    <>
                                        <div className="space-y-4">
                                            <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                                                <div className="flex items-start gap-3">
                                                    <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
                                                    <div>
                                                        <p className="font-medium text-amber-900">Additional Documents</p>
                                                        <p className="text-sm text-amber-700 mt-1">
                                                            Please upload proof of address and any other required documents
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <Label>Proof of Address</Label>
                                                <Input
                                                    type="file"
                                                    accept="image/*,application/pdf"
                                                    onChange={(e) => handleDocumentUpload(e, 'proof_of_address')}
                                                    className="hidden"
                                                    id="proof_upload"
                                                />
                                                <label
                                                    htmlFor="proof_upload"
                                                    className="flex items-center justify-center h-20 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50"
                                                >
                                                    <Upload className="w-5 h-5 text-slate-400 mr-2" />
                                                    <span className="text-sm text-slate-600">
                                                        {uploading ? "Uploading..." : "Upload proof of address"}
                                                    </span>
                                                </label>
                                            </div>

                                            <div className="border-t pt-4 space-y-4">
                                                <h3 className="font-semibold text-slate-900">Review & Accept</h3>
                                                
                                                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                                                    <Checkbox
                                                        checked={formData.policies_accepted}
                                                        onCheckedChange={(checked) => 
                                                            setFormData({...formData, policies_accepted: checked})
                                                        }
                                                        id="policies"
                                                    />
                                                    <label htmlFor="policies" className="text-sm cursor-pointer">
                                                        I have read and agree to the company policies, safety procedures, 
                                                        and terms of employment *
                                                    </label>
                                                </div>

                                                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg">
                                                    <Checkbox
                                                        checked={formData.excess_sheet_signed}
                                                        onCheckedChange={(checked) => 
                                                            setFormData({...formData, excess_sheet_signed: checked})
                                                        }
                                                        id="excess"
                                                    />
                                                    <label htmlFor="excess" className="text-sm cursor-pointer">
                                                        I acknowledge and sign the excess liability agreement *
                                                    </label>
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </CardContent>
                        </Card>
                    </motion.div>
                </AnimatePresence>

                {/* Navigation Buttons */}
                <div className="flex justify-between mt-6 gap-4">
                    <Button
                        variant="outline"
                        onClick={handleBack}
                        disabled={currentStep === 1}
                        className="flex-1"
                    >
                        <ChevronLeft className="w-4 h-4 mr-2" />
                        Back
                    </Button>
                    <Button
                        onClick={handleNext}
                        disabled={!validateStep(currentStep) || updateDriverMutation.isPending}
                        className="flex-1 bg-blue-600 hover:bg-blue-700"
                    >
                        {updateDriverMutation.isPending ? (
                            "Saving..."
                        ) : currentStep === steps.length ? (
                            <>
                                Complete
                                <CheckCircle2 className="w-4 h-4 ml-2" />
                            </>
                        ) : (
                            <>
                                Next
                                <ChevronRight className="w-4 h-4 ml-2" />
                            </>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}