import { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { AlertTriangle, CheckCircle, ChevronDown, ChevronUp, Save, Filter } from "lucide-react";
import { format, parseISO, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function toLocalDateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function getWeekStarts(n = 8) {
    const weeks = [];
    const today = new Date();
    const dow = today.getDay();
    const diff = dow === 0 ? -6 : 1 - dow;
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() + diff);
    thisMonday.setHours(12, 0, 0, 0);
    for (let i = 0; i < n; i++) {
        const d = new Date(thisMonday);
        d.setDate(thisMonday.getDate() - i * 7);
        weeks.push(toLocalDateStr(d));
    }
    return weeks;
}

function BankEntry({ weekStart, summary, onSaved }) {
    const queryClient = useQueryClient();
    const [editing, setEditing] = useState(false);
    const [bankAmount, setBankAmount] = useState(summary?.bank_received ?? "");
    const [notes, setNotes] = useState(summary?.bank_notes ?? "");

    const saveMutation = useMutation({
        mutationFn: async () => {
            const data = {
                bank_received: parseFloat(bankAmount) || 0,
                bank_notes: notes
            };
            if (summary?.id) {
                return base44.entities.RentalWeeklySummary.update(summary.id, data);
            } else {
                return base44.entities.RentalWeeklySummary.create({ week_start_date: weekStart, ...data });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["rental-weekly-summaries"] });
            toast.success("Bank total saved");
            setEditing(false);
            onSaved?.();
        },
        onError: (e) => toast.error(e.message)
    });

    if (!editing) {
        return (
            <button
                onClick={() => { setBankAmount(summary?.bank_received ?? ""); setNotes(summary?.bank_notes ?? ""); setEditing(true); }}
                className="text-sm text-left w-full"
            >
                {summary?.bank_received != null ? (
                    <span className="font-semibold text-slate-800">£{summary.bank_received.toLocaleString()}</span>
                ) : (
                    <span className="text-slate-400 italic">Enter bank total…</span>
                )}
                {summary?.bank_notes && <span className="block text-xs text-slate-400 truncate max-w-[140px]">{summary.bank_notes}</span>}
            </button>
        );
    }

    return (
        <div className="space-y-1 min-w-[160px]">
            <Input
                type="number"
                value={bankAmount}
                onChange={e => setBankAmount(e.target.value)}
                placeholder="£0.00"
                className="h-7 text-sm"
                autoFocus
            />
            <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder="Notes…"
                rows={1}
                className="text-xs resize-none h-7 py-1"
            />
            <div className="flex gap-1">
                <Button size="sm" className="h-6 text-xs px-2" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                    <Save className="w-3 h-3 mr-1" /> Save
                </Button>
                <Button size="sm" variant="ghost" className="h-6 text-xs px-2" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
        </div>
    );
}

export default function WeeklySummaryTab({ assignedDrivers, assignments, rentals, vehicles }) {
    const weekStarts = useMemo(() => getWeekStarts(20).filter(ws => ws >= "2026-06-01"), []);
    const [expandedWeek, setExpandedWeek] = useState(null);
    const [showOutstandingOnly, setShowOutstandingOnly] = useState(false);

    const { data: summaries = [] } = useQuery({
        queryKey: ["rental-weekly-summaries"],
        queryFn: () => base44.entities.RentalWeeklySummary.list("-week_start_date", 52)
    });

    const summaryByWeek = useMemo(() => {
        const m = {};
        summaries.forEach(s => { m[s.week_start_date] = s; });
        return m;
    }, [summaries]);

    const weekData = useMemo(() => weekStarts.map(ws => {
        // For each assigned driver, find their rental record for this week
        const rows = assignedDrivers.map(driver => {
            const assignment = assignments.find(a => a.driver_id === driver.id && a.is_current);
            const vehicle = (vehicles || []).find(v => v.id === assignment?.vehicle_id);
            const rental = rentals.find(r => r.driver_id === driver.id && r.week_start_date === ws);
            const amountDue = rental?.amount_due ?? driver.weekly_rent_amount ?? 0;
            const status = rental?.status || "pending";
            const isPastDue = differenceInDays(new Date(), parseISO(ws)) > 7 && !["paid", "cancelled", "car_swap", "new_start"].includes(status);
            return { driver, assignment, vehicle, rental, amountDue, status, isPastDue };
        });

        const expectedTotal = rows.reduce((s, r) => s + r.amountDue, 0);
        const paidTotal = rows.filter(r => r.status === "paid").reduce((s, r) => s + (r.rental?.amount_paid || r.rental?.amount_due || r.amountDue), 0);
        const outstanding = rows.filter(r => !["paid", "cancelled", "car_swap", "new_start"].includes(r.status)).reduce((s, r) => s + r.amountDue, 0);
        const missed = rows.filter(r => r.isPastDue);
        const bankSummary = summaryByWeek[ws];
        const bankDiff = bankSummary?.bank_received != null ? bankSummary.bank_received - paidTotal : null;
        const isPast = differenceInDays(new Date(), parseISO(ws)) > 7;
        const weekStatus = outstanding === 0 ? "paid" : isPast ? "overdue" : "pending";

        return { ws, rows, expectedTotal, paidTotal, outstanding, missed, bankSummary, bankDiff, weekStatus };
    }), [weekStarts, assignedDrivers, assignments, rentals, summaryByWeek, vehicles]);

    const filteredWeekData = useMemo(() =>
        showOutstandingOnly ? weekData.filter(w => w.outstanding > 0) : weekData
    , [weekData, showOutstandingOnly]);

    const outstandingCount = weekData.filter(w => w.outstanding > 0).length;

    const weekStatusConfig = {
        paid:    { label: "Paid",    className: "bg-emerald-100 text-emerald-700 border-emerald-200" },
        pending: { label: "Pending", className: "bg-amber-100 text-amber-700 border-amber-200" },
        overdue: { label: "Overdue", className: "bg-red-100 text-red-700 border-red-200" }
    };

    return (
        <div>
            {/* Filter bar */}
            <div className="flex items-center gap-3 mb-3">
                <button
                    onClick={() => setShowOutstandingOnly(!showOutstandingOnly)}
                    className={cn(
                        "flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm font-medium transition-all",
                        showOutstandingOnly
                            ? "bg-amber-500 text-white border-amber-500"
                            : "bg-white text-slate-600 border-slate-200 hover:border-amber-400"
                    )}
                >
                    <Filter className="w-3.5 h-3.5" />
                    Outstanding Only
                    {outstandingCount > 0 && (
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full font-semibold",
                            showOutstandingOnly ? "bg-white text-amber-600" : "bg-amber-100 text-amber-700"
                        )}>{outstandingCount}</span>
                    )}
                </button>
                {showOutstandingOnly && (
                    <span className="text-xs text-slate-500">
                        Showing {filteredWeekData.length} of {weekData.length} weeks
                    </span>
                )}
            </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm bg-white">
            <table className="w-full min-w-max text-sm">
                <thead>
                    <tr className="bg-slate-900 text-white text-xs">
                        <th className="text-left px-4 py-3 font-semibold min-w-[130px]">Week</th>
                        <th className="text-center px-4 py-3 font-semibold">Status</th>
                        <th className="text-right px-4 py-3 font-semibold">Expected</th>
                        <th className="text-right px-4 py-3 font-semibold">Marked Paid</th>
                        <th className="text-right px-4 py-3 font-semibold">Outstanding</th>
                        <th className="text-left px-4 py-3 font-semibold min-w-[180px]">Bank Received</th>
                        <th className="text-right px-4 py-3 font-semibold">Difference</th>
                        <th className="text-center px-4 py-3 font-semibold">Missed</th>
                        <th className="px-4 py-3 w-8" />
                    </tr>
                </thead>
                <tbody>
                    {filteredWeekData.length === 0 ? (
                        <tr>
                            <td colSpan={9} className="text-center py-12 text-slate-400">
                                No outstanding payments — all clear!
                            </td>
                        </tr>
                    ) : null}
                    {filteredWeekData.map(({ ws, rows, expectedTotal, paidTotal, outstanding, missed, bankSummary, bankDiff, weekStatus }) => {
                        const isExpanded = expandedWeek === ws;
                        const hasIssues = missed.length > 0 || (bankDiff != null && Math.abs(bankDiff) > 0.01);
                        const isThisWeek = ws === weekStarts[0];

                        return (
                            <>
                                <tr
                                    key={ws}
                                    className={cn(
                                        "border-b border-slate-100 transition-colors",
                                        hasIssues ? "bg-red-50/50 hover:bg-red-50" : "hover:bg-slate-50",
                                        isThisWeek && "border-l-4 border-l-emerald-500"
                                    )}
                                >
                                    <td className="px-4 py-3">
                                        <p className="font-semibold text-slate-900">{format(parseISO(ws), "dd MMM yyyy")}</p>
                                        {isThisWeek && <span className="text-xs text-emerald-600 font-medium">Current week</span>}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        <span className={cn("text-xs px-2.5 py-1 rounded-full border font-semibold", weekStatusConfig[weekStatus].className)}>
                                            {weekStatusConfig[weekStatus].label}
                                        </span>
                                    </td>
                                    <td className="px-4 py-3 text-right font-mono font-semibold text-slate-700">£{expectedTotal.toLocaleString()}</td>
                                    <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-700">£{paidTotal.toLocaleString()}</td>
                                    <td className="px-4 py-3 text-right font-mono font-semibold text-amber-600">
                                        {outstanding > 0 ? `£${outstanding.toLocaleString()}` : <span className="text-emerald-600">—</span>}
                                    </td>
                                    <td className="px-4 py-3">
                                        <BankEntry weekStart={ws} summary={bankSummary} />
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        {bankDiff == null ? (
                                            <span className="text-slate-300 text-xs">—</span>
                                        ) : Math.abs(bankDiff) < 0.01 ? (
                                            <span className="flex items-center justify-end gap-1 text-emerald-600 font-semibold">
                                                <CheckCircle className="w-4 h-4" /> Match
                                            </span>
                                        ) : (
                                            <span className={cn("flex items-center justify-end gap-1 font-semibold", bankDiff < 0 ? "text-red-600" : "text-blue-600")}>
                                                <AlertTriangle className="w-4 h-4" />
                                                {bankDiff > 0 ? "+" : ""}£{bankDiff.toFixed(2)}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3 text-center">
                                        {missed.length === 0 ? (
                                            <span className="text-emerald-600 text-xs font-medium">None</span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 bg-red-100 text-red-700 text-xs font-semibold px-2 py-0.5 rounded-full">
                                                <AlertTriangle className="w-3 h-3" /> {missed.length}
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-4 py-3">
                                        <button onClick={() => setExpandedWeek(isExpanded ? null : ws)} className="text-slate-400 hover:text-slate-600">
                                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                        </button>
                                    </td>
                                </tr>
                                {isExpanded && (
                                    <tr key={ws + "-detail"} className="bg-slate-50 border-b border-slate-200">
                                        <td colSpan={8} className="px-4 py-3">
                                            <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Driver Breakdown — {format(parseISO(ws), "dd MMM yyyy")}</p>
                                            <table className="text-xs w-full max-w-2xl">
                                                <thead>
                                                    <tr className="text-slate-400 border-b border-slate-200">
                                                        <th className="text-left pb-1 pr-4">Driver</th>
                                                        <th className="text-left pb-1 pr-4">Vehicle</th>
                                                        <th className="text-right pb-1 pr-4">Due</th>
                                                        <th className="text-right pb-1 pr-4">Paid</th>
                                                        <th className="text-left pb-1">Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {rows.map(({ driver, assignment, vehicle, rental, amountDue, status, isPastDue }) => (
                                                        <tr key={driver.id} className={cn("border-t border-slate-100", isPastDue && "bg-red-50")}>
                                                            <td className="py-1 pr-4 font-medium text-slate-800">
                                                                {driver.full_name}
                                                                {isPastDue && <span className="ml-1 text-red-500">⚠</span>}
                                                            </td>
                                                            <td className="py-1 pr-4 font-mono text-slate-600">{vehicle?.registration_number || "—"}</td>
                                                            <td className="py-1 pr-4 text-right font-mono">£{amountDue}</td>
                                                            <td className="py-1 pr-4 text-right font-mono">
                                                                {rental?.amount_paid ? `£${rental.amount_paid}` : status === "paid" ? `£${amountDue}` : "—"}
                                                            </td>
                                                            <td className="py-1">
                                                                <span className={cn("px-1.5 py-0.5 rounded text-xs font-medium",
                                                                    status === "paid" ? "bg-emerald-100 text-emerald-700" :
                                                                    status === "late" ? "bg-red-100 text-red-700" :
                                                                    status === "cancelled" ? "bg-slate-100 text-slate-500" :
                                                                    status === "car_swap" ? "bg-blue-100 text-blue-700" :
                                                                    status === "new_start" ? "bg-violet-100 text-violet-700" :
                                                                    "bg-amber-100 text-amber-700"
                                                                )}>
                                                                    {status === "paid" ? "Paid" : status === "late" ? "Late" : status === "cancelled" ? "Off Road" : status === "car_swap" ? "Car Swap" : status === "new_start" ? "New Start" : "Pending"}
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </td>
                                    </tr>
                                )}
                            </>
                        );
                    })}
                </tbody>
            </table>
        </div>
        </div>
    );
}