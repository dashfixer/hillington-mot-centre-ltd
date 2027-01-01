import { useState, useRef, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
    Bot, Send, Upload, X, Loader2, Image, Trash2,
    Lightbulb, Wrench, AlertTriangle, ChevronDown, ChevronUp, Globe, Zap
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";

const SUGGESTED_PROMPTS = [
    "Decode this fault code and explain likely causes",
    "Search for common known faults and TSBs for this vehicle",
    "Are there any active recalls for this vehicle?",
    "What parts and tools do I need for this repair?",
    "Is this fault safety critical? Should the vehicle be taken off the road?"
];

const QUICK_ACTIONS = [
    {
        label: "Decode OBD Code",
        icon: "🔍",
        example: "fault code (e.g. P0300)",
        build: (v) => `Search live sources and decode OBD-II fault code ${v}. Give the official definition, the most likely causes on UK vehicles, the diagnostic steps to confirm it, and the repair procedure. Cite your sources.`
    },
    {
        label: "Recall Check",
        icon: "⚠️",
        example: "reg or VIN (e.g. SD70XYB)",
        build: (v) => `Search for active manufacturer recalls, safety recalls and technical service bulletins (TSBs) for ${v} in the UK. List each one with its reference, what is affected and what the fix is. If there are none, say so clearly.`
    },
    {
        label: "Common Faults",
        icon: "🚗",
        example: "make and model (e.g. Ford Transit Custom 2019)",
        build: (v) => `Search for the most common known faults, weak points and TSBs for ${v}. Rank them by how often they occur, note the symptoms, and give typical UK repair costs. Cite your sources.`
    }
];

export default function MechanicAIAssistant({ mechanic }) {
    const [messages, setMessages] = useState([
        {
            role: "assistant",
            content: "Hello! I'm your AI mechanic assistant — with **live web search** enabled, so I can look up real fault codes, technical service bulletins, recalls, and vehicle-specific known issues as they're published.\n\n**To get started:**\n- 📷 Upload a photo of a chassis/VIN number, reg plate, or OBD fault code screen\n- 🔎 Type a fault code (e.g. P0300, U0100) and I'll decode it live\n- 🚗 Ask about common faults or recalls for any make/model\n- Describe a symptom or issue you're seeing"
        }
    ]);
    const [input, setInput] = useState("");
    const [images, setImages] = useState([]);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(false);
    const [showSuggestions, setShowSuggestions] = useState(true);
    const bottomRef = useRef(null);
    const fileRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, loading]);

    const handleImageUpload = async (e) => {
        const files = Array.from(e.target.files);
        if (!files.length) return;
        setUploading(true);
        try {
            const uploaded = [];
            for (const file of files) {
                const { file_url } = await base44.integrations.Core.UploadFile({ file });
                uploaded.push({ url: file_url, name: file.name });
            }
            setImages(prev => [...prev, ...uploaded]);
            toast.success(`${uploaded.length} image(s) attached`);
        } catch {
            toast.error("Failed to upload image");
        } finally {
            setUploading(false);
            e.target.value = "";
        }
    };

    const removeImage = (index) => {
        setImages(prev => prev.filter((_, i) => i !== index));
    };

    const sendMessage = async (text = input) => {
        if (!text.trim() && images.length === 0) return;
        const userMsg = { role: "user", content: text.trim(), images: [...images] };
        setMessages(prev => [...prev, userMsg]);
        setInput("");
        setImages([]);
        setLoading(true);
        setShowSuggestions(false);

        try {
            const imageUrls = userMsg.images.map(i => i.url);
            const conversationHistory = messages.map(m => `${m.role === "assistant" ? "Assistant" : "Mechanic"}: ${m.content}`).join("\n\n");

            const prompt = `You are an expert automotive mechanic AI assistant with LIVE WEB SEARCH access, helping a professional mechanic diagnose and fix vehicle faults in the UK.

Mechanic name: ${mechanic?.full_name || "Mechanic"}

Previous conversation:
${conversationHistory}

Mechanic's question: ${userMsg.content || "(See attached images)"}

${imageUrls.length > 0 ? `The mechanic has attached ${imageUrls.length} image(s) — analyse them carefully:
- If you can read a chassis/VIN number or registration plate, SEARCH THE WEB for common faults, technical service bulletins (TSBs), manufacturer recalls, and known issues for that exact vehicle.
- If you see OBD fault codes or diagnostic screens, SEARCH THE WEB for the official code definition, common causes, and repair procedures for each code.
- If you see damage or a component photo, identify the component and search for known failure modes and repair procedures.` : ""}

USE YOUR WEB SEARCH to look up:
- Official OBD-II fault code definitions and common causes
- Manufacturer technical service bulletins (TSBs) and recalls
- Known common faults for the specific make/model/year
- UK-specific resources (MOT failure reasons, DVSA guidance) where relevant
- Typical UK repair costs and parts availability

Please provide:
1. **Diagnosis** — a clear explanation of the fault, citing any real TSBs/recalls/known issues you found online (with source names)
2. **Likely root causes** — most probable first
3. **Step-by-step repair procedure** or next diagnostic steps
4. **Parts/tools needed** — with rough UK pricing if available
5. **Safety considerations** — whether the vehicle should be kept off the road
6. **Repair difficulty** — Easy/Medium/Hard and approximate time
7. **Sources** — list the websites/resources you referenced

Be specific, practical and use professional mechanic terminology. Format your response clearly with headings. Always cite where you got real-world information from.`;

            const response = await base44.integrations.Core.InvokeLLM({
                prompt,
                file_urls: imageUrls.length > 0 ? imageUrls : undefined,
                add_context_from_internet: true,
                model: "gemini_3_1_pro"
            });

            setMessages(prev => [...prev, { role: "assistant", content: response }]);
        } catch (err) {
            toast.error("AI request failed: " + err.message);
            setMessages(prev => [...prev, {
                role: "assistant",
                content: "Sorry, I encountered an error processing your request. Please try again."
            }]);
        } finally {
            setLoading(false);
        }
    };

    const runQuickAction = (action) => {
        const value = input.trim();
        if (!value) {
            toast.info(`Type the ${action.example} above, then tap ${action.label}`);
            inputRef.current?.focus();
            return;
        }
        sendMessage(action.build(value));
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <div className="flex flex-col h-[calc(100vh-200px)] min-h-[500px]">
            <Card className="flex flex-col flex-1 border-0 shadow-lg overflow-hidden">
                <CardHeader className="bg-gradient-to-r from-indigo-900 to-slate-800 text-white py-3 px-5 flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-indigo-600 rounded-xl">
                            <Bot className="w-5 h-5" />
                        </div>
                        <div>
                            <CardTitle className="text-base">AI Mechanic Assistant</CardTitle>
                            <p className="text-indigo-200 text-xs mt-0.5">Upload fault codes or chassis photos for instant diagnosis</p>
                        </div>
                        <Badge className="ml-auto bg-emerald-600 text-white border-0 text-xs">
                            <Globe className="w-3 h-3 mr-1" /> Live Web Search
                        </Badge>
                    </div>
                </CardHeader>

                {/* Messages */}
                <CardContent className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={cn("flex gap-3", msg.role === "user" ? "justify-end" : "justify-start")}>
                            {msg.role === "assistant" && (
                                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 mt-1">
                                    <Bot className="w-4 h-4 text-indigo-600" />
                                </div>
                            )}
                            <div className={cn("max-w-[85%] rounded-2xl px-4 py-3", msg.role === "user" ? "bg-slate-800 text-white" : "bg-white border border-slate-200 shadow-sm")}>
                                {msg.images?.length > 0 && (
                                    <div className="flex flex-wrap gap-2 mb-2">
                                        {msg.images.map((img, i) => (
                                            <img key={i} src={img.url} alt={img.name} className="h-20 w-20 object-cover rounded-lg border border-slate-300" />
                                        ))}
                                    </div>
                                )}
                                {msg.role === "assistant" ? (
                                    <ReactMarkdown
                                        className="text-sm prose prose-sm prose-slate max-w-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0"
                                        components={{
                                            h1: ({ children }) => <h1 className="text-base font-bold mt-3 mb-1 text-slate-900">{children}</h1>,
                                            h2: ({ children }) => <h2 className="text-sm font-bold mt-3 mb-1 text-slate-800">{children}</h2>,
                                            h3: ({ children }) => <h3 className="text-sm font-semibold mt-2 mb-1 text-slate-700">{children}</h3>,
                                            strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
                                            ul: ({ children }) => <ul className="my-1 ml-4 list-disc space-y-0.5">{children}</ul>,
                                            ol: ({ children }) => <ol className="my-1 ml-4 list-decimal space-y-0.5">{children}</ol>,
                                            li: ({ children }) => <li className="text-slate-700">{children}</li>,
                                            p: ({ children }) => <p className="my-1 text-slate-700 leading-relaxed">{children}</p>,
                                            code: ({ children }) => <code className="px-1 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-mono">{children}</code>,
                                        }}
                                    >
                                        {msg.content}
                                    </ReactMarkdown>
                                ) : (
                                    <p className="text-sm leading-relaxed">{msg.content}</p>
                                )}
                            </div>
                        </div>
                    ))}

                    {loading && (
                        <div className="flex gap-3 justify-start">
                            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                                <Bot className="w-4 h-4 text-indigo-600" />
                            </div>
                            <div className="bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm flex items-center gap-2">
                                <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                                <span className="text-sm text-slate-500">Analysing...</span>
                            </div>
                        </div>
                    )}
                    <div ref={bottomRef} />
                </CardContent>

                {/* Quick actions + Suggestions */}
                {showSuggestions && (
                    <div className="px-4 pb-2 bg-white border-t border-slate-100">
                        <button
                            onClick={() => setShowSuggestions(false)}
                            className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 mt-2 mb-1"
                        >
                            <Lightbulb className="w-3 h-3" /> Suggested questions
                            <ChevronDown className="w-3 h-3 ml-auto" />
                        </button>
                        <div className="flex flex-wrap gap-1.5 pb-2">
                            {SUGGESTED_PROMPTS.map((p, i) => (
                                <button
                                    key={i}
                                    onClick={() => sendMessage(p)}
                                    className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-full transition-colors"
                                >
                                    {p}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Quick actions — one-click live searches */}
                <div className="px-4 py-2 bg-white border-t border-slate-100">
                    <div className="flex flex-wrap gap-1.5">
                        {QUICK_ACTIONS.map((a, i) => (
                            <button
                                key={i}
                                onClick={() => runQuickAction(a)}
                                disabled={loading || uploading}
                                title={`Search for the ${a.example} typed above`}
                                className="text-xs bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-full transition-colors flex items-center gap-1"
                            >
                                <Zap className="w-3 h-3" /> {a.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Image previews */}
                {images.length > 0 && (
                    <div className="flex flex-wrap gap-2 px-4 py-2 bg-white border-t border-slate-100">
                        {images.map((img, i) => (
                            <div key={i} className="relative group">
                                <img src={img.url} alt={img.name} className="h-14 w-14 object-cover rounded-lg border border-slate-300" />
                                <button
                                    onClick={() => removeImage(i)}
                                    className="absolute -top-1 -right-1 p-0.5 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                                >
                                    <X className="w-2.5 h-2.5" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {/* Input area */}
                <div className="p-4 bg-white border-t border-slate-200 flex-shrink-0">
                    <div className="flex gap-2 items-end">
                        <div className="flex-1">
                            <Textarea
                                ref={inputRef}
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Describe the fault, enter a fault code (e.g. P0300), or ask a question..."
                                rows={2}
                                className="resize-none text-sm"
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <input
                                ref={fileRef}
                                type="file"
                                accept="image/*"
                                multiple
                                capture="environment"
                                className="hidden"
                                onChange={handleImageUpload}
                            />
                            <Button
                                variant="outline"
                                size="icon"
                                onClick={() => fileRef.current?.click()}
                                disabled={uploading}
                                title="Upload photo of chassis number or fault code"
                                className="border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                            >
                                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Image className="w-4 h-4" />}
                            </Button>
                            <Button
                                size="icon"
                                onClick={() => sendMessage()}
                                disabled={loading || uploading || (!input.trim() && images.length === 0)}
                                className="bg-indigo-700 hover:bg-indigo-800"
                            >
                                <Send className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                    <p className="text-xs text-slate-400 mt-1.5 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
                        AI guidance is advisory only. Always verify with official service data before carrying out repairs.
                    </p>
                </div>
            </Card>
        </div>
    );
}