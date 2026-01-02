import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Send, User, UserCircle, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { toast } from "sonner";

export default function DriverInbox({ driver, compact = false }) {
    const [message, setMessage] = useState("");
    const [threadId] = useState(() => `thread-${driver.id}`);
    const queryClient = useQueryClient();
    const scrollRef = useRef(null);

    const { data: messages = [], isLoading } = useQuery({
        queryKey: ['direct-messages', driver.id],
        queryFn: async () => {
            const msgs = await base44.entities.DirectMessage.filter({ driver_id: driver.id });
            return msgs.sort((a, b) => new Date(a.created_date) - new Date(b.created_date));
        },
        refetchInterval: 5000 // Poll every 5 seconds for real-time updates
    });

    // Mark messages as read when viewed
    useEffect(() => {
        const unreadAdminMessages = messages.filter(m => 
            m.sender_type === "admin" && !m.is_read
        );
        
        if (unreadAdminMessages.length > 0) {
            unreadAdminMessages.forEach(msg => {
                base44.entities.DirectMessage.update(msg.id, {
                    is_read: true,
                    read_at: new Date().toISOString()
                });
            });
            queryClient.invalidateQueries({ queryKey: ['direct-messages'] });
            queryClient.invalidateQueries({ queryKey: ['unread-messages'] });
        }
    }, [messages]);

    // Auto scroll to bottom
    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [messages]);

    const sendMessageMutation = useMutation({
        mutationFn: async (messageText) => {
            const newMessage = await base44.entities.DirectMessage.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                sender_type: "driver",
                sender_name: driver.full_name,
                message: messageText,
                thread_id: threadId,
                is_read: false
            });

            // Create notification for admin
            await base44.entities.DriverNotification.create({
                driver_id: driver.id,
                driver_email: driver.email,
                notification_type: "general",
                title: `New message from ${driver.full_name}`,
                message: messageText.substring(0, 100),
                priority: "normal"
            });

            return newMessage;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['direct-messages'] });
            setMessage("");
            toast.success("Message sent");
        }
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!message.trim() || sendMessageMutation.isPending) return;
        sendMessageMutation.mutate(message);
    };

    const unreadCount = messages.filter(m => m.sender_type === "admin" && !m.is_read).length;

    return (
        <Card className={cn("border-0 shadow-sm flex flex-col", compact ? "h-[500px]" : "h-[600px]")}>
            <CardHeader className="border-b">
                <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-blue-600" />
                        Messages
                    </div>
                    {unreadCount > 0 && (
                        <Badge className="bg-red-500 text-white">
                            {unreadCount} new
                        </Badge>
                    )}
                </CardTitle>
            </CardHeader>
            
            <CardContent className="flex-1 flex flex-col p-0 min-h-0">
                <ScrollArea className="flex-1 p-4" ref={scrollRef}>
                    {isLoading ? (
                        <div className="flex items-center justify-center h-full">
                            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                        </div>
                    ) : messages.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-slate-400">
                            <MessageSquare className="w-12 h-12 mb-2" />
                            <p>No messages yet</p>
                            <p className="text-sm">Start a conversation with your fleet admin</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {messages.map((msg, index) => {
                                const isDriver = msg.sender_type === "driver";
                                const showDateDivider = index === 0 || 
                                    format(new Date(messages[index - 1].created_date), 'yyyy-MM-dd') !== 
                                    format(new Date(msg.created_date), 'yyyy-MM-dd');

                                return (
                                    <div key={msg.id}>
                                        {showDateDivider && (
                                            <div className="flex items-center gap-3 my-4">
                                                <div className="flex-1 h-px bg-slate-200" />
                                                <span className="text-xs text-slate-500">
                                                    {format(new Date(msg.created_date), 'MMM dd, yyyy')}
                                                </span>
                                                <div className="flex-1 h-px bg-slate-200" />
                                            </div>
                                        )}
                                        
                                        <div className={cn(
                                            "flex gap-3",
                                            isDriver ? "justify-end" : "justify-start"
                                        )}>
                                            {!isDriver && (
                                                <div className="p-2 bg-slate-100 rounded-full h-fit mt-1">
                                                    <UserCircle className="w-4 h-4 text-slate-600" />
                                                </div>
                                            )}
                                            
                                            <div className={cn(
                                                "max-w-[75%] rounded-2xl px-4 py-2",
                                                isDriver 
                                                    ? "bg-blue-600 text-white" 
                                                    : "bg-slate-100 text-slate-900"
                                            )}>
                                                {!isDriver && (
                                                    <p className="text-xs font-medium text-slate-600 mb-1">
                                                        {msg.sender_name || "Fleet Admin"}
                                                    </p>
                                                )}
                                                <p className="text-sm whitespace-pre-wrap break-words">
                                                    {msg.message}
                                                </p>
                                                <p className={cn(
                                                    "text-xs mt-1",
                                                    isDriver ? "text-blue-100" : "text-slate-500"
                                                )}>
                                                    {format(new Date(msg.created_date), 'HH:mm')}
                                                </p>
                                            </div>
                                            
                                            {isDriver && (
                                                <div className="p-2 bg-blue-100 rounded-full h-fit mt-1">
                                                    <User className="w-4 h-4 text-blue-600" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </ScrollArea>

                <div className="p-4 border-t bg-white">
                    <form onSubmit={handleSubmit} className="flex gap-2">
                        <Input
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder="Type your message..."
                            disabled={sendMessageMutation.isPending}
                            className="flex-1"
                        />
                        <Button 
                            type="submit" 
                            disabled={!message.trim() || sendMessageMutation.isPending}
                            size="icon"
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            {sendMessageMutation.isPending ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Send className="w-4 h-4" />
                            )}
                        </Button>
                    </form>
                    <p className="text-xs text-slate-500 mt-2 text-center">
                        Messages are monitored during office hours
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}