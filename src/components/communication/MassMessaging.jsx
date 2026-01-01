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
import { Mail, MessageSquare, Send, Users } from "lucide-react";
import { toast } from "sonner";

export default function MassMessaging({ open, onOpenChange, drivers }) {
    const [subject, setSubject] = useState("");
    const [message, setMessage] = useState("");
    const [method, setMethod] = useState("email");
    const [sending, setSending] = useState(false);

    const sendMutation = useMutation({
        mutationFn: async () => {
            const activeDrivers = drivers.filter(d => d.status === "active");
            let sent = 0;
            let failed = 0;

            for (const driver of activeDrivers) {
                try {
                    if (method === "email" && driver.email) {
                        await base44.integrations.Core.SendEmail({
                            from_name: "Ashkirk Private Hire",
                            to: driver.email,
                            subject: subject,
                            body: `Dear ${driver.full_name},\n\n${message}\n\nBest regards,\nAshkirk Private Hire\nashkirkprivatehire@gmail.com`
                        });
                        sent++;
                    } else if (method === "sms" && driver.phone) {
                        // Note: SMS would require SMS integration - for now create notification
                        await base44.entities.DriverNotification.create({
                            driver_id: driver.id,
                            driver_email: driver.email,
                            notification_type: "company_update",
                            title: subject,
                            message: message,
                            priority: "normal",
                            sent_by: "Admin"
                        });
                        sent++;
                    }
                } catch (error) {
                    console.error(`Failed to send to ${driver.full_name}:`, error);
                    failed++;
                }
            }

            return { sent, failed };
        },
        onSuccess: ({ sent, failed }) => {
            setSending(false);
            setSubject("");
            setMessage("");
            onOpenChange(false);
            toast.success(`Message sent to ${sent} driver${sent !== 1 ? 's' : ''}${failed > 0 ? `, ${failed} failed` : ''}`);
        },
        onError: () => {
            setSending(false);
            toast.error("Failed to send messages");
        }
    });

    const handleSend = () => {
        if (!subject.trim() || !message.trim()) {
            toast.error("Please fill in all fields");
            return;
        }
        setSending(true);
        sendMutation.mutate();
    };

    const activeDrivers = drivers.filter(d => d.status === "active");
    const recipientCount = method === "email" 
        ? activeDrivers.filter(d => d.email).length
        : activeDrivers.filter(d => d.phone).length;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Users className="w-5 h-5 text-blue-600" />
                        Mass Message to Drivers
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-sm text-blue-900">
                            <strong>{recipientCount}</strong> active driver{recipientCount !== 1 ? 's' : ''} will receive this message
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label>Delivery Method</Label>
                        <RadioGroup value={method} onValueChange={setMethod}>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="email" id="email" />
                                <Label htmlFor="email" className="flex items-center gap-2 cursor-pointer">
                                    <Mail className="w-4 h-4" />
                                    Email
                                </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="sms" id="sms" />
                                <Label htmlFor="sms" className="flex items-center gap-2 cursor-pointer">
                                    <MessageSquare className="w-4 h-4" />
                                    In-App Notification (SMS not yet configured)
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
                            disabled={sending}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleSend}
                            disabled={sending}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            <Send className="w-4 h-4 mr-2" />
                            {sending ? `Sending...` : `Send to ${recipientCount} Driver${recipientCount !== 1 ? 's' : ''}`}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}