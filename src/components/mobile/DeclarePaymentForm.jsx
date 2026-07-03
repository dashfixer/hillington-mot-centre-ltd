import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Send, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

const METHODS = ["Bank Transfer", "Cash", "BACS", "Card"];

export default function DeclarePaymentForm({ rentals, driver, onClose }) {
  const queryClient = useQueryClient();
  const [method, setMethod] = useState("Bank Transfer");
  const [payDate, setPayDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [amount, setAmount] = useState(rentals.reduce((s, r) => s + (r.amount_due || 0), 0).toFixed(2));
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);

  const totalDue = rentals.reduce((s, r) => s + (r.amount_due || 0), 0);
  const weekLabels = rentals.map(r => format(new Date(r.week_start_date), "dd MMM yyyy")).join(", ");

  const markPaid = useMutation({
    mutationFn: async () => {
      const noteText = `Driver declared: paid via ${method}${note ? ` — ${note}` : ""}`;
      await Promise.all(rentals.map(r =>
        base44.entities.WeeklyRental.update(r.id, {
          status: "paid",
          paid_date: payDate,
          amount_paid: parseFloat(amount) || r.amount_due,
          notes: noteText,
        })
      ));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["driver-rentals"] });
    },
  });

  const sendToAdmin = useMutation({
    mutationFn: (msg) => base44.entities.DirectMessage.create(msg),
  });

  const handleSubmit = async () => {
    await markPaid.mutateAsync();

    const msg = `Hi, I've already paid my weekly rental.\n\n• Week(s): ${weekLabels}\n• Amount: £${amount}\n• Method: ${method}\n• Date paid: ${format(new Date(payDate), "dd MMM yyyy")}${note ? `\n• Note: ${note}` : ""}`;
    await sendToAdmin.mutateAsync({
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
      <div className="text-center py-4">
        <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2" />
        <p className="font-semibold text-slate-800 text-sm">Payment declared!</p>
        <p className="text-xs text-slate-500 mt-1">Admin has been notified you paid via {method}.</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={onClose}>Done</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3 pt-1">
      <div>
        <label className="text-xs font-semibold text-slate-600 block mb-1.5">How was your payment made?</label>
        <div className="flex flex-wrap gap-2">
          {METHODS.map(m => (
            <button
              key={m}
              onClick={() => setMethod(m)}
              className={cn(
                "px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors",
                method === m ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200"
              )}
            >{m}</button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Date Paid</label>
          <input
            type="date"
            value={payDate}
            onChange={e => setPayDate(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-slate-600 block mb-1">Amount (£)</label>
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400"
          />
        </div>
      </div>
      <div>
        <label className="text-xs font-semibold text-slate-600 block mb-1">Note (optional)</label>
        <textarea
          value={note}
          onChange={e => setNote(e.target.value)}
          rows={2}
          placeholder="e.g. reference number, bank name"
          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 resize-none"
        />
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1" onClick={onClose}>Cancel</Button>
        <Button
          size="sm"
          className="flex-1 bg-slate-900 hover:bg-slate-800"
          onClick={handleSubmit}
          disabled={markPaid.isPending || sendToAdmin.isPending}
        >
          {markPaid.isPending || sendToAdmin.isPending ? (
            <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Sending...</>
          ) : (
            <><Send className="w-4 h-4 mr-1" /> Notify Admin</>
          )}
        </Button>
      </div>
    </div>
  );
}