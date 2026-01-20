import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { PoundSterling, AlertTriangle, CheckCircle2 } from "lucide-react";
import { format, startOfWeek, subWeeks, differenceInDays, isPast } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function RentalPaymentTracker({ driver, showWarning = false, isDriverView = false }) {
    const queryClient = useQueryClient();

    // Get last 3 Mondays
    const getLastThreeMondays = () => {
        const mondays = [];
        for (let i = 0; i < 3; i++) {
            const monday = startOfWeek(subWeeks(new Date(), i), { weekStartsOn: 1 });
            mondays.push(monday);
        }
        return mondays.reverse();
    };

    const lastThreeMondays = getLastThreeMondays();

    const { data: payments = [] } = useQuery({
        queryKey: ['rental-payments', driver.id],
        queryFn: () => base44.entities.RentalPayment.filter({ driver_id: driver.id })
    });

    const togglePaymentMutation = useMutation({
        mutationFn: async ({ payment, isPaid }) => {
            if (payment) {
                // Update existing
                return base44.entities.RentalPayment.update(payment.id, {
                    is_paid: isPaid,
                    paid_date: isPaid ? new Date().toISOString().split('T')[0] : null
                });
            } else {
                // Create new
                return base44.entities.RentalPayment.create({
                    driver_id: driver.id,
                    driver_name: driver.full_name,
                    week_starting: format(lastThreeMondays.find(m => !payments.find(p => p.week_starting === format(m, 'yyyy-MM-dd'))), 'yyyy-MM-dd'),
                    amount: 0,
                    is_paid: isPaid,
                    paid_date: isPaid ? new Date().toISOString().split('T')[0] : null
                });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['rental-payments'] });
            toast.success("Payment status updated");
        }
    });

    const getPaymentForWeek = (monday) => {
        const mondayStr = format(monday, 'yyyy-MM-dd');
        return payments.find(p => p.week_starting === mondayStr);
    };

    const hasOverduePayment = () => {
        const today = new Date();
        return lastThreeMondays.some(monday => {
            const payment = getPaymentForWeek(monday);
            const weekStart = new Date(monday);
            const daysSinceWeekStart = differenceInDays(today, weekStart);
            return !payment?.is_paid && daysSinceWeekStart > 7;
        });
    };

    const handleToggle = (monday, currentPayment) => {
        togglePaymentMutation.mutate({
            payment: currentPayment,
            isPaid: !currentPayment?.is_paid,
            weekStarting: format(monday, 'yyyy-MM-dd')
        });
    };

    const isOverdue = (monday, payment) => {
        const today = new Date();
        const weekStart = new Date(monday);
        const daysSinceWeekStart = differenceInDays(today, weekStart);
        return !payment?.is_paid && daysSinceWeekStart > 7;
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <PoundSterling className="w-5 h-5 text-green-600" />
                    Weekly Rental Payments
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                {showWarning && hasOverduePayment() && (
                    <div className="p-4 bg-red-50 border-2 border-red-200 rounded-lg">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
                            <div>
                                <p className="font-semibold text-red-900">Overdue Rental Payment</p>
                                <p className="text-sm text-red-700 mt-1">
                                    You have unpaid rental payments over 1 week old. Please pay immediately or return the vehicle to the office.
                                </p>
                            </div>
                        </div>
                    </div>
                )}

                {isDriverView && !hasOverduePayment() && (
                    <p className="text-slate-500 text-center py-8">No overdue payments</p>
                )}

                <div className="space-y-2">
                    {lastThreeMondays.map(monday => {
                        const payment = getPaymentForWeek(monday);
                        const isPaid = payment?.is_paid || false;
                        const overdue = isOverdue(monday, payment);

                        // Driver view: only show overdue payments
                        if (isDriverView && !overdue) {
                            return null;
                        }

                        return (
                            <div
                                key={format(monday, 'yyyy-MM-dd')}
                                className={cn(
                                    "flex items-center justify-between p-4 rounded-lg border-2 transition-all",
                                    isPaid ? "bg-green-50 border-green-200" : 
                                    overdue ? "bg-red-50 border-red-200" : 
                                    "bg-slate-50 border-slate-200"
                                )}
                            >
                                <div className="flex items-center gap-3 flex-1">
                                    {!isDriverView && (
                                        <Checkbox
                                            checked={isPaid}
                                            onCheckedChange={() => handleToggle(monday, payment)}
                                            className={cn(
                                                "border-2",
                                                isPaid ? "border-green-600 data-[state=checked]:bg-green-600" : "border-slate-400"
                                            )}
                                        />
                                    )}
                                    <div>
                                        <p className={cn(
                                            "font-semibold",
                                            isPaid ? "text-green-900" : overdue ? "text-red-900" : "text-slate-900"
                                        )}>
                                            Week of {format(monday, 'dd MMM yyyy')}
                                        </p>
                                        <p className="text-xs text-slate-600">
                                            {isPaid && payment?.paid_date ? `Paid on ${format(new Date(payment.paid_date), 'dd MMM')}` : 'Unpaid'}
                                        </p>
                                    </div>
                                </div>

                                {isPaid ? (
                                    <CheckCircle2 className="w-5 h-5 text-green-600" />
                                ) : overdue ? (
                                    <Badge className="bg-red-600 text-white">
                                        OVERDUE
                                    </Badge>
                                ) : (
                                    <Badge variant="secondary">
                                        Pending
                                    </Badge>
                                )}
                            </div>
                        );
                    }).filter(Boolean)}
                </div>
            </CardContent>
        </Card>
    );
}