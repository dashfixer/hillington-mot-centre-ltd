import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { 
    Radio, MapPin, CheckCircle, Coffee, UserCheck, 
    Clock, Navigation, Activity
} from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export default function StatusUpdateWidget({ driver, vehicle }) {
    const [location, setLocation] = useState("");
    const [notes, setNotes] = useState("");
    const queryClient = useQueryClient();

    const { data: statusHistory = [] } = useQuery({
        queryKey: ['driver-status-updates', driver?.id],
        queryFn: () => base44.entities.DriverStatusUpdate.filter({ 
            driver_id: driver.id 
        }),
        enabled: !!driver
    });

    const latestStatus = statusHistory
        .sort((a, b) => new Date(b.timestamp || b.created_date) - new Date(a.timestamp || a.created_date))[0];

    const updateStatusMutation = useMutation({
        mutationFn: (data) => base44.entities.DriverStatusUpdate.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-status-updates'] });
            setLocation("");
            setNotes("");
            toast.success("Status updated");
        }
    });

    const handleStatusUpdate = (status) => {
        updateStatusMutation.mutate({
            driver_id: driver.id,
            driver_name: driver.full_name,
            vehicle_id: vehicle?.id,
            vehicle_registration: vehicle?.registration_number,
            status,
            location: location || undefined,
            notes: notes || undefined,
            timestamp: new Date().toISOString()
        });
    };

    const statuses = [
        { value: "available", label: "Available", icon: UserCheck, color: "bg-green-500" },
        { value: "en_route", label: "En Route", icon: Navigation, color: "bg-blue-500" },
        { value: "arrived", label: "Arrived", icon: MapPin, color: "bg-purple-500" },
        { value: "on_job", label: "On Job", icon: Activity, color: "bg-amber-500" },
        { value: "break", label: "On Break", icon: Coffee, color: "bg-orange-500" },
        { value: "completed", label: "Completed", icon: CheckCircle, color: "bg-emerald-500" },
        { value: "offline", label: "Offline", icon: Radio, color: "bg-slate-500" }
    ];

    const currentStatusConfig = statuses.find(s => s.value === latestStatus?.status);

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                        <Radio className="w-5 h-5 text-green-600" />
                        Update Status
                    </CardTitle>
                    {latestStatus && currentStatusConfig && (
                        <Badge className={cn(currentStatusConfig.color, "text-white")}>
                            {currentStatusConfig.label}
                        </Badge>
                    )}
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Status Buttons */}
                <div className="grid grid-cols-2 gap-2">
                    {statuses.map(status => {
                        const Icon = status.icon;
                        const isActive = latestStatus?.status === status.value;
                        return (
                            <Button
                                key={status.value}
                                variant={isActive ? "default" : "outline"}
                                className={cn(
                                    "justify-start",
                                    isActive && status.color + " hover:opacity-90"
                                )}
                                onClick={() => handleStatusUpdate(status.value)}
                                disabled={updateStatusMutation.isPending}
                            >
                                <Icon className="w-4 h-4 mr-2" />
                                {status.label}
                            </Button>
                        );
                    })}
                </div>

                {/* Optional Fields */}
                <div className="space-y-3 pt-3 border-t">
                    <div className="space-y-2">
                        <Label className="text-xs text-slate-600">Location (Optional)</Label>
                        <Input
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Current location or destination"
                            className="h-9"
                        />
                    </div>
                    <div className="space-y-2">
                        <Label className="text-xs text-slate-600">Notes (Optional)</Label>
                        <Textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Additional notes..."
                            className="h-16 resize-none text-sm"
                        />
                    </div>
                </div>

                {/* Recent Updates */}
                {statusHistory.length > 0 && (
                    <div className="pt-3 border-t">
                        <p className="text-xs font-medium text-slate-600 mb-2">Recent Updates</p>
                        <div className="space-y-2 max-h-32 overflow-y-auto">
                            {statusHistory
                                .sort((a, b) => new Date(b.timestamp || b.created_date) - new Date(a.timestamp || a.created_date))
                                .slice(0, 3)
                                .map(update => {
                                    const statusConfig = statuses.find(s => s.value === update.status);
                                    const Icon = statusConfig?.icon || Clock;
                                    return (
                                        <div key={update.id} className="flex items-center gap-2 text-xs p-2 bg-slate-50 rounded">
                                            <div className={cn("p-1 rounded", statusConfig?.color || "bg-slate-500")}>
                                                <Icon className="w-3 h-3 text-white" />
                                            </div>
                                            <div className="flex-1">
                                                <p className="font-medium text-slate-900">{statusConfig?.label || update.status}</p>
                                                {update.location && (
                                                    <p className="text-slate-500">{update.location}</p>
                                                )}
                                            </div>
                                            <span className="text-slate-400">
                                                {format(new Date(update.timestamp || update.created_date), "HH:mm")}
                                            </span>
                                        </div>
                                    );
                                })}
                        </div>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}