import { useState, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Search, Landmark, PoundSterling, Download, CheckCircle2, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, parseISO, isWithinInterval } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

function isManualPayment(notes) {
    if (!notes) return false;
    const n = notes.toLowerCase();
    return n.includes("bank transfer") || n.includes("driver declared") || n.includes("cash") || n.includes("bacs");
}

function parseMethod(notes) {
    if (!notes) return "—";
    const n = notes.toLowerCase();
    if (n.includes("driver declared")) {
        const match = notes.match(/paid via (\w[\w\s]*)/i);
        return match ? match[1].trim() : "Manual";
    }
    if (n.includes("bank transfer")) return "Bank Transfer";
    if (n.includes("cash")) return "Cash";
    if (n.includes("bacs")) return "BACS";
    return "Manual";
}

export default function BankTransferReconciliation() {
    const queryClient = useQueryClient();
    const [search, setSearch] = useState("");
    const [methodFilter, setMethodFilter] = useState("all");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [selected, setSelected] = useState([]);

    const { data: rentals = [], isLoading } = useQuery({
        queryKey: ["manual-payments-recon"],
        queryFn: () => base44.entities.WeeklyRental.filter({ status: "paid" }, "-paid_date", 500),
    });

    const bulkReconcile = useMutation({
        mutationFn: async (ids) => {
            await base44.entities.WeeklyRental.bulkUpdate(ids.map(id => ({ id, reconciled: true })));
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["manual-payments-recon"] });
            setSelected([]);
            toast.success(`${selected.length} payment(s) marked as reconciled`);
        },
        onError: (e) => toast.error(e.message),
    });

    const toggleSelect = (id) => {
        setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
    };

    const toggleSelectAll = () => {
        const unreconciledIds = manualPayments.filter(r => !r.reconciled).map(r => r.id);
        if (unreconciledIds.length > 0 && unreconciledIds.every(id => selected.includes(id))) {
            setSelected(prev => prev.filter(id => !unreconciledIds.includes(id)));
        } else {
            setSelected(prev => [...new Set([...prev, ...unreconciledIds])]);
        }
    };

    const allUnreconciledSelected = manualPayments.filter(r => !r.reconciled).length > 0 &&
        manualPayments.filter(r => !r.reconciled).every(r => selected.includes(r.id));

    const manualPayments = useMemo(() => {
        return rentals
            .filter(r => isManualPayment(r.notes))
            .filter(r => {
                if (methodFilter !== "all") {
                    const m = parseMethod(r.notes).toLowerCase();
                    if (!m.includes(methodFilter.toLowerCase())) return false;
                }
                if (search) {
                    const q = search.toLowerCase();
                    const haystack = `${r.driver_name || ""} ${r.notes || ""} ${r.vehicle_registration || ""}`.toLowerCase();
                    if (!haystack.includes(q)) return false;
                }
                if (fromDate && r.paid_date && parseISO(r.paid_date) < parseISO(fromDate)) return false;
                if (toDate && r.paid_date && parseISO(r.paid_date) > parseISO(toDate)) return false;
                return true;
            })
            .sort((a, b) => (b.paid_date || "").localeCompare(a.paid_date || ""));
    }, [rentals, search, methodFilter, fromDate, toDate]);

    const totalAmount = manualPayments.reduce((s, r) => s + (r.amount_paid || r.amount_due || 0), 0);

    const handleExport = () => {
        const rows = [
            ["Driver", "Date Paid", "Week Starting", "Amount", "Method", "Vehicle", "Notes"],
            ...manualPayments.map(r => [
                r.driver_name || "",
                r.paid_date ? format(parseISO(r.paid_date), "dd/MM/yyyy") : "",
                r.week_start_date ? format(parseISO(r.week_start_date), "dd/MM/yyyy") : "",
                r.amount_paid || r.amount_due || 0,
                parseMethod(r.notes),
                r.vehicle_registration || "",
                (r.notes || "").replace(/\n/g, " "),
            ])
        ];
        const csv = rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `bank-transfers-${format(new Date(), "yyyy-MM-dd")}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-4 lg:p-8 max-w-7xl mx-auto">
            <div className="flex items-center gap-4 mb-6">
                <Link to={createPageUrl("RentalPayments")}>
                    <Button variant="outline" size="icon">
                        <ArrowLeft className="w-4 h-4" />
                    </Button>
                </Link>
                <div className="flex-1">
                    <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
                        <Landmark className="w-6 h-6 text-slate-700" />
                        Bank Transfer Reconciliation
                    </h1>
                    <p className="text-sm text-slate-500">All manually reconciled payments — cross-reference with bank statements</p>
                </div>
                <div className="flex items-center gap-2">
                    {selected.length > 0 && (
                        <Button
                            onClick={() => bulkReconcile.mutate(selected)}
                            disabled={bulkReconcile.isPending}
                            className="bg-emerald-600 hover:bg-emerald-700"
                        >
                            {bulkReconcile.isPending
                                ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Marking...</>
                                : <><CheckCircle2 className="w-4 h-4 mr-1" /> Mark {selected.length} as Reconciled</>
                            }
                        </Button>
                    )}
                    <Button variant="outline" onClick={handleExport} disabled={manualPayments.length === 0}>
                        <Download className="w-4 h-4 mr-1" /> Export CSV
                    </Button>
                </div>
            </div>

            {/* Filters */}
            <Card className="mb-4 border-0 shadow-sm">
                <CardContent className="p-4">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                        <div className="relative">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <Input
                                placeholder="Search driver, notes, reg..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="pl-9"
                            />
                        </div>
                        <Select value={methodFilter} onValueChange={setMethodFilter}>
                            <SelectTrigger>
                                <SelectValue placeholder="All methods" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Methods</SelectItem>
                                <SelectItem value="bank transfer">Bank Transfer</SelectItem>
                                <SelectItem value="bacs">BACS</SelectItem>
                                <SelectItem value="cash">Cash</SelectItem>
                                <SelectItem value="card">Card</SelectItem>
                            </SelectContent>
                        </Select>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">From</label>
                            <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} />
                        </div>
                        <div>
                            <label className="text-xs text-slate-500 block mb-1">To</label>
                            <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Summary */}
            <div className="grid grid-cols-3 gap-3 mb-4">
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4 text-center">
                        <p className="text-xs text-slate-500">Payments Found</p>
                        <p className="text-2xl font-bold text-slate-800">{manualPayments.length}</p>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4 text-center">
                        <p className="text-xs text-slate-500">Total Reconciled</p>
                        <p className="text-2xl font-bold text-emerald-600">£{totalAmount.toFixed(2)}</p>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-4 text-center">
                        <p className="text-xs text-slate-500">Date Range</p>
                        <p className="text-sm font-semibold text-slate-700 mt-1">
                            {manualPayments.length > 0
                                ? `${manualPayments[manualPayments.length - 1].paid_date ? format(parseISO(manualPayments[manualPayments.length - 1].paid_date), "dd MMM") : "—"} – ${manualPayments[0].paid_date ? format(parseISO(manualPayments[0].paid_date), "dd MMM") : "—"}`
                                : "—"
                            }
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Table */}
            <Card className="border-0 shadow-sm overflow-hidden">
                {isLoading ? (
                    <CardContent className="py-16 flex justify-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-700" />
                    </CardContent>
                ) : manualPayments.length === 0 ? (
                    <CardContent className="py-16 text-center">
                        <Landmark className="w-12 h-12 text-slate-200 mx-auto mb-3" />
                        <p className="text-slate-500 text-sm">No manual payments found matching your filters</p>
                    </CardContent>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead className="bg-slate-50 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3 w-10">
                                        <Checkbox
                                            checked={allUnreconciledSelected}
                                            onCheckedChange={toggleSelectAll}
                                        />
                                    </th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Driver</th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Date Paid</th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Week Starting</th>
                                    <th className="text-right font-semibold text-slate-600 px-4 py-3">Amount</th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Method</th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Status</th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Vehicle</th>
                                    <th className="text-left font-semibold text-slate-600 px-4 py-3">Notes</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {manualPayments.map(r => {
                                    const isSelected = selected.includes(r.id);
                                    const isReconciled = r.reconciled === true;
                                    return (
                                        <tr key={r.id} className={cn("hover:bg-slate-50", isReconciled && "bg-emerald-50/40", isSelected && "bg-blue-50/50")}>
                                            <td className="px-4 py-3">
                                                {isReconciled ? (
                                                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                                ) : (
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={() => toggleSelect(r.id)}
                                                    />
                                                )}
                                            </td>
                                            <td className="px-4 py-3 font-medium text-slate-800">{r.driver_name || "—"}</td>
                                            <td className="px-4 py-3 text-slate-600">
                                                {r.paid_date ? format(parseISO(r.paid_date), "dd MMM yyyy") : "—"}
                                            </td>
                                            <td className="px-4 py-3 text-slate-500">
                                                {r.week_start_date ? format(parseISO(r.week_start_date), "dd MMM yyyy") : "—"}
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold text-slate-800">
                                                £{(r.amount_paid || r.amount_due || 0).toFixed(2)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                                                    {parseMethod(r.notes)}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3">
                                                {isReconciled ? (
                                                    <Badge className="text-xs bg-emerald-100 text-emerald-700 border-emerald-200">
                                                        <CheckCircle2 className="w-3 h-3 mr-1" /> Reconciled
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="outline" className="text-xs bg-amber-50 text-amber-600 border-amber-200">
                                                        Pending
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-slate-500 text-xs">{r.vehicle_registration || "—"}</td>
                                            <td className="px-4 py-3 text-slate-500 text-xs max-w-xs truncate" title={r.notes}>
                                                {r.notes || "—"}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot className="bg-slate-50 border-t-2 border-slate-200">
                                <tr>
                                    <td className="px-4 py-3"></td>
                                    <td colSpan={2} className="px-4 py-3 font-bold text-slate-700 text-right">Total:</td>
                                    <td className="px-4 py-3 text-right font-bold text-emerald-600 text-base">£{totalAmount.toFixed(2)}</td>
                                    <td colSpan={4} className="px-4 py-3 text-xs text-slate-400">
                                        {manualPayments.length} payment(s) · {manualPayments.filter(r => r.reconciled).length} reconciled
                                        {selected.length > 0 && ` · ${selected.length} selected`}
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}