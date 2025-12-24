import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
    ArrowLeft, Search, Filter, Mail, MessageSquare,
    CheckCircle, XCircle, Clock, Calendar
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

import NotificationStats from "@/components/notifications/NotificationStats";

const NotificationLog = base44.entities.NotificationLog;

export default function NotificationHistoryPage() {
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [methodFilter, setMethodFilter] = useState("all");

    const { data: logs = [], isLoading } = useQuery({
        queryKey: ['notification-logs'],
        queryFn: () => NotificationLog.list('-created_date')
    });

    const statusColors = {
        sent: "bg-green-100 text-green-700 border-green-200",
        failed: "bg-red-100 text-red-700 border-red-200",
        pending: "bg-amber-100 text-amber-700 border-amber-200"
    };

    const statusIcons = {
        sent: CheckCircle,
        failed: XCircle,
        pending: Clock
    };

    const filteredLogs = logs.filter(log => {
        const matchesSearch = log.subject?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            log.message?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            log.recipient?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === "all" || log.status === statusFilter;
        const matchesMethod = methodFilter === "all" || log.method === methodFilter;
        return matchesSearch && matchesStatus && matchesMethod;
    });

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link to={createPageUrl("NotificationSettings")}>
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                                Notification History
                            </h1>
                            <p className="text-slate-500 mt-1">
                                View all sent notifications and alerts
                            </p>
                        </div>
                    </div>
                </div>

                {/* Stats */}
                <div className="mb-6">
                    <NotificationStats logs={logs} />
                </div>

                {/* Filters */}
                <Card className="p-4 mb-6 bg-white border-0 shadow-sm">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Search notifications..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10"
                            />
                        </div>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="sent">Sent</SelectItem>
                                <SelectItem value="failed">Failed</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={methodFilter} onValueChange={setMethodFilter}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Method" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Methods</SelectItem>
                                <SelectItem value="email">Email</SelectItem>
                                <SelectItem value="sms">SMS</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </Card>

                {/* Notifications List */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
                    </div>
                ) : filteredLogs.length === 0 ? (
                    <Card className="p-12 text-center bg-white border-0 shadow-sm">
                        <Mail className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No notifications found</h3>
                        <p className="text-slate-500">
                            {searchTerm || statusFilter !== "all" || methodFilter !== "all"
                                ? "Try adjusting your filters"
                                : "Notifications will appear here once they are sent"
                            }
                        </p>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {filteredLogs.map(log => {
                            const StatusIcon = statusIcons[log.status];
                            return (
                                <Card key={log.id} className="p-5 bg-white border-0 shadow-sm hover:shadow-md transition-shadow">
                                    <div className="flex items-start gap-4">
                                        <div className={cn(
                                            "p-3 rounded-xl",
                                            log.method === "email" ? "bg-blue-100" : "bg-green-100"
                                        )}>
                                            {log.method === "email" ? (
                                                <Mail className={cn(
                                                    "w-5 h-5",
                                                    log.method === "email" ? "text-blue-600" : "text-green-600"
                                                )} />
                                            ) : (
                                                <MessageSquare className="w-5 h-5 text-green-600" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap mb-2">
                                                <h3 className="font-semibold text-slate-900">
                                                    {log.subject || log.notification_type?.replace(/_/g, ' ')}
                                                </h3>
                                                <Badge className={cn("border font-medium", statusColors[log.status])}>
                                                    <StatusIcon className="w-3 h-3 mr-1" />
                                                    {log.status}
                                                </Badge>
                                                <Badge variant="outline" className="text-xs">
                                                    {log.method === "email" ? "📧 Email" : "💬 SMS"}
                                                </Badge>
                                            </div>
                                            <p className="text-sm text-slate-600 mb-2 line-clamp-2">
                                                {log.message}
                                            </p>
                                            <div className="flex items-center gap-4 text-xs text-slate-500">
                                                <span className="flex items-center gap-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {format(new Date(log.created_date), "dd MMM yyyy, HH:mm")}
                                                </span>
                                                <span>To: {log.recipient}</span>
                                                {log.error_message && (
                                                    <span className="text-red-600">Error: {log.error_message}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}