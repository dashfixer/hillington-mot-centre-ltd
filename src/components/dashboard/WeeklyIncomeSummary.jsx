import { useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { PoundSterling, CreditCard, Landmark, TrendingUp, RefreshCw } from "lucide-react";
import { startOfWeek, format, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

function isStripePayment(notes) {
    return notes?.toLowerCase().includes("stripe") || false;
}

function isManualPayment(notes) {
    if (!notes) return false;
    const n = notes.toLowerCase();
    return n.includes("bank transfer") || n.includes("driver declared") || n.includes("cash") || n.includes("bacs") || n.includes("card");
}

export default function WeeklyIncomeSummary() {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const weekStartStr = format(weekStart, "yyyy-MM-dd");

    const { data: rentals = [], isLoading } = useQuery({
        queryKey: ["weekly-income-summary", weekStartStr],
        queryFn: () =>
            base44.entities.WeeklyRental.filter(
                { status: "paid", week_start_date: weekStartStr },
                "-paid_date",
                500
            ),
    });

    const { stripeTotal, manualTotal, stripeCount, manualCount, total } = useMemo(() => {
        const stripe = rentals.filter(r => isStripePayment(r.notes));
        const manual = rentals.filter(r => isManualPayment(r.notes));
        const sTotal = stripe.reduce((s, r) => s + (r.amount_paid || r.amount_due || 0), 0);
        const mTotal = manual.reduce((s, r) => s + (r.amount_paid || r.amount_due || 0), 0);
        return {
            stripeTotal: sTotal,
            manualTotal: mTotal,
            stripeCount: stripe.length,
            manualCount: manual.length,
            total: sTotal + mTotal,
        };
    }, [rentals]);

    const cards = [
        {
            label: "Total Collected",
            value: total,
            count: stripeCount + manualCount,
            icon: PoundSterling,
            bg: "bg-emerald-50",
            iconBg: "bg-emerald-100",
            iconColor: "text-emerald-600",
            valueColor: "text-emerald-900",
            labelColor: "text-emerald-700",
        },
        {
            label: "Stripe Payments",
            value: stripeTotal,
            count: stripeCount,
            icon: CreditCard,
            bg: "bg-blue-50",
            iconBg: "bg-blue-100",
            iconColor: "text-blue-600",
            valueColor: "text-blue-900",
            labelColor: "text-blue-700",
        },
        {
            label: "Bank / Cash Transfers",
            value: manualTotal,
            count: manualCount,
            icon: Landmark,
            bg: "bg-violet-50",
            iconBg: "bg-violet-100",
            iconColor: "text-violet-600",
            valueColor: "text-violet-900",
            labelColor: "text-violet-700",
        },
    ];

    return (
        <Card className="border-0 shadow-sm">
            <CardContent className="p-6">
                <div className="flex items-center justify-between mb-5">
                    <div>
                        <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                            <TrendingUp className="w-5 h-5 text-slate-600" />
                            Weekly Rental Income
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Week starting {format(weekStart, "dd MMM yyyy")}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Link to={createPageUrl("RentalPayments")}>
                            <span className="text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer">
                                View Details
                            </span>
                        </Link>
                    </div>
                </div>

                {isLoading ? (
                    <div className="flex justify-center py-8">
                        <RefreshCw className="w-6 h-6 animate-spin text-slate-300" />
                    </div>
                ) : total === 0 ? (
                    <div className="text-center py-8">
                        <PoundSterling className="w-10 h-10 text-slate-200 mx-auto mb-2" />
                        <p className="text-sm text-slate-400">No rental payments collected yet this week</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        {cards.map((c, i) => (
                            <div
                                key={i}
                                className={`rounded-xl p-4 ${c.bg} ${i === 0 ? "ring-1 ring-emerald-200" : ""}`}
                            >
                                <div className="flex items-start justify-between mb-3">
                                    <div className={`p-2 rounded-lg ${c.iconBg}`}>
                                        <c.icon className={`w-4 h-4 ${c.iconColor}`} />
                                    </div>
                                    {i === 0 && c.count > 0 && (
                                        <span className="text-xs font-medium text-slate-500">
                                            {c.count} payment{c.count !== 1 ? "s" : ""}
                                        </span>
                                    )}
                                </div>
                                <p className={`text-xs font-medium ${c.labelColor}`}>{c.label}</p>
                                <p className={`text-2xl font-bold ${c.valueColor} mt-1`}>
                                    £{c.value.toFixed(2)}
                                </p>
                                {i !== 0 && c.count > 0 && (
                                    <p className="text-xs text-slate-500 mt-1">
                                        {c.count} payment{c.count !== 1 ? "s" : ""}
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}