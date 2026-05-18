import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { History, Wrench, Calendar, DollarSign, MapPin, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

const typeLabels = {
    oil_change: "Oil Change",
    tire_rotation: "Tire Rotation",
    brake_service: "Brake Service",
    air_filter: "Air Filter",
    transmission_service: "Transmission Service",
    coolant_flush: "Coolant Flush",
    spark_plugs: "Spark Plugs",
    battery_replacement: "Battery Replacement",
    alignment: "Alignment",
    general_inspection: "General Inspection",
    other: "Other"
};

export default function ServiceHistorySection({ maintenance }) {
    const [expanded, setExpanded] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const queryClient = useQueryClient();

    const handleDelete = async (id) => {
        if (!confirm("Delete this service history entry? This cannot be undone.")) return;
        setDeletingId(id);
        await base44.entities.MaintenanceSchedule.delete(id);
        queryClient.invalidateQueries({ queryKey: ["maintenance"] });
        toast.success("Service record deleted");
        setDeletingId(null);
    };

    const completed = maintenance
        .filter(m => m.status === "completed")
        .sort((a, b) => new Date(b.completed_date || b.scheduled_date) - new Date(a.completed_date || a.scheduled_date));

    if (completed.length === 0) return null;

    const totalCost = completed.reduce((sum, m) => sum + (m.cost || 0), 0);
    const visible = expanded ? completed : completed.slice(0, 3);

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                        <History className="w-5 h-5 text-emerald-600" />
                        Service History
                        <Badge className="bg-emerald-100 text-emerald-700 border-0">{completed.length}</Badge>
                    </span>
                    {totalCost > 0 && (
                        <span className="text-sm font-normal text-slate-500">
                            Total: <span className="font-semibold text-slate-900">£{totalCost.toFixed(2)}</span>
                        </span>
                    )}
                </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                    {visible.map(item => (
                        <div key={item.id} className="px-6 py-4 hover:bg-slate-50 transition-colors">
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-emerald-100 rounded-lg mt-0.5">
                                        <Wrench className="w-4 h-4 text-emerald-600" />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-slate-900">
                                            {item.maintenance_type === "other" 
                                                ? (item.custom_maintenance_type || "Other") 
                                                : typeLabels[item.maintenance_type] || item.maintenance_type}
                                        </p>
                                        <div className="flex flex-wrap gap-3 mt-1 text-sm text-slate-500">
                                            <span className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3" />
                                                {item.completed_date 
                                                    ? format(new Date(item.completed_date), "dd MMM yyyy")
                                                    : format(new Date(item.scheduled_date), "dd MMM yyyy")}
                                            </span>
                                            {item.service_provider && (
                                                <span className="flex items-center gap-1">
                                                    <MapPin className="w-3 h-3" />
                                                    {item.service_provider}
                                                </span>
                                            )}
                                            {item.mileage && (
                                                <span>{item.mileage.toLocaleString()} mi</span>
                                            )}
                                        </div>
                                        {item.notes && (
                                            <p className="text-xs text-slate-400 mt-1">{item.notes}</p>
                                        )}
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 flex-shrink-0">
                                    {item.cost > 0 && (
                                        <span className="flex items-center gap-1 text-emerald-700 font-semibold text-sm">
                                            <DollarSign className="w-3 h-3" />
                                            £{item.cost.toFixed(2)}
                                        </span>
                                    )}
                                    <button
                                        onClick={() => handleDelete(item.id)}
                                        disabled={deletingId === item.id}
                                        className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                        title="Delete record"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
                {completed.length > 3 && (
                    <button
                        onClick={() => setExpanded(v => !v)}
                        className="w-full py-3 text-sm text-slate-500 hover:text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1 border-t border-slate-100"
                    >
                        {expanded ? (
                            <><ChevronUp className="w-4 h-4" /> Show less</>
                        ) : (
                            <><ChevronDown className="w-4 h-4" /> Show all {completed.length} services</>
                        )}
                    </button>
                )}
            </CardContent>
        </Card>
    );
}