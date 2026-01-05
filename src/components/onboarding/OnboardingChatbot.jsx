import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Send, Loader2, Bot, User, X, Minimize2, Maximize2 } from "lucide-react";
import { cn } from "@/lib/utils";

export default function OnboardingChatbot({ driverName, onboardingProgress }) {
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content: `Hi ${driverName || 'there'}! 👋 I'm your onboarding assistant. I'm here to help you through the process. You can ask me about:\n\n• Required documents\n• Company policies\n• Vehicle assignment\n• Portal access\n• Payment schedules\n\nWhat would you like to know?`
        }
    ]);
    const [input, setInput] = useState("");
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(true);
    const [isMinimized, setIsMinimized] = useState(false);
    const scrollRef = useRef(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const sendMessage = async () => {
        if (!input.trim() || loading) return;

        const userMessage = input.trim();
        setInput("");
        setMessages(prev => [...prev, { role: "user", content: userMessage }]);
        setLoading(true);

        try {
            const context = `You are a helpful onboarding assistant for a taxi rental fleet management company. 
            
Current onboarding progress:
- Documents uploaded: ${onboardingProgress?.documents_uploaded ? 'Yes' : 'No'}
- Policies reviewed: ${onboardingProgress?.company_policies_reviewed ? 'Yes' : 'No'}
- System access: ${onboardingProgress?.system_access_granted ? 'Yes' : 'No'}
- Vehicle assigned: ${onboardingProgress?.first_vehicle_assigned ? 'Yes' : 'No'}

Driver name: ${driverName}

Common topics:
1. Required Documents: UK driving licence, taxi badge/PCO licence, proof of address, DBS check
2. Company Policies: Safety procedures, vehicle care, rental terms, payment schedule
3. Vehicle Assignment: Process takes 1-2 days after document verification
4. Portal Access: Driver dashboard for payments, maintenance, messaging
5. Payment Schedule: Weekly rental payments, excess insurance, damage reporting
6. Insurance: Comprehensive cover included, excess applies for damages

Answer the driver's question helpfully and concisely. If they ask about specific details you don't know, suggest they contact HR or check the driver portal.`;

            const response = await base44.integrations.Core.InvokeLLM({
                prompt: `${context}\n\nDriver's question: ${userMessage}\n\nProvide a helpful, friendly response.`,
            });

            setMessages(prev => [...prev, { role: "assistant", content: response }]);
        } catch (error) {
            console.error("Chat error:", error);
            setMessages(prev => [...prev, { 
                role: "assistant", 
                content: "Sorry, I'm having trouble responding right now. Please try again or contact HR for assistance." 
            }]);
        } finally {
            setLoading(false);
        }
    };

    const quickQuestions = [
        "What documents do I need?",
        "How does vehicle assignment work?",
        "What are the payment terms?",
        "How do I access the portal?"
    ];

    if (!isOpen) {
        return (
            <Button
                onClick={() => setIsOpen(true)}
                className="fixed bottom-6 right-6 rounded-full w-14 h-14 shadow-lg bg-blue-600 hover:bg-blue-700"
                size="icon"
            >
                <MessageSquare className="w-6 h-6" />
            </Button>
        );
    }

    if (isMinimized) {
        return (
            <Card className="fixed bottom-6 right-6 w-80 shadow-xl border-2 border-blue-200">
                <div className="p-4 bg-blue-600 text-white flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Bot className="w-5 h-5" />
                        <span className="font-semibold">Onboarding Assistant</span>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-white hover:bg-blue-700"
                            onClick={() => setIsMinimized(false)}
                        >
                            <Maximize2 className="w-4 h-4" />
                        </Button>
                        <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-white hover:bg-blue-700"
                            onClick={() => setIsOpen(false)}
                        >
                            <X className="w-4 h-4" />
                        </Button>
                    </div>
                </div>
            </Card>
        );
    }

    return (
        <Card className="fixed bottom-6 right-6 w-96 h-[600px] shadow-xl border-2 border-blue-200 flex flex-col">
            {/* Header */}
            <div className="p-4 bg-blue-600 text-white flex items-center justify-between rounded-t-lg">
                <div className="flex items-center gap-2">
                    <Bot className="w-5 h-5" />
                    <div>
                        <p className="font-semibold">Onboarding Assistant</p>
                        <p className="text-xs text-blue-100">Ask me anything</p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-white hover:bg-blue-700"
                        onClick={() => setIsMinimized(true)}
                    >
                        <Minimize2 className="w-4 h-4" />
                    </Button>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-white hover:bg-blue-700"
                        onClick={() => setIsOpen(false)}
                    >
                        <X className="w-4 h-4" />
                    </Button>
                </div>
            </div>

            {/* Messages */}
            <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                <div className="space-y-4">
                    {messages.map((msg, idx) => (
                        <div
                            key={idx}
                            className={cn(
                                "flex gap-3",
                                msg.role === "user" ? "justify-end" : "justify-start"
                            )}
                        >
                            {msg.role === "assistant" && (
                                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                                    <Bot className="w-4 h-4 text-blue-600" />
                                </div>
                            )}
                            <div
                                className={cn(
                                    "max-w-[75%] rounded-lg px-4 py-2 text-sm",
                                    msg.role === "user"
                                        ? "bg-blue-600 text-white"
                                        : "bg-slate-100 text-slate-900"
                                )}
                            >
                                <p className="whitespace-pre-wrap">{msg.content}</p>
                            </div>
                            {msg.role === "user" && (
                                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                                    <User className="w-4 h-4 text-slate-600" />
                                </div>
                            )}
                        </div>
                    ))}
                    {loading && (
                        <div className="flex gap-3">
                            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
                                <Bot className="w-4 h-4 text-blue-600" />
                            </div>
                            <div className="bg-slate-100 rounded-lg px-4 py-2">
                                <Loader2 className="w-4 h-4 animate-spin text-slate-600" />
                            </div>
                        </div>
                    )}
                </div>
            </ScrollArea>

            {/* Quick Questions */}
            {messages.length === 1 && (
                <div className="px-4 pb-2">
                    <p className="text-xs text-slate-500 mb-2">Quick questions:</p>
                    <div className="flex flex-wrap gap-2">
                        {quickQuestions.map((q, idx) => (
                            <Badge
                                key={idx}
                                variant="outline"
                                className="cursor-pointer hover:bg-blue-50 text-xs"
                                onClick={() => {
                                    setInput(q);
                                    setTimeout(() => sendMessage(), 100);
                                }}
                            >
                                {q}
                            </Badge>
                        ))}
                    </div>
                </div>
            )}

            {/* Input */}
            <div className="p-4 border-t">
                <div className="flex gap-2">
                    <Input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                        placeholder="Ask a question..."
                        disabled={loading}
                    />
                    <Button
                        onClick={sendMessage}
                        disabled={loading || !input.trim()}
                        size="icon"
                        className="bg-blue-600 hover:bg-blue-700"
                    >
                        <Send className="w-4 h-4" />
                    </Button>
                </div>
            </div>
        </Card>
    );
}