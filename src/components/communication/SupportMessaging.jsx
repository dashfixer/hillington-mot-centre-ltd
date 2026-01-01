import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
    MessageSquare, Send, AlertCircle, CheckCircle2, 
    Clock, Wrench, HelpCircle, DollarSign, AlertTriangle
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function SupportMessaging({ driver }) {
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        subject: "",
        message: "",
        category: "general_question",
        priority: "normal"
    });

    const queryClient = useQueryClient();

    const { data: messages = [] } = useQuery({
        queryKey: ['support-messages', driver?.id],
        queryFn: () => base44.entities.SupportMessage.filter({ 
            driver_id: driver.id 
        }),
        enabled: !!driver
    });

    const sendMessageMutation = useMutation({
        mutationFn: (data) => base44.entities.SupportMessage.create(data),
        onSuccess: async () => {
            queryClient.invalidateQueries({ queryKey: ['support-messages'] });
            
            // Send notification to admins
            try {
                const users = await base44.entities.User.list();
                const admins = users.filter(u => u.role === 'admin');
                
                for (const admin of admins) {
                    await base44.integrations.Core.SendEmail({
                        from_name: "Ashkirk Private Hire",
                        to: admin.email,
                        subject: `New Support Message from ${driver.full_name}`,
                        body: `Driver: ${driver.full_name}\nEmail: ${driver.email || 'Not provided'}\n\nSubject: ${formData.subject}\nCategory: ${formData.category}\nPriority: ${formData.priority}\n\nMessage:\n${formData.message}\n\nReply to: ${driver.email || 'ashkirkprivatehire@gmail.com'}`
                    });
                }
            } catch (error) {
                console.error("Failed to notify admins:", error);
            }
            
            setFormData({ subject: "", message: "", category: "general_question", priority: "normal" });
            setShowForm(false);
            toast.success("Message sent to support");
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        sendMessageMutation.mutate({
            driver_id: driver.id,
            driver_name: driver.full_name,
            ...formData
        });
    };

    const openMessages = messages.filter(m => m.status === "open" || m.status === "in_progress").length;
    const resolvedMessages = messages.filter(m => m.status === "resolved" || m.status === "closed").length;

    const categoryIcons = {
        technical_issue: AlertCircle,
        vehicle_issue: Wrench,
        route_problem: AlertTriangle,
        payment_query: DollarSign,
        general_question: HelpCircle,
        emergency: AlertTriangle
    };

    const statusColors = {
        open: "bg-blue-100 text-blue-700",
        in_progress: "bg-amber-100 text-amber-700",
        resolved: "bg-green-100 text-green-700",
        closed: "bg-slate-100 text-slate-700"
    };

    const priorityColors = {
        urgent: "bg-red-600 text-white",
        high: "bg-amber-600 text-white",
        normal: "bg-blue-600 text-white",
        low: "bg-slate-600 text-white"
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <CardTitle className="flex items-center gap-2">
                            <MessageSquare className="w-5 h-5 text-blue-600" />
                            Support Messages
                        </CardTitle>
                        <div className="flex gap-2">
                            {openMessages > 0 && (
                                <Badge className="bg-blue-600">
                                    {openMessages} open
                                </Badge>
                            )}
                        </div>
                    </div>
                    <Button
                        size="sm"
                        onClick={() => setShowForm(!showForm)}
                        className="bg-blue-600 hover:bg-blue-700"
                    >
                        <Send className="w-3.5 h-3.5 mr-1" />
                        New Message
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                {showForm && (
                    <form onSubmit={handleSubmit} className="mb-6 p-4 bg-slate-50 rounded-lg space-y-3">
                        <div className="space-y-2">
                            <Label>Subject *</Label>
                            <Input
                                value={formData.subject}
                                onChange={(e) => setFormData({...formData, subject: e.target.value})}
                                placeholder="Brief description of your issue"
                                required
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                                <Label>Category *</Label>
                                <Select
                                    value={formData.category}
                                    onValueChange={(value) => setFormData({...formData, category: value})}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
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
                                <Label>Priority *</Label>
                                <Select
                                    value={formData.priority}
                                    onValueChange={(value) => setFormData({...formData, priority: value})}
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
                        </div>
                        <div className="space-y-2">
                            <Label>Message *</Label>
                            <Textarea
                                value={formData.message}
                                onChange={(e) => setFormData({...formData, message: e.target.value})}
                                placeholder="Describe your issue or question in detail..."
                                rows={4}
                                required
                            />
                        </div>
                        <div className="flex gap-2">
                            <Button 
                                type="submit" 
                                disabled={sendMessageMutation.isPending}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                <Send className="w-4 h-4 mr-2" />
                                Send Message
                            </Button>
                            <Button 
                                type="button" 
                                variant="outline"
                                onClick={() => setShowForm(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    </form>
                )}

                <ScrollArea className="h-[400px] pr-4">
                    {messages.length === 0 ? (
                        <div className="text-center py-12">
                            <MessageSquare className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-slate-600">No messages yet</p>
                            <p className="text-sm text-slate-500 mt-1">Click "New Message" to contact support</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {messages
                                .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
                                .map(message => {
                                    const Icon = categoryIcons[message.category] || HelpCircle;
                                    return (
                                        <div
                                            key={message.id}
                                            className="p-4 bg-white rounded-lg border-2 border-slate-200"
                                        >
                                            <div className="flex items-start justify-between mb-3">
                                                <div className="flex items-center gap-2">
                                                    <div className="p-2 bg-blue-100 rounded-lg">
                                                        <Icon className="w-4 h-4 text-blue-600" />
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-900">{message.subject}</p>
                                                        <p className="text-xs text-slate-500">
                                                            {format(new Date(message.created_date), "dd MMM yyyy, HH:mm")}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col gap-1 items-end">
                                                    <Badge className={cn(statusColors[message.status])}>
                                                        {message.status.replace('_', ' ')}
                                                    </Badge>
                                                    <Badge className={cn("text-xs", priorityColors[message.priority])}>
                                                        {message.priority}
                                                    </Badge>
                                                </div>
                                            </div>
                                            <p className="text-sm text-slate-700 mb-3 p-3 bg-slate-50 rounded">
                                                {message.message}
                                            </p>
                                            {message.response && (
                                                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <CheckCircle2 className="w-4 h-4 text-green-600" />
                                                        <p className="text-xs font-medium text-green-900">
                                                            Response from {message.responded_by || "Support"}
                                                        </p>
                                                    </div>
                                                    <p className="text-sm text-slate-700">{message.response}</p>
                                                    {message.responded_at && (
                                                        <p className="text-xs text-slate-500 mt-2">
                                                            {format(new Date(message.responded_at), "dd MMM yyyy, HH:mm")}
                                                        </p>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                        </div>
                    )}
                </ScrollArea>

                {messages.length > 0 && (
                    <div className="mt-4 pt-4 border-t">
                        <div className="flex justify-between text-sm text-slate-600">
                            <span>Open: {openMessages}</span>
                            <span>Resolved: {resolvedMessages}</span>
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}