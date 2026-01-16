import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, Shield, FileCheck, BadgeCheck, FileText } from "lucide-react";
import { differenceInDays, isPast, format } from "date-fns";
import { cn } from "@/lib/utils";

export default function ExpiryAlertsPanel({ vehicles = [], drivers = [], assignments = [] }) {
    const now = new Date();
    const alerts = [];

    // Check driver documents
    drivers.forEach(driver => {
        // Driving license
        if (driver.drivers_licence_expiry) {
            const days = differenceInDays(new Date(driver.drivers_licence_expiry), now);
            if (days <= 30) {
                alerts.push({
                    type: "driver_license",
                    severity: days <= 0 ? "critical" : days <= 7 ? "urgent" : "warning",
                    days,
                    driver: driver.full_name,
                    driverId: driver.id,
                    date: driver.drivers_licence_expiry,
                    message: `Driving License - ${driver.full_name}`,
                    icon: BadgeCheck
                });
            }
        }

        // Taxi badge
        if (driver.taxi_badge_expiry) {
            const days = differenceInDays(new Date(driver.taxi_badge_expiry), now);
            if (days <= 30) {
                alerts.push({
                    type: "taxi_badge",
                    severity: days <= 0 ? "critical" : days <= 7 ? "urgent" : "warning",
                    days,
                    driver: driver.full_name,
                    driverId: driver.id,
                    date: driver.taxi_badge_expiry,
                    message: `Taxi Badge - ${driver.full_name}`,
                    icon: BadgeCheck
                });
            }
        }
    });

    // Check vehicle documents
    vehicles.forEach(vehicle => {
        const assignment = assignments.find(a => a.vehicle_id === vehicle.id && a.is_current);
        const driverName = assignment ? drivers.find(d => d.id === assignment.driver_id)?.full_name : 'Unassigned';

        // Insurance
        if (vehicle.insurance_expiry_date) {
            const days = differenceInDays(new Date(vehicle.insurance_expiry_date), now);
            if (days <= 30) {
                alerts.push({
                    type: "insurance",
                    severity: days <= 0 ? "critical" : days <= 7 ? "urgent" : "warning",
                    days,
                    vehicle: vehicle.registration_number,
                    driver: driverName,
                    date: vehicle.insurance_expiry_date,
                    message: `Insurance - ${vehicle.registration_number}`,
                    icon: Shield
                });
            }
        }

        // MOT
        if (vehicle.mot_due_date) {
            const days = differenceInDays(new Date(vehicle.mot_due_date), now);
            if (days <= 30) {
                alerts.push({
                    type: "mot",
                    severity: days <= 0 ? "critical" : days <= 14 ? "urgent" : "warning",
                    days,
                    vehicle: vehicle.registration_number,
                    driver: driverName,
                    date: vehicle.mot_due_date,
                    message: `MOT - ${vehicle.registration_number}`,
                    icon: FileCheck
                });
            }
        }

        // Council Test
        if (vehicle.council_test_date) {
            const days = differenceInDays(new Date(vehicle.council_test_date), now);
            if (days <= 30) {
                alerts.push({
                    type: "council_test",
                    severity: days <= 0 ? "critical" : days <= 14 ? "urgent" : "warning",
                    days,
                    vehicle: vehicle.registration_number,
                    driver: driverName,
                    date: vehicle.council_test_date,
                    message: `Council Test - ${vehicle.registration_number}`,
                    icon: FileText
                });
            }
        }
    });

    // Sort by severity and days
    alerts.sort((a, b) => {
        const severityOrder = { critical: 0, urgent: 1, warning: 2 };
        if (a.severity !== b.severity) {
            return severityOrder[a.severity] - severityOrder[b.severity];
        }
        return a.days - b.days;
    });

    const criticalCount = alerts.filter(a => a.severity === "critical").length;
    const urgentCount = alerts.filter(a => a.severity === "urgent").length;

    if (alerts.length === 0) {
        return null;
    }

    return (
        <Card className="border-0 shadow-lg border-l-4 border-l-red-500">
            <CardHeader className="bg-gradient-to-r from-red-50 to-orange-50">
                <CardTitle className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="w-6 h-6 text-red-600" />
                        <span className="text-red-900">Expiring Documents</span>
                    </div>
                    <div className="flex gap-2">
                        {criticalCount > 0 && (
                            <Badge className="bg-red-600 text-white font-bold">
                                {criticalCount} Expired
                            </Badge>
                        )}
                        {urgentCount > 0 && (
                            <Badge className="bg-amber-600 text-white font-bold">
                                {urgentCount} Urgent
                            </Badge>
                        )}
                    </div>
                </CardTitle>
            </CardHeader>
            <CardContent className="pt-6">
                <div className="space-y-3">
                    {alerts.slice(0, 10).map((alert, idx) => {
                        const Icon = alert.icon;
                        return (
                            <div
                                key={idx}
                                className={cn(
                                    "p-4 rounded-lg border-l-4 flex items-start gap-3",
                                    alert.severity === "critical" ? "bg-red-50 border-red-500" :
                                    alert.severity === "urgent" ? "bg-amber-50 border-amber-500" :
                                    "bg-yellow-50 border-yellow-500"
                                )}
                            >
                                <Icon className={cn(
                                    "w-5 h-5 mt-0.5",
                                    alert.severity === "critical" ? "text-red-600" :
                                    alert.severity === "urgent" ? "text-amber-600" :
                                    "text-yellow-600"
                                )} />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex-1">
                                            <p className={cn(
                                                "font-semibold",
                                                alert.severity === "critical" ? "text-red-900" :
                                                alert.severity === "urgent" ? "text-amber-900" :
                                                "text-yellow-900"
                                            )}>
                                                {alert.message}
                                            </p>
                                            <p className="text-sm text-slate-600 mt-1">
                                                Driver: {alert.driver}
                                            </p>
                                        </div>
                                        <Badge className={cn(
                                            "text-xs font-bold whitespace-nowrap",
                                            alert.severity === "critical" ? "bg-red-600 text-white" :
                                            alert.severity === "urgent" ? "bg-amber-600 text-white" :
                                            "bg-yellow-600 text-white"
                                        )}>
                                            {alert.days <= 0 ? "EXPIRED" : 
                                             alert.days === 1 ? "Tomorrow" :
                                             alert.days <= 7 ? `${alert.days}d` :
                                             `${alert.days} days`}
                                        </Badge>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-2">
                                        {alert.days <= 0 ? "Expired" : "Expires"}: {format(new Date(alert.date), "dd MMM yyyy")}
                                    </p>
                                </div>
                            </div>
                        );
                    })}
                </div>
                {alerts.length > 10 && (
                    <p className="text-sm text-slate-500 text-center mt-4 font-medium">
                        +{alerts.length - 10} more documents expiring soon
                    </p>
                )}
            </CardContent>
        </Card>
    );
}