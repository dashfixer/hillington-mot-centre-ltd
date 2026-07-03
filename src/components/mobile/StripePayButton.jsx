import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CreditCard, AlertCircle, Sparkles, Wallet } from "lucide-react";
import DeclarePaymentForm from "@/components/mobile/DeclarePaymentForm";

export default function StripePayButton({ rentals, driver }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showDeclare, setShowDeclare] = useState(false);

  const unpaidRentals = rentals.filter(r => r.status !== "paid");
  const totalOutstanding = unpaidRentals.reduce((s, r) => s + (r.amount_due || 0), 0);

  const isMonday = new Date().getDay() === 1;

  if (!unpaidRentals.length) return null;

  const handlePay = async () => {
    // Block if running in iframe
    if (window.self !== window.top) {
      alert("Payments only work from the published app. Please open the app directly.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await base44.functions.invoke("createRentalCheckout", {
        rental_ids: unpaidRentals.map(r => r.id),
        return_url: window.location.href,
      });
      if (res.data?.url) {
        window.location.href = res.data.url;
      } else {
        setError("Could not start checkout. Please try again.");
      }
    } catch (err) {
      setError("Payment failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className={`border-0 shadow-sm overflow-hidden ${isMonday ? "ring-2 ring-blue-500" : ""}`}>
      <CardContent className="p-4">
        {isMonday && (
          <div className="flex items-center gap-2 mb-3 text-blue-700 bg-blue-50 rounded-lg px-3 py-2">
            <Sparkles className="w-4 h-4 flex-shrink-0" />
            <p className="text-sm font-medium">It's Monday — time to pay your weekly rental!</p>
          </div>
        )}

        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              {unpaidRentals.length} week{unpaidRentals.length > 1 ? "s" : ""} outstanding
            </p>
            <p className="text-xs text-slate-500">Total: £{totalOutstanding.toFixed(2)}</p>
          </div>
          <p className="text-2xl font-bold text-slate-900">£{totalOutstanding.toFixed(2)}</p>
        </div>

        <Button
          className="w-full bg-blue-600 hover:bg-blue-700 text-white gap-2"
          size="lg"
          onClick={handlePay}
          disabled={loading}
        >
          <CreditCard className="w-5 h-5" />
          {loading ? "Opening checkout..." : `Pay Now — £${totalOutstanding.toFixed(2)}`}
        </Button>

        {error && (
          <div className="flex items-center gap-2 mt-2 text-red-600 text-sm">
            <AlertCircle className="w-4 h-4" />
            {error}
          </div>
        )}

        <div className="mt-3 border-t border-slate-100 pt-3">
          {showDeclare ? (
            <DeclarePaymentForm
              rentals={unpaidRentals}
              driver={driver}
              onClose={() => setShowDeclare(false)}
            />
          ) : (
            <button
              onClick={() => setShowDeclare(true)}
              className="w-full flex items-center justify-center gap-2 text-sm text-slate-500 hover:text-slate-700 font-medium py-1"
            >
              <Wallet className="w-4 h-4" />
              Already paid by bank transfer or cash?
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}