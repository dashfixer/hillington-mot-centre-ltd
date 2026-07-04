import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
    Car, Users, AlertTriangle, Shield, FileCheck, 
    Search, Plus, Calendar, TrendingUp, Clock, Wrench, CheckCircle, ExternalLink
} from "lucide-react";
import { differenceInDays, isPast, addDays } from "date-fns";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";

import FleetDvlaSync from "@/components/vehicles/FleetDvlaSync";
import StatCard from "@/components/dashboard/StatCard";
import ExpiryAlert from "@/components/dashboard/ExpiryAlert";
import VehicleCard from "@/components/vehicles/VehicleCard";
import DriverCard from "@/components/drivers/DriverCard";
import ExpiryNotificationChecker from "@/components/notifications/ExpiryNotificationChecker";
import UpcomingAlertsWidget from "@/components/dashboard/UpcomingAlertsWidget";
import AutomatedComplianceMonitor from "@/components/compliance/AutomatedComplianceMonitor";
import DriverLocationMap from "@/components/maps/DriverLocationMap";
import AutomatedExpiryAlerts from "@/components/notifications/AutomatedExpiryAlerts";
import ExpiryAlertsPanel from "@/components/dashboard/ExpiryAlertsPanel";
import VehicleReliabilityChart from "@/components/dashboard/VehicleReliabilityChart";
import FleetExpiryNotificationBell from "@/components/dashboard/FleetExpiryNotificationBell";
import WeeklyIncomeSummary from "@/components/dashboard/WeeklyIncomeSummary";
import WeeklyCashFlowChart from "@/components/dashboard/WeeklyCashFlowChart";

const Vehicle = base44.entities.Vehicle;
const Driver = base44.entities.Driver;
const DriverAssignment = base44.entities.DriverAssignment;
const DamageReport = base44.entities.DamageReport;

