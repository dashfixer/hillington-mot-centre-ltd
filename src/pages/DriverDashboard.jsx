import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    Car, Calendar, Shield, FileCheck, Building2, LogOut,
    AlertTriangle, User, Phone, Mail, FileText, BadgeCheck, 
    PoundSterling, Clock, Navigation, MessageSquare, Radio, Wrench, ExternalLink
} from "lucide-react";
import NotificationCenter from "@/components/communication/NotificationCenter";
import StatusUpdateWidget from "@/components/communication/StatusUpdateWidget";
import SupportMessaging from "@/components/communication/SupportMessaging";
import RentalPaymentTracker from "@/components/rental/RentalPaymentTracker";
import DriverChatbot from "@/components/ai/DriverChatbot";
import DriverInbox from "@/components/messaging/DriverInbox";
import ExpiryAlertsPanel from "@/components/dashboard/ExpiryAlertsPanel";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Smartphone } from "lucide-react";

const Vehicle = base44.entities.Vehicle;
const Driver = base44.entities.Driver;
const DriverAssignment = base44.entities.DriverAssignment;
const DamageReport = base44.entities.DamageReport;
const MaintenanceSchedule = base44.entities.MaintenanceSchedule;
const VehicleDocument = base44.entities.VehicleDocument;
const DriverDocument = base44.entities.DriverDocument;
const DriverFine = base44.entities.DriverFine;

