import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
    Bell, Check, Trash2, AlertCircle, Info, 
    Briefcase, Navigation as NavigationIcon, Megaphone, CheckCircle
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function NotificationCenter({ driverId, driverEmail }) {
    const [filter, setFilter] = useState("all");
    const queryClient = useQueryClient();

    const { data: notifications = [] } = useQuery({
        queryKey: ['driver-notifications', driverId],
        queryFn: () => base44.entities.DriverNotification.filter({ 
            driver_id: driverId 
        }),
        enabled: !!driverId
    });

    const markAsReadMutation = useMutation({
        mutationFn: (id) => base44.entities.DriverNotification.update(id, {
            is_read: true,
            read_at: new Date().toISOString()
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-notifications'] });
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.DriverNotification.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-notifications'] });
            toast.success("Notification deleted");
        }
    });

    const markAllAsReadMutation = useMutation({
        mutationFn: async () => {
            const unread = notifications.filter(n => !n.is_read);
            await Promise.all(unread.map(n => 
                base44.entities.DriverNotification.update(n.id, {
                    is_read: true,
                    read_at: new Date().toISOString()
                })
            ));
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-notifications'] });
            toast.success("All marked as read");
        }
    });

    const filteredNotifications = notifications
        .filter(n => filter === "all" || (filter === "unread" && !n.is_read))
        .sort((a, b) => new Date(b.created_date) - new Date(a.created_date));

    const unreadCount = notifications.filter(n => !n.is_read).length;

    const typeIcons = {
        job_assignment: Briefcase,
        route_change: NavigationIcon,
        company_update: Megaphone,
        maintenance_reminder: AlertCircle,
        document_expiry: AlertCircle,
        general: Info
    };

    const priorityColors = {
        urgent: "bg-red-100 text-red-700 border-red-300",
        high: "bg-amber-100 text-amber-700 border-amber-300",
        normal: "bg-blue-100 text-blue-700 border-blue-300",
        low: "bg-slate-100 text-slate-700 border-slate-300"
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <CardTitle className="flex items-center gap-2">
                            <Bell className="w-5 h-5 text-blue-600" />
                            Notifications
                        </CardTitle>
                        {unreadCount > 0 && (
                            <Badge className="bg-red-600">
                                {unreadCount}
                            </Badge>
                        )}
                    </div>
                    {unreadCount > 0 && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => markAllAsReadMutation.mutate()}
                            disabled={markAllAsReadMutation.isPending}
                        >
                            <CheckCircle className="w-3.5 h-3.5 mr-1" />
                            Mark All Read
                        </Button>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                <div className="flex gap-2 mb-4">
                    <Button
                        size="sm"
                        variant={filter === "all" ? "default" : "outline"}
                        onClick={() => setFilter("all")}
                    >
                        All ({notifications.length})
                    </Button>
                    <Button
                        size="sm"
                        variant={filter === "unread" ? "default" : "outline"}
                        onClick={() => setFilter("unread")}
                    >
                        Unread ({unreadCount})
                    </Button>
                </div>

                <ScrollArea className="h-[400px] pr-4">
                    {filteredNotifications.length === 0 ? (
                        <div className="text-center py-12">
                            <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-slate-600">
                                {filter === "unread" ? "No unread notifications" : "No notifications"}
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredNotifications.map(notification => {
                                const Icon = typeIcons[notification.notification_type] || Info;
                                return (
                                    <div
                                        key={notification.id}
                                        className={cn(
                                            "p-4 rounded-lg border-2 transition-all",
                                            notification.is_read 
                                                ? "bg-slate-50 border-slate-200" 
                                                : "bg-white border-blue-300"
                                        )}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className={cn(
                                                "p-2 rounded-lg flex-shrink-0",
                                                !notification.is_read ? "bg-blue-100" : "bg-slate-100"
                                            )}>
                                                <Icon className={cn(
                                                    "w-4 h-4",
                                                    !notification.is_read ? "text-blue-600" : "text-slate-600"
                                                )} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start justify-between gap-2 mb-1">
                                                    <p className={cn(
                                                        "font-semibold text-sm",
                                                        !notification.is_read ? "text-slate-900" : "text-slate-700"
                                                    )}>
                                                        {notification.title}
                                                    </p>
                                                    <Badge 
                                                        variant="outline" 
                                                        className={cn("text-xs", priorityColors[notification.priority])}
                                                    >
                                                        {notification.priority}
                                                    </Badge>
                                                </div>
                                                <p className="text-sm text-slate-600 mb-2">
                                                    {notification.message}
                                                </p>
                                                <div className="flex items-center justify-between text-xs text-slate-500">
                                                    <span>
                                                        {format(new Date(notification.created_date), "dd MMM yyyy, HH:mm")}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        {!notification.is_read && (
                                                            <button
                                                                onClick={() => markAsReadMutation.mutate(notification.id)}
                                                                className="text-blue-600 hover:text-blue-700"
                                                            >
                                                                <Check className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => deleteMutation.mutate(notification.id)}
                                                            className="text-red-600 hover:text-red-700"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </ScrollArea>
            </CardContent>
        </Card>
    );
}