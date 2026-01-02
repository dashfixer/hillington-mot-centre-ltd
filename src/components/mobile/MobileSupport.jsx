import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MessageSquare, Send, AlertCircle, Clock, CheckCircle2, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const SupportMessage = base44.entities.SupportMessage;

export default function MobileSupport({ driver }) {
    const [showForm, setShowForm] = useState(false);
    const [form, setForm] = useState({
        subject: "",
        message: "",
        category: "",
        priority: "normal"
    });
    const queryClient = useQueryClient();

    const { data: messages = [] } = useQuery({
        queryKey: ['support-messages', driver?.id],
        queryFn: () => SupportMessage.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const sendMutation = useMutation({
        mutationFn: async (data) => {
            return await SupportMessage.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                ...data
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['support-messages'] });
            toast.success("Message sent to support");
            setForm({ subject: "", message: "", category: "", priority: "normal" });
            setShowForm(false);
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!form.subject || !form.message || !form.category) {
            toast.error("Please fill all fields");
            return;
        }
        sendMutation.mutate(form);
    };

    const statusColors = {
        open: "bg-blue-100 text-blue-700",
        in_progress: "bg-amber-100 text-amber-700",
        resolved: "bg-emerald-100 text-emerald-700",
        closed: "bg-slate-100 text-slate-600"
    };

    const priorityColors = {
        low: "bg-slate-100 text-slate-600",
        normal: "bg-blue-100 text-blue-700",
        high: "bg-amber-100 text-amber-700",
        urgent: "bg-red-100 text-red-700"
    };

    const openMessages = messages.filter(m => m.status === 'open' || m.status === 'in_progress');

    return (
        <div className="space-y-4">
            {/* Quick Contact */}
            <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-600 to-blue-700 text-white">
                <CardContent className="p-6">
                    <MessageSquare className="w-8 h-8 mb-3" />
                    <h2 className="text-xl font-bold mb-2">Need Help?</h2>
                    <p className="text-blue-100 text-sm mb-4">
                        Contact support for any issues or questions
                    </p>
                    <Button 
                        onClick={() => setShowForm(true)}
                        className="w-full bg-white text-blue-600 hover:bg-blue-50"
                    >
                        <Send className="w-4 h-4 mr-2" />
                        Send Message
                    </Button>
                </CardContent>
            </Card>

            {/* New Message Form */}
            {showForm && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">New Support Message</h3>
                        <form onSubmit={handleSubmit} className="space-y-3">
                            <div className="space-y-2">
                                <Label className="text-sm">Category</Label>
                                <Select
                                    value={form.category}
                                    onValueChange={(value) => setForm(prev => ({ ...prev, category: value }))}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="technical_issue">Technical Issue</SelectItem>
                                        <SelectItem value="vehicle_issue">Vehicle Issue</SelectItem>
                                        <SelectItem value="route_problem">Route Problem</SelectItem>
                                        <SelectItem value="payment_query">Payment Query</SelectItem>
                                        <SelectItem value="general_question">General Question</SelectItem>
                                        <SelectItem value="emergency">Emergency</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm">Subject</Label>
                                <Input
                                    value={form.subject}
                                    onChange={(e) => setForm(prev => ({ ...prev, subject: e.target.value }))}
                                    placeholder="Brief description"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm">Message</Label>
                                <Textarea
                                    value={form.message}
                                    onChange={(e) => setForm(prev => ({ ...prev, message: e.target.value }))}
                                    placeholder="Describe your issue or question..."
                                    rows={4}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label className="text-sm">Priority</Label>
                                <Select
                                    value={form.priority}
                                    onValueChange={(value) => setForm(prev => ({ ...prev, priority: value }))}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="low">Low</SelectItem>
                                        <SelectItem value="normal">Normal</SelectItem>
                                        <SelectItem value="high">High</SelectItem>
                                        <SelectItem value="urgent">Urgent</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex gap-2">
                                <Button 
                                    type="button" 
                                    variant="outline" 
                                    onClick={() => setShowForm(false)}
                                    className="flex-1"
                                >
                                    Cancel
                                </Button>
                                <Button 
                                    type="submit"
                                    disabled={sendMutation.isPending}
                                    className="flex-1"
                                >
                                    {sendMutation.isPending ? (
                                        <>
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                            Sending...
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-4 h-4 mr-2" />
                                            Send
                                        </>
                                    )}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            {/* Open Messages */}
            {openMessages.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">Open Requests</h3>
                        <div className="space-y-2">
                            {openMessages.map(msg => (
                                <div key={msg.id} className="p-3 bg-slate-50 rounded-lg">
                                    <div className="flex items-start justify-between mb-2">
                                        <h4 className="font-medium text-slate-900 text-sm">{msg.subject}</h4>
                                        <Badge className={cn("text-xs", statusColors[msg.status])}>
                                            {msg.status.replace('_', ' ')}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-600 mb-2">{msg.message}</p>
                                    <div className="flex items-center justify-between text-xs">
                                        <Badge variant="outline" className={priorityColors[msg.priority]}>
                                            {msg.priority}
                                        </Badge>
                                        <span className="text-slate-500">
                                            {format(new Date(msg.created_date), 'MMM dd, HH:mm')}
                                        </span>
                                    </div>
                                    {msg.response && (
                                        <div className="mt-3 p-2 bg-blue-50 rounded border-l-2 border-blue-500">
                                            <p className="text-xs text-slate-600 font-medium mb-1">Support Response:</p>
                                            <p className="text-xs text-slate-700">{msg.response}</p>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Message History */}
            {messages.filter(m => m.status === 'resolved' || m.status === 'closed').length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">Resolved Messages</h3>
                        <div className="space-y-2">
                            {messages
                                .filter(m => m.status === 'resolved' || m.status === 'closed')
                                .slice(0, 3)
                                .map(msg => (
                                    <div key={msg.id} className="p-3 bg-slate-50 rounded-lg">
                                        <div className="flex items-center justify-between mb-1">
                                            <h4 className="font-medium text-slate-900 text-sm">{msg.subject}</h4>
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                        </div>
                                        <p className="text-xs text-slate-500">
                                            {format(new Date(msg.created_date), 'MMM dd, yyyy')}
                                        </p>
                                    </div>
                                ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}