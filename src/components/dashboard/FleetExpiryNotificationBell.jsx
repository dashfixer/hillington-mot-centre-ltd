import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { differenceInDays, format } from "date-fns";
import { Bell, Shield, FileCheck, FileText, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CHECKS = [
    { key: "insurance_expiry_date", label: "Insurance", icon: Shield, color: "text-blue-600", bg: "bg-blue-50", border: "border-blue-200" },
    { key: "mot_due_date",          label: "MOT",       icon: FileCheck, color: "text-purple-600", bg: "bg-purple-50", border: "border-purple-200" },
    { key: "council_test_date",     label: "Council Test", icon: FileText, color: "text-orange-600", bg: "bg-orange-50", border: "border-orange-200" },
];

function buildAlerts(vehicles) {
    const now = new Date();
    const alerts = [];
    vehicles.forEach(v => {
        CHECKS.forEach(check => {
            const dateVal = v[check.key];
            if (!dateVal) return;
            const days = differenceInDays(new Date(dateVal), now);
            if (days >= 0 && days <= 7) {
                alerts.push({
                    id: `${v.id}-${check.key}`,
                    reg: v.registration_number,
                    label: check.label,
                    icon: check.icon,
                    color: check.color,
                    bg: check.bg,
                    border: check.border,
                    days,
                    date: dateVal,
                });
            }
        });
    });
    return alerts.sort((a, b) => a.days - b.days);
}

export default function FleetExpiryNotificationBell() {
    const [open, setOpen] = useState(false);
    const [dismissed, setDismissed] = useState(() => {
        try { return JSON.parse(localStorage.getItem("fleet_dismissed_alerts") || "[]"); } catch { return []; }
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ["vehicles-expiry-bell"],
        queryFn: () => base44.entities.Vehicle.list(),
    });

    const allAlerts = buildAlerts(vehicles);
    const visible = allAlerts.filter(a => !dismissed.includes(a.id));

    const dismiss = (id) => {
        const next = [...dismissed, id];
        setDismissed(next);
        localStorage.setItem("fleet_dismissed_alerts", JSON.stringify(next));
    };

    return (
        <div className="relative">
            <button
                onClick={() => setOpen(o => !o)}
                className="relative p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 transition-colors shadow-sm"
                title="Fleet expiry alerts (7 days)"
            >
                <Bell className="w-5 h-5 text-slate-600" />
                {visible.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                        {visible.length}
                    </span>
                )}
            </button>

            {open && (
                <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
                    <div className="absolute right-0 top-11 z-50 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
                            <div className="flex items-center gap-2">
                                <Bell className="w-4 h-4 text-slate-600" />
                                <span className="font-semibold text-sm text-slate-800">Due within 7 days</span>
                            </div>
                            <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-slate-200 transition-colors">
                                <X className="w-4 h-4 text-slate-500" />
                            </button>
                        </div>

                        <div className="max-h-96 overflow-y-auto">
                            {visible.length === 0 ? (
                                <div className="py-10 text-center text-slate-400 text-sm px-4">
                                    <Bell className="w-8 h-8 mx-auto mb-2 text-slate-200" />
                                    No Insurance, MOT, or Council Test due in the next 7 days.
                                </div>
                            ) : (
                                <div className="p-2 space-y-1">
                                    {visible.map(alert => {
                                        const Icon = alert.icon;
                                        return (
                                            <div
                                                key={alert.id}
                                                className={cn(
                                                    "flex items-center gap-3 p-3 rounded-xl border",
                                                    alert.bg, alert.border
                                                )}
                                            >
                                                <div className={cn("p-1.5 rounded-lg bg-white")}>
                                                    <Icon className={cn("w-4 h-4", alert.color)} />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm font-semibold text-slate-800 truncate">
                                                        {alert.reg} — {alert.label}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {alert.days === 0 ? "Due today" : `Due in ${alert.days} day${alert.days !== 1 ? "s" : ""}`} · {format(new Date(alert.date), "dd MMM yyyy")}
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => dismiss(alert.id)}
                                                    title="Dismiss"
                                                    className="p-1 rounded hover:bg-white/60 transition-colors flex-shrink-0"
                                                >
                                                    <X className="w-3.5 h-3.5 text-slate-400" />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {visible.length > 0 && (
                            <div className="border-t border-slate-100 px-4 py-2 bg-slate-50">
                                <p className="text-xs text-slate-400 text-center">
                                    Showing Insurance, MOT &amp; Council Test only · Dismiss to hide
                                </p>
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>
    );
}