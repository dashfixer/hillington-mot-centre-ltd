import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
    Shield, FileCheck, BadgeCheck, Calendar, Wrench, 
    AlertTriangle, ChevronRight
} from "lucide-react";
import { differenceInDays, format, isPast } from "date-fns";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

export default function UpcomingAlertsWidget({ 
    vehicles = [], 
    drivers = [], 
    maintenance = [] 
}) {
    const alerts = [];

    // Vehicle expiries
    vehicles.forEach(vehicle => {
        if (vehicle.insurance_expiry_date) {
            const days = differenceInDays(new Date(vehicle.insurance_expiry_date), new Date());
            if (days <= 30) {
                alerts.push({
                    type: "insurance",
                    icon: Shield,
                    title: `${vehicle.registration_number} - Insurance`,
                    subtitle: vehicle.make ? `${vehicle.make} ${vehicle.model}` : "Vehicle",
                    date: vehicle.insurance_expiry_date,
                    days: days,
                    expired: isPast(new Date(vehicle.insurance_expiry_date)),
                    link: createPageUrl(`VehicleDetails?id=${vehicle.id}`)
                });
            }
        }
        if (vehicle.road_tax_expiry_date) {
            const days = differenceInDays(new Date(vehicle.road_tax_expiry_date), new Date());
            if (days <= 30) {
                alerts.push({
                    type: "road_tax",
                    icon: FileCheck,
                    title: `${vehicle.registration_number} - Road Tax`,
                    subtitle: vehicle.make ? `${vehicle.make} ${vehicle.model}` : "Vehicle",
                    date: vehicle.road_tax_expiry_date,
                    days: days,
                    expired: isPast(new Date(vehicle.road_tax_expiry_date)),
                    link: createPageUrl(`VehicleDetails?id=${vehicle.id}`)
                });
            }
        }
        if (vehicle.mot_due_date) {
            const days = differenceInDays(new Date(vehicle.mot_due_date), new Date());
            if (days <= 14) {
                alerts.push({
                    type: "mot",
                    icon: FileCheck,
                    title: `${vehicle.registration_number} - MOT`,
                    subtitle: vehicle.make ? `${vehicle.make} ${vehicle.model}` : "Vehicle",
                    date: vehicle.mot_due_date,
                    days: days,
                    expired: isPast(new Date(vehicle.mot_due_date)),
                    link: createPageUrl(`VehicleDetails?id=${vehicle.id}`)
                });
            }
        }
        if (vehicle.council_test_date) {
            const days = differenceInDays(new Date(vehicle.council_test_date), new Date());
            if (days <= 14) {
                alerts.push({
                    type: "council_test",
                    icon: FileCheck,
                    title: `${vehicle.registration_number} - Council Test`,
                    subtitle: vehicle.make ? `${vehicle.make} ${vehicle.model}` : "Vehicle",
                    date: vehicle.council_test_date,
                    days: days,
                    expired: isPast(new Date(vehicle.council_test_date)),
                    link: createPageUrl(`VehicleDetails?id=${vehicle.id}`)
                });
            }
        }
    });

    // Driver expiries
    drivers.forEach(driver => {
        if (driver.drivers_licence_expiry) {
            const days = differenceInDays(new Date(driver.drivers_licence_expiry), new Date());
            if (days <= 60) {
                alerts.push({
                    type: "licence",
                    icon: BadgeCheck,
                    title: `${driver.full_name} - Driving Licence`,
                    subtitle: "Driver",
                    date: driver.drivers_licence_expiry,
                    days: days,
                    expired: isPast(new Date(driver.drivers_licence_expiry)),
                    link: createPageUrl(`DriverDetails?id=${driver.id}`)
                });
            }
        }
        if (driver.taxi_badge_expiry) {
            const days = differenceInDays(new Date(driver.taxi_badge_expiry), new Date());
            if (days <= 30) {
                alerts.push({
                    type: "badge",
                    icon: BadgeCheck,
                    title: `${driver.full_name} - Taxi Badge`,
                    subtitle: "Driver",
                    date: driver.taxi_badge_expiry,
                    days: days,
                    expired: isPast(new Date(driver.taxi_badge_expiry)),
                    link: createPageUrl(`DriverDetails?id=${driver.id}`)
                });
            }
        }
    });

    // Upcoming maintenance
    maintenance.forEach(item => {
        if (item.status === "scheduled") {
            const days = differenceInDays(new Date(item.scheduled_date), new Date());
            if (days <= 7 && days >= 0) {
                alerts.push({
                    type: "maintenance",
                    icon: Wrench,
                    title: `${item.vehicle_registration} - Maintenance`,
                    subtitle: item.maintenance_type?.replace('_', ' '),
                    date: item.scheduled_date,
                    days: days,
                    expired: false,
                    link: createPageUrl(`VehicleDetails?id=${item.vehicle_id}`)
                });
            }
        }
    });

    // Sort by urgency (expired first, then by days)
    alerts.sort((a, b) => {
        if (a.expired !== b.expired) return a.expired ? -1 : 1;
        return a.days - b.days;
    });

    const criticalAlerts = alerts.filter(a => a.expired || a.days <= 7);

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                        <AlertTriangle className="w-5 h-5 text-amber-500" />
                        Upcoming Alerts
                    </CardTitle>
                    {criticalAlerts.length > 0 && (
                        <Badge className="bg-red-100 text-red-700">
                            {criticalAlerts.length} Critical
                        </Badge>
                    )}
                </div>
            </CardHeader>
            <CardContent>
                {alerts.length === 0 ? (
                    <div className="text-center py-8">
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                            <FileCheck className="w-6 h-6 text-green-600" />
                        </div>
                        <p className="text-sm text-slate-600">All documents up to date</p>
                    </div>
                ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                        {alerts.slice(0, 10).map((alert, idx) => {
                            const Icon = alert.icon;
                            return (
                                <Link key={idx} to={alert.link}>
                                    <div className={cn(
                                        "p-3 rounded-lg transition-colors hover:bg-slate-50 cursor-pointer",
                                        alert.expired ? "bg-red-50 border border-red-200" :
                                        alert.days <= 7 ? "bg-amber-50 border border-amber-200" :
                                        "bg-slate-50"
                                    )}>
                                        <div className="flex items-start gap-3">
                                            <div className={cn(
                                                "p-2 rounded-lg mt-0.5",
                                                alert.expired ? "bg-red-100" :
                                                alert.days <= 7 ? "bg-amber-100" : "bg-slate-100"
                                            )}>
                                                <Icon className={cn(
                                                    "w-4 h-4",
                                                    alert.expired ? "text-red-600" :
                                                    alert.days <= 7 ? "text-amber-600" : "text-slate-600"
                                                )} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-slate-900 text-sm">
                                                    {alert.title}
                                                </p>
                                                <p className="text-xs text-slate-500 capitalize">
                                                    {alert.subtitle}
                                                </p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <p className={cn(
                                                        "text-xs font-semibold",
                                                        alert.expired ? "text-red-600" :
                                                        alert.days <= 7 ? "text-amber-600" : "text-slate-700"
                                                    )}>
                                                        {alert.expired ? "EXPIRED" : `${alert.days} days`}
                                                    </p>
                                                    <span className="text-xs text-slate-400">•</span>
                                                    <p className="text-xs text-slate-500">
                                                        {format(new Date(alert.date), "dd MMM yyyy")}
                                                    </p>
                                                </div>
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-slate-400 mt-1" />
                                        </div>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}