import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Clock, Calendar } from "lucide-react";
import { format, differenceInDays, isPast } from "date-fns";
import { cn } from "@/lib/utils";

export default function ExpiryAlert({ items, title }) {
    if (!items || items.length === 0) return null;

    return (
        <Card className="p-6 bg-white border-0 shadow-sm">
            <div className="flex items-center gap-2 mb-4">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <h3 className="font-semibold text-slate-900">{title}</h3>
                <Badge variant="secondary" className="ml-auto bg-amber-100 text-amber-700">
                    {items.length}
                </Badge>
            </div>
            <div className="space-y-3">
                {items.map((item, index) => {
                    const daysUntil = differenceInDays(new Date(item.date), new Date());
                    const isExpired = isPast(new Date(item.date));
                    
                    return (
                        <div 
                            key={index} 
                            className={cn(
                                "flex items-center justify-between p-3 rounded-lg",
                                isExpired ? "bg-red-50" : daysUntil <= 7 ? "bg-amber-50" : "bg-slate-50"
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <div className={cn(
                                    "p-2 rounded-lg",
                                    isExpired ? "bg-red-100" : "bg-amber-100"
                                )}>
                                    <Calendar className={cn(
                                        "w-4 h-4",
                                        isExpired ? "text-red-600" : "text-amber-600"
                                    )} />
                                </div>
                                <div>
                                    <p className="font-medium text-slate-900">{item.label}</p>
                                    <p className="text-sm text-slate-500">{item.sublabel}</p>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className={cn(
                                    "text-sm font-semibold",
                                    isExpired ? "text-red-600" : daysUntil <= 7 ? "text-amber-600" : "text-slate-600"
                                )}>
                                    {isExpired ? "Expired" : `${daysUntil} days`}
                                </p>
                                <p className="text-xs text-slate-500">{format(new Date(item.date), "dd MMM yyyy")}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}