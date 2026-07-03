import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";
import { PoundSterling, CheckCircle2, Clock, AlertCircle, ChevronDown, ChevronUp, Send, Landmark } from "lucide-react";
import { cn } from "@/lib/utils";
import StripePayButton from "@/components/mobile/StripePayButton";
import DeclarePaymentForm from "@/components/mobile/DeclarePaymentForm";

const PAYMENT_METHODS = ["Bank Transfer", "Cash", "Card", "BACS"];

const statusConfig = {
    paid: { label: "Paid", color: "bg-emerald-100 text-emerald-700 border-emerald-200", icon: CheckCircle2 },
    pending: { label: "Pending", color: "bg-amber-100 text-amber-700 border-amber-200", icon: Clock },
    late: { label: "Late", color: "bg-red-100 text-red-700 border-red-200", icon: AlertCircle },
};

function PaymentLogForm({ rental, driver, onClose }) {
    const queryClient = useQueryClient();
    const [payDate, setPayDate] = useState(format(new Date(), "yyyy-MM-dd"));
    const [method, setMethod] = useState("Bank Transfer");
    const [amount, setAmount] = useState(rental.amount_due || "");
    const [note, setNote] = useState("");
    const [done, setDone] = useState(false);

    const updateRental = useMutation({
        mutationFn: (data) => base44.entities.WeeklyRental.update(rental.id, data),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ["driver-rentals"] }),
    });

    const sendMessage = useMutation({
        mutationFn: (msg) => base44.entities.DirectMessage.create(msg),
    });

    const handleSubmit = async () => {
        const noteText = `Paid via ${method}${note ? ` — ${note}` : ""}`;
        await updateRental.mutateAsync({
            status: "paid",
            paid_date: payDate,
            amount_paid: parseFloat(amount) || rental.amount_due,
            notes: noteText,
        });

        const weekLabel = format(parseISO(rental.week_start_date), "dd MMM yyyy");
        const msg = `Hi, I've made my weekly rental payment.\n\n• Week: ${weekLabel}\n• Amount: £${amount}\n• Method: ${method}\n• Date paid: ${format(parseISO(payDate), "dd MMM yyyy")}${note ? `\n• Note: ${note}` : ""}`;
        await sendMessage.mutateAsync({
            driver_id: driver.id,
            driver_name: driver.full_name,
            sender_type: "driver",
            sender_name: driver.full_name,
            message: msg,
            thread_id: driver.id,
        });

        setDone(true);
    };

    if (done) {
        return (
            <div className="text-center py-6">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="font-semibold text-slate-800">Payment logged!</p>
                <p className="text-sm text-slate-500 mt-1">Office notified you paid via {method}.</p>
                <Button variant="outline" size="sm" className="mt-4" onClick={onClose}>Done</Button>
            </div>
        );
    }

    return (
        <div className="space-y-4 pt-2">
            <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Date Paid</label>
                <input
                    type="date"
                    value={payDate}
                    onChange={e => setPayDate(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
            <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Payment Method</label>
                <div className="flex flex-wrap gap-2">
                    {PAYMENT_METHODS.map(m => (
                        <button
                            key={m}
                            onClick={() => setMethod(m)}
                            className={cn(
                                "px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors",
                                method === m ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200"
                            )}
                        >{m}</button>
                    ))}
                </div>
            </div>
            <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Amount Paid (£)</label>
                <input
                    type="number"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
            <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Note (optional)</label>
                <textarea
                    value={note}
                    onChange={e => setNote(e.target.value)}
                    rows={2}
                    placeholder="e.g. paid via Revolut, reference: 12345"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
            </div>
            <p className="text-xs text-slate-400 flex items-center gap-1">
                <Send className="w-3 h-3 text-blue-500" /> Office will be notified with your payment details
            </p>
            <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1" onClick={onClose}>Cancel</Button>
                <Button size="sm" className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={handleSubmit} disabled={updateRental.isPending || sendMessage.isPending}>
                    {updateRental.isPending || sendMessage.isPending ? "Sending..." : "Confirm & Notify Office"}
                </Button>
            </div>
        </div>
    );
}

function RentalRow({ rental, driver }) {
    const [open, setOpen] = useState(false);
    const cfg = statusConfig[rental.status] || statusConfig.pending;
    const Icon = cfg.icon;
    const weekLabel = format(parseISO(rental.week_start_date), "dd MMM yyyy");

    return (
        <Card className="border-0 shadow-sm overflow-hidden">
            <CardContent className="p-0">
                <button
                    className="w-full flex items-center justify-between px-4 py-3 text-left"
                    onClick={() => setOpen(o => !o)}
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-100 rounded-lg">
                            <PoundSterling className="w-4 h-4 text-slate-600" />
                        </div>
                        <div>
                            <p className="font-semibold text-slate-800 text-sm">Week of {weekLabel}</p>
                            <p className="text-xs text-slate-500">Due: £{rental.amount_due}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <Badge className={cn("text-xs border font-medium", cfg.color)}>
                            <Icon className="w-3 h-3 mr-1" />{cfg.label}
                        </Badge>
                        {open ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                    </div>
                </button>

                {open && (
                    <div className="px-4 pb-4 border-t border-slate-100">
                        {rental.status === "paid" ? (
                            <div className="pt-3 space-y-1 text-sm text-slate-600">
                                {rental.paid_date && <p>✅ Paid on {format(parseISO(rental.paid_date), "dd MMM yyyy")}</p>}
                                {rental.amount_paid && <p>💷 Amount: £{rental.amount_paid}</p>}
                                {rental.notes && <p>📝 {rental.notes}</p>}
                            </div>
                        ) : (
                            <div className="pt-3">
                                <p className="text-sm text-slate-600 mb-3">Log your payment details below:</p>
                                <PaymentLogForm rental={rental} driver={driver} onClose={() => setOpen(false)} />
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export default function DriverPaymentHistory({ driver }) {
    const { data: rentals = [], isLoading } = useQuery({
        queryKey: ["driver-rentals", driver.id],
        queryFn: () => base44.entities.WeeklyRental.filter({ driver_id: driver.id }, "-week_start_date", 20),
        enabled: !!driver,
    });

    const [showDeclare, setShowDeclare] = useState(false);

    const totalDue = rentals.reduce((s, r) => s + (r.amount_due || 0), 0);
    const totalPaid = rentals.filter(r => r.status === "paid").reduce((s, r) => s + (r.amount_paid || r.amount_due || 0), 0);
    const outstanding = rentals.filter(r => r.status !== "paid").reduce((s, r) => s + (r.amount_due || 0), 0);
    const unpaidRentals = rentals.filter(r => r.status !== "paid" && r.status !== "cancelled");

    if (isLoading) return (
        <div className="flex items-center justify-center py-16">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
    );

    return (
        <div className="space-y-4">
            {/* Summary cards */}
            <div className="grid grid-cols-3 gap-3">
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-3 text-center">
                        <p className="text-xs text-slate-500">Total Paid</p>
                        <p className="font-bold text-emerald-600">£{totalPaid.toFixed(0)}</p>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-3 text-center">
                        <p className="text-xs text-slate-500">Outstanding</p>
                        <p className={cn("font-bold", outstanding > 0 ? "text-red-600" : "text-slate-400")}>£{outstanding.toFixed(0)}</p>
                    </CardContent>
                </Card>
                <Card className="border-0 shadow-sm">
                    <CardContent className="p-3 text-center">
                        <p className="text-xs text-slate-500">Weeks</p>
                        <p className="font-bold text-slate-700">{rentals.length}</p>
                    </CardContent>
                </Card>
            </div>

            {driver?.stripe_payment_enabled && <StripePayButton rentals={rentals} driver={driver} />}

            {/* Non-Stripe drivers: report a manual payment */}
            {!driver?.stripe_payment_enabled && unpaidRentals.length > 0 && (
                <Card className="border-0 shadow-sm bg-blue-50/50">
                    <CardContent className="p-4">
                        {showDeclare ? (
                            <DeclarePaymentForm
                                rentals={unpaidRentals}
                                driver={driver}
                                onClose={() => setShowDeclare(false)}
                            />
                        ) : (
                            <div className="text-center">
                                <p className="text-sm font-semibold text-slate-800 mb-1">Already paid?</p>
                                <p className="text-xs text-slate-500 mb-3">Report your payment method so the office knows how you settled your bill</p>
                                <Button
                                    size="sm"
                                    className="bg-blue-600 hover:bg-blue-700 w-full"
                                    onClick={() => setShowDeclare(true)}
                                >
                                    <Landmark className="w-4 h-4 mr-1" /> Report Payment
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}

            {rentals.length === 0 ? (
                <Card className="border-0 shadow-sm">
                    <CardContent className="py-12 text-center">
                        <PoundSterling className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                        <p className="text-slate-500 text-sm">No payment records yet</p>
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-2">
                    {rentals.map(r => (
                        <RentalRow key={r.id} rental={r} driver={driver} />
                    ))}
                </div>
            )}
        </div>
    );
}