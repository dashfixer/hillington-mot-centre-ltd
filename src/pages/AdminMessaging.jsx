import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MessageSquare, Search, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import AdminMessaging from "@/components/messaging/AdminMessaging";

export default function AdminMessagingPage() {
    const [selectedDriver, setSelectedDriver] = useState(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [user, setUser] = useState(null);

    useEffect(() => {
        base44.auth.me().then(setUser);
    }, []);

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => base44.entities.Driver.list()
    });

    const { data: allMessages = [] } = useQuery({
        queryKey: ['all-messages'],
        queryFn: () => base44.entities.DirectMessage.list(),
        refetchInterval: 5000
    });

    // Get conversations grouped by driver with unread counts
    const conversations = drivers.map(driver => {
        const driverMessages = allMessages.filter(m => m.driver_id === driver.id);
        const lastMessage = driverMessages.sort((a, b) => 
            new Date(b.created_date) - new Date(a.created_date)
        )[0];
        const unreadCount = driverMessages.filter(m => 
            m.sender_type === "driver" && !m.is_read
        ).length;

        return {
            driver,
            lastMessage,
            unreadCount,
            messageCount: driverMessages.length
        };
    }).sort((a, b) => {
          // Sort by unread first, then by last message time
          if (a.unreadCount !== b.unreadCount) {
              return b.unreadCount - a.unreadCount;
          }
          if (!a.lastMessage) return 1;
          if (!b.lastMessage) return -1;
          return new Date(b.lastMessage.created_date) - new Date(a.lastMessage.created_date);
      });

    const filteredConversations = conversations.filter(conv =>
        conv.driver.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        conv.driver.email?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const totalUnread = conversations.reduce((sum, conv) => sum + conv.unreadCount, 0);

    return (
        <div className="min-h-screen bg-slate-50 p-6">
            <div className="max-w-7xl mx-auto">
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900">Driver Messages</h1>
                        <p className="text-slate-500 mt-1">Real-time conversations with drivers</p>
                    </div>
                    {totalUnread > 0 && (
                        <Badge className="bg-red-500 text-white text-lg px-4 py-2">
                            {totalUnread} unread
                        </Badge>
                    )}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Conversations List */}
                    <Card className="lg:col-span-1 border-0 shadow-sm">
                        <CardContent className="p-4">
                            <div className="mb-4">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search drivers..."
                                        className="pl-10"
                                    />
                                </div>
                            </div>

                            <ScrollArea className="h-[calc(100vh-250px)]">
                                <div className="space-y-2">
                                {filteredConversations.length === 0 && drivers.length === 0 ? (
                                    <div className="text-center py-12 text-slate-400">
                                        <MessageSquare className="w-12 h-12 mx-auto mb-2" />
                                        <p>No drivers found</p>
                                    </div>
                                ) : filteredConversations.length === 0 && searchQuery ? (
                                    <div className="text-center py-12 text-slate-400">
                                        <Search className="w-12 h-12 mx-auto mb-2" />
                                        <p>No drivers match your search</p>
                                    </div>
                                ) : (
                                    <>
                                        {filteredConversations.map(conv => (
                                            <button
                                                key={conv.driver.id}
                                                onClick={() => setSelectedDriver(conv.driver)}
                                                className={cn(
                                                    "w-full text-left p-3 rounded-lg transition-colors",
                                                    selectedDriver?.id === conv.driver.id
                                                        ? "bg-blue-50 border-2 border-blue-200"
                                                        : "bg-slate-50 hover:bg-slate-100 border-2 border-transparent"
                                                )}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2 bg-blue-100 rounded-full">
                                                        <User className="w-4 h-4 text-blue-600" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <p className="font-semibold text-slate-900 truncate">
                                                                {conv.driver.full_name}
                                                            </p>
                                                            {conv.unreadCount > 0 && (
                                                                <Badge className="bg-red-500 text-white text-xs">
                                                                    {conv.unreadCount}
                                                                </Badge>
                                                            )}
                                                        </div>
                                                        {conv.lastMessage && (
                                                            <>
                                                                <p className="text-sm text-slate-600 truncate">
                                                                    {conv.lastMessage.sender_type === "admin" ? "You: " : ""}
                                                                    {conv.lastMessage.message}
                                                                </p>
                                                                <p className="text-xs text-slate-400 mt-1">
                                                                    {format(new Date(conv.lastMessage.created_date), 'MMM dd, HH:mm')}
                                                                </p>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </button>
                                        ))}
                                        
                                        {/* Show all drivers even without messages */}
                                        {drivers
                                            .filter(d => !conversations.find(c => c.driver.id === d.id))
                                            .filter(d => 
                                                d.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                                d.email?.toLowerCase().includes(searchQuery.toLowerCase())
                                            )
                                            .map(driver => (
                                            <button
                                                key={driver.id}
                                                onClick={() => setSelectedDriver(driver)}
                                                className={cn(
                                                    "w-full text-left p-3 rounded-lg transition-colors",
                                                    selectedDriver?.id === driver.id
                                                        ? "bg-blue-50 border-2 border-blue-200"
                                                        : "bg-slate-50 hover:bg-slate-100 border-2 border-transparent"
                                                )}
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2 bg-slate-200 rounded-full">
                                                        <User className="w-4 h-4 text-slate-600" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-semibold text-slate-900 truncate">
                                                            {driver.full_name}
                                                        </p>
                                                        <p className="text-sm text-slate-500">
                                                            Start conversation
                                                        </p>
                                                    </div>
                                                </div>
                                            </button>
                                        ))}
                                    </>
                                )}
                                </div>
                            </ScrollArea>
                        </CardContent>
                    </Card>

                    {/* Chat Area */}
                    <div className="lg:col-span-2">
                        {selectedDriver ? (
                            <AdminMessaging driver={selectedDriver} adminUser={user} />
                        ) : (
                            <Card className="border-0 shadow-sm h-[600px] flex items-center justify-center">
                                <div className="text-center text-slate-400">
                                    <MessageSquare className="w-16 h-16 mx-auto mb-3" />
                                    <p className="text-lg">Select a conversation</p>
                                    <p className="text-sm">Choose a driver to start messaging</p>
                                </div>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}