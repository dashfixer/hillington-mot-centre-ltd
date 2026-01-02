import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { 
    CheckCircle2, Clock, Edit, Mail, FileText, Shield, 
    Car, Book, Key, UserCheck
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

export default function OnboardingProgressCard({ record, onEdit }) {
    const checklistItems = [
        { key: 'welcome_email_sent', icon: Mail, label: 'Welcome Email' },
        { key: 'documents_uploaded', icon: FileText, label: 'Documents' },
        { key: 'safety_training_completed', icon: Shield, label: 'Safety Training' },
        { key: 'vehicle_training_completed', icon: Car, label: 'Vehicle Training' },
        { key: 'company_policies_reviewed', icon: Book, label: 'Policies' },
        { key: 'system_access_granted', icon: Key, label: 'System Access' },
        { key: 'first_vehicle_assigned', icon: UserCheck, label: 'Vehicle Assigned' }
    ];

    const completedCount = checklistItems.filter(item => record[item.key]).length;
    const totalCount = checklistItems.length;
    const progress = (completedCount / totalCount) * 100;

    const statusColors = {
        not_started: "bg-slate-100 text-slate-700",
        in_progress: "bg-blue-100 text-blue-700",
        completed: "bg-emerald-100 text-emerald-700"
    };

    const statusIcons = {
        not_started: Clock,
        in_progress: Clock,
        completed: CheckCircle2
    };

    const StatusIcon = statusIcons[record.onboarding_status];

    return (
        <Card className="border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-6">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-slate-900 text-lg">
                                {record.driver_name}
                            </h3>
                            <Badge className={cn("text-xs", statusColors[record.onboarding_status])}>
                                <StatusIcon className="w-3 h-3 mr-1" />
                                {record.onboarding_status.replace('_', ' ')}
                            </Badge>
                        </div>
                        {record.driver_email && (
                            <p className="text-sm text-slate-500">{record.driver_email}</p>
                        )}
                        {record.unique_driver_id && (
                            <p className="text-xs text-slate-400 mt-1 font-mono">
                                ID: {record.unique_driver_id}
                            </p>
                        )}
                    </div>
                    <Button variant="ghost" size="icon" onClick={onEdit}>
                        <Edit className="w-4 h-4" />
                    </Button>
                </div>

                {/* Progress */}
                <div className="space-y-2 mb-4">
                    <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-600">Progress</span>
                        <span className="font-semibold text-slate-900">
                            {completedCount}/{totalCount} completed
                        </span>
                    </div>
                    <Progress value={progress} className="h-2" />
                </div>

                {/* Checklist Items Grid */}
                <div className="grid grid-cols-4 gap-2 mb-4">
                    {checklistItems.map(item => {
                        const Icon = item.icon;
                        const completed = record[item.key];
                        return (
                            <div
                                key={item.key}
                                className={cn(
                                    "flex flex-col items-center gap-1 p-2 rounded-lg transition-colors",
                                    completed ? "bg-emerald-50" : "bg-slate-50"
                                )}
                                title={item.label}
                            >
                                <Icon className={cn(
                                    "w-4 h-4",
                                    completed ? "text-emerald-600" : "text-slate-400"
                                )} />
                                <span className={cn(
                                    "text-[10px] text-center leading-tight",
                                    completed ? "text-emerald-700" : "text-slate-500"
                                )}>
                                    {item.label}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {/* Dates */}
                <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t">
                    {record.started_date && (
                        <span>Started: {format(new Date(record.started_date), "dd MMM yyyy")}</span>
                    )}
                    {record.completed_date && (
                        <span className="text-emerald-600 font-medium">
                            Completed: {format(new Date(record.completed_date), "dd MMM yyyy")}
                        </span>
                    )}
                </div>

                {record.notes && (
                    <p className="text-xs text-slate-500 mt-2 pt-2 border-t">
                        Note: {record.notes}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}