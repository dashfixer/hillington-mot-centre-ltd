import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Car, Shield, FileCheck, Calendar, AlertTriangle, Wrench } from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

const Vehicle = base44.entities.Vehicle;
const DriverAssignment = base44.entities.DriverAssignment;
const MaintenanceSchedule = base44.entities.MaintenanceSchedule;
const DamageReport = base44.entities.DamageReport;

export default function MobileVehicleInfo({ driver, vehicle: vehicleProp, currentAssignment: assignmentProp }) {
    // If vehicle/assignment passed from parent (uses service-role backend fn), use those directly
    // Otherwise fall back to direct query (admin preview)
    const { data: assignments = [], isLoading: assignmentsLoading } = useQuery({
        queryKey: ['driver-assignments-mv', driver?.id],
        queryFn: () => base44.entities.DriverAssignment.filter({ driver_id: driver.id }),
        enabled: !!driver?.id && !vehicleProp
    });

    const currentAssignment = assignmentProp || assignments.find(a => a.is_current);

    const { data: vehicleFetched, isLoading: vehicleLoading } = useQuery({
        queryKey: ['driver-vehicle-mv', currentAssignment?.vehicle_id],
        queryFn: () => Vehicle.filter({ id: currentAssignment.vehicle_id }).then(list => list[0]),
        enabled: !!currentAssignment?.vehicle_id && !vehicleProp
    });

    const vehicle = vehicleProp || vehicleFetched;

    const { data: maintenance = [] } = useQuery({
        queryKey: ['vehicle-maintenance', vehicle?.id],
        queryFn: () => MaintenanceSchedule.filter({ vehicle_id: vehicle.id, status: 'scheduled' }),
        enabled: !!vehicle
    });

    const { data: damageReports = [] } = useQuery({
        queryKey: ['vehicle-damage', vehicle?.id],
        queryFn: () => DamageReport.filter({ vehicle_id: vehicle.id, repair_status: 'pending' }),
        enabled: !!vehicle
    });

    const getExpiryStatus = (date) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        if (isPast(new Date(date))) return "expired";
        if (days <= 30) return "warning";
        return "ok";
    };

    if (!vehicleProp && (assignmentsLoading || vehicleLoading)) {
        return (
            <Card className="border-0 shadow-sm">
                <CardContent className="p-8 text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
                </CardContent>
            </Card>
        );
    }

    if (!currentAssignment || !vehicle) {
        return (
            <Card className="border-0 shadow-sm">
                <CardContent className="p-8 text-center">
                    <Car className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <h3 className="font-semibold text-slate-900 mb-1">No Vehicle Assigned</h3>
                    <p className="text-sm text-slate-500">Contact your fleet manager</p>
                </CardContent>
            </Card>
        );
    }

    const insuranceStatus = getExpiryStatus(vehicle.insurance_expiry_date);
    const motStatus = getExpiryStatus(vehicle.mot_due_date);

    return (
        <div className="space-y-4">
            {/* Quick Status */}
            <Card className="border-0 shadow-sm">
                <CardContent className="p-6">
                    <div className="flex items-center gap-4 mb-4">
                        <div className="p-4 bg-slate-900 rounded-2xl">
                            <Car className="w-8 h-8 text-white" />
                        </div>
                        <div className="flex-1">
                            <h2 className="text-2xl font-bold text-slate-900">
                                {vehicle.registration_number}
                            </h2>
                            <p className="text-slate-600">
                                {vehicle.make} {vehicle.model}
                            </p>
                        </div>
                        <Badge className={cn(
                            "capitalize",
                            vehicle.status === 'active' ? "bg-emerald-100 text-emerald-700" :
                            vehicle.status === 'maintenance' ? "bg-amber-100 text-amber-700" :
                            "bg-slate-100 text-slate-700"
                        )}>
                            {vehicle.status}
                        </Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        {vehicle.insurance_expiry_date && (
                            <div className={cn(
                                "p-3 rounded-xl",
                                insuranceStatus === "expired" ? "bg-red-50 border-2 border-red-200" :
                                insuranceStatus === "warning" ? "bg-amber-50 border-2 border-amber-200" : 
                                "bg-slate-50"
                            )}>
                                <div className="flex items-center gap-2 mb-1">
                                    <Shield className="w-4 h-4 text-slate-600" />
                                    <span className="text-xs text-slate-600">Insurance</span>
                                </div>
                                <p className={cn(
                                    "font-bold text-sm",
                                    insuranceStatus === "expired" ? "text-red-600" :
                                    insuranceStatus === "warning" ? "text-amber-600" : "text-slate-900"
                                )}>
                                    {format(new Date(vehicle.insurance_expiry_date), "dd MMM yy")}
                                </p>
                            </div>
                        )}
                        {vehicle.mot_due_date && (
                            <div className={cn(
                                "p-3 rounded-xl",
                                motStatus === "expired" ? "bg-red-50 border-2 border-red-200" :
                                motStatus === "warning" ? "bg-amber-50 border-2 border-amber-200" : 
                                "bg-slate-50"
                            )}>
                                <div className="flex items-center gap-2 mb-1">
                                    <FileCheck className="w-4 h-4 text-slate-600" />
                                    <span className="text-xs text-slate-600">MOT Due</span>
                                </div>
                                <p className={cn(
                                    "font-bold text-sm",
                                    motStatus === "expired" ? "text-red-600" :
                                    motStatus === "warning" ? "text-amber-600" : "text-slate-900"
                                )}>
                                    {format(new Date(vehicle.mot_due_date), "dd MMM yy")}
                                </p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Alerts */}
            {maintenance.length > 0 && (
                <Card className="border-0 shadow-sm border-l-4 border-l-amber-500">
                    <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                            <Wrench className="w-5 h-5 text-amber-600 mt-0.5" />
                            <div>
                                <h3 className="font-semibold text-slate-900">Upcoming Maintenance</h3>
                                <p className="text-sm text-slate-600 mt-1">
                                    {maintenance.length} scheduled maintenance task(s)
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {damageReports.length > 0 && (
                <Card className="border-0 shadow-sm border-l-4 border-l-red-500">
                    <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5" />
                            <div>
                                <h3 className="font-semibold text-slate-900">Pending Repairs</h3>
                                <p className="text-sm text-slate-600 mt-1">
                                    {damageReports.length} damage report(s) awaiting repair
                                </p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Assignment Info */}
            {currentAssignment?.start_date && (
                <Card className="border-0 shadow-sm bg-blue-50">
                    <CardContent className="p-4">
                        <div className="flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-blue-600" />
                            <span className="text-sm text-slate-600">
                                Assigned since {format(new Date(currentAssignment.start_date), "dd MMM yyyy")}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}