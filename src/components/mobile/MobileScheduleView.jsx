import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, MapPin, Clock, Navigation } from "lucide-react";
import { format, startOfWeek, endOfWeek, addDays } from "date-fns";
import { cn } from "@/lib/utils";

const DriverStatusUpdate = base44.entities.DriverStatusUpdate;

export default function MobileScheduleView({ driver }) {
    const { data: statusUpdates = [] } = useQuery({
        queryKey: ['driver-status-updates', driver?.id],
        queryFn: () => DriverStatusUpdate.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const today = new Date();
    const weekStart = startOfWeek(today, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(today, { weekStartsOn: 1 });

    const thisWeekUpdates = statusUpdates.filter(update => {
        const updateDate = new Date(update.timestamp);
        return updateDate >= weekStart && updateDate <= weekEnd;
    }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    const statusColors = {
        available: "bg-emerald-100 text-emerald-700",
        en_route: "bg-blue-100 text-blue-700",
        arrived: "bg-purple-100 text-purple-700",
        on_job: "bg-indigo-100 text-indigo-700",
        break: "bg-amber-100 text-amber-700",
        completed: "bg-slate-100 text-slate-700",
        offline: "bg-slate-100 text-slate-600"
    };

    return (
        <div className="space-y-4">
            <Card className="border-0 shadow-sm">
                <CardContent className="p-4">
                    <h2 className="font-semibold text-slate-900 mb-4">This Week</h2>
                    <div className="space-y-2">
                        {days.map(day => {
                            const isToday = format(day, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd');
                            const dayUpdates = thisWeekUpdates.filter(u => 
                                format(new Date(u.timestamp), 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd')
                            );

                            return (
                                <div
                                    key={day.toISOString()}
                                    className={cn(
                                        "p-3 rounded-xl border-2",
                                        isToday ? "bg-blue-50 border-blue-200" : "bg-slate-50 border-slate-200"
                                    )}
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-center gap-2">
                                            <Calendar className="w-4 h-4 text-slate-600" />
                                            <span className={cn(
                                                "text-sm font-medium",
                                                isToday ? "text-blue-700" : "text-slate-900"
                                            )}>
                                                {format(day, 'EEE, MMM dd')}
                                            </span>
                                        </div>
                                        {isToday && (
                                            <Badge className="bg-blue-600 text-white text-xs">Today</Badge>
                                        )}
                                    </div>
                                    {dayUpdates.length > 0 ? (
                                        <div className="space-y-2">
                                            {dayUpdates.slice(0, 3).map(update => (
                                                <div key={update.id} className="flex items-center justify-between text-xs">
                                                    <div className="flex items-center gap-2">
                                                        <Clock className="w-3 h-3 text-slate-500" />
                                                        <span className="text-slate-600">
                                                            {format(new Date(update.timestamp), 'HH:mm')}
                                                        </span>
                                                    </div>
                                                    <Badge className={cn("text-xs capitalize", statusColors[update.status])}>
                                                        {update.status.replace('_', ' ')}
                                                    </Badge>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-400">No activity</p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            {thisWeekUpdates.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4">
                        <h3 className="font-semibold text-slate-900 mb-3">Recent Activity</h3>
                        <div className="space-y-2">
                            {thisWeekUpdates.slice(0, 5).map(update => (
                                <div key={update.id} className="p-3 bg-slate-50 rounded-lg">
                                    <div className="flex items-center justify-between mb-2">
                                        <Badge className={cn("text-xs capitalize", statusColors[update.status])}>
                                            {update.status.replace('_', ' ')}
                                        </Badge>
                                        <span className="text-xs text-slate-500">
                                            {format(new Date(update.timestamp), 'MMM dd, HH:mm')}
                                        </span>
                                    </div>
                                    {update.location && (
                                        <div className="flex items-center gap-2 text-sm text-slate-600">
                                            <MapPin className="w-3 h-3" />
                                            {update.location}
                                        </div>
                                    )}
                                    {update.notes && (
                                        <p className="text-xs text-slate-500 mt-1">{update.notes}</p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}