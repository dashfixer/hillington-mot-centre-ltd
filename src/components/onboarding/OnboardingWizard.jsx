import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Mail, Send, FileCheck, MessageSquare } from "lucide-react";
import DocumentVerification from "./DocumentVerification";
import OnboardingChatbot from "./OnboardingChatbot";

const OnboardingChecklist = base44.entities.OnboardingChecklist;

export default function OnboardingWizard({ open, onOpenChange, driver: initialDriver, drivers = [] }) {
    const [selectedDriverId, setSelectedDriverId] = useState("");
    const [checklist, setChecklist] = useState({
        welcome_email_sent: false,
        documents_uploaded: false,
        company_policies_reviewed: false,
        system_access_granted: false,
        first_vehicle_assigned: false,
        excess_sheet_signed: false,
        notes: ""
    });
    const [sendingWelcome, setSendingWelcome] = useState(false);
    const [activeTab, setActiveTab] = useState("checklist");
    const [documentsVerified, setDocumentsVerified] = useState(false);
    const queryClient = useQueryClient();

    const { data: existingRecord } = useQuery({
        queryKey: ['onboarding-record', selectedDriverId],
        queryFn: async () => {
            const records = await OnboardingChecklist.filter({ driver_id: selectedDriverId });
            return records[0] || null;
        },
        enabled: !!selectedDriverId && open
    });

    useEffect(() => {
        if (initialDriver) {
            setSelectedDriverId(initialDriver.id);
        }
    }, [initialDriver]);

    useEffect(() => {
        if (existingRecord) {
            setChecklist({
                welcome_email_sent: existingRecord.welcome_email_sent || false,
                documents_uploaded: existingRecord.documents_uploaded || false,
                company_policies_reviewed: existingRecord.company_policies_reviewed || false,
                system_access_granted: existingRecord.system_access_granted || false,
                first_vehicle_assigned: existingRecord.first_vehicle_assigned || false,
                excess_sheet_signed: existingRecord.excess_sheet_signed || false,
                notes: existingRecord.notes || ""
            });
        }
    }, [existingRecord]);

    const createMutation = useMutation({
        mutationFn: async (data) => {
            const driver = drivers.find(d => d.id === selectedDriverId) || initialDriver;
            if (!driver) throw new Error("Driver not found");

            // Generate unique driver ID
            const timestamp = Date.now().toString(36);
            const random = Math.random().toString(36).substr(2, 5);
            const uniqueId = existingRecord?.unique_driver_id || `DRV-${timestamp}-${random}`.toUpperCase();

            const checklistItems = [
                data.welcome_email_sent,
                data.documents_uploaded,
                data.company_policies_reviewed,
                data.system_access_granted,
                data.first_vehicle_assigned,
                data.excess_sheet_signed
            ];
            const completedCount = checklistItems.filter(Boolean).length;
            const totalCount = checklistItems.length;

            const previousStatus = existingRecord?.onboarding_status || 'not_started';
            const onboardingStatus = completedCount === 0 ? 'not_started' :
                                     completedCount === totalCount ? 'completed' : 'in_progress';

            const recordData = {
                driver_id: driver.id,
                driver_name: driver.full_name,
                driver_email: driver.email,
                unique_driver_id: uniqueId,
                onboarding_status: onboardingStatus,
                started_date: existingRecord?.started_date || new Date().toISOString().split('T')[0],
                completed_date: onboardingStatus === 'completed' ? new Date().toISOString().split('T')[0] : null,
                hr_notified: onboardingStatus === 'completed',
                ...data
            };

            let record;
            if (existingRecord) {
                record = await OnboardingChecklist.update(existingRecord.id, recordData);
            } else {
                record = await OnboardingChecklist.create(recordData);
            }

            // Automated workflows based on status changes
            
            // When status changes to 'in_progress' - trigger automated next steps
            if (previousStatus !== 'in_progress' && onboardingStatus === 'in_progress') {
                try {
                    // Send document upload request
                    if (!data.documents_uploaded) {
                        await base44.entities.DriverNotification.create({
                            driver_id: driver.id,
                            driver_email: driver.email,
                            notification_type: "document_expiry",
                            title: "📄 Document Upload Required",
                            message: "Please upload your required documents: Driving licence, taxi badge, and proof of address. Go to your driver portal to upload.",
                            priority: "high"
                        });

                        if (driver.email) {
                            await base44.integrations.Core.SendEmail({
                                to: driver.email,
                                subject: "Action Required: Upload Your Documents",
                                body: `Dear ${driver.full_name},\n\nAs part of your onboarding, please upload the following documents to your driver portal:\n\n- Valid driving licence\n- Taxi badge/PCO licence\n- Proof of address\n\nPortal Link: ${window.location.origin}/?page=DriverDashboard\n\nPlease complete this within 48 hours.\n\nBest regards,\nFleet Management Team`
                            });
                        }
                    }

                    // Send policy review reminder
                    if (!data.company_policies_reviewed) {
                        await base44.entities.DriverNotification.create({
                            driver_id: driver.id,
                            driver_email: driver.email,
                            notification_type: "company_update",
                            title: "📋 Review Company Policies",
                            message: "Please review and acknowledge our company policies in your driver portal. This is a mandatory requirement.",
                            priority: "normal"
                        });
                    }

                    toast.success("Automated onboarding reminders sent to driver");
                } catch (error) {
                    console.error("Failed to send automated reminders:", error);
                }
            }

            // When onboarding is completed - notify HR and grant access
            if (previousStatus !== 'completed' && onboardingStatus === 'completed') {
                try {
                    // Notify HR/Management
                    const user = await base44.auth.me();
                    await base44.integrations.Core.SendEmail({
                        to: user.email,
                        subject: `✅ Driver Onboarding Completed - ${driver.full_name}`,
                        body: `Driver ${driver.full_name} (ID: ${uniqueId}) has completed onboarding successfully.\n\nAll requirements fulfilled:\n✓ Welcome email sent\n✓ Documents uploaded\n✓ Company policies reviewed\n✓ System access granted\n✓ Vehicle assigned\n\nDriver Email: ${driver.email}\nCompleted Date: ${new Date().toISOString().split('T')[0]}\n\nThe driver is now fully onboarded and ready to start.`
                    });

                    // Automatically grant system access notification
                    if (data.system_access_granted) {
                        await base44.entities.DriverNotification.create({
                            driver_id: driver.id,
                            driver_email: driver.email,
                            notification_type: "company_update",
                            title: "🎉 Onboarding Complete!",
                            message: "Congratulations! You have completed your onboarding. You now have full access to all driver portal features. Welcome to the team!",
                            priority: "high"
                        });

                        if (driver.email) {
                            await base44.integrations.Core.SendEmail({
                                to: driver.email,
                                subject: "Welcome Aboard! Onboarding Complete",
                                body: `Dear ${driver.full_name},\n\nCongratulations! You have successfully completed your onboarding.\n\nYou now have:\n✓ Full access to the driver portal\n✓ Your assigned vehicle information\n✓ Access to all fleet resources\n\nYour Driver ID: ${uniqueId}\n\nWe're excited to have you on our team!\n\nBest regards,\nFleet Management Team`
                            });
                        }
                    }

                    toast.success("HR notified and driver welcomed!");
                } catch (error) {
                    console.error("Failed to send completion notifications:", error);
                }
            }

            return record;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['onboarding-checklists'] });
            queryClient.invalidateQueries({ queryKey: ['onboarding-record'] });
            toast.success("Onboarding record saved");
            onOpenChange(false);
            resetForm();
        }
    });

    const sendWelcomeEmail = async () => {
        const driver = drivers.find(d => d.id === selectedDriverId) || initialDriver;
        if (!driver || !driver.email) {
            toast.error("Driver email not found");
            return;
        }

        setSendingWelcome(true);
        try {
            const driverPortalUrl = `${window.location.origin}/?page=DriverDashboard`;
            
            await base44.integrations.Core.SendEmail({
                to: driver.email,
                subject: "Welcome to Our Fleet - Getting Started",
                body: `Dear ${driver.full_name},

Welcome to our fleet! We're excited to have you on board.

To get started, please:
1. Access your driver portal: ${driverPortalUrl}
2. Complete your profile information
3. Upload required documents (driving licence, taxi badge, etc.)
4. Review safety procedures and company policies

Your login credentials have been sent in a separate email. If you haven't received them, please contact HR.

We look forward to working with you!

Best regards,
Fleet Management Team`
            });

            // Create in-app notification
            await base44.entities.DriverNotification.create({
                driver_id: driver.id,
                driver_email: driver.email,
                notification_type: "company_update",
                title: "Welcome to the Fleet!",
                message: "Please complete your onboarding checklist in your driver portal. Upload required documents and review company policies.",
                priority: "high"
            });

            setChecklist(prev => ({ ...prev, welcome_email_sent: true }));
            toast.success("Welcome email sent");
        } catch (error) {
            console.error("Failed to send welcome email:", error);
            toast.error("Failed to send welcome email");
        } finally {
            setSendingWelcome(false);
        }
    };

    const resetForm = () => {
        setSelectedDriverId("");
        setChecklist({
            welcome_email_sent: false,
            documents_uploaded: false,
            company_policies_reviewed: false,
            system_access_granted: false,
            first_vehicle_assigned: false,
            excess_sheet_signed: false,
            notes: ""
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!selectedDriverId) {
            toast.error("Please select a driver");
            return;
        }
        createMutation.mutate(checklist);
    };

    const checklistItems = [
        checklist.welcome_email_sent,
        checklist.documents_uploaded,
        checklist.company_policies_reviewed,
        checklist.system_access_granted,
        checklist.first_vehicle_assigned,
        checklist.excess_sheet_signed
    ];
    const progress = (checklistItems.filter(Boolean).length / checklistItems.length) * 100;

    const handleVerificationComplete = (result) => {
        if (result.verified && !result.hasIssues) {
            setChecklist(prev => ({ ...prev, documents_uploaded: true }));
            setDocumentsVerified(true);
            toast.success("Documents verified and uploaded");
        } else if (result.hasIssues) {
            toast.warning("Documents uploaded but require manual review");
            setDocumentsVerified(true);
        }
    };

    const selectedDriver = drivers.find(d => d.id === selectedDriverId) || initialDriver;

    return (
        <>
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Driver Onboarding - AI Assisted</DialogTitle>
                    </DialogHeader>

                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                        <TabsList className="grid w-full grid-cols-3">
                            <TabsTrigger value="checklist">
                                <CheckCircle2 className="w-4 h-4 mr-2" />
                                Checklist
                            </TabsTrigger>
                            <TabsTrigger value="documents">
                                <FileCheck className="w-4 h-4 mr-2" />
                                Document Verification
                            </TabsTrigger>
                            <TabsTrigger value="chat">
                                <MessageSquare className="w-4 h-4 mr-2" />
                                AI Assistant
                            </TabsTrigger>
                        </TabsList>

                        <form onSubmit={handleSubmit} className="space-y-6 mt-6">
                            <TabsContent value="checklist" className="space-y-6">
                    {/* Driver Selection */}
                    {!initialDriver && (
                        <div className="space-y-2">
                            <Label>Select Driver</Label>
                            <Select value={selectedDriverId} onValueChange={setSelectedDriverId}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Choose a driver" />
                                </SelectTrigger>
                                <SelectContent>
                                    {drivers.map(driver => (
                                        <SelectItem key={driver.id} value={driver.id}>
                                            {driver.full_name} {driver.email && `(${driver.email})`}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    {selectedDriverId && (
                        <>
                            {/* Progress Bar */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between text-sm">
                                    <span className="text-slate-600">Onboarding Progress</span>
                                    <span className="font-semibold text-slate-900">{Math.round(progress)}%</span>
                                </div>
                                <Progress value={progress} className="h-2" />
                            </div>

                            {/* Welcome Email */}
                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex items-start gap-3 flex-1">
                                        <Mail className="w-5 h-5 text-blue-600 mt-0.5" />
                                        <div>
                                            <p className="font-medium text-slate-900">Welcome Email</p>
                                            <p className="text-sm text-slate-600 mt-1">
                                                Send automated welcome email with portal access and getting started information
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={sendWelcomeEmail}
                                        disabled={sendingWelcome || checklist.welcome_email_sent}
                                        variant={checklist.welcome_email_sent ? "outline" : "default"}
                                    >
                                        {sendingWelcome ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : checklist.welcome_email_sent ? (
                                            <>
                                                <CheckCircle2 className="w-4 h-4 mr-1" />
                                                Sent
                                            </>
                                        ) : (
                                            <>
                                                <Send className="w-4 h-4 mr-1" />
                                                Send
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>

                            {/* Checklist Items */}
                            <div className="space-y-3">
                                <Label>Training Modules & Requirements</Label>
                                
                                <div className="space-y-2">
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Checkbox
                                            checked={checklist.documents_uploaded}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, documents_uploaded: checked }))
                                            }
                                        />
                                        <span className="text-sm">Required documents uploaded (licence, badge, etc.)</span>
                                    </div>

                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Checkbox
                                            checked={checklist.company_policies_reviewed}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, company_policies_reviewed: checked }))
                                            }
                                        />
                                        <span className="text-sm">Company policies reviewed and acknowledged</span>
                                    </div>

                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Checkbox
                                            checked={checklist.system_access_granted}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, system_access_granted: checked }))
                                            }
                                        />
                                        <span className="text-sm">System access granted (driver portal login)</span>
                                    </div>

                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Checkbox
                                            checked={checklist.first_vehicle_assigned}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, first_vehicle_assigned: checked }))
                                            }
                                        />
                                        <span className="text-sm">First vehicle assigned</span>
                                    </div>

                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Checkbox
                                            checked={checklist.excess_sheet_signed}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, excess_sheet_signed: checked }))
                                            }
                                        />
                                        <span className="text-sm">Excess sheet signed</span>
                                    </div>
                                </div>
                            </div>

                            {/* Notes */}
                            <div className="space-y-2">
                                <Label>Notes</Label>
                                <Textarea
                                    value={checklist.notes}
                                    onChange={(e) => setChecklist(prev => ({ ...prev, notes: e.target.value }))}
                                    placeholder="Additional onboarding notes..."
                                    rows={3}
                                />
                            </div>

                            {/* Info Message */}
                            {progress === 100 && (
                                <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                                    <div className="flex items-start gap-3">
                                        <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5" />
                                        <div>
                                            <p className="font-medium text-emerald-900">Onboarding Complete!</p>
                                            <p className="text-sm text-emerald-700 mt-1">
                                                A unique driver ID will be generated and HR will be notified upon saving.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                            {/* Actions */}
                            <div className="flex justify-end gap-3 pt-4 border-t">
                                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                                    Cancel
                                </Button>
                                <Button 
                                    type="submit" 
                                    disabled={createMutation.isPending || !selectedDriverId}
                                >
                                    {createMutation.isPending ? "Saving..." : "Save Progress"}
                                </Button>
                            </div>
                            </TabsContent>

                            <TabsContent value="documents">
                                {selectedDriverId ? (
                                    <DocumentVerification
                                        driverId={selectedDriverId}
                                        driverName={selectedDriver?.full_name}
                                        onVerificationComplete={handleVerificationComplete}
                                    />
                                ) : (
                                    <p className="text-center text-slate-500 py-8">
                                        Please select a driver first
                                    </p>
                                )}
                            </TabsContent>

                            <TabsContent value="chat">
                                {selectedDriverId ? (
                                    <div className="h-[500px] relative">
                                        <p className="text-sm text-slate-500 mb-4">
                                            Use the AI assistant to answer common onboarding questions
                                        </p>
                                        <div className="absolute inset-0 flex items-center justify-center bg-slate-50 rounded-lg border-2 border-dashed border-slate-300">
                                            <div className="text-center">
                                                <MessageSquare className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                                                <p className="text-slate-600 mb-2">AI Chat Assistant will appear here</p>
                                                <p className="text-xs text-slate-500">Integrated into the driver's onboarding experience</p>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <p className="text-center text-slate-500 py-8">
                                        Please select a driver first
                                    </p>
                                )}
                            </TabsContent>
                        </form>
                    </Tabs>
                </DialogContent>
            </Dialog>

            {selectedDriver && open && activeTab === "chat" && (
                <OnboardingChatbot
                    driverName={selectedDriver.full_name}
                    onboardingProgress={checklist}
                />
            )}
        </>
    );
}