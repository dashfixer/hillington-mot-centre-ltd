import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Car, Calendar, Shield, FileCheck, Building2, Eye, Pencil, UserCircle, MapPin, Home, Camera } from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

export default function VehicleCard({ vehicle, currentDriver, onView, onEdit, showActions = true }) {
    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600",
        maintenance: "bg-amber-100 text-amber-700"
    };

    const getExpiryStatus = (date) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        if (isPast(new Date(date))) return "expired";
        if (days <= 14) return "warning";
        return "ok";
    };

    const expiryBadge = (label, date) => {
        const status = getExpiryStatus(date);
        if (!date) return null;
        
        return (
            <div className={cn(
                "flex items-center gap-2 text-xs px-2 py-1 rounded-md",
                status === "expired" ? "bg-red-50 text-red-600" :
                status === "warning" ? "bg-amber-50 text-amber-600" :
                "bg-slate-50 text-slate-600"
            )}>
                <span className="font-medium">{label}:</span>
                <span>{format(new Date(date), "dd/MM/yy")}</span>
            </div>
        );
    };

    return (
        <Card className="p-5 bg-white border-0 shadow-sm hover:shadow-md transition-all duration-300 group">
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-slate-900 rounded-xl">
                        <Car className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg text-slate-900 tracking-wide">
                            {vehicle.registration_number}
                        </h3>
                        <p className="text-sm text-slate-500">
                            {vehicle.make} {vehicle.model} {vehicle.year && `(${vehicle.year})`}
                        </p>
                    </div>
                </div>
                <Badge className={cn("font-medium", statusColors[vehicle.status || "active"])}>
                    {vehicle.status || "Active"}
                </Badge>
            </div>

            {currentDriver && (
                <div className="flex items-center gap-2 mb-4 p-3 bg-blue-50 rounded-lg">
                    <UserCircle className="w-4 h-4 text-blue-600" />
                    <span className="text-sm font-medium text-blue-900">{currentDriver}</span>
                </div>
            )}

            {(vehicle.council_plate_number || vehicle.council_area || vehicle.base) && (
                <div className="grid grid-cols-1 gap-2 mb-4">
                    {vehicle.council_plate_number && (
                        <div className="flex items-center gap-2 text-xs">
                            <Badge variant="outline" className="font-mono">
                                #{vehicle.council_plate_number}
                            </Badge>
                            {vehicle.council_area && (
                                <span className="flex items-center gap-1 text-slate-600">
                                    <MapPin className="w-3 h-3" />
                                    {vehicle.council_area}
                                </span>
                            )}
                        </div>
                    )}
                    {vehicle.base && (
                        <div className="flex items-center gap-1 text-xs text-slate-600">
                            <Home className="w-3 h-3" />
                            <span>{vehicle.base}</span>
                        </div>
                    )}
                </div>
            )}

            <div className="flex items-center gap-2 mb-3">
                <Camera className={cn("w-4 h-4", vehicle.camera_fitted ? "text-green-600" : "text-slate-300")} />
                <span className={cn("text-xs font-medium", vehicle.camera_fitted ? "text-green-700" : "text-slate-400")}>
                    {vehicle.camera_fitted ? "Camera Fitted" : "No Camera"}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
                {expiryBadge("Insurance", vehicle.insurance_expiry_date)}
                {expiryBadge("Road Tax", vehicle.road_tax_expiry_date)}
                {expiryBadge("MOT", vehicle.mot_due_date)}
                {expiryBadge("Council", vehicle.council_test_date)}
                {expiryBadge("Plate", vehicle.plate_expiry_date)}
            </div>

            {showActions && (
                <div className="flex gap-2 pt-4 border-t border-slate-100">
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1"
                        onClick={() => onView?.(vehicle)}
                    >
                        <Eye className="w-4 h-4 mr-2" />
                        View
                    </Button>
                    <Button 
                        size="sm" 
                        className="flex-1 bg-slate-900 hover:bg-slate-800"
                        onClick={() => onEdit?.(vehicle)}
                    >
                        <Pencil className="w-4 h-4 mr-2" />
                        Edit
                    </Button>
                </div>
            )}
        </Card>
    );
}