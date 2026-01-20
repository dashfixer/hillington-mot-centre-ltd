import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation } from "@tanstack/react-query";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Mail, MessageSquare, Send } from "lucide-react";
import { toast } from "sonner";

export default function DriverMessaging({ open, onOpenChange, driver }) {
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");
    const [method, setMethod] = useState("both");

    const sendMutation = useMutation({
        mutationFn: async () => {
            // Create in-app notification (always create it unless method is "email" only)
            if (method !== "email") {
                await base44.entities.DriverNotification.create({
                    driver_id: driver.id,
                    driver_email: driver.email,
                    notification_type: "company_update",
                    title: subject,
                    message: message,
                    priority: "normal",
                    sent_by: "Admin"
                });
            }

            // Send email if requested
            if ((method === "email" || method === "both") && driver.email) {
                await base44.integrations.Core.SendEmail({
                    from_name: "Fleet Management",
                    to: driver.email,
                    subject: subject,
                    body: `Dear ${driver.full_name},\n\n${message}\n\nBest regards,\nFleet Management Team`
                });
            }
        },
        onSuccess: () => {
            setSubject("");
            setMessage("");
            onOpenChange(false);
            toast.success(`Message sent to ${driver.full_name}`);
        },
        onError: (error) => {
            toast.error(`Failed to send message: ${error.message || 'Unknown error'}`);
        }
    });

    const handleSend = () => {
        if (!subject.trim() || !message.trim()) {
            toast.error("Please fill in all fields");
            return;
        }
        sendMutation.mutate();
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-blue-600" />
                        Send Message to {driver?.full_name}
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-sm text-blue-900">
                            Message will be sent to: <strong>{driver?.email || driver?.full_name}</strong>
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label>Delivery Method</Label>
                        <RadioGroup value={method} onValueChange={setMethod}>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="both" id="both" />
                                <Label htmlFor="both" className="flex items-center gap-2 cursor-pointer">
                                    <Mail className="w-4 h-4" />
                                    Email + In-App Notification
                                </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="email" id="email-only" />
                                <Label htmlFor="email-only" className="flex items-center gap-2 cursor-pointer">
                                    <Mail className="w-4 h-4" />
                                    Email Only
                                </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="notification" id="notification" />
                                <Label htmlFor="notification" className="flex items-center gap-2 cursor-pointer">
                                    <MessageSquare className="w-4 h-4" />
                                    In-App Notification Only
                                </Label>
                            </div>
                        </RadioGroup>
                    </div>

                    <div className="space-y-2">
                        <Label>Subject / Title *</Label>
                        <Input
                            value={subject}
                            onChange={(e) => setSubject(e.target.value)}
                            placeholder="Message subject"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Message *</Label>
                        <Textarea
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="Type your message here..."
                            rows={8}
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-4">
                        <Button
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={sendMutation.isPending}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSend}
                            disabled={sendMutation.isPending}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            <Send className="w-4 h-4 mr-2" />
                            {sendMutation.isPending ? 'Sending...' : 'Send Message'}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}