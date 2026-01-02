import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { CheckCircle2, Loader2, Mail, Users } from "lucide-react";

export default function BulkOnboardingWizard({ open, onOpenChange, drivers = [] }) {
    const [selectedDriverIds, setSelectedDriverIds] = useState([]);
    const [sendWelcomeEmails, setSendWelcomeEmails] = useState(true);
    const queryClient = useQueryClient();

    const bulkOnboardMutation = useMutation({
        mutationFn: async ({ driverIds, sendEmails }) => {
            const results = [];
            
            for (const driverId of driverIds) {
                const driver = drivers.find(d => d.id === driverId);
                if (!driver) continue;

                // Generate unique driver ID
                const timestamp = Date.now().toString(36);
                const random = Math.random().toString(36).substr(2, 5);
                const uniqueId = `DRV-${timestamp}-${random}`.toUpperCase();

                // Create onboarding record
                const record = await base44.entities.OnboardingChecklist.create({
                    driver_id: driver.id,
                    driver_name: driver.full_name,
                    driver_email: driver.email,
                    unique_driver_id: uniqueId,
                    onboarding_status: 'not_started',
                    started_date: new Date().toISOString().split('T')[0],
                    welcome_email_sent: false,
                    documents_uploaded: false,
                    safety_training_completed: false,
                    vehicle_training_completed: false,
                    company_policies_reviewed: false,
                    system_access_granted: false,
                    first_vehicle_assigned: false,
                    hr_notified: false
                });

                // Send welcome email if enabled
                if (sendEmails && driver.email) {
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

                        // Update record to mark email sent
                        await base44.entities.OnboardingChecklist.update(record.id, {
                            welcome_email_sent: true
                        });
                    } catch (error) {
                        console.error(`Failed to send email to ${driver.email}:`, error);
                    }
                }

                results.push({ driver, record });
            }

            return results;
        },
        onSuccess: (results) => {
            queryClient.invalidateQueries({ queryKey: ['onboarding-checklists'] });
            toast.success(`Successfully onboarded ${results.length} driver(s)`);
            onOpenChange(false);
            setSelectedDriverIds([]);
        },
        onError: (error) => {
            toast.error("Failed to onboard drivers");
            console.error(error);
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (selectedDriverIds.length === 0) {
            toast.error("Please select at least one driver");
            return;
        }
        bulkOnboardMutation.mutate({
            driverIds: selectedDriverIds,
            sendEmails: sendWelcomeEmails
        });
    };

    const toggleDriver = (driverId) => {
        setSelectedDriverIds(prev =>
            prev.includes(driverId)
                ? prev.filter(id => id !== driverId)
                : [...prev, driverId]
        );
    };

    const toggleAll = () => {
        if (selectedDriverIds.length === drivers.length) {
            setSelectedDriverIds([]);
        } else {
            setSelectedDriverIds(drivers.map(d => d.id));
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Users className="w-5 h-5" />
                        Bulk Driver Onboarding
                    </DialogTitle>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
                    <ScrollArea className="flex-1 pr-4">
                        <div className="space-y-6 pb-4">
                    {/* Summary */}
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <div className="flex items-center gap-3">
                            <CheckCircle2 className="w-5 h-5 text-blue-600" />
                            <div>
                                <p className="font-medium text-slate-900">
                                    {selectedDriverIds.length} of {drivers.length} drivers selected
                                </p>
                                <p className="text-sm text-slate-600 mt-1">
                                    Onboarding records will be created for all selected drivers
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Select All */}
                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                        <Checkbox
                            checked={selectedDriverIds.length === drivers.length}
                            onCheckedChange={toggleAll}
                        />
                        <span className="font-medium text-slate-900">
                            Select All ({drivers.length})
                        </span>
                    </div>

                    {/* Driver List */}
                    <div className="space-y-2">
                        <Label>Select Drivers to Onboard</Label>
                        <ScrollArea className="h-64 rounded-lg border border-slate-200">
                            <div className="p-3 space-y-2">
                                {drivers.map(driver => (
                                    <div
                                        key={driver.id}
                                        className="flex items-center gap-3 p-3 bg-white rounded-lg border border-slate-200 hover:border-blue-300 transition-colors"
                                    >
                                        <Checkbox
                                            checked={selectedDriverIds.includes(driver.id)}
                                            onCheckedChange={() => toggleDriver(driver.id)}
                                        />
                                        <div className="flex-1">
                                            <p className="font-medium text-slate-900">{driver.full_name}</p>
                                            {driver.email && (
                                                <p className="text-sm text-slate-500">{driver.email}</p>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </div>

                    {/* Options */}
                    <div className="space-y-3">
                        <Label>Options</Label>
                        <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-lg">
                            <Checkbox
                                checked={sendWelcomeEmails}
                                onCheckedChange={setSendWelcomeEmails}
                            />
                            <div>
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-slate-600" />
                                    <span className="font-medium text-slate-900">Send Welcome Emails</span>
                                </div>
                                <p className="text-sm text-slate-600 mt-1">
                                    Automatically send welcome emails with portal access instructions to all selected drivers
                                </p>
                            </div>
                        </div>
                    </div>
                        </div>
                    </ScrollArea>

                    {/* Actions */}
                    <div className="flex justify-end gap-3 pt-4 border-t mt-4">
                        <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => onOpenChange(false)}
                            disabled={bulkOnboardMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button 
                            type="submit" 
                            disabled={bulkOnboardMutation.isPending || selectedDriverIds.length === 0}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            {bulkOnboardMutation.isPending ? (
                                <>
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    Onboarding {selectedDriverIds.length} Driver(s)...
                                </>
                            ) : (
                                <>
                                    <Users className="w-4 h-4 mr-2" />
                                    Onboard {selectedDriverIds.length} Driver(s)
                                </>
                            )}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}