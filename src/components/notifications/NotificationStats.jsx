import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
    Bell, CheckCircle, XCircle, Clock 
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function NotificationStats({ logs }) {
    const stats = {
        total: logs.length,
        sent: logs.filter(l => l.status === "sent").length,
        failed: logs.filter(l => l.status === "failed").length,
        pending: logs.filter(l => l.status === "pending").length
    };

    const StatCard = ({ label, value, icon: Icon, color }) => (
        <Card className="p-4 border-0 shadow-sm">
            <div className="flex items-center justify-between">
                <div>
                    <p className="text-sm text-slate-500 mb-1">{label}</p>
                    <p className="text-2xl font-bold text-slate-900">{value}</p>
                </div>
                <div className={cn("p-3 rounded-xl", color)}>
                    <Icon className="w-5 h-5" />
                </div>
            </div>
        </Card>
    );

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard 
                label="Total Notifications" 
                value={stats.total} 
                icon={Bell}
                color="bg-blue-100 text-blue-600"
            />
            <StatCard 
                label="Sent Successfully" 
                value={stats.sent} 
                icon={CheckCircle}
                color="bg-green-100 text-green-600"
            />
            <StatCard 
                label="Failed" 
                value={stats.failed} 
                icon={XCircle}
                color="bg-red-100 text-red-600"
            />
            <StatCard 
                label="Pending" 
                value={stats.pending} 
                icon={Clock}
                color="bg-amber-100 text-amber-600"
            />
        </div>
    );
}