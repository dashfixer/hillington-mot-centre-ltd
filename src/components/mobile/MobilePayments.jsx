import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, CheckCircle2, XCircle, Clock, AlertTriangle } from "lucide-react";
import { format, startOfWeek, subWeeks, addDays, isPast } from "date-fns";
import { cn } from "@/lib/utils";

const RentalPayment = base44.entities.RentalPayment;
const DriverFine = base44.entities.DriverFine;

export default function MobilePayments({ driver }) {
    const { data: payments = [] } = useQuery({
        queryKey: ['rental-payments', driver?.id],
        queryFn: () => RentalPayment.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const { data: fines = [] } = useQuery({
        queryKey: ['driver-fines', driver?.id],
        queryFn: () => DriverFine.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const today = new Date();
    const weeks = Array.from({ length: 4 }, (_, i) => {
        const weekStart = startOfWeek(subWeeks(today, i), { weekStartsOn: 1 });
        return weekStart;
    });

    const getPaymentForWeek = (weekStart) => {
        return payments.find(p => {
            const paymentWeekStart = new Date(p.week_starting);
            return format(paymentWeekStart, 'yyyy-MM-dd') === format(weekStart, 'yyyy-MM-dd');
        });
    };

    const outstandingFines = fines.filter(f => f.status !== "paid");
    const totalOutstandingFines = outstandingFines.reduce((sum, f) => sum + (f.amount_outstanding || 0), 0);

    const overduePayments = weeks.filter(week => {
        const payment = getPaymentForWeek(week);
        const weekEnd = addDays(week, 6);
        return isPast(weekEnd) && (!payment || !payment.is_paid);
    });

    return (
        <div className="space-y-4">
            {/* Summary */}
            <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-600 to-blue-700 text-white">
                <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                        <DollarSign className="w-8 h-8" />
                        <div>
                            <p className="text-blue-100 text-sm">Payment Status</p>
                            <h2 className="text-2xl font-bold">
                                {overduePayments.length === 0 ? "All Clear" : `${overduePayments.length} Overdue`}
                            </h2>
                        </div>
                    </div>
                    {overduePayments.length > 0 && (
                        <div className="p-3 bg-white/20 backdrop-blur-sm rounded-lg">
                            <p className="text-sm">Please contact your fleet manager about overdue payments</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Weekly Payments */}
            <Card className="border-0 shadow-sm">
                <CardContent className="p-4">
                    <h3 className="font-semibold text-slate-900 mb-3">Last 4 Weeks</h3>
                    <div className="space-y-2">
                        {weeks.map(week => {
                            const payment = getPaymentForWeek(week);
                            const weekEnd = addDays(week, 6);
                            const isOverdue = isPast(weekEnd) && (!payment || !payment.is_paid);

                            return (
                                <div
                                    key={week.toISOString()}
                                    className={cn(
                                        "p-4 rounded-xl border-2",
                                        payment?.is_paid ? "bg-emerald-50 border-emerald-200" :
                                        isOverdue ? "bg-red-50 border-red-200" :
                                        "bg-slate-50 border-slate-200"
                                    )}
                                >
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-medium text-slate-900">
                                            {format(week, 'MMM dd')} - {format(weekEnd, 'MMM dd')}
                                        </span>
                                        {payment?.is_paid ? (
                                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                                        ) : isOverdue ? (
                                            <XCircle className="w-5 h-5 text-red-600" />
                                        ) : (
                                            <Clock className="w-5 h-5 text-slate-400" />
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <Badge className={cn(
                                            payment?.is_paid ? "bg-emerald-100 text-emerald-700" :
                                            isOverdue ? "bg-red-100 text-red-700" :
                                            "bg-slate-100 text-slate-700"
                                        )}>
                                            {payment?.is_paid ? "Paid" : isOverdue ? "Overdue" : "Pending"}
                                        </Badge>
                                        {payment?.amount && (
                                            <span className="font-bold text-slate-900">
                                                £{payment.amount.toFixed(2)}
                                            </span>
                                        )}
                                    </div>
                                    {payment?.paid_date && (
                                        <p className="text-xs text-slate-500 mt-2">
                                            Paid on {format(new Date(payment.paid_date), 'MMM dd, yyyy')}
                                        </p>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </CardContent>
            </Card>

            {/* Outstanding Fines */}
            {outstandingFines.length > 0 && (
                <Card className="border-0 shadow-sm border-l-4 border-l-red-500">
                    <CardContent className="p-4">
                        <div className="flex items-start gap-3 mb-3">
                            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
                            <div className="flex-1">
                                <h3 className="font-semibold text-slate-900">Outstanding Fines</h3>
                                <p className="text-2xl font-bold text-red-600 mt-1">
                                    £{totalOutstandingFines.toFixed(2)}
                                </p>
                            </div>
                        </div>
                        <div className="space-y-2">
                            {outstandingFines.map(fine => (
                                <div key={fine.id} className="p-3 bg-red-50 rounded-lg">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-sm font-medium text-slate-900 capitalize">
                                            {fine.fine_type.replace('_', ' ')}
                                        </span>
                                        <Badge className="bg-red-100 text-red-700 text-xs">
                                            £{(fine.amount_outstanding || 0).toFixed(2)}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-600">{fine.description}</p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        {format(new Date(fine.incident_date), 'MMM dd, yyyy')}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <p className="text-xs text-slate-500 mt-3 text-center">
                            Contact your fleet manager to arrange payment
                        </p>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}