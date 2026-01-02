import { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Bot, Send, Loader2, User, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function DriverChatbot({ driver, vehicle, compact = false }) {
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content: "Hi! I'm your fleet assistant. I can help with questions about company policies, vehicle maintenance, payments, and more. How can I help you today?",
            timestamp: new Date()
        }
    ]);
    const [input, setInput] = useState("");
    const scrollRef = useRef(null);

    const { data: payments = [] } = useQuery({
        queryKey: ['rental-payments-chat', driver?.id],
        queryFn: () => base44.entities.RentalPayment.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const { data: fines = [] } = useQuery({
        queryKey: ['driver-fines-chat', driver?.id],
        queryFn: () => base44.entities.DriverFine.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const chatMutation = useMutation({
        mutationFn: async (userMessage) => {
            const contextInfo = [];
            
            if (driver) {
                contextInfo.push(`Driver: ${driver.full_name}`);
                if (driver.email) contextInfo.push(`Email: ${driver.email}`);
            }

            if (vehicle) {
                contextInfo.push(`Vehicle: ${vehicle.registration_number} (${vehicle.make} ${vehicle.model})`);
                contextInfo.push(`Vehicle Status: ${vehicle.status}`);
                if (vehicle.insurance_expiry_date) {
                    contextInfo.push(`Insurance Expiry: ${format(new Date(vehicle.insurance_expiry_date), 'dd MMM yyyy')}`);
                }
                if (vehicle.mot_due_date) {
                    contextInfo.push(`MOT Due: ${format(new Date(vehicle.mot_due_date), 'dd MMM yyyy')}`);
                }
            }

            const overduePayments = payments.filter(p => !p.is_paid).length;
            if (overduePayments > 0) {
                contextInfo.push(`Overdue Payments: ${overduePayments}`);
            }

            const outstandingFines = fines.filter(f => f.status !== "paid");
            if (outstandingFines.length > 0) {
                const totalFines = outstandingFines.reduce((sum, f) => sum + (f.amount_outstanding || 0), 0);
                contextInfo.push(`Outstanding Fines: £${totalFines.toFixed(2)}`);
            }

            const systemPrompt = `You are a helpful fleet management assistant for taxi drivers. You help with:
- Company policies and procedures
- Vehicle maintenance questions
- Payment and rental queries
- Document requirements
- General fleet operations

Current context:
${contextInfo.join('\n')}

Company policies:
- Weekly rental payments due every Monday
- Insurance and MOT must be valid at all times
- Damage must be reported within 24 hours
- Documents must be uploaded to driver portal
- Safety training is mandatory

If the question is complex, requires human intervention, involves disputes, or you cannot provide a clear answer, respond with exactly: "ESCALATE_TO_SUPPORT: [brief reason]"

Otherwise, provide helpful, concise answers.`;

            const response = await base44.integrations.Core.InvokeLLM({
                prompt: `${systemPrompt}\n\nUser question: ${userMessage}`
            });

            return response;
        },
        onSuccess: async (response) => {
            // Check if escalation is needed
            if (response.includes("ESCALATE_TO_SUPPORT:")) {
                const reason = response.split("ESCALATE_TO_SUPPORT:")[1]?.trim() || "Complex query requiring human support";
                
                // Create support ticket
                await base44.entities.SupportMessage.create({
                    driver_id: driver.id,
                    driver_name: driver.full_name,
                    subject: "AI Chatbot Escalation",
                    message: `Original question: "${input}"\n\nReason for escalation: ${reason}`,
                    category: "general_question",
                    priority: "normal"
                });

                setMessages(prev => [...prev, {
                    role: "assistant",
                    content: "I've created a support ticket for your query. A team member will get back to you soon. Is there anything else I can help with?",
                    timestamp: new Date(),
                    escalated: true
                }]);
            } else {
                setMessages(prev => [...prev, {
                    role: "assistant",
                    content: response,
                    timestamp: new Date()
                }]);
            }
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!input.trim() || chatMutation.isPending) return;

        const userMessage = {
            role: "user",
            content: input,
            timestamp: new Date()
        };

        setMessages(prev => [...prev, userMessage]);
        chatMutation.mutate(input);
        setInput("");
    };

    return (
        <Card className={cn("border-0 shadow-sm flex flex-col", compact ? "h-[500px]" : "h-[600px]")}>
            <CardHeader className="border-b">
                <CardTitle className="flex items-center gap-2">
                    <div className="p-2 bg-blue-100 rounded-lg">
                        <Bot className="w-5 h-5 text-blue-600" />
                    </div>
                    Fleet Assistant
                </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col p-0 min-h-0">
                <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                    <div className="space-y-4">
                        {messages.map((message, index) => (
                            <div
                                key={index}
                                className={cn(
                                    "flex gap-3",
                                    message.role === "user" ? "justify-end" : "justify-start"
                                )}
                            >
                                {message.role === "assistant" && (
                                    <div className="p-2 bg-blue-100 rounded-full h-fit">
                                        <Bot className="w-4 h-4 text-blue-600" />
                                    </div>
                                )}
                                <div
                                    className={cn(
                                        "max-w-[80%] rounded-2xl px-4 py-2",
                                        message.role === "user"
                                            ? "bg-blue-600 text-white"
                                            : "bg-slate-100 text-slate-900"
                                    )}
                                >
                                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                                    <p className={cn(
                                        "text-xs mt-1",
                                        message.role === "user" ? "text-blue-100" : "text-slate-500"
                                    )}>
                                        {format(message.timestamp, 'HH:mm')}
                                    </p>
                                    {message.escalated && (
                                        <Badge className="mt-2 bg-amber-100 text-amber-700">
                                            <AlertCircle className="w-3 h-3 mr-1" />
                                            Escalated to Support
                                        </Badge>
                                    )}
                                </div>
                                {message.role === "user" && (
                                    <div className="p-2 bg-slate-200 rounded-full h-fit">
                                        <User className="w-4 h-4 text-slate-600" />
                                    </div>
                                )}
                            </div>
                        ))}
                        {chatMutation.isPending && (
                            <div className="flex gap-3">
                                <div className="p-2 bg-blue-100 rounded-full h-fit">
                                    <Bot className="w-4 h-4 text-blue-600" />
                                </div>
                                <div className="bg-slate-100 rounded-2xl px-4 py-3">
                                    <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                                </div>
                            </div>
                        )}
                    </div>
                </ScrollArea>

                <div className="p-4 border-t bg-white">
                    <form onSubmit={handleSubmit} className="flex gap-2">
                        <Input
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            placeholder="Ask me anything..."
                            disabled={chatMutation.isPending}
                            className="flex-1"
                        />
                        <Button 
                            type="submit" 
                            disabled={!input.trim() || chatMutation.isPending}
                            size="icon"
                        >
                            <Send className="w-4 h-4" />
                        </Button>
                    </form>
                    <p className="text-xs text-slate-500 mt-2 text-center">
                        AI assistant - Complex issues will be escalated to support
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}