import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { User, Phone, Mail, Calendar, MoreVertical, Pencil, Trash2, Car, CheckCircle } from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

export default function WaitingListCard({ entry, vehicles, onEdit, onDelete, onStatusChange, onAssignVehicle }) {
    const statusColors = {
        waiting: "bg-amber-100 text-amber-700",
        contacted: "bg-blue-100 text-blue-700",
        assigned: "bg-emerald-100 text-emerald-700",
        cancelled: "bg-slate-100 text-slate-600"
    };

    const daysWaiting = differenceInDays(new Date(), new Date(entry.enquiry_date));
    const assignedVehicle = vehicles.find(v => v.id === entry.assigned_vehicle_id);

    return (
        <Card className="p-5 bg-white border-0 shadow-sm hover:shadow-md transition-all duration-300">
            <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="p-3 bg-blue-100 rounded-xl">
                        <User className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg text-slate-900">
                            {entry.driver_name}
                        </h3>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(entry.enquiry_date), "dd MMM yyyy")}
                            <span>• {daysWaiting} days</span>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Badge className={cn("font-medium text-xs", statusColors[entry.status])}>
                        {entry.status.replace('_', ' ')}
                    </Badge>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreVertical className="w-4 h-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => onEdit(entry)}>
                                <Pencil className="w-4 h-4 mr-2" />
                                Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => onStatusChange(entry, 'waiting')}>
                                Mark as Waiting
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => onStatusChange(entry, 'contacted')}>
                                Mark as Contacted
                            </DropdownMenuItem>
                            {vehicles.length > 0 && (
                                <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem 
                                        className="text-green-600"
                                        onClick={() => {
                                            const vehicleId = prompt("Enter vehicle ID or select from list");
                                            if (vehicleId) onAssignVehicle(entry, vehicleId);
                                        }}
                                    >
                                        <CheckCircle className="w-4 h-4 mr-2" />
                                        Assign Vehicle
                                    </DropdownMenuItem>
                                </>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem 
                                className="text-red-600"
                                onClick={() => onDelete(entry)}
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Remove
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </div>

            <div className="space-y-2 mb-4">
                {entry.phone && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Phone className="w-4 h-4" />
                        {entry.phone}
                    </div>
                )}
                {entry.email && (
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Mail className="w-4 h-4" />
                        {entry.email}
                    </div>
                )}
            </div>

            {entry.preferred_vehicle_type && (
                <div className="mb-3">
                    <p className="text-xs text-slate-500">Preferred Vehicle:</p>
                    <p className="text-sm font-medium text-slate-700">{entry.preferred_vehicle_type}</p>
                </div>
            )}

            {entry.status === 'assigned' && assignedVehicle && (
                <div className="p-3 bg-green-50 rounded-lg border border-green-200">
                    <div className="flex items-center gap-2 text-sm text-green-900">
                        <Car className="w-4 h-4" />
                        <span className="font-medium">Assigned: {assignedVehicle.registration_number}</span>
                    </div>
                    {entry.assigned_date && (
                        <p className="text-xs text-green-700 mt-1">
                            on {format(new Date(entry.assigned_date), "dd MMM yyyy")}
                        </p>
                    )}
                </div>
            )}

            {entry.notes && (
                <div className="mt-3 pt-3 border-t border-slate-100">
                    <p className="text-xs text-slate-600 line-clamp-2">{entry.notes}</p>
                </div>
            )}

            {daysWaiting > 30 && entry.status === 'waiting' && (
                <div className="mt-3 p-2 bg-amber-50 rounded-lg border border-amber-200">
                    <p className="text-xs text-amber-800">
                        ⚠️ Waiting for {daysWaiting} days
                    </p>
                </div>
            )}
        </Card>
    );
}