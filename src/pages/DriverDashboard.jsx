import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    Car, Calendar, Shield, FileCheck, Building2, LogOut,
    AlertTriangle, User, Phone, Mail, FileText
} from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

const Vehicle = base44.entities.Vehicle;
const Driver = base44.entities.Driver;
const DriverAssignment = base44.entities.DriverAssignment;
const DamageReport = base44.entities.DamageReport;
const MaintenanceSchedule = base44.entities.MaintenanceSchedule;
const VehicleDocument = base44.entities.VehicleDocument;
const DriverDocument = base44.entities.DriverDocument;

export default function DriverDashboard() {
    const [user, setUser] = useState(null);
    const [driver, setDriver] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const init = async () => {
            try {
                const currentUser = await base44.auth.me();
                setUser(currentUser);
                
                // Redirect admins to admin dashboard
                if (currentUser.role === 'admin') {
                    window.location.href = createPageUrl("AdminDashboard");
                    return;
                }

                // Find driver by email
                const drivers = await Driver.list();
                const matchingDriver = drivers.find(d => d.email === currentUser.email);
                setDriver(matchingDriver);
            } catch (error) {
                console.error("Auth error:", error);
                base44.auth.redirectToLogin();
            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

    const { data: assignments = [] } = useQuery({
        queryKey: ['driver-assignments', driver?.id],
        queryFn: () => DriverAssignment.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const currentAssignment = assignments.find(a => a.is_current);

    const { data: vehicle } = useQuery({
        queryKey: ['driver-vehicle', currentAssignment?.vehicle_id],
        queryFn: () => Vehicle.list().then(list => list.find(v => v.id === currentAssignment.vehicle_id)),
        enabled: !!currentAssignment
    });

    const { data: damageReports = [] } = useQuery({
        queryKey: ['vehicle-damage-reports', vehicle?.id],
        queryFn: () => DamageReport.filter({ vehicle_id: vehicle.id }),
        enabled: !!vehicle
    });

    const { data: maintenance = [] } = useQuery({
        queryKey: ['vehicle-maintenance', vehicle?.id],
        queryFn: () => MaintenanceSchedule.filter({ vehicle_id: vehicle.id }),
        enabled: !!vehicle
    });

    const { data: vehicleDocuments = [] } = useQuery({
        queryKey: ['vehicle-documents', vehicle?.id],
        queryFn: () => VehicleDocument.filter({ vehicle_id: vehicle.id }),
        enabled: !!vehicle
    });

    const { data: driverDocuments = [] } = useQuery({
        queryKey: ['driver-documents', driver?.id],
        queryFn: () => DriverDocument.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const getExpiryStatus = (date) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        if (isPast(new Date(date))) return "expired";
        if (days <= 30) return "warning";
        return "ok";
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!driver) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
                <Card className="max-w-md w-full p-8 text-center">
                    <User className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <h2 className="text-xl font-bold mb-2">Driver Profile Not Found</h2>
                    <p className="text-slate-600 mb-4">
                        Your email ({user?.email}) is not associated with a driver profile.
                    </p>
                    <p className="text-sm text-slate-500 mb-6">
                        Please contact your fleet administrator to set up your driver profile.
                    </p>
                    <Button onClick={() => base44.auth.logout()}>
                        Sign Out
                    </Button>
                </Card>
            </div>
        );
    }

    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600",
        maintenance: "bg-amber-100 text-amber-700"
    };

    const insuranceStatus = getExpiryStatus(vehicle?.insurance_expiry_date);
    const motStatus = getExpiryStatus(vehicle?.mot_due_date);
    const upcomingMaintenance = maintenance.filter(m => m.status === "scheduled").length;

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            {/* Header */}
            <div className="bg-white border-b border-slate-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-blue-600 rounded-xl">
                                <Car className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-slate-900">Driver Dashboard</h1>
                                <p className="text-slate-500">Welcome, {driver.full_name}</p>
                            </div>
                        </div>
                        <Button variant="outline" onClick={() => base44.auth.logout()}>
                            <LogOut className="w-4 h-4 mr-2" />
                            Sign Out
                        </Button>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {!currentAssignment || !vehicle ? (
                    <Card className="p-12 text-center">
                        <Car className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No Vehicle Assigned</h3>
                        <p className="text-slate-500">
                            You don't have a vehicle assigned yet. Please contact your fleet administrator.
                        </p>
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Main Content */}
                        <div className="lg:col-span-2 space-y-6">
                            {/* Vehicle Info */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center justify-between">
                                        <span>Your Vehicle</span>
                                        <Badge className={cn("font-medium", statusColors[vehicle.status || "active"])}>
                                            {vehicle.status || "Active"}
                                        </Badge>
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex items-center gap-4 mb-6">
                                        <div className="p-4 bg-slate-900 rounded-2xl">
                                            <Car className="w-8 h-8 text-white" />
                                        </div>
                                        <div>
                                            <h3 className="text-2xl font-bold text-slate-900">
                                                {vehicle.registration_number}
                                            </h3>
                                            <p className="text-slate-600">
                                                {vehicle.make} {vehicle.model} {vehicle.year && `(${vehicle.year})`}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        {vehicle.insurance_expiry_date && (
                                            <div className={cn(
                                                "p-4 rounded-lg",
                                                insuranceStatus === "expired" ? "bg-red-50" :
                                                insuranceStatus === "warning" ? "bg-amber-50" : "bg-slate-50"
                                            )}>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Shield className="w-4 h-4 text-slate-600" />
                                                    <span className="text-sm text-slate-600">Insurance</span>
                                                </div>
                                                <p className={cn(
                                                    "font-bold",
                                                    insuranceStatus === "expired" ? "text-red-600" :
                                                    insuranceStatus === "warning" ? "text-amber-600" : "text-slate-900"
                                                )}>
                                                    {format(new Date(vehicle.insurance_expiry_date), "dd MMM yyyy")}
                                                </p>
                                            </div>
                                        )}
                                        {vehicle.mot_due_date && (
                                            <div className={cn(
                                                "p-4 rounded-lg",
                                                motStatus === "expired" ? "bg-red-50" :
                                                motStatus === "warning" ? "bg-amber-50" : "bg-slate-50"
                                            )}>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <FileCheck className="w-4 h-4 text-slate-600" />
                                                    <span className="text-sm text-slate-600">MOT Due</span>
                                                </div>
                                                <p className={cn(
                                                    "font-bold",
                                                    motStatus === "expired" ? "text-red-600" :
                                                    motStatus === "warning" ? "text-amber-600" : "text-slate-900"
                                                )}>
                                                    {format(new Date(vehicle.mot_due_date), "dd MMM yyyy")}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Quick Actions */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle>Quick Actions</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Link to={createPageUrl("ClientPortal")}>
                                            <Button variant="outline" className="w-full">
                                                <AlertTriangle className="w-4 h-4 mr-2" />
                                                Report Damage
                                            </Button>
                                        </Link>
                                        <Button variant="outline" className="w-full" disabled>
                                            <FileText className="w-4 h-4 mr-2" />
                                            View Documents
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Recent Damage Reports */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <AlertTriangle className="w-5 h-5 text-red-600" />
                                        Recent Reports
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    {damageReports.length === 0 ? (
                                        <p className="text-slate-500 text-center py-4">No damage reports</p>
                                    ) : (
                                        <div className="space-y-3">
                                            {damageReports.slice(0, 5).map(report => (
                                                <div key={report.id} className="p-3 bg-slate-50 rounded-lg">
                                                    <div className="flex items-start justify-between">
                                                        <div>
                                                            <p className="font-medium text-slate-900">{report.description}</p>
                                                            <p className="text-sm text-slate-500">
                                                                {format(new Date(report.incident_date), "dd MMM yyyy")}
                                                            </p>
                                                        </div>
                                                        <Badge variant="secondary">{report.repair_status}</Badge>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Sidebar */}
                        <div className="space-y-6">
                            {/* Driver Info */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle>Your Details</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {driver.phone && (
                                        <div className="flex items-center gap-2 text-sm">
                                            <Phone className="w-4 h-4 text-slate-500" />
                                            <span>{driver.phone}</span>
                                        </div>
                                    )}
                                    {driver.email && (
                                        <div className="flex items-center gap-2 text-sm">
                                            <Mail className="w-4 h-4 text-slate-500" />
                                            <span>{driver.email}</span>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Stats */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle>Overview</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <span className="text-slate-600">Damage Reports</span>
                                        <span className="font-bold text-slate-900">{damageReports.length}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-slate-600">Upcoming Maintenance</span>
                                        <span className="font-bold text-slate-900">{upcomingMaintenance}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-slate-600">Vehicle Documents</span>
                                        <span className="font-bold text-slate-900">{vehicleDocuments.length}</span>
                                    </div>
                                    <div className="flex items-center justify-between">
                                        <span className="text-slate-600">Your Documents</span>
                                        <span className="font-bold text-slate-900">{driverDocuments.length}</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}