export default function DriverDashboard() {
    const [user, setUser] = useState(null);
    const [driver, setDriver] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const init = async () => {
            try {
                const currentUser = await base44.auth.me();
                setUser(currentUser);
                
                // Find driver by email
                const drivers = await Driver.list();
                const matchingDriver = drivers.find(d => d.email === currentUser.email);
                
                // If admin and no matching driver, use first driver for preview
                if (currentUser.role === 'admin' && !matchingDriver) {
                    if (drivers.length > 0) {
                        setDriver(drivers[0]);
                    }
                } else {
                    setDriver(matchingDriver);
                }
            } catch (error) {
                console.error("Auth error:", error);
                base44.auth.redirectToLogin();
            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

    const { data: assignments = [], isLoading: assignmentsLoading } = useQuery({
        queryKey: ['driver-assignments', driver?.id],
        queryFn: () => DriverAssignment.filter({ driver_id: driver.id }),
        enabled: !!driver
    });

    const currentAssignment = assignments.find(a => a.is_current);

    const { data: vehicle, isLoading: vehicleLoading } = useQuery({
        queryKey: ['driver-vehicle', currentAssignment?.vehicle_id],
        queryFn: () => Vehicle.filter({ id: currentAssignment.vehicle_id }).then(list => list[0]),
        enabled: !!currentAssignment?.vehicle_id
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

    const { data: driverFines = [] } = useQuery({
        queryKey: ['driver-fines', driver?.id],
        queryFn: () => DriverFine.filter({ driver_id: driver.id }),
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

    if (driver.status === 'inactive') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
                <Card className="max-w-md w-full p-8 text-center border-2 border-amber-200">
                    <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                    <h2 className="text-xl font-bold mb-2">Account Inactive</h2>
                    <p className="text-slate-600 mb-4">
                        Your driver account is currently inactive.
                    </p>
                    <p className="text-sm text-slate-500 mb-6">
                        Please contact your fleet administrator for more information.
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
    
    const licenceStatus = getExpiryStatus(driver?.drivers_licence_expiry);
    const badgeStatus = getExpiryStatus(driver?.taxi_badge_expiry);
    
    const outstandingFines = driverFines.filter(f => f.status !== "paid");
    const totalOutstanding = outstandingFines.reduce((sum, fine) => sum + (fine.amount_outstanding || 0), 0);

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
                        <div className="flex gap-2">
                            <Link to={createPageUrl("DriverMobileApp")}>
                                <Button variant="outline">
                                    <Smartphone className="w-4 h-4 mr-2" />
                                    Mobile View
                                </Button>
                            </Link>
                            <Button variant="outline" onClick={() => base44.auth.logout()}>
                                <LogOut className="w-4 h-4 mr-2" />
                                Sign Out
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {(loading || assignmentsLoading) ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : !currentAssignment ? (
                    <Card className="p-12 text-center">
                        <Car className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No Vehicle Assigned</h3>
                        <p className="text-slate-500">
                            You don't have a vehicle assigned yet. Please contact your fleet administrator.
                        </p>
                    </Card>
                ) : vehicleLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Main Content */}
                        <div className="lg:col-span-2 space-y-6">
                            {/* Expiring Documents Alert for Driver */}
                            <ExpiryAlertsPanel 
                                vehicles={vehicle ? [vehicle] : []} 
                                drivers={[driver]} 
                                assignments={currentAssignment ? [currentAssignment] : []}
                            />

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

                            {/* Rental Payments */}
                            <RentalPaymentTracker driver={driver} showWarning={true} isDriverView={true} />

                            {/* Upcoming Maintenance */}
                            {maintenance.filter(m => m.status === "scheduled").length > 0 && (
                                <Card className="border-0 shadow-sm border-l-4 border-l-blue-500">
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <Wrench className="w-5 h-5 text-blue-600" />
                                            Upcoming Maintenance
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-3">
                                            {maintenance
                                                .filter(m => m.status === "scheduled")
                                                .sort((a, b) => new Date(a.scheduled_date) - new Date(b.scheduled_date))
                                                .slice(0, 3)
                                                .map(item => {
                                                    const daysUntil = differenceInDays(new Date(item.scheduled_date), new Date());
                                                    const isUrgent = daysUntil <= 7;
                                                    
                                                    return (
                                                        <div key={item.id} className={cn(
                                                            "p-4 rounded-lg border",
                                                            isUrgent ? "bg-amber-50 border-amber-200" : "bg-slate-50 border-slate-200"
                                                        )}>
                                                            <div className="flex items-start justify-between mb-2">
                                                                <div className="flex-1">
                                                                    <p className="font-semibold text-slate-900 capitalize">
                                                                        {item.maintenance_type.replace(/_/g, ' ')}
                                                                    </p>
                                                                    {item.service_provider && (
                                                                        <p className="text-sm text-slate-600 mt-1">
                                                                            {item.service_provider}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                                {isUrgent && (
                                                                    <Badge className="bg-amber-100 text-amber-700">
                                                                        Urgent
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-200">
                                                                <div className="flex items-center gap-2">
                                                                    <Calendar className="w-4 h-4 text-slate-500" />
                                                                    <span className="text-sm font-medium text-slate-900">
                                                                        {format(new Date(item.scheduled_date), "dd MMM yyyy")}
                                                                    </span>
                                                                </div>
                                                                {daysUntil >= 0 && (
                                                                    <span className={cn(
                                                                        "text-sm font-semibold",
                                                                        isUrgent ? "text-amber-600" : "text-slate-600"
                                                                    )}>
                                                                        {daysUntil === 0 ? "Today" : `in ${daysUntil} days`}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            {item.notes && (
                                                                <p className="text-xs text-slate-500 mt-2">
                                                                    {item.notes}
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                        {maintenance.filter(m => m.status === "scheduled").length > 3 && (
                                            <p className="text-sm text-slate-500 text-center mt-4">
                                                +{maintenance.filter(m => m.status === "scheduled").length - 3} more scheduled
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            )}

                            {/* Vehicle Documents */}
                            {vehicleDocuments.length > 0 && (
                                <Card className="border-0 shadow-sm">
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <FileText className="w-5 h-5 text-slate-600" />
                                            Vehicle Documents
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-2">
                                            {vehicleDocuments
                                                .sort((a, b) => new Date(b.upload_date) - new Date(a.upload_date))
                                                .slice(0, 5)
                                                .map(doc => {
                                                    const docStatus = getExpiryStatus(doc.expiry_date);
                                                    return (
                                                        <div key={doc.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors">
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex-1">
                                                                    <p className="text-sm font-medium text-slate-900">
                                                                        {doc.document_name}
                                                                    </p>
                                                                    {doc.expiry_date && (
                                                                        <p className="text-xs text-slate-500 mt-1">
                                                                            Expires: {format(new Date(doc.expiry_date), "dd MMM yyyy")}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    {docStatus && (
                                                                        <Badge className={cn(
                                                                            "text-xs",
                                                                            docStatus === "expired" ? "bg-red-100 text-red-700" :
                                                                            docStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                                                            "bg-green-100 text-green-700"
                                                                        )}>
                                                                            {docStatus === "expired" ? "Expired" : 
                                                                             docStatus === "warning" ? "Soon" : "Valid"}
                                                                        </Badge>
                                                                    )}
                                                                    <a 
                                                                        href={doc.file_url} 
                                                                        target="_blank" 
                                                                        rel="noopener noreferrer"
                                                                        className="text-blue-600 hover:text-blue-700"
                                                                    >
                                                                        <ExternalLink className="w-4 h-4" />
                                                                    </a>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                        </div>
                                        {vehicleDocuments.length > 5 && (
                                            <p className="text-sm text-slate-500 text-center mt-3">
                                                +{vehicleDocuments.length - 5} more documents
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>
                            )}

                            {/* Status Updates */}
                            <StatusUpdateWidget driver={driver} vehicle={vehicle} />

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
                                        <Link to={createPageUrl("RouteOptimizer")}>
                                            <Button variant="outline" className="w-full">
                                                <Navigation className="w-4 h-4 mr-2" />
                                                Route Planner
                                            </Button>
                                        </Link>
                                    </div>
                                </CardContent>
                            </Card>

                            {/* Notifications */}
                            <NotificationCenter driverId={driver.id} driverEmail={driver.email} />

                            {/* Real-time Inbox */}
                            <DriverInbox driver={driver} />

                            {/* AI Chatbot */}
                            {driver && <DriverChatbot driver={driver} vehicle={vehicle} />}

                            {/* Support Messaging */}
                            <SupportMessaging driver={driver} />

                            {/* Driver Documents */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <BadgeCheck className="w-5 h-5 text-blue-600" />
                                        Your Documents
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {/* Driving Licence */}
                                    <div className={cn(
                                        "p-4 rounded-lg",
                                        licenceStatus === "expired" ? "bg-red-50 border-2 border-red-200" :
                                        licenceStatus === "warning" ? "bg-amber-50 border-2 border-amber-200" : 
                                        "bg-slate-50"
                                    )}>
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="font-medium text-slate-900">Driving Licence</span>
                                            {licenceStatus && (
                                                <Badge className={cn(
                                                    licenceStatus === "expired" ? "bg-red-100 text-red-700" :
                                                    licenceStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                                    "bg-green-100 text-green-700"
                                                )}>
                                                    {licenceStatus === "expired" ? "Expired" : 
                                                     licenceStatus === "warning" ? "Expiring Soon" : "Valid"}
                                                </Badge>
                                            )}
                                        </div>
                                        {driver.drivers_licence_number && (
                                            <p className="text-sm text-slate-600 mb-1">
                                                {driver.drivers_licence_number}
                                            </p>
                                        )}
                                        {driver.drivers_licence_expiry && (
                                            <p className={cn(
                                                "text-sm font-semibold",
                                                licenceStatus === "expired" ? "text-red-600" :
                                                licenceStatus === "warning" ? "text-amber-600" : "text-slate-700"
                                            )}>
                                                Expires: {format(new Date(driver.drivers_licence_expiry), "dd MMM yyyy")}
                                            </p>
                                        )}
                                    </div>

                                    {/* Taxi Badge */}
                                    <div className={cn(
                                        "p-4 rounded-lg",
                                        badgeStatus === "expired" ? "bg-red-50 border-2 border-red-200" :
                                        badgeStatus === "warning" ? "bg-amber-50 border-2 border-amber-200" : 
                                        "bg-slate-50"
                                    )}>
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="font-medium text-slate-900">Taxi Badge</span>
                                            {badgeStatus && (
                                                <Badge className={cn(
                                                    badgeStatus === "expired" ? "bg-red-100 text-red-700" :
                                                    badgeStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                                    "bg-green-100 text-green-700"
                                                )}>
                                                    {badgeStatus === "expired" ? "Expired" : 
                                                     badgeStatus === "warning" ? "Expiring Soon" : "Valid"}
                                                </Badge>
                                            )}
                                        </div>
                                        {driver.taxi_badge_number && (
                                            <p className="text-sm text-slate-600 mb-1">
                                                {driver.taxi_badge_number}
                                            </p>
                                        )}
                                        {driver.taxi_badge_expiry && (
                                            <p className={cn(
                                                "text-sm font-semibold",
                                                badgeStatus === "expired" ? "text-red-600" :
                                                badgeStatus === "warning" ? "text-amber-600" : "text-slate-700"
                                            )}>
                                                Expires: {format(new Date(driver.taxi_badge_expiry), "dd MMM yyyy")}
                                            </p>
                                        )}
                                    </div>

                                    {/* Additional Documents */}
                                    {driverDocuments.length > 0 && (
                                        <div className="pt-2">
                                            <p className="text-sm font-medium text-slate-600 mb-2">Additional Documents</p>
                                            <div className="space-y-2">
                                                {driverDocuments.map(doc => {
                                                   const docStatus = getExpiryStatus(doc.expiry_date);
                                                   return (
                                                       <div key={doc.id} className="p-3 bg-slate-50 rounded-lg border border-slate-200 hover:bg-slate-100 transition-colors">
                                                           <div className="flex items-center justify-between">
                                                               <div className="flex-1">
                                                                   <p className="text-sm font-medium text-slate-900">
                                                                       {doc.document_name}
                                                                   </p>
                                                                   {doc.expiry_date && (
                                                                       <p className="text-xs text-slate-500">
                                                                           Expires: {format(new Date(doc.expiry_date), "dd MMM yyyy")}
                                                                       </p>
                                                                   )}
                                                               </div>
                                                               <div className="flex items-center gap-2">
                                                                   {docStatus && (
                                                                       <Badge variant="secondary" className={cn(
                                                                           "text-xs",
                                                                           docStatus === "expired" ? "bg-red-100 text-red-700" :
                                                                           docStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                                                           "bg-green-100 text-green-700"
                                                                       )}>
                                                                           {docStatus === "expired" ? "Expired" : 
                                                                            docStatus === "warning" ? "Soon" : "Valid"}
                                                                       </Badge>
                                                                   )}
                                                                   <a 
                                                                       href={doc.file_url} 
                                                                       target="_blank" 
                                                                       rel="noopener noreferrer"
                                                                       className="text-blue-600 hover:text-blue-700"
                                                                   >
                                                                       <ExternalLink className="w-4 h-4" />
                                                                   </a>
                                                               </div>
                                                           </div>
                                                       </div>
                                                   );
                                                })}
                                            </div>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Outstanding Fines */}
                            {outstandingFines.length > 0 && (
                                <Card className="border-0 shadow-sm border-2 border-red-200">
                                    <CardHeader>
                                        <CardTitle className="flex items-center justify-between">
                                            <span className="flex items-center gap-2 text-red-700">
                                                <PoundSterling className="w-5 h-5" />
                                                Outstanding Fines
                                            </span>
                                            <Badge className="bg-red-100 text-red-700 font-bold">
                                                £{totalOutstanding.toFixed(2)}
                                            </Badge>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="space-y-3">
                                            {outstandingFines.map(fine => (
                                                <div key={fine.id} className="p-4 bg-red-50 rounded-lg border border-red-200">
                                                    <div className="flex items-start justify-between mb-2">
                                                        <div className="flex-1">
                                                            <p className="font-semibold text-slate-900 capitalize">
                                                                {fine.fine_type.replace('_', ' ')}
                                                            </p>
                                                            {fine.description && (
                                                                <p className="text-sm text-slate-600 mt-1">
                                                                    {fine.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <Badge className={cn(
                                                            "ml-2",
                                                            fine.status === "outstanding" ? "bg-red-100 text-red-700" :
                                                            "bg-amber-100 text-amber-700"
                                                        )}>
                                                            {fine.status === "outstanding" ? "Unpaid" : "Partial"}
                                                        </Badge>
                                                    </div>
                                                    <div className="grid grid-cols-3 gap-3 text-sm mt-3 pt-3 border-t border-red-200">
                                                        <div>
                                                            <p className="text-slate-500">Total</p>
                                                            <p className="font-bold text-slate-900">
                                                                £{fine.total_amount.toFixed(2)}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-slate-500">Paid</p>
                                                            <p className="font-bold text-emerald-600">
                                                                £{(fine.amount_paid || 0).toFixed(2)}
                                                            </p>
                                                        </div>
                                                        <div>
                                                            <p className="text-slate-500">Outstanding</p>
                                                            <p className="font-bold text-red-600">
                                                                £{(fine.amount_outstanding || 0).toFixed(2)}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <p className="text-xs text-slate-500 mt-2">
                                                        Date: {format(new Date(fine.incident_date), "dd MMM yyyy")}
                                                        {fine.reference_number && ` • Ref: ${fine.reference_number}`}
                                                    </p>
                                                </div>
                                            ))}
                                        </div>
                                        <p className="text-xs text-slate-500 mt-4 text-center">
                                            Please contact your fleet administrator to arrange payment
                                        </p>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Damage Report History */}
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Clock className="w-5 h-5 text-slate-600" />
                                        Damage Report History
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    {damageReports.length === 0 ? (
                                        <p className="text-slate-500 text-center py-4">No damage reports</p>
                                    ) : (
                                        <div className="space-y-3">
                                            {damageReports
                                                .sort((a, b) => new Date(b.incident_date) - new Date(a.incident_date))
                                                .map(report => (
                                                    <div key={report.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                                                        <div className="flex items-start justify-between mb-2">
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-2 mb-1">
                                                                    <Badge className={cn(
                                                                        "text-xs",
                                                                        report.report_type === "accident" ? "bg-red-100 text-red-700" :
                                                                        "bg-amber-100 text-amber-700"
                                                                    )}>
                                                                        {report.report_type}
                                                                    </Badge>
                                                                    <Badge variant="secondary" className={cn(
                                                                        "text-xs",
                                                                        report.repair_status === "repaired" ? "bg-green-100 text-green-700" :
                                                                        report.repair_status === "in_progress" ? "bg-blue-100 text-blue-700" :
                                                                        "bg-slate-100 text-slate-700"
                                                                    )}>
                                                                        {report.repair_status?.replace('_', ' ')}
                                                                    </Badge>
                                                                </div>
                                                                <p className="font-medium text-slate-900">
                                                                    {report.description}
                                                                </p>
                                                                {report.location_on_vehicle && (
                                                                    <p className="text-sm text-slate-600 mt-1">
                                                                        Location: {report.location_on_vehicle}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center justify-between text-xs text-slate-500 mt-3 pt-3 border-t border-slate-200">
                                                            <span>
                                                                {format(new Date(report.incident_date), "dd MMM yyyy")}
                                                            </span>
                                                            {report.repair_cost && (
                                                                <span className="font-semibold">
                                                                    Cost: £{report.repair_cost.toFixed(2)}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {report.photos && report.photos.length > 0 && (
                                                            <div className="flex gap-2 mt-3">
                                                                {report.photos.slice(0, 3).map((photo, idx) => (
                                                                    <img
                                                                        key={idx}
                                                                        src={photo}
                                                                        alt={`Damage ${idx + 1}`}
                                                                        className="w-16 h-16 object-cover rounded border"
                                                                    />
                                                                ))}
                                                                {report.photos.length > 3 && (
                                                                    <div className="w-16 h-16 bg-slate-200 rounded border flex items-center justify-center text-xs text-slate-600">
                                                                        +{report.photos.length - 3}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}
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
                                    {outstandingFines.length > 0 && (
                                        <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg border border-red-200">
                                            <span className="text-red-700 font-medium">Outstanding Fines</span>
                                            <span className="font-bold text-red-700">£{totalOutstanding.toFixed(2)}</span>
                                        </div>
                                    )}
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