export default function AdminDashboard() {
    const [searchTerm, setSearchTerm] = useState("");

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => Vehicle.list('-created_date')
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => Driver.list('-created_date')
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ['assignments'],
        queryFn: () => DriverAssignment.filter({ is_current: true })
    });

    const { data: damageReports = [] } = useQuery({
        queryKey: ['damage-reports'],
        queryFn: () => DamageReport.filter({ repair_status: 'pending' })
    });

    const { data: maintenance = [] } = useQuery({
        queryKey: ['maintenance-schedules'],
        queryFn: () => base44.entities.MaintenanceSchedule.filter({ status: 'scheduled' })
    });

    const { data: recentInspections = [] } = useQuery({
        queryKey: ['walk-arounds-dashboard'],
        queryFn: () => base44.entities.VehicleWalkAround.list('-created_date', 5)
    });

    // Calculate stats
    const activeVehicles = vehicles.filter(v => v.status === "active").length;
    const activeDrivers = drivers.filter(d => d.status === "active").length;
    const pendingDamage = damageReports.length;

    // Get expiring items (next 30 days)
    const getExpiringItems = () => {
        const items = [];
        const threshold = addDays(new Date(), 30);

        vehicles.forEach(v => {
            if (v.insurance_expiry_date && new Date(v.insurance_expiry_date) <= threshold) {
                items.push({
                    label: `${v.registration_number} - Insurance`,
                    sublabel: v.make ? `${v.make} ${v.model}` : "Vehicle",
                    date: v.insurance_expiry_date
                });
            }
            if (v.road_tax_expiry_date && new Date(v.road_tax_expiry_date) <= threshold) {
                items.push({
                    label: `${v.registration_number} - Road Tax`,
                    sublabel: v.make ? `${v.make} ${v.model}` : "Vehicle",
                    date: v.road_tax_expiry_date
                });
            }
            if (v.mot_due_date && new Date(v.mot_due_date) <= threshold) {
                items.push({
                    label: `${v.registration_number} - MOT`,
                    sublabel: v.make ? `${v.make} ${v.model}` : "Vehicle",
                    date: v.mot_due_date
                });
            }
            if (v.council_test_date && new Date(v.council_test_date) <= threshold) {
                items.push({
                    label: `${v.registration_number} - Council Test`,
                    sublabel: v.make ? `${v.make} ${v.model}` : "Vehicle",
                    date: v.council_test_date
                });
            }
        });

        drivers.forEach(d => {
            if (d.drivers_licence_expiry && new Date(d.drivers_licence_expiry) <= threshold) {
                items.push({
                    label: `${d.full_name} - Driving Licence`,
                    sublabel: "Driver",
                    date: d.drivers_licence_expiry
                });
            }
            if (d.taxi_badge_expiry && new Date(d.taxi_badge_expiry) <= threshold) {
                items.push({
                    label: `${d.full_name} - Taxi Badge`,
                    sublabel: "Driver",
                    date: d.taxi_badge_expiry
                });
            }
        });

        return items.sort((a, b) => new Date(a.date) - new Date(b.date));
    };

    const expiringItems = getExpiringItems();

    // Get current driver for each vehicle
    const getVehicleDriver = (vehicleId) => {
        const assignment = assignments.find(a => a.vehicle_id === vehicleId && a.is_current);
        if (!assignment) return null;
        const driver = drivers.find(d => d.id === assignment.driver_id);
        return driver?.full_name || null;
    };

    // Filter vehicles
    const filteredVehicles = vehicles.filter(v => 
        v.registration_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.make?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.model?.toLowerCase().includes(searchTerm.toLowerCase())
    ).slice(0, 6);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <AutomatedExpiryAlerts />
                
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                            Fleet Dashboard
                        </h1>
                        <p className="text-slate-500 mt-1">
                            Manage your taxi fleet, drivers, and compliance
                        </p>
                    </div>
                    <div className="flex gap-3 flex-wrap items-center">
                        <FleetExpiryNotificationBell />
                        <FleetDvlaSync vehicles={vehicles} />
                        <Link to={createPageUrl("Vehicles")}>
                            <Button className="bg-slate-900 hover:bg-slate-800">
                                <Car className="w-4 h-4 mr-2" />
                                Vehicles
                            </Button>
                        </Link>
                        <Link to={createPageUrl("Drivers")}>
                            <Button variant="outline">
                                <Users className="w-4 h-4 mr-2" />
                                Drivers
                            </Button>
                        </Link>
                    </div>
                    </div>

                    {/* Expiring Documents Alert */}
                    <div className="mb-8">
                        <ExpiryAlertsPanel 
                            vehicles={vehicles} 
                            drivers={drivers} 
                            assignments={assignments}
                        />
                    </div>

                    {/* Notification Checker */}
                    <div className="mb-8">
                    <ExpiryNotificationChecker />
                    </div>

                    {/* Driver/Vehicle Mismatch Alert */}
                    {activeDrivers > activeVehicles && (
                        <Alert className="mb-8 bg-red-50 border-red-200">
                            <AlertTriangle className="h-4 w-4 text-red-600" />
                            <AlertDescription className="text-red-800">
                                <strong>Warning:</strong> You have {activeDrivers} active drivers but only {activeVehicles} active vehicles. 
                                Each vehicle can only have one driver at a time. Please review driver assignments or add more vehicles.
                            </AlertDescription>
                        </Alert>
                    )}

                    {/* Stats */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                    <StatCard 
                        title="Active Vehicles" 
                        value={activeVehicles} 
                        subtitle={`of ${vehicles.length} total`}
                        icon={Car} 
                        color="blue" 
                    />
                    <StatCard 
                        title="Active Drivers" 
                        value={activeDrivers}
                        subtitle={`of ${drivers.length} total`}
                        icon={Users} 
                        color="green" 
                    />
                    <StatCard 
                        title="Expiring Soon" 
                        value={expiringItems.length}
                        subtitle="within 30 days"
                        icon={Clock} 
                        color="amber" 
                    />
                    <StatCard 
                        title="Pending Repairs" 
                        value={pendingDamage}
                        subtitle="damage reports"
                        icon={AlertTriangle} 
                        color="red" 
                    />
                </div>

                {/* Weekly Income Summary */}
                <div className="mb-8">
                    <WeeklyIncomeSummary />
                </div>

                {/* Weekly Cash Flow Chart */}
                <div className="mb-8">
                    <WeeklyCashFlowChart />
                </div>

                {/* Automated Compliance Monitoring */}
                <div className="mb-8">
                    <AutomatedComplianceMonitor
                        vehicles={vehicles}
                        drivers={drivers}
                    />
                </div>

                {/* Driver Location Map */}
                <div className="mb-8">
                    <DriverLocationMap
                        drivers={drivers}
                        vehicles={vehicles}
                    />
                </div>

                {/* Mechanic Reports */}
                <div className="mb-8">
                    <Card className="p-6 bg-white border-0 shadow-sm">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                                <Wrench className="w-5 h-5 text-slate-600" />
                                Recent Mechanic Inspections
                            </h3>
                            <Link to={createPageUrl("MechanicReportsAdmin")}>
                                <Button variant="outline" size="sm" className="gap-1">
                                    View All <ExternalLink className="w-3 h-3" />
                                </Button>
                            </Link>
                        </div>
                        {recentInspections.length === 0 ? (
                            <p className="text-slate-400 text-sm text-center py-6">No mechanic inspections yet</p>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {recentInspections.map(insp => {
                                    const isActionRequired = insp.status === "action_required";
                                    return (
                                        <div key={insp.id} className="flex items-center justify-between py-3">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-lg ${isActionRequired ? "bg-red-100" : "bg-green-100"}`}>
                                                    {isActionRequired
                                                        ? <AlertTriangle className="w-4 h-4 text-red-600" />
                                                        : <CheckCircle className="w-4 h-4 text-green-600" />
                                                    }
                                                </div>
                                                <div>
                                                    <p className="text-sm font-medium text-slate-900">
                                                        {insp.vehicle_registration || "Unknown vehicle"}
                                                    </p>
                                                    <p className="text-xs text-slate-500">
                                                        {insp.mechanic_name} · {insp.inspection_type?.replace("_", " ")}
                                                        {insp.driver_name && ` · ${insp.driver_name}`}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <span className={`text-xs font-medium px-2 py-1 rounded-full ${isActionRequired ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                                                    {isActionRequired ? "Action Required" : "Completed"}
                                                </span>
                                                <p className="text-xs text-slate-400 mt-1">
                                                    {insp.created_date ? new Date(insp.created_date).toLocaleDateString() : ""}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Card>
                </div>

                {/* Vehicle Reliability Chart */}
                <div className="mb-8">
                    <VehicleReliabilityChart vehicles={vehicles} />
                </div>

                {/* Main Content */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Upcoming Alerts Widget */}
                    <div className="lg:col-span-1">
                        <UpcomingAlertsWidget
                            vehicles={vehicles}
                            drivers={drivers}
                            maintenance={maintenance}
                        />
                    </div>

                    {/* Recent Vehicles */}
                    <div className="lg:col-span-2">
                        <Card className="p-6 bg-white border-0 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-slate-900">Fleet Overview</h3>
                                <div className="relative w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <Input
                                        placeholder="Search vehicles..."
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                        className="pl-10"
                                    />
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {filteredVehicles.map(vehicle => (
                                    <VehicleCard
                                        key={vehicle.id}
                                        vehicle={vehicle}
                                        currentDriver={getVehicleDriver(vehicle.id)}
                                        onView={() => window.location.href = createPageUrl(`VehicleDetails?id=${vehicle.id}`)}
                                        onEdit={() => window.location.href = createPageUrl(`Vehicles?edit=${vehicle.id}`)}
                                    />
                                ))}
                            </div>
                            {vehicles.length > 6 && (
                                <div className="mt-4 text-center">
                                    <Link to={createPageUrl("Vehicles")}>
                                        <Button variant="outline">
                                            View All {vehicles.length} Vehicles
                                        </Button>
                                    </Link>
                                </div>
                            )}
                        </Card>
                    </div>
                </div>
            </div>
        </div>
    );
}