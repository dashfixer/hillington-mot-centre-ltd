import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Bell, CheckCircle2, Trash2, AlertCircle, Calendar, Wrench, FileText } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const DriverNotification = base44.entities.DriverNotification;

export default function MobileNotifications({ driver }) {
    const queryClient = useQueryClient();

    const { data: notifications = [] } = useQuery({
        queryKey: ['driver-notifications', driver?.id],
        queryFn: () => DriverNotification.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const markReadMutation = useMutation({
        mutationFn: (id) => DriverNotification.update(id, { is_read: true, read_at: new Date().toISOString() }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-notifications'] });
            queryClient.invalidateQueries({ queryKey: ['unread-notifications'] });
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => DriverNotification.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-notifications'] });
            toast.success("Notification deleted");
        }
    });

    const typeIcons = {
        job_assignment: Calendar,
        route_change: AlertCircle,
        company_update: Bell,
        maintenance_reminder: Wrench,
        document_expiry: FileText,
        general: Bell
    };

    const priorityColors = {
        low: "bg-slate-100 text-slate-600",
        normal: "bg-blue-100 text-blue-700",
        high: "bg-amber-100 text-amber-700",
        urgent: "bg-red-100 text-red-700"
    };

    const unreadNotifications = notifications.filter(n => !n.is_read);
    const readNotifications = notifications.filter(n => n.is_read);

    return (
        <div className="space-y-4">
            <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-600 to-blue-700 text-white">
                <CardContent className="p-6">
                    <Bell className="w-8 h-8 mb-3" />
                    <h2 className="text-xl font-bold mb-1">Notifications</h2>
                    <p className="text-blue-100 text-sm">
                        {unreadNotifications.length} unread message{unreadNotifications.length !== 1 ? 's' : ''}
                    </p>
                </CardContent>
            </Card>

            {unreadNotifications.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">Unread</h3>
                        <div className="space-y-2">
                            {unreadNotifications
                                .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
                                .map(notification => {
                                    const Icon = typeIcons[notification.notification_type] || Bell;
                                    return (
                                        <div 
                                            key={notification.id}
                                            className="p-3 bg-blue-50 rounded-lg border-2 border-blue-200"
                                        >
                                            <div className="flex items-start gap-3 mb-2">
                                                <Icon className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-start justify-between gap-2 mb-1">
                                                        <h4 className="font-semibold text-slate-900 text-sm">
                                                            {notification.title}
                                                        </h4>
                                                        <Badge className={cn("text-xs flex-shrink-0", priorityColors[notification.priority])}>
                                                            {notification.priority}
                                                        </Badge>
                                                    </div>
                                                    <p className="text-sm text-slate-700 mb-2">
                                                        {notification.message}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {format(new Date(notification.created_date), 'MMM dd, HH:mm')}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex gap-2 mt-3">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => markReadMutation.mutate(notification.id)}
                                                    className="flex-1 text-xs"
                                                >
                                                    <CheckCircle2 className="w-3 h-3 mr-1" />
                                                    Mark Read
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => deleteMutation.mutate(notification.id)}
                                                    className="text-xs"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    </CardContent>
                </Card>
            )}

            {readNotifications.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">Read</h3>
                        <div className="space-y-2">
                            {readNotifications
                                .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
                                .slice(0, 10)
                                .map(notification => {
                                    const Icon = typeIcons[notification.notification_type] || Bell;
                                    return (
                                        <div 
                                            key={notification.id}
                                            className="p-3 bg-slate-50 rounded-lg"
                                        >
                                            <div className="flex items-start gap-3">
                                                <Icon className="w-4 h-4 text-slate-400 mt-0.5 flex-shrink-0" />
                                                <div className="flex-1 min-w-0">
                                                    <h4 className="font-medium text-slate-700 text-sm mb-1">
                                                        {notification.title}
                                                    </h4>
                                                    <p className="text-xs text-slate-600 mb-1">
                                                        {notification.message}
                                                    </p>
                                                    <p className="text-xs text-slate-400">
                                                        {format(new Date(notification.created_date), 'MMM dd, HH:mm')}
                                                    </p>
                                                </div>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() => deleteMutation.mutate(notification.id)}
                                                    className="flex-shrink-0"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </Button>
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    </CardContent>
                </Card>
            )}

            {notifications.length === 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-12 text-center">
                        <Bell className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-500">No notifications yet</p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}