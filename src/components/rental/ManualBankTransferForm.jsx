import { useState, useMemo } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";
import { toast } from "sonner";

function toLocalDateStr(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

export default function ManualBankTransferForm({ open, onClose, drivers, assignments, rentals, weekStarts, vehicles }) {
    const queryClient = useQueryClient();
    const [driverId, setDriverId] = useState("");
    const [weekStart, setWeekStart] = useState(weekStarts[0] || toLocalDateStr(new Date()));
    const [amount, setAmount] = useState("");
    const [payDate, setPayDate] = useState(toLocalDateStr(new Date()));
    const [notes, setNotes] = useState("");

    const selectedDriver = useMemo(() => drivers.find(d => d.id === driverId), [drivers, driverId]);
    const assignment = useMemo(() => assignments.find(a => a.driver_id === driverId && a.is_current), [assignments, driverId]);
    const vehicleReg = useMemo(() => {
        if (assignment?.vehicle_registration) return assignment.vehicle_registration;
        const v = (vehicles || []).find(v => v.id === assignment?.vehicle_id);
        return v?.registration_number || "";
    }, [assignment, vehicles]);

    const existingRental = useMemo(() => {
        if (!driverId || !weekStart) return null;
        return rentals.find(r => r.driver_id === driverId && r.week_start_date === weekStart) || null;
    }, [rentals, driverId, weekStart]);

    // Auto-fill amount when driver or week changes
    const computedAmount = useMemo(() => {
        if (existingRental?.amount_due != null) return existingRental.amount_due;
        if (selectedDriver?.weekly_rent_amount) return selectedDriver.weekly_rent_amount;
        return "";
    }, [existingRental, selectedDriver]);

    const effectiveAmount = amount === "" ? computedAmount : amount;

    const saveMutation = useMutation({
        mutationFn: async () => {
            const payload = {
                status: "paid",
                amount_due: Number(effectiveAmount) || 0,
                amount_paid: Number(effectiveAmount) || 0,
                paid_date: payDate,
                notes: notes ? `Bank transfer — ${notes}` : "Bank transfer (manual entry by admin)",
            };

            if (existingRental?.id) {
                return base44.entities.WeeklyRental.update(existingRental.id, payload);
            } else {
                return base44.entities.WeeklyRental.create({
                    driver_id: driverId,
                    driver_name: selectedDriver?.full_name || "",
                    vehicle_id: assignment?.vehicle_id || "",
                    vehicle_registration: vehicleReg || "",
                    week_start_date: weekStart,
                    ...payload,
                });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["weekly-rentals"] });
            toast.success(`Payment recorded for ${selectedDriver?.full_name}`);
            // Reset form
            setDriverId("");
            setAmount("");
            setNotes("");
            onClose();
        },
        onError: (e) => toast.error(e.message),
    });

    const handleDriverChange = (v) => {
        setDriverId(v);
        setAmount("");
    };

    const handleWeekChange = (v) => {
        setWeekStart(v);
        setAmount("");
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Record Bank Transfer / Cash Payment</DialogTitle>
                    <p className="text-sm text-slate-500">Manually reconcile a payment for a driver without Stripe access</p>
                </DialogHeader>
                <div className="space-y-4">
                    <div>
                        <Label>Driver</Label>
                        <Select value={driverId} onValueChange={handleDriverChange}>
                            <SelectTrigger className="mt-1">
                                <SelectValue placeholder="Select driver..." />
                            </SelectTrigger>
                            <SelectContent>
                                {drivers.map(d => (
                                    <SelectItem key={d.id} value={d.id}>
                                        {d.full_name}
                                        {d.stripe_payment_enabled ? " (Stripe)" : ""}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {selectedDriver && (
                            <p className="text-xs text-slate-400 mt-1">
                                {vehicleReg || "No vehicle assigned"}
                                {selectedDriver.stripe_payment_enabled && " · Stripe enabled"}
                            </p>
                        )}
                    </div>

                    <div>
                        <Label>Week Starting</Label>
                        <Select value={weekStart} onValueChange={handleWeekChange}>
                            <SelectTrigger className="mt-1">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {weekStarts.map(ws => (
                                    <SelectItem key={ws} value={ws}>
                                        {format(new Date(ws), "dd MMM yyyy")}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        {existingRental && (
                            <p className="text-xs text-amber-600 mt-1">
                                Existing record: {existingRental.status} — £{existingRental.amount_due}
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <Label>Amount Paid (£)</Label>
                            <Input
                                type="number"
                                className="mt-1"
                                value={effectiveAmount}
                                onChange={e => setAmount(e.target.value)}
                                placeholder={computedAmount || "0"}
                            />
                        </div>
                        <div>
                            <Label>Date Paid</Label>
                            <Input
                                type="date"
                                className="mt-1"
                                value={payDate}
                                onChange={e => setPayDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div>
                        <Label>Notes (optional)</Label>
                        <Textarea
                            className="mt-1 resize-none"
                            rows={2}
                            placeholder="e.g. bank ref, cash received, payer name..."
                            value={notes}
                            onChange={e => setNotes(e.target.value)}
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button
                        onClick={() => saveMutation.mutate()}
                        disabled={saveMutation.isPending || !driverId}
                    >
                        {saveMutation.isPending ? "Saving..." : "Record Payment"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}