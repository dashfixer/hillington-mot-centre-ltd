import { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, AlertTriangle, ChevronDown, ChevronUp, Pencil, PoundSterling, Bell, LayoutList, BarChart3, Download, Landmark, Sheet, Loader2, Search } from "lucide-react";
import WeeklySummaryTab from "@/components/rental/WeeklySummaryTab";
import ManualBankTransferForm from "@/components/rental/ManualBankTransferForm";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, addDays, parseISO, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

// Get last N Monday dates (local timezone safe)
function toLocalDateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

function getWeekStarts(n = 5) {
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

const statusStyles = {
    paid: "bg-emerald-100 text-emerald-700 border-emerald-200",
    late: "bg-red-100 text-red-700 border-red-200",
    pending: "bg-amber-100 text-amber-700 border-amber-200",
    cancelled: "bg-slate-100 text-slate-500 border-slate-200",
    car_swap: "bg-blue-100 text-blue-700 border-blue-200",
    new_start: "bg-violet-100 text-violet-700 border-violet-200"
};

const statusLabels = { paid: "Paid", late: "Late", pending: "Due", cancelled: "Off Road", car_swap: "Car Swap", new_start: "New Start" };

// Statuses that represent expected non-payment — excluded from overdue/outstanding calculations
const nonPayableStatuses = ["paid", "cancelled", "car_swap", "new_start"];

function WeekCell({ weekStart, payment, driverRate, driverId, driverName, vehicleId, vehicleReg, onSaved }) {
    const [open, setOpen] = useState(false);
    const [form, setForm] = useState(null);
    const queryClient = useQueryClient();

    const isOverdue = !payment || (!nonPayableStatuses.includes(payment.status) && differenceInDays(new Date(), parseISO(weekStart)) > 7);
    const status = payment?.status || "pending";

    const saveMutation = useMutation({
        mutationFn: async (data) => {
            // Notify driver if marking as late and not already notified
            if (data.status === "late" && (!payment || !payment.late_notification_sent)) {
                await base44.entities.DriverNotification.create({
                    driver_id: driverId,
                    driver_email: "",
                    notification_type: "general",
                    title: "⚠️ Late Rental Payment",
                    message: `Your weekly rental payment of £${data.amount_due} for the week of ${format(parseISO(weekStart), "dd MMM yyyy")} is marked as late. Please arrange payment immediately.`,
                    priority: "urgent",
                    sent_by: "Fleet Management"
                });
                data.late_notification_sent = true;
            }

            if (payment?.id) {
                return base44.entities.WeeklyRental.update(payment.id, data);
            } else {
                return base44.entities.WeeklyRental.create({
                    driver_id: driverId,
                    driver_name: driverName,
                    vehicle_id: vehicleId,
                    vehicle_registration: vehicleReg,
                    week_start_date: weekStart,
                    ...data
                });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["weekly-rentals"] });
            toast.success("Payment updated");
            setOpen(false);
            onSaved?.();
        },
        onError: (e) => toast.error(e.message)
    });

    const handleSave = () => {
        const amountDue = form.amount_due === "" ? 0 : Number(form.amount_due);
        const payload = {
            status: form.status,
            amount_due: amountDue,
            notes: form.notes || "",
            ...(form.status === "paid" ? {
                amount_paid: form.amount_paid === "" ? amountDue : Number(form.amount_paid),
                paid_date: form.paid_date
            } : {}),
            ...(form.status === "late" ? { late_notification_sent: form.late_notification_sent } : {})
        };
        saveMutation.mutate(payload);
    };

    const openForm = () => {
        const initialStatus = payment?.status || "pending";
        const initialAmountDue = payment != null
            ? (payment.amount_due ?? 0)
            : (initialStatus === "cancelled" ? 0 : (driverRate ?? 0));
        setForm({
            status: initialStatus,
            amount_due: initialAmountDue,
            amount_paid: payment?.amount_paid ?? "",
            paid_date: payment?.paid_date || new Date().toISOString().split("T")[0],
            notes: payment?.notes || "",
            late_notification_sent: payment?.late_notification_sent || false
        });
        setOpen(true);
    };

    const handleStatusChange = (v) => {
        setForm(f => ({
            ...f,
            status: v,
            // Auto-zero amount_due for non-payable statuses
            amount_due: nonPayableStatuses.includes(v) && v !== "paid" ? 0 : f.amount_due
        }));
    };

    return (
        <>
            <button
                onClick={openForm}
                className={cn(
                    "text-xs px-2 py-1.5 rounded-md border font-medium w-full transition-all hover:opacity-80",
                    statusStyles[status],
                    isOverdue && status !== "paid" && "ring-2 ring-red-400 ring-offset-1"
                )}
            >
                {statusLabels[status]}
                {payment?.amount_due && <span className="block text-xs opacity-75">£{payment.amount_due}</span>}
            </button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Week of {format(parseISO(weekStart), "dd MMM yyyy")}</DialogTitle>
                        <p className="text-sm text-slate-500">{driverName} · {vehicleReg}</p>
                    </DialogHeader>
                    {form && (
                        <div className="space-y-3">
                            <div>
                                <Label>Status</Label>
                                <Select value={form.status} onValueChange={handleStatusChange}>
                                    <SelectTrigger className="mt-1">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="pending">Due / Pending</SelectItem>
                                        <SelectItem value="paid">Paid</SelectItem>
                                        <SelectItem value="late">Late</SelectItem>
                                        <SelectItem value="cancelled">Off Road / Cancelled (£0)</SelectItem>
                                        <SelectItem value="car_swap">Car Swap (£0)</SelectItem>
                                        <SelectItem value="new_start">New Start (£0)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label>Amount Due (£)</Label>
                                    <Input
                                        type="number"
                                        className="mt-1"
                                        value={form.amount_due}
                                        onChange={e => setForm(f => ({ ...f, amount_due: e.target.value === "" ? "" : parseFloat(e.target.value) }))}
                                    />
                                </div>
                                {form.status === "paid" && (
                                    <div>
                                        <Label>Amount Paid (£)</Label>
                                        <Input
                                            type="number"
                                            className="mt-1"
                                            value={form.amount_paid}
                                            onChange={e => setForm(f => ({ ...f, amount_paid: e.target.value === "" ? "" : parseFloat(e.target.value) }))}
                                        />
                                    </div>
                                )}
                            </div>
                            {form.status === "paid" && (
                                <div>
                                    <Label>Date Paid</Label>
                                    <Input type="date" className="mt-1" value={form.paid_date} onChange={e => setForm(f => ({ ...f, paid_date: e.target.value }))} />
                                </div>
                            )}
                            <div>
                                <Label>Notes</Label>
                                <Textarea className="mt-1 resize-none" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} />
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave} disabled={saveMutation.isPending}>
                            {saveMutation.isPending ? "Saving..." : "Save"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function EditRateDialog({ driver, open, onClose }) {
    const queryClient = useQueryClient();
    const [amount, setAmount] = useState(driver?.weekly_rent_amount || "");
    const [reason, setReason] = useState("");

    const updateMutation = useMutation({
        mutationFn: async () => {
            if (!reason.trim()) throw new Error("Please provide a reason for the rate change");
            await base44.entities.Driver.update(driver.id, { weekly_rent_amount: parseFloat(amount) });
            // Log this change as a note on a WeeklyRental record for history
            await base44.entities.WeeklyRental.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                vehicle_id: "",
                vehicle_registration: "RATE CHANGE",
                week_start_date: new Date().toISOString().split("T")[0],
                amount_due: parseFloat(amount),
                status: "paid",
                previous_amount: driver.weekly_rent_amount || 0,
                price_change_reason: reason,
                notes: `Rate changed from £${driver.weekly_rent_amount || 0} to £${amount}. Reason: ${reason}`
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["drivers"] });
            queryClient.invalidateQueries({ queryKey: ["weekly-rentals"] });
            toast.success("Rate updated");
            onClose();
        },
        onError: (e) => toast.error(e.message)
    });

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-sm">
                <DialogHeader>
                    <DialogTitle>Change Weekly Rate — {driver?.full_name}</DialogTitle>
                    <p className="text-sm text-slate-500">Current rate: £{driver?.weekly_rent_amount || "Not set"}</p>
                </DialogHeader>
                <div className="space-y-3">
                    <div>
                        <Label>New Weekly Amount (£)</Label>
                        <Input type="number" className="mt-1" value={amount} onChange={e => setAmount(e.target.value)} />
                    </div>
                    <div>
                        <Label>Reason for Change *</Label>
                        <Textarea className="mt-1 resize-none" rows={3} placeholder="e.g. Price increase effective June 2026, temporary reduction due to vehicle issue..." value={reason} onChange={e => setReason(e.target.value)} />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending || !amount || !reason.trim()}>
                        {updateMutation.isPending ? "Saving..." : "Update Rate"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function DriverRow({ driver, assignment, rentals, weekStarts, allAssignments, vehicles }) {
    const [expanded, setExpanded] = useState(false);
    const [editRate, setEditRate] = useState(false);
    const [historySearch, setHistorySearch] = useState("");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const driverRentals = rentals.filter(r => r.driver_id === driver.id);
    const rentalByWeek = {};
    driverRentals.forEach(r => { rentalByWeek[r.week_start_date] = r; });

    // Filtered payment history records (excludes RATE CHANGE entries)
    const historyRecords = useMemo(() => {
        let recs = driverRentals.filter(r => r.vehicle_registration !== "RATE CHANGE");
        const q = historySearch.trim().toLowerCase();
        if (q) {
            recs = recs.filter(r => {
                const reg = r.vehicle_registration || ((vehicles || []).find(v => v.id === r.vehicle_id)?.registration_number) || "";
                const notes = `${r.notes || ""} ${r.price_change_reason || ""}`.toLowerCase();
                return reg.toLowerCase().includes(q) || notes.includes(q) || driver.full_name.toLowerCase().includes(q);
            });
        }
        if (dateFrom) recs = recs.filter(r => r.week_start_date >= dateFrom);
        if (dateTo) recs = recs.filter(r => r.week_start_date <= dateTo);
        if (statusFilter !== "all") recs = recs.filter(r => r.status === statusFilter);
        return recs.sort((a, b) => b.week_start_date.localeCompare(a.week_start_date));
    }, [driverRentals, historySearch, dateFrom, dateTo, statusFilter, vehicles, driver.full_name]);

    const hasActiveFilters = historySearch.trim() || dateFrom || dateTo || statusFilter !== "all";
    const resetFilters = () => { setHistorySearch(""); setDateFrom(""); setDateTo(""); setStatusFilter("all"); };

    // Helper: resolve vehicle registration from vehicle_id
    const resolveReg = (a) => {
        if (!a) return "";
        if (a.vehicle_registration) return a.vehicle_registration;
        const v = (vehicles || []).find(v => v.id === a.vehicle_id);
        return v?.registration_number || "";
    };

    // Collect previous vehicle registrations from past assignments (excluding current)
    const previousRegs = useMemo(() => {
        const regs = (allAssignments || [])
            .filter(a => a.driver_id === driver.id && !a.is_current && a.vehicle_id)
            .map(a => resolveReg(a))
            .filter(Boolean);
        return [...new Set(regs)];
    }, [allAssignments, driver.id, vehicles]);

    const overdueCount = weekStarts.filter(ws => {
        const r = rentalByWeek[ws];
        return (!r || !nonPayableStatuses.includes(r.status)) && differenceInDays(new Date(), parseISO(ws)) > 7;
    }).length;

    // Driver lifetime earnings
    const totalPaid = driverRentals
        .filter(r => r.status === "paid" && r.vehicle_registration !== "RATE CHANGE")
        .reduce((sum, r) => sum + (r.amount_paid || r.amount_due || 0), 0);

    return (
        <>
            <tr className={cn("border-b border-slate-100 hover:bg-slate-50 transition-colors", overdueCount > 0 && "bg-red-50/40")}>
                <td className="px-4 py-3 min-w-[160px]">
                    <div>
                        <p className="font-semibold text-slate-900 text-sm">{driver.full_name}</p>
                        {assignment?.vehicle_registration && (
                            <p className="text-xs font-mono font-bold text-slate-700">{assignment.vehicle_registration}</p>
                        )}
                        {previousRegs.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-0.5">
                                {previousRegs.map(reg => (
                                    <span key={reg} className="text-xs font-mono text-slate-300 line-through">{reg}</span>
                                ))}
                            </div>
                        )}
                        {driver.bank_payment_reference && (
                            <p className="text-xs text-slate-400 mt-0.5">{driver.bank_payment_reference}</p>
                        )}
                        {overdueCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs text-red-600 font-medium mt-0.5">
                                <AlertTriangle className="w-3 h-3" /> {overdueCount} overdue
                            </span>
                        )}
                    </div>
                </td>
                <td className="px-4 py-3 min-w-[110px]">
                    <span className="text-sm font-mono font-bold text-slate-700">
                        {assignment?.vehicle_registration || "—"}
                    </span>
                </td>
                <td className="px-4 py-3 min-w-[120px]">
                    <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-slate-700">
                            {driver.weekly_rent_amount ? `£${driver.weekly_rent_amount}` : <span className="text-slate-400 font-normal">Not set</span>}
                        </span>
                        <button onClick={() => setEditRate(true)} className="text-slate-400 hover:text-slate-600 transition-colors">
                            <Pencil className="w-3.5 h-3.5" />
                        </button>
                    </div>
                    <p className="text-xs text-slate-400">Total: £{totalPaid.toLocaleString()}</p>
                </td>
                {weekStarts.map(ws => (
                    <td key={ws} className="px-2 py-3 min-w-[90px]">
                        <WeekCell
                            weekStart={ws}
                            payment={rentalByWeek[ws]}
                            driverRate={driver.weekly_rent_amount}
                            driverId={driver.id}
                            driverName={driver.full_name}
                            vehicleId={assignment?.vehicle_id || ""}
                            vehicleReg={assignment?.vehicle_registration || ""}
                        />
                    </td>
                ))}
                <td className="px-4 py-3">
                    <button onClick={() => setExpanded(!expanded)} className="text-slate-400 hover:text-slate-600">
                        {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                </td>
            </tr>
            {expanded && (
                <tr className="bg-slate-50 border-b border-slate-100">
                    <td colSpan={weekStarts.length + 4} className="px-4 py-3">
                        <div className="flex items-center justify-between mb-3">
                            <p className="text-xs font-semibold text-slate-500 uppercase">Payment History — {driver.full_name}</p>
                            {historyRecords.length > 0 && (
                                <span className="text-xs text-slate-400">{historyRecords.length} record{historyRecords.length !== 1 ? "s" : ""}</span>
                            )}
                        </div>
                        {driverRentals.filter(r => r.vehicle_registration !== "RATE CHANGE").length === 0 ? (
                            <p className="text-sm text-slate-400">No payment records yet</p>
                        ) : (
                            <>
                                {/* Search & filter controls */}
                                <div className="flex flex-wrap items-end gap-2 mb-3 p-3 bg-white rounded-lg border border-slate-200">
                                    <div className="flex-1 min-w-[180px] relative">
                                        <Label className="text-xs text-slate-500">Search</Label>
                                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 bottom-2.5 pointer-events-none" />
                                        <Input
                                            type="text"
                                            placeholder="Vehicle reg, notes, driver…"
                                            value={historySearch}
                                            onChange={e => setHistorySearch(e.target.value)}
                                            className="mt-1 h-8 text-sm pl-8"
                                        />
                                    </div>
                                    <div>
                                        <Label className="text-xs text-slate-500">From</Label>
                                        <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="mt-1 h-8 text-sm" />
                                    </div>
                                    <div>
                                        <Label className="text-xs text-slate-500">To</Label>
                                        <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="mt-1 h-8 text-sm" />
                                    </div>
                                    <div>
                                        <Label className="text-xs text-slate-500">Status</Label>
                                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                                            <SelectTrigger className="mt-1 h-8 text-sm w-[130px]"><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">All statuses</SelectItem>
                                                <SelectItem value="paid">Paid</SelectItem>
                                                <SelectItem value="pending">Due</SelectItem>
                                                <SelectItem value="late">Late</SelectItem>
                                                <SelectItem value="cancelled">Off Road</SelectItem>
                                                <SelectItem value="car_swap">Car Swap</SelectItem>
                                                <SelectItem value="new_start">New Start</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    {hasActiveFilters && (
                                        <Button variant="ghost" size="sm" onClick={resetFilters} className="h-8 text-xs text-slate-500 hover:text-slate-700">
                                            Clear
                                        </Button>
                                    )}
                                </div>
                                {historyRecords.length === 0 ? (
                                    <p className="text-sm text-slate-400 py-4 text-center">No records match your filters</p>
                                ) : (
                            <div className="overflow-x-auto">
                                <table className="text-xs w-full">
                                    <thead>
                                        <tr className="text-slate-400">
                                            <th className="text-left pb-1 pr-4">Week</th>
                                            <th className="text-left pb-1 pr-4">Vehicle</th>
                                            <th className="text-left pb-1 pr-4">Due</th>
                                            <th className="text-left pb-1 pr-4">Paid</th>
                                            <th className="text-left pb-1 pr-4">Status</th>
                                            <th className="text-left pb-1">Notes</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {historyRecords.map(r => {
                                        const regDisplay = r.vehicle_registration || ((vehicles || []).find(v => v.id === r.vehicle_id)?.registration_number) || "—";
                                        return (
                                        <tr key={r.id} className="border-t border-slate-100">
                                        <td className="py-1 pr-4">{format(parseISO(r.week_start_date), "dd MMM yyyy")}</td>
                                        <td className="py-1 pr-4 font-mono">{regDisplay}</td>
                                                    <td className="py-1 pr-4">£{r.amount_due}</td>
                                                    <td className="py-1 pr-4">{r.amount_paid ? `£${r.amount_paid}` : "—"}</td>
                                                    <td className="py-1 pr-4">
                                                        <span className={cn("px-1.5 py-0.5 rounded text-xs font-medium", statusStyles[r.status])}>
                                                            {statusLabels[r.status]}
                                                        </span>
                                                    </td>
                                                    <td className="py-1 text-slate-500">{r.notes || r.price_change_reason || "—"}</td>
                                                </tr>
                                                );
                                            })}
                                    </tbody>
                                </table>
                            </div>
                                )}
                            </>
                        )}
                        {driverRentals.some(r => r.price_change_reason) && (
                            <div className="mt-3">
                                <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Rate Change History</p>
                                {driverRentals.filter(r => r.price_change_reason).map(r => (
                                    <p key={r.id} className="text-xs text-slate-500">
                                        {format(parseISO(r.week_start_date), "dd MMM yyyy")} — £{r.previous_amount} → £{r.amount_due}: {r.price_change_reason}
                                    </p>
                                ))}
                            </div>
                        )}
                    </td>
                </tr>
            )}
            <EditRateDialog driver={driver} open={editRate} onClose={() => setEditRate(false)} />
        </>
    );
}

export default function RentalPayments() {
    const [activeTab, setActiveTab] = useState("drivers");
    const [showManualEntry, setShowManualEntry] = useState(false);
    const [exporting, setExporting] = useState(false);
    const weekStarts = useMemo(() => getWeekStarts(10).filter(ws => ws >= "2026-06-01"), []);
    // "2026-06-01" is the rental tracking start date — no weeks before this are shown

    const { data: drivers = [] } = useQuery({
        queryKey: ["drivers"],
        queryFn: () => base44.entities.Driver.filter({ status: "active" })
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ["driver-assignments"],
        queryFn: () => base44.entities.DriverAssignment.list("-start_date", 500)
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ["vehicles"],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const { data: rentals = [] } = useQuery({
        queryKey: ["weekly-rentals"],
        queryFn: async () => {
            let all = [];
            let batch = await base44.entities.WeeklyRental.list("-week_start_date", 500);
            all = all.concat(batch);
            while (batch.length === 500) {
                batch = await base44.entities.WeeklyRental.list("-week_start_date", 500, all.length);
                all = all.concat(batch);
            }
            return all;
        }
    });

    // Only drivers with a current vehicle assignment
    const assignedDrivers = useMemo(() => {
        return drivers.filter(d => assignments.some(a => a.driver_id === d.id && a.is_current));
    }, [drivers, assignments]);

    // Vehicle revenue: sum all paid rentals per vehicle
    const vehicleRevenue = useMemo(() => {
        const map = {};
        rentals.filter(r => r.status === "paid" && r.vehicle_registration !== "RATE CHANGE").forEach(r => {
            if (r.vehicle_id) map[r.vehicle_id] = (map[r.vehicle_id] || 0) + (r.amount_paid || r.amount_due || 0);
        });
        return map;
    }, [rentals]);

    // Global overdue alert: any payment > 7 days overdue
    const overdueAlerts = useMemo(() => {
        const alerts = [];
        assignedDrivers.forEach(driver => {
            if (!driver.weekly_rent_amount || driver.weekly_rent_amount <= 0) return;
            weekStarts.forEach(ws => {
                const r = rentals.find(x => x.driver_id === driver.id && x.week_start_date === ws);
                if ((!r || !nonPayableStatuses.includes(r.status)) && differenceInDays(new Date(), parseISO(ws)) > 7) {
                    const assignment = assignments.find(a => a.driver_id === driver.id && a.is_current);
                    const vehicle = vehicles.find(v => v.id === assignment?.vehicle_id);
                    alerts.push({ driver, weekStart: ws, assignment, vehicle });
                }
            });
        });
        return alerts;
    }, [assignedDrivers, rentals, weekStarts, assignments]);

    const exportCSV = () => {
        const headers = ["Driver", "Bank Ref", "Vehicle", "Weekly Rate", ...weekStarts.map(ws => format(parseISO(ws), "dd MMM yyyy"))];
        const rows = assignedDrivers.map(driver => {
            const assignment = assignments.find(a => a.driver_id === driver.id && a.is_current);
            const vehicle = vehicles.find(v => v.id === assignment?.vehicle_id);
            const driverRentals = rentals.filter(r => r.driver_id === driver.id);
            const rentalByWeek = {};
            driverRentals.forEach(r => { rentalByWeek[r.week_start_date] = r; });
            const weekCells = weekStarts.map(ws => {
                const r = rentalByWeek[ws];
                if (!r) return "Pending";
                return `${statusLabels[r.status] || "Pending"} £${r.amount_due}`;
            });
            return [
                driver.full_name,
                driver.bank_payment_reference || "",
                vehicle?.registration_number || "",
                driver.weekly_rent_amount ? `£${driver.weekly_rent_amount}` : "",
                ...weekCells
            ];
        });
        const csv = [headers, ...rows].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `rental-payments-${format(new Date(), "yyyy-MM-dd")}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const exportToSheets = async () => {
        setExporting(true);
        const weekDates = weekStarts.map(ws => format(parseISO(ws), "dd MMM yyyy"));
        const rows = assignedDrivers.map(driver => {
            const assignment = assignments.find(a => a.driver_id === driver.id && a.is_current);
            const vehicle = vehicles.find(v => v.id === assignment?.vehicle_id);
            const driverRentals = rentals.filter(r => r.driver_id === driver.id);
            const rentalByWeek = {};
            driverRentals.forEach(r => { rentalByWeek[r.week_start_date] = r; });
            return {
                driverName: driver.full_name,
                bankRef: driver.bank_payment_reference || "",
                vehicleReg: vehicle?.registration_number || "",
                weeklyRate: driver.weekly_rent_amount ? `£${driver.weekly_rent_amount}` : "",
                weekStatuses: weekStarts.map(ws => {
                    const r = rentalByWeek[ws];
                    if (!r) return "Pending";
                    return `${statusLabels[r.status] || "Pending"} £${r.amount_due}`;
                })
            };
        });
        try {
            const res = await base44.functions.invoke("exportRentalsToSheets", { rows, weekDates });
            toast.success("Exported to Google Sheets");
            window.open(res.data.url, "_blank");
        } catch (e) {
            toast.error("Failed to export: " + (e.response?.data?.error || e.message));
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex items-center gap-4 mb-6">
                    <Link to={createPageUrl("AdminDashboard")}>
                        <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
                    </Link>
                    <div className="flex-1">
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Weekly Rental Payments</h1>
                        <p className="text-slate-500 mt-1">{assignedDrivers.length} drivers currently assigned to vehicles</p>
                    </div>
                    <Button variant="outline" onClick={exportCSV} className="gap-2 shrink-0">
                        <Download className="w-4 h-4" /> Export CSV
                    </Button>
                    <Button variant="outline" onClick={exportToSheets} disabled={exporting} className="gap-2 shrink-0">
                        {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sheet className="w-4 h-4" />}
                        {exporting ? "Exporting…" : "Export to Sheets"}
                    </Button>
                    <Button onClick={() => setShowManualEntry(true)} className="gap-2 shrink-0 bg-slate-900 hover:bg-slate-800">
                        <Landmark className="w-4 h-4" /> Record Bank Transfer
                    </Button>
                </div>

                {/* Tabs */}
                <div className="flex gap-1 mb-6 bg-slate-100 p-1 rounded-xl w-fit">
                    <button
                        onClick={() => setActiveTab("drivers")}
                        className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === "drivers" ? "bg-white text-slate-900 shadow" : "text-slate-500 hover:text-slate-700"
                        )}
                    >
                        <LayoutList className="w-4 h-4" /> Driver View
                    </button>
                    <button
                        onClick={() => setActiveTab("summary")}
                        className={cn("flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                            activeTab === "summary" ? "bg-white text-slate-900 shadow" : "text-slate-500 hover:text-slate-700"
                        )}
                    >
                        <BarChart3 className="w-4 h-4" /> Weekly Summary
                    </button>
                </div>

                {/* Overdue admin alert — always visible */}
                {overdueAlerts.length > 0 && (
                    <div className="mb-6 p-4 bg-red-50 border-2 border-red-300 rounded-xl">
                        <div className="flex items-start gap-3">
                            <div className="p-2 bg-red-100 rounded-lg">
                                <Bell className="w-5 h-5 text-red-600" />
                            </div>
                            <div>
                                <p className="font-bold text-red-800 text-lg">⚠️ ACTION REQUIRED — {overdueAlerts.length} Overdue Payment{overdueAlerts.length > 1 ? "s" : ""}</p>
                                <p className="text-red-700 text-sm mb-2">The following payments are more than 7 days overdue and require immediate attention:</p>
                                <ul className="space-y-0.5">
                                    {overdueAlerts.map((a, i) => (
                                        <li key={i} className="text-sm font-medium text-red-800">
                                            • {a.driver.full_name} ({a.vehicle?.registration_number || "—"}) — week of {format(parseISO(a.weekStart), "dd MMM yyyy")}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === "summary" ? (
                    <WeeklySummaryTab
                        assignedDrivers={assignedDrivers}
                        assignments={assignments}
                        rentals={rentals}
                        vehicles={vehicles}
                    />
                ) : (
                    <>
                        {/* Legend */}
                        <div className="flex flex-wrap gap-3 mb-4">
                            {Object.entries(statusLabels).map(([k, v]) => (
                                <span key={k} className={cn("text-xs px-3 py-1 rounded-full border font-medium", statusStyles[k])}>{v}</span>
                            ))}
                            <span className="text-xs text-slate-500 self-center">· Click any week cell to update payment status</span>
                        </div>

                        {/* Main table */}
                        <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm bg-white">
                            <table className="w-full min-w-max">
                                <thead>
                                    <tr className="bg-slate-900 text-white text-xs">
                                        <th className="text-left px-4 py-3 font-semibold">Driver</th>
                                        <th className="text-left px-4 py-3 font-semibold">Vehicle</th>
                                        <th className="text-left px-4 py-3 font-semibold">Weekly Rate</th>
                                        {weekStarts.map((ws, i) => (
                                            <th key={ws} className="text-center px-2 py-3 font-semibold min-w-[90px]">
                                                <span className={i === 0 ? "text-emerald-300" : ""}>{i === 0 ? "This Week" : ""}</span>
                                                <span className="block font-normal opacity-80">{format(parseISO(ws), "dd MMM")}</span>
                                            </th>
                                        ))}
                                        <th className="px-4 py-3 w-8" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {assignedDrivers.length === 0 ? (
                                        <tr>
                                            <td colSpan={weekStarts.length + 4} className="text-center py-16 text-slate-400">
                                                No active drivers with vehicle assignments found
                                            </td>
                                        </tr>
                                    ) : (
                                        assignedDrivers.map(driver => {
                                            const assignment = assignments.find(a => a.driver_id === driver.id && a.is_current);
                                            const vehicle = vehicles.find(v => v.id === assignment?.vehicle_id);
                                            const assignmentWithReg = vehicle
                                                ? { ...assignment, vehicle_registration: vehicle.registration_number }
                                                : assignment;
                                            return (
                                                <DriverRow
                                                    key={driver.id}
                                                    driver={driver}
                                                    assignment={assignmentWithReg}
                                                    rentals={rentals}
                                                    weekStarts={weekStarts}
                                                    allAssignments={assignments}
                                                    vehicles={vehicles}
                                                />
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Vehicle Revenue Panel */}
                        {vehicles.filter(v => vehicleRevenue[v.id]).length > 0 && (
                            <div className="mt-8">
                                <h2 className="text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
                                    <PoundSterling className="w-5 h-5 text-emerald-600" />
                                    Vehicle Lifetime Revenue
                                </h2>
                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                                    {vehicles.filter(v => vehicleRevenue[v.id]).sort((a, b) => (vehicleRevenue[b.id] || 0) - (vehicleRevenue[a.id] || 0)).map(v => (
                                        <Card key={v.id} className="border-0 shadow-sm">
                                            <CardContent className="p-3 text-center">
                                                <p className="font-mono font-bold text-slate-800 text-sm">{v.registration_number}</p>
                                                <p className="text-xs text-slate-500">{v.make} {v.model}</p>
                                                <p className="text-lg font-bold text-emerald-600 mt-1">£{(vehicleRevenue[v.id] || 0).toLocaleString()}</p>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}

                <ManualBankTransferForm
                    open={showManualEntry}
                    onClose={() => setShowManualEntry(false)}
                    drivers={assignedDrivers}
                    assignments={assignments}
                    rentals={rentals}
                    weekStarts={weekStarts}
                    vehicles={vehicles}
                />
            </div>
        </div>
    );
}