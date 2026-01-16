import { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Bot, Send, Loader2, User, AlertCircle, MessageSquare } from "lucide-react";
import DriverInbox from "@/components/messaging/DriverInbox";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function MobileChatbot({ driver, vehicle }) {
    const [activeTab, setActiveTab] = useState("ai");
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content: "Hi! I'm your fleet assistant. Ask me about policies, maintenance, payments, or anything else.",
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
            scrollRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    const chatMutation = useMutation({
        mutationFn: async (userMessage) => {
            const contextInfo = [];
            
            if (driver) {
                contextInfo.push(`Driver: ${driver.full_name}`);
                contextInfo.push(`Email: ${driver.email || 'N/A'}`);
                contextInfo.push(`Phone: ${driver.phone || 'N/A'}`);
            }

            if (vehicle) {
                contextInfo.push(`Vehicle: ${vehicle.registration_number}`);
                contextInfo.push(`Make/Model: ${vehicle.make} ${vehicle.model}`);
                contextInfo.push(`Status: ${vehicle.status}`);
                if (vehicle.insurance_expiry_date) contextInfo.push(`Insurance Expires: ${vehicle.insurance_expiry_date}`);
                if (vehicle.mot_due_date) contextInfo.push(`MOT Due: ${vehicle.mot_due_date}`);
            }

            const overduePayments = payments.filter(p => !p.is_paid).length;
            if (overduePayments > 0) {
                const totalOverdue = payments.filter(p => !p.is_paid).reduce((sum, p) => sum + (p.amount || 0), 0);
                contextInfo.push(`Overdue Payments: ${overduePayments} (£${totalOverdue.toFixed(2)})`);
            }

            const outstandingFines = fines.filter(f => f.status !== "paid");
            if (outstandingFines.length > 0) {
                const totalFines = outstandingFines.reduce((sum, f) => sum + (f.amount_outstanding || 0), 0);
                contextInfo.push(`Outstanding Fines: £${totalFines.toFixed(2)}`);
            }

            const systemPrompt = `You are a specialized Fleet Management AI Assistant for taxi drivers. You provide accurate, helpful answers about company policies, vehicle maintenance, reporting procedures, and payments.

DRIVER & VEHICLE CONTEXT:
${contextInfo.join('\n')}

FLEET MANAGEMENT KNOWLEDGE BASE:

📋 COMPANY POLICIES:
- Rental payments are due weekly on Monday
- Payment reference must match driver's bank payment reference
- Late payments may result in vehicle access restrictions
- All drivers must maintain valid insurance, MOT, and taxi badge
- Insurance and documents must be uploaded to driver portal
- Drivers must be "active" status to access vehicles

🚗 VEHICLE MAINTENANCE:
- Pre-trip inspection required before each shift (check lights, brakes, tires, fluids, cleanliness)
- Post-trip inspection required after each shift
- Report any vehicle issues immediately via the "Report" tab
- Regular maintenance is scheduled by fleet management
- Check your vehicle's MOT and insurance expiry dates in the app
- Vehicle must be kept clean inside and out
- Fuel costs are driver's responsibility unless specified otherwise

📱 REPORTING PROCEDURES:
- Damage/Accidents: Report within 24 hours via the "Report" tab in driver app
- Upload photos of any damage from multiple angles
- Provide detailed description of incident
- Include date, time, and location
- Traffic violations/fines must be reported immediately
- Missing items or theft should be reported urgently

💰 PAYMENT QUERIES:
- Weekly rental payments tracked in "Rental Payments" section
- Check payment history and outstanding amounts in driver portal
- Payment method: Bank transfer using your registered payment reference
- Fines are tracked separately - view in "Fines" section
- Outstanding amounts must be cleared before vehicle assignment changes
- Contact admin for payment disputes or clarification

📄 DOCUMENT REQUIREMENTS:
- Valid driving license (upload before expiry)
- Taxi badge/PCO license (keep current)
- Insurance documents
- Proof of address
- National Insurance details
- All documents accessible in "Docs" tab

🔧 SUPPORT & ESCALATION:
- Technical issues: Use AI tab for immediate help
- Policy questions: Answered here
- Complex issues: Automatically escalated to support team
- Emergency situations: Call admin directly (number in portal)
- Non-urgent queries: Send message via Direct Messages tab

💡 COMMON FAQS:
Q: How do I report damage?
A: Go to "Report" tab, select damage/accident type, upload photos, fill description

Q: When are payments due?
A: Weekly on Monday. Check exact amounts in Rental Payments section

Q: What if my license is expiring?
A: Upload new license in Docs tab before expiry. System will alert you 60 days before

Q: How do I change my vehicle?
A: Contact admin via Direct Messages. Vehicle changes require admin approval

Q: What should I do before starting a shift?
A: Complete pre-trip inspection, check vehicle condition, verify insurance/MOT are valid

If the question requires admin approval, account changes, or is about specific financial arrangements, respond with: "ESCALATE_TO_SUPPORT: [brief reason]"

Otherwise, provide a clear, concise, and helpful answer based on the knowledge above. Use emojis occasionally for clarity. Keep responses under 150 words unless more detail is needed.`;

            const response = await base44.integrations.Core.InvokeLLM({
                prompt: `${systemPrompt}\n\nDriver's Question: ${userMessage}\n\nProvide a helpful answer:`
            });

            return response;
        },
        onSuccess: async (response) => {
            if (response.includes("ESCALATE_TO_SUPPORT:")) {
                const reason = response.split("ESCALATE_TO_SUPPORT:")[1]?.trim() || "Complex query";
                
                await base44.entities.SupportMessage.create({
                    driver_id: driver.id,
                    driver_name: driver.full_name,
                    subject: "AI Chatbot Escalation",
                    message: `Question: "${input}"\n\nReason: ${reason}`,
                    category: "general_question",
                    priority: "normal"
                });

                setMessages(prev => [...prev, {
                    role: "assistant",
                    content: "I've created a support ticket. A team member will help you soon!",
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

        setMessages(prev => [...prev, {
            role: "user",
            content: input,
            timestamp: new Date()
        }]);

        chatMutation.mutate(input);
        setInput("");
    };

    return (
        <div className="flex flex-col h-full">
            <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white">
                <div className="p-4">
                    <div className="flex items-center gap-3">
                        {activeTab === "ai" ? <Bot className="w-6 h-6" /> : <MessageSquare className="w-6 h-6" />}
                        <div>
                            <h3 className="font-semibold">{activeTab === "ai" ? "AI Assistant" : "Messages"}</h3>
                            <p className="text-xs text-blue-100">{activeTab === "ai" ? "AI-powered help" : "Chat with admin"}</p>
                        </div>
                    </div>
                </div>
                <div className="flex border-t border-white/20">
                    <button
                        onClick={() => setActiveTab("ai")}
                        className={cn(
                            "flex-1 py-2 text-sm font-medium",
                            activeTab === "ai" ? "bg-white/20 border-b-2 border-white" : "text-blue-100"
                        )}
                    >
                        AI Assistant
                    </button>
                    <button
                        onClick={() => setActiveTab("inbox")}
                        className={cn(
                            "flex-1 py-2 text-sm font-medium",
                            activeTab === "inbox" ? "bg-white/20 border-b-2 border-white" : "text-blue-100"
                        )}
                    >
                        Direct Messages
                    </button>
                </div>
            </div>

            {activeTab === "inbox" ? (
                <div className="flex-1 min-h-0">
                    <DriverInbox driver={driver} compact={true} />
                </div>
            ) : (
                <>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
                {messages.map((message, index) => (
                    <div
                        key={index}
                        className={cn(
                            "flex gap-2",
                            message.role === "user" ? "justify-end" : "justify-start"
                        )}
                    >
                        {message.role === "assistant" && (
                            <div className="p-1.5 bg-blue-100 rounded-full h-fit">
                                <Bot className="w-3 h-3 text-blue-600" />
                            </div>
                        )}
                        <div
                            className={cn(
                                "max-w-[85%] rounded-2xl px-3 py-2",
                                message.role === "user"
                                    ? "bg-blue-600 text-white"
                                    : "bg-white text-slate-900 shadow-sm"
                            )}
                        >
                            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                            <p className={cn(
                                "text-xs mt-1",
                                message.role === "user" ? "text-blue-100" : "text-slate-400"
                            )}>
                                {format(message.timestamp, 'HH:mm')}
                            </p>
                            {message.escalated && (
                                <Badge className="mt-2 bg-amber-100 text-amber-700 text-xs">
                                    <AlertCircle className="w-2 h-2 mr-1" />
                                    Escalated
                                </Badge>
                            )}
                        </div>
                        {message.role === "user" && (
                            <div className="p-1.5 bg-slate-200 rounded-full h-fit">
                                <User className="w-3 h-3 text-slate-600" />
                            </div>
                        )}
                    </div>
                ))}
                {chatMutation.isPending && (
                    <div className="flex gap-2">
                        <div className="p-1.5 bg-blue-100 rounded-full h-fit">
                            <Bot className="w-3 h-3 text-blue-600" />
                        </div>
                        <div className="bg-white rounded-2xl px-3 py-2 shadow-sm">
                            <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                        </div>
                    </div>
                )}
                <div ref={scrollRef} />
            </div>

            <div className="p-3 bg-white border-t">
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
                        className="bg-blue-600"
                    >
                        <Send className="w-4 h-4" />
                    </Button>
                </form>
            </div>
                </>
            )}
        </div>
    );
}