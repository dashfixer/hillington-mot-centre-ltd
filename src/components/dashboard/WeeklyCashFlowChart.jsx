import { useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { PoundSterling, TrendingUp, TrendingDown, RefreshCw } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";
import { startOfWeek, format } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function WeeklyCashFlowChart() {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const weekStartStr = format(weekStart, "yyyy-MM-dd");

    const { data: rentals = [], isLoading } = useQuery({
        queryKey: ["weekly-cashflow-chart", weekStartStr],
        queryFn: () =>
            base44.entities.WeeklyRental.filter(
                { week_start_date: weekStartStr },
                "-created_date",
                500
            ),
    });

    const { collected, outstanding, collectedCount, outstandingCount } = useMemo(() => {
        const paid = rentals.filter(r => r.status === "paid");
        const unpaid = rentals.filter(r => r.status === "pending" || r.status === "late");
        const col = paid.reduce((s, r) => s + (r.amount_paid || r.amount_due || 0), 0);
        const out = unpaid.reduce((s, r) => s + ((r.amount_due || 0) - (r.amount_paid || 0)), 0);
        return {
            collected: col,
            outstanding: Math.max(0, out),
            collectedCount: paid.length,
            outstandingCount: unpaid.length,
        };
    }, [rentals]);

    const total = collected + outstanding;
    const collectedPct = total > 0 ? Math.round((collected / total) * 100) : 0;

    const chartData = [
        { name: "Collected", value: collected, fill: "#10b981" },
        { name: "Outstanding", value: outstanding, fill: "#f43f5e" },
    ];

    return (
        <Card className="border-0 shadow-sm">
            <CardContent className="p-6">
                <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5 text-slate-600" />
                        Weekly Cash Flow
                    </h3>
                    <Link to={createPageUrl("RentalPayments")}>
                        <span className="text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer">
                            View Details
                        </span>
                    </Link>
                </div>
                <p className="text-xs text-slate-500 mb-5">
                    Week starting {format(weekStart, "dd MMM yyyy")}
                </p>

                {isLoading ? (
                    <div className="flex justify-center py-12">
                        <RefreshCw className="w-6 h-6 animate-spin text-slate-300" />
                    </div>
                ) : total === 0 ? (
                    <div className="text-center py-12">
                        <PoundSterling className="w-10 h-10 text-slate-200 mx-auto mb-2" />
                        <p className="text-sm text-slate-400">No rental records for this week yet</p>
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-3 gap-3 mb-5">
                            <div className="rounded-xl bg-emerald-50 p-3 text-center">
                                <div className="flex items-center justify-center gap-1 mb-1">
                                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                                    <p className="text-xs font-medium text-emerald-700">Collected</p>
                                </div>
                                <p className="text-xl font-bold text-emerald-900">£{collected.toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{collectedCount} paid</p>
                            </div>
                            <div className="rounded-xl bg-rose-50 p-3 text-center">
                                <div className="flex items-center justify-center gap-1 mb-1">
                                    <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
                                    <p className="text-xs font-medium text-rose-700">Outstanding</p>
                                </div>
                                <p className="text-xl font-bold text-rose-900">£{outstanding.toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{outstandingCount} pending</p>
                            </div>
                            <div className="rounded-xl bg-slate-50 p-3 text-center">
                                <p className="text-xs font-medium text-slate-600 mb-1">Total Expected</p>
                                <p className="text-xl font-bold text-slate-900">£{total.toFixed(0)}</p>
                                <p className="text-[11px] text-slate-500 mt-0.5">{collectedPct}% collected</p>
                            </div>
                        </div>

                        <ResponsiveContainer width="100%" height={220}>
                            <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                <XAxis
                                    dataKey="name"
                                    tick={{ fontSize: 13, fill: "#64748b" }}
                                    axisLine={false}
                                    tickLine={false}
                                />
                                <YAxis
                                    tick={{ fontSize: 12, fill: "#94a3b8" }}
                                    axisLine={false}
                                    tickLine={false}
                                    tickFormatter={(v) => `£${v}`}
                                />
                                <Tooltip
                                    formatter={(v) => [`£${v.toFixed(2)}`, "Amount"]}
                                    contentStyle={{
                                        borderRadius: "8px",
                                        border: "1px solid #e2e8f0",
                                        fontSize: "13px",
                                    }}
                                />
                                <Bar dataKey="value" radius={[8, 8, 0, 0]} barSize={80}>
                                    {chartData.map((entry, i) => (
                                        <Cell key={i} fill={entry.fill} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </>
                )}
            </CardContent>
        </Card>
    );
}