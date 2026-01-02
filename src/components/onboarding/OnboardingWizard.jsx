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
import { toast } from "sonner";
import { CheckCircle2, Loader2, Mail, Send } from "lucide-react";

const OnboardingChecklist = base44.entities.OnboardingChecklist;

export default function OnboardingWizard({ open, onOpenChange, driver: initialDriver, drivers = [] }) {
    const [selectedDriverId, setSelectedDriverId] = useState("");
    const [checklist, setChecklist] = useState({
        welcome_email_sent: false,
        documents_uploaded: false,
        safety_training_completed: false,
        vehicle_training_completed: false,
        company_policies_reviewed: false,
        system_access_granted: false,
        first_vehicle_assigned: false,
        notes: ""
    });
    const [sendingWelcome, setSendingWelcome] = useState(false);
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
                safety_training_completed: existingRecord.safety_training_completed || false,
                vehicle_training_completed: existingRecord.vehicle_training_completed || false,
                company_policies_reviewed: existingRecord.company_policies_reviewed || false,
                system_access_granted: existingRecord.system_access_granted || false,
                first_vehicle_assigned: existingRecord.first_vehicle_assigned || false,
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
            const uniqueId = `DRV-${timestamp}-${random}`.toUpperCase();

            const checklistItems = [
                data.welcome_email_sent,
                data.documents_uploaded,
                data.safety_training_completed,
                data.vehicle_training_completed,
                data.company_policies_reviewed,
                data.system_access_granted,
                data.first_vehicle_assigned
            ];
            const completedCount = checklistItems.filter(Boolean).length;
            const totalCount = checklistItems.length;

            const onboardingStatus = completedCount === 0 ? 'not_started' :
                                     completedCount === totalCount ? 'completed' : 'in_progress';

            const recordData = {
                driver_id: driver.id,
                driver_name: driver.full_name,
                driver_email: driver.email,
                unique_driver_id: uniqueId,
                onboarding_status: onboardingStatus,
                started_date: new Date().toISOString().split('T')[0],
                completed_date: onboardingStatus === 'completed' ? new Date().toISOString().split('T')[0] : null,
                hr_notified: onboardingStatus === 'completed',
                ...data
            };

            if (existingRecord) {
                return await OnboardingChecklist.update(existingRecord.id, recordData);
            } else {
                const newRecord = await OnboardingChecklist.create(recordData);

                // Notify HR/Management if completed
                if (onboardingStatus === 'completed') {
                    try {
                        const user = await base44.auth.me();
                        await base44.integrations.Core.SendEmail({
                            to: user.email,
                            subject: `✅ Driver Onboarding Completed - ${driver.full_name}`,
                            body: `Driver ${driver.full_name} (ID: ${uniqueId}) has completed onboarding successfully.\n\nAll training modules and requirements have been fulfilled.\n\nDriver Email: ${driver.email}`
                        });
                    } catch (error) {
                        console.error("Failed to send HR notification:", error);
                    }
                }

                return newRecord;
            }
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
            safety_training_completed: false,
            vehicle_training_completed: false,
            company_policies_reviewed: false,
            system_access_granted: false,
            first_vehicle_assigned: false,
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
        checklist.safety_training_completed,
        checklist.vehicle_training_completed,
        checklist.company_policies_reviewed,
        checklist.system_access_granted,
        checklist.first_vehicle_assigned
    ];
    const progress = (checklistItems.filter(Boolean).length / checklistItems.length) * 100;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Driver Onboarding</DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-6">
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
                                            checked={checklist.safety_training_completed}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, safety_training_completed: checked }))
                                            }
                                        />
                                        <span className="text-sm">Safety training completed</span>
                                    </div>

                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Checkbox
                                            checked={checklist.vehicle_training_completed}
                                            onCheckedChange={(checked) => 
                                                setChecklist(prev => ({ ...prev, vehicle_training_completed: checked }))
                                            }
                                        />
                                        <span className="text-sm">Vehicle operation training completed</span>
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
                </form>
            </DialogContent>
        </Dialog>
    );
}