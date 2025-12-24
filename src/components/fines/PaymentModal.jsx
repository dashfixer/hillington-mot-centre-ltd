import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CreditCard } from "lucide-react";

export default function PaymentModal({ open, onOpenChange, fine, onRecordPayment, isLoading }) {
    const [paymentAmount, setPaymentAmount] = useState("");
    const [paymentNotes, setPaymentNotes] = useState("");

    const outstanding = fine ? fine.total_amount - (fine.amount_paid || 0) : 0;

    useEffect(() => {
        if (open && fine) {
            setPaymentAmount(outstanding.toFixed(2));
            setPaymentNotes("");
        }
    }, [open, fine, outstanding]);

    const handleSubmit = (e) => {
        e.preventDefault();
        const amount = Number(paymentAmount);
        const newTotalPaid = (fine.amount_paid || 0) + amount;
        const newOutstanding = fine.total_amount - newTotalPaid;
        
        const updatedFine = {
            ...fine,
            amount_paid: newTotalPaid,
            amount_outstanding: newOutstanding,
            status: newOutstanding <= 0 ? "paid" : "partially_paid",
            notes: paymentNotes ? `${fine.notes || ""}\nPayment: £${amount.toFixed(2)} - ${paymentNotes}`.trim() : fine.notes
        };
        
        onRecordPayment(updatedFine);
    };

    if (!fine) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <CreditCard className="w-5 h-5 text-blue-600" />
                        Record Payment
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                    <div className="p-4 bg-slate-50 rounded-lg">
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <div>
                                <p className="text-slate-500 mb-1">Total Amount</p>
                                <p className="font-bold text-lg">£{fine.total_amount.toFixed(2)}</p>
                            </div>
                            <div>
                                <p className="text-slate-500 mb-1">Already Paid</p>
                                <p className="font-bold text-lg text-green-600">£{(fine.amount_paid || 0).toFixed(2)}</p>
                            </div>
                            <div className="col-span-2 pt-2 border-t">
                                <p className="text-slate-500 mb-1">Outstanding</p>
                                <p className="font-bold text-2xl text-red-600">£{outstanding.toFixed(2)}</p>
                            </div>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-2">
                            <Label>Payment Amount (£) *</Label>
                            <Input
                                type="number"
                                step="0.01"
                                value={paymentAmount}
                                onChange={(e) => setPaymentAmount(e.target.value)}
                                max={outstanding}
                                placeholder="0.00"
                                required
                            />
                            <p className="text-xs text-slate-500">
                                Maximum: £{outstanding.toFixed(2)}
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label>Payment Notes</Label>
                            <Textarea
                                value={paymentNotes}
                                onChange={(e) => setPaymentNotes(e.target.value)}
                                placeholder="e.g., Partial payment, Cash, Bank transfer..."
                                rows={2}
                            />
                        </div>

                        <div className="flex gap-3 pt-4">
                            <Button 
                                type="button" 
                                variant="outline" 
                                onClick={() => onOpenChange(false)}
                                className="flex-1"
                            >
                                Cancel
                            </Button>
                            <Button 
                                type="submit" 
                                className="flex-1 bg-blue-600 hover:bg-blue-700"
                                disabled={isLoading || !paymentAmount || Number(paymentAmount) <= 0 || Number(paymentAmount) > outstanding}
                            >
                                {isLoading ? "Processing..." : "Record Payment"}
                            </Button>
                        </div>
                    </form>
                </div>
            </DialogContent>
        </Dialog>
    );
}