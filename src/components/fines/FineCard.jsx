import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, Calendar, DollarSign, Car, Pencil, CreditCard } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function FineCard({ fine, onEdit, onRecordPayment, showActions = true }) {
    const statusColors = {
        outstanding: "bg-red-100 text-red-700",
        partially_paid: "bg-amber-100 text-amber-700",
        paid: "bg-green-100 text-green-700"
    };

    const typeLabels = {
        parking: "Parking Fine",
        speeding: "Speeding Fine",
        bus_lane: "Bus Lane Violation",
        insurance_excess: "Insurance Excess",
        other: "Other Charge"
    };

    const typeIcons = {
        parking: "🅿️",
        speeding: "⚡",
        bus_lane: "🚌",
        insurance_excess: "🛡️",
        other: "📋"
    };

    const outstanding = fine.total_amount - (fine.amount_paid || 0);

    return (
        <Card className="p-4 bg-white border-0 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 flex-1">
                    <div className="text-2xl">{typeIcons[fine.fine_type]}</div>
                    <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                            <h3 className="font-semibold text-slate-900">
                                {typeLabels[fine.fine_type]}
                            </h3>
                            <Badge className={cn("font-medium", statusColors[fine.status])}>
                                {fine.status.replace('_', ' ')}
                            </Badge>
                        </div>
                        
                        {fine.description && (
                            <p className="text-sm text-slate-600 mb-2">{fine.description}</p>
                        )}
                        
                        <div className="grid grid-cols-2 gap-3 mb-2">
                            <div className="flex items-center gap-2 text-sm text-slate-600">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{format(new Date(fine.incident_date), "dd MMM yyyy")}</span>
                            </div>
                            {fine.vehicle_registration && (
                                <div className="flex items-center gap-2 text-sm text-slate-600">
                                    <Car className="w-3.5 h-3.5" />
                                    <span>{fine.vehicle_registration}</span>
                                </div>
                            )}
                        </div>

                        <div className="p-3 bg-slate-50 rounded-lg">
                            <div className="grid grid-cols-3 gap-4 text-center">
                                <div>
                                    <p className="text-xs text-slate-500 mb-1">Total</p>
                                    <p className="font-bold text-slate-900">£{fine.total_amount.toFixed(2)}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 mb-1">Paid</p>
                                    <p className="font-bold text-green-600">£{(fine.amount_paid || 0).toFixed(2)}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-slate-500 mb-1">Outstanding</p>
                                    <p className={cn(
                                        "font-bold",
                                        outstanding > 0 ? "text-red-600" : "text-green-600"
                                    )}>
                                        £{outstanding.toFixed(2)}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {fine.reference_number && (
                            <p className="text-xs text-slate-500 mt-2">Ref: {fine.reference_number}</p>
                        )}
                    </div>
                </div>
                
                {showActions && fine.status !== "paid" && (
                    <div className="flex flex-col gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onEdit?.(fine)}
                        >
                            <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700"
                            onClick={() => onRecordPayment?.(fine)}
                        >
                            <CreditCard className="w-3.5 h-3.5" />
                        </Button>
                    </div>
                )}
            </div>
        </Card>
    );
}