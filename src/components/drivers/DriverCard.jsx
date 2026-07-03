import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { User, Phone, Mail, CreditCard, BadgeCheck, Eye, Pencil, Calendar, UserPlus, Car, ChevronDown } from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import StripePayToggle from "@/components/drivers/StripePayToggle";

const OPERATIONAL_STATUSES = [
    { value: "available", label: "Available", color: "text-green-700" },
    { value: "on_job", label: "On Job", color: "text-amber-700" },
    { value: "break", label: "Break", color: "text-slate-600" },
    { value: "offline", label: "Offline", color: "text-red-600" },
];

export default function DriverCard({ driver, onView, onEdit, onInvite, showActions = true, outstandingFines = 0, isOnline, currentOperationalStatus, assignedVehicle, onStatusChanged, isUnassigned }) {
    const [settingStatus, setSettingStatus] = useState(false);
    const [showStatusMenu, setShowStatusMenu] = useState(false);
    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600"
    };

    const getExpiryStatus = (date) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        if (isPast(new Date(date))) return "expired";
        if (days <= 30) return "warning";
        return "ok";
    };

    const licenceStatus = getExpiryStatus(driver.drivers_licence_expiry);
    const badgeStatus = getExpiryStatus(driver.taxi_badge_expiry);

    const handleSetStatus = async (statusValue) => {
        setShowStatusMenu(false);
        setSettingStatus(true);
        try {
            await base44.entities.DriverStatusUpdate.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                status: statusValue,
                timestamp: new Date().toISOString(),
                notes: "Set by admin"
            });
            toast.success(`${driver.full_name} set to ${statusValue}`);
            onStatusChanged?.();
        } catch {
            toast.error("Failed to update status");
        }
        setSettingStatus(false);
    };

    const opStatus = currentOperationalStatus;
    const opStatusConfig = OPERATIONAL_STATUSES.find(s => s.value === opStatus);

    return (
        <Card className={cn("p-5 bg-white border-0 shadow-sm hover:shadow-md transition-all duration-300", isUnassigned && "opacity-50 grayscale")}>
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-blue-600 flex items-center justify-center shrink-0">
                        {driver.profile_photo
                            ? <img src={driver.profile_photo} alt={driver.full_name} className="w-full h-full object-cover" />
                            : <User className="w-5 h-5 text-white" />}
                    </div>
                    <div>
                        <h3 className="font-bold text-base text-slate-900 leading-tight">{driver.full_name}</h3>
                        {driver.bank_payment_reference && (
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                                <CreditCard className="w-3 h-3" />
                                {driver.bank_payment_reference}
                            </p>
                        )}
                    </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0 ml-2 relative">
                    {/* Clickable operational status — admin can change it */}
                    <button
                        onClick={() => setShowStatusMenu(v => !v)}
                        disabled={settingStatus}
                        className={cn(
                            "flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full border transition-colors",
                            opStatus && opStatus !== 'offline'
                                ? "bg-green-100 text-green-700 border-green-200"
                                : "bg-red-50 text-red-600 border-red-200"
                        )}
                        title="Click to change driver status"
                    >
                        <span className={cn("w-1.5 h-1.5 rounded-full", opStatus && opStatus !== 'offline' ? "bg-green-500" : "bg-red-400")} />
                        {settingStatus ? "..." : (opStatusConfig?.label || "Offline")}
                        <ChevronDown className="w-2.5 h-2.5 ml-0.5" />
                    </button>
                    {showStatusMenu && (
                        <div className="absolute top-6 right-0 z-50 bg-white border border-slate-200 rounded-lg shadow-lg py-1 min-w-[120px]">
                            {OPERATIONAL_STATUSES.map(s => (
                                <button
                                    key={s.value}
                                    onClick={() => handleSetStatus(s.value)}
                                    className={cn("w-full text-left px-3 py-1.5 text-xs hover:bg-slate-50 transition-colors", s.color)}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    )}
                    <Badge className={cn("text-[10px] px-1.5 py-0 font-medium", statusColors[driver.status || "active"])}>
                        {driver.status || "Active"}
                    </Badge>
                </div>
            </div>

            {/* Stripe payment toggle */}
            <div className="mb-3">
                <StripePayToggle
                    driver={driver}
                    onToggle={() => {
                        if (onEdit) {
                            // Trigger a refetch of drivers by calling onEdit with no args
                        }
                    }}
                />
            </div>

            <div className="space-y-2 mb-4">
                {driver.phone && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Phone className="w-4 h-4" />
                        {driver.phone}
                    </div>
                )}
                {driver.email && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Mail className="w-4 h-4" />
                        {driver.email}
                    </div>
                )}
            </div>

            {/* Assigned Vehicle */}
            <div className={cn(
                "flex items-center gap-2 text-sm px-3 py-2 rounded-lg mb-3",
                assignedVehicle ? "bg-blue-50 text-blue-700" : "bg-slate-50 text-slate-400"
            )}>
                <Car className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium truncate">
                    {assignedVehicle
                        ? `${assignedVehicle.registration_number}${assignedVehicle.make ? ` · ${assignedVehicle.make}` : ""}`
                        : "No vehicle assigned"}
                </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-4">
                {driver.drivers_licence_expiry && (
                    <div className={cn(
                        "flex items-center gap-2 text-xs px-2 py-1.5 rounded-md",
                        licenceStatus === "expired" ? "bg-red-50 text-red-600" :
                        licenceStatus === "warning" ? "bg-amber-50 text-amber-600" :
                        "bg-slate-50 text-slate-600"
                    )}>
                        <BadgeCheck className="w-3 h-3" />
                        <span>Licence: {format(new Date(driver.drivers_licence_expiry), "dd/MM/yy")}</span>
                    </div>
                )}
                {driver.taxi_badge_expiry && (
                    <div className={cn(
                        "flex items-center gap-2 text-xs px-2 py-1.5 rounded-md",
                        badgeStatus === "expired" ? "bg-red-50 text-red-600" :
                        badgeStatus === "warning" ? "bg-amber-50 text-amber-600" :
                        "bg-slate-50 text-slate-600"
                    )}>
                        <Calendar className="w-3 h-3" />
                        <span>Badge: {format(new Date(driver.taxi_badge_expiry), "dd/MM/yy")}</span>
                    </div>
                )}
            </div>

            {showActions && (
                <div className="flex gap-2 pt-4 border-t border-slate-100">
                    <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1"
                        onClick={() => onView?.(driver)}
                    >
                        <Eye className="w-4 h-4 mr-2" />
                        View
                    </Button>
                    <Button 
                        size="sm" 
                        className="flex-1 bg-slate-900 hover:bg-slate-800"
                        onClick={() => onEdit?.(driver)}
                    >
                        <Pencil className="w-4 h-4 mr-2" />
                        Edit
                    </Button>
                    {onInvite && driver.email && (
                        <Button
                            size="sm"
                            variant="outline"
                            className="text-blue-600 border-blue-200 hover:bg-blue-50"
                            onClick={() => onInvite?.(driver)}
                            title="Invite to app"
                        >
                            <UserPlus className="w-4 h-4" />
                        </Button>
                    )}
                </div>
            )}
        </Card>
    );
}