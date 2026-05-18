import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
    Car, ArrowLeft, Calendar, Shield, FileCheck, Building2,
    UserCircle, Clock, Pencil, UserPlus, AlertTriangle, Wrench, Plus, Upload, CreditCard, MapPin, Home,
    History, CheckCircle, DollarSign, Search, Loader2, Fuel, Gauge, RefreshCw, Info, Trash2
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import AssignDriverModal from "@/components/assignments/AssignDriverModal";
import MaintenanceCard from "@/components/maintenance/MaintenanceCard";
import MaintenanceForm from "@/components/maintenance/MaintenanceForm";
import DocumentCard from "@/components/documents/DocumentCard";
import DocumentUploadForm from "@/components/documents/DocumentUploadForm";

const Vehicle = base44.entities.Vehicle;
const Driver = base44.entities.Driver;
const DriverAssignment = base44.entities.DriverAssignment;
const DamageReport = base44.entities.DamageReport;
const MaintenanceSchedule = base44.entities.MaintenanceSchedule;
const VehicleDocument = base44.entities.VehicleDocument;

const maintenanceTypeLabels = {
    oil_change: "Oil Change", tire_rotation: "Tire Rotation", brake_service: "Brake Service",
    air_filter: "Air Filter", transmission_service: "Transmission Service", coolant_flush: "Coolant Flush",
    spark_plugs: "Spark Plugs", battery_replacement: "Battery Replacement", alignment: "Alignment",
    general_inspection: "General Inspection", other: "Other"
};

export default function VehicleDetailsPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const vehicleId = urlParams.get('id');
    const [assignModalOpen, setAssignModalOpen] = useState(false);
    const [maintenanceModalOpen, setMaintenanceModalOpen] = useState(false);
    const [editingMaintenance, setEditingMaintenance] = useState(null);
    const [documentUploadOpen, setDocumentUploadOpen] = useState(false);
    
    const queryClient = useQueryClient();

    const { data: vehicle, isLoading } = useQuery({
        queryKey: ['vehicle', vehicleId],
        queryFn: () => Vehicle.list().then(list => list.find(v => v.id === vehicleId)),
        enabled: !!vehicleId
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => Driver.list()
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ['vehicle-assignments', vehicleId],
        queryFn: () => DriverAssignment.filter({ vehicle_id: vehicleId }),
        enabled: !!vehicleId
    });

    const { data: damageReports = [] } = useQuery({
        queryKey: ['vehicle-damage', vehicleId],
        queryFn: () => DamageReport.filter({ vehicle_id: vehicleId }),
        enabled: !!vehicleId
    });

    const { data: maintenance = [] } = useQuery({
        queryKey: ['vehicle-maintenance', vehicleId],
        queryFn: () => MaintenanceSchedule.filter({ vehicle_id: vehicleId }),
        enabled: !!vehicleId
    });

    const { data: documents = [] } = useQuery({
        queryKey: ['vehicle-documents', vehicleId],
        queryFn: () => VehicleDocument.filter({ vehicle_id: vehicleId }),
        enabled: !!vehicleId
    });

    const assignMutation = useMutation({
        mutationFn: async (data) => {
            const allAssignments = await DriverAssignment.filter({ is_current: true });
            const driverCurrentAssignment = allAssignments.find(a => 
                a.driver_id === data.driver_id && a.vehicle_id !== data.vehicle_id
            );
            if (driverCurrentAssignment) {
                const allVehicles = await base44.entities.Vehicle.list();
                const otherVehicle = allVehicles.find(v => v.id === driverCurrentAssignment.vehicle_id);
                throw new Error(`Driver is already assigned to ${otherVehicle?.registration_number || 'another vehicle'}`);
            }
            const currentAssignment = assignments.find(a => a.is_current);
            if (currentAssignment) {
                await DriverAssignment.update(currentAssignment.id, { is_current: false, end_date: data.start_date });
            }
            return DriverAssignment.create(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-assignments'] });
            setAssignModalOpen(false);
            toast.success("Driver assigned successfully");
        },
        onError: (error) => toast.error(error.message || "Failed to assign driver")
    });

    const endAssignmentMutation = useMutation({
        mutationFn: (assignmentId) => DriverAssignment.update(assignmentId, { 
            is_current: false, end_date: new Date().toISOString().split('T')[0]
        }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-assignments'] });
            toast.success("Assignment ended");
        }
    });

    const createMaintenanceMutation = useMutation({
        mutationFn: (data) => MaintenanceSchedule.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-maintenance'] });
            setMaintenanceModalOpen(false);
            setEditingMaintenance(null);
            toast.success("Maintenance scheduled");
        }
    });

    const updateMaintenanceMutation = useMutation({
        mutationFn: ({ id, data }) => MaintenanceSchedule.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-maintenance'] });
            setMaintenanceModalOpen(false);
            setEditingMaintenance(null);
            toast.success("Maintenance updated");
        }
    });

    const completeMaintenance = (item) => {
        updateMaintenanceMutation.mutate({
            id: item.id,
            data: { ...item, status: "completed", completed_date: new Date().toISOString().split('T')[0] }
        });
    };

    const uploadDocumentMutation = useMutation({
        mutationFn: (data) => VehicleDocument.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-documents'] });
            setDocumentUploadOpen(false);
            toast.success("Document uploaded");
        }
    });

    const deleteDocumentMutation = useMutation({
        mutationFn: (id) => VehicleDocument.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-documents'] });
            toast.success("Document deleted");
        }
    });

    const deleteMaintenanceMutation = useMutation({
        mutationFn: (id) => MaintenanceSchedule.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-maintenance'] });
            toast.success("Service record deleted");
        }
    });

    const [dvlaData, setDvlaData] = useState(null);
    const [dvlaLoading, setDvlaLoading] = useState(false);
    const [dvlaError, setDvlaError] = useState(null);
    const [dvlaSyncing, setDvlaSyncing] = useState(false);

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
            </div>
        );
    }

    if (!vehicle) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
                <Card className="max-w-md mx-auto p-8 text-center">
                    <Car className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <h2 className="text-xl font-bold mb-2">Vehicle Not Found</h2>
                    <Link to={createPageUrl("Vehicles")}><Button>Back to Vehicles</Button></Link>
                </Card>
            </div>
        );
    }

    const getExpiryBadge = (label, date, Icon) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        const expired = isPast(new Date(date));
        return (
            <div className={cn("flex items-center justify-between p-4 rounded-xl", expired ? "bg-red-50" : days <= 14 ? "bg-amber-50" : "bg-slate-50")}>
                <div className="flex items-center gap-3">
                    <div className={cn("p-2 rounded-lg", expired ? "bg-red-100" : days <= 14 ? "bg-amber-100" : "bg-slate-100")}>
                        <Icon className={cn("w-4 h-4", expired ? "text-red-600" : days <= 14 ? "text-amber-600" : "text-slate-600")} />
                    </div>
                    <span className="font-medium text-slate-900">{label}</span>
                </div>
                <div className="text-right">
                    <p className={cn("font-semibold", expired ? "text-red-600" : days <= 14 ? "text-amber-600" : "text-slate-900")}>
                        {expired ? "Expired" : `${days} days`}
                    </p>
                    <p className="text-sm text-slate-500">{format(new Date(date), "dd MMM yyyy")}</p>
                </div>
            </div>
        );
    };

    const fetchDvlaData = async () => {
        if (!vehicle?.registration_number) return;
        setDvlaLoading(true);
        setDvlaError(null);
        try {
            const res = await base44.functions.invoke('vehicleRegLookup', { registration: vehicle.registration_number });
            setDvlaData(res.data.vehicle);
        } catch (err) {
            setDvlaError(err.response?.data?.error || 'Could not fetch DVLA data');
        } finally {
            setDvlaLoading(false);
        }
    };

    // Fields DVLA can provide that map to vehicle record
    const getDvlaSyncFields = () => {
        if (!dvlaData) return {};
        const fields = {};
        if (dvlaData.mot_due_date) fields.mot_due_date = dvlaData.mot_due_date;
        if (dvlaData.make) fields.make = dvlaData.make;
        if (dvlaData.model) fields.model = dvlaData.model;
        if (dvlaData.year) fields.year = dvlaData.year;
        if (dvlaData.color) fields.color = dvlaData.color;
        return fields;
    };

    const syncDvlaToVehicle = async () => {
        const fields = getDvlaSyncFields();
        if (!Object.keys(fields).length) return;
        setDvlaSyncing(true);
        try {
            await Vehicle.update(vehicle.id, fields);
            queryClient.invalidateQueries({ queryKey: ['vehicle', vehicleId] });
            toast.success("Vehicle record updated from DVLA data");
        } catch (err) {
            toast.error("Failed to sync: " + err.message);
        } finally {
            setDvlaSyncing(false);
        }
    };

    const getDriver = (driverId) => drivers.find(d => d.id === driverId);
    const currentAssignment = assignments.find(a => a.is_current);
    const pastAssignments = assignments.filter(a => !a.is_current).sort((a, b) => new Date(b.end_date) - new Date(a.end_date));

    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600",
        maintenance: "bg-amber-100 text-amber-700"
    };

    // Build unified history timeline
    const completedServices = maintenance
        .filter(m => m.status === "completed")
        .map(m => ({
            id: m.id,
            type: "service",
            date: m.completed_date || m.scheduled_date,
            title: m.maintenance_type === "other" ? (m.custom_maintenance_type || "Other") : (maintenanceTypeLabels[m.maintenance_type] || m.maintenance_type),
            detail: m.service_provider ? `Provider: ${m.service_provider}` : null,
            cost: m.cost,
            notes: m.notes,
            mileage: m.mileage,
        }));

    const repairedDamage = damageReports
        .filter(r => r.repair_status === "repaired")
        .map(r => ({
            id: r.id,
            type: "repair",
            date: r.repair_date || r.incident_date,
            title: `Repair: ${r.report_type?.charAt(0).toUpperCase() + r.report_type?.slice(1) || "Damage"}`,
            detail: r.location_on_vehicle || null,
            cost: r.repair_cost,
            notes: r.description,
            mileage: null,
        }));

    const historyTimeline = [...completedServices, ...repairedDamage]
        .sort((a, b) => new Date(b.date) - new Date(a.date));

    const totalServiceCost = completedServices.reduce((s, i) => s + (i.cost || 0), 0);
    const totalRepairCost = repairedDamage.reduce((s, i) => s + (i.cost || 0), 0);

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link to={createPageUrl("Vehicles")}>
                            <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
                        </Link>
                        <div className="flex items-center gap-4">
                            <div className="p-4 bg-slate-900 rounded-2xl">
                                <Car className="w-8 h-8 text-white" />
                            </div>
                            <div>
                                <div className="flex items-center gap-3">
                                    <h1 className="text-3xl font-bold text-slate-900 tracking-wide">{vehicle.registration_number}</h1>
                                    <Badge className={cn("font-medium", statusColors[vehicle.status || "active"])}>
                                        {vehicle.status || "Active"}
                                    </Badge>
                                </div>
                                <div className="space-y-1 mt-1">
                                    <p className="text-slate-500">
                                        {vehicle.make} {vehicle.model} {vehicle.year && `(${vehicle.year})`}
                                        {vehicle.color && ` • ${vehicle.color}`}
                                    </p>
                                    {(vehicle.council_plate_number || vehicle.council_area || vehicle.base) && (
                                        <div className="flex items-center gap-4 text-sm">
                                            {vehicle.council_plate_number && (
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="font-mono">#{vehicle.council_plate_number}</Badge>
                                                    {vehicle.council_area && (
                                                        <span className="flex items-center gap-1 text-slate-600">
                                                            <MapPin className="w-3 h-3" />{vehicle.council_area}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                            {vehicle.base && (
                                                <span className="flex items-center gap-1 text-slate-600">
                                                    <Home className="w-3 h-3" />{vehicle.base}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setAssignModalOpen(true)}>
                            <UserPlus className="w-4 h-4 mr-2" />Assign Driver
                        </Button>
                        <Link to={createPageUrl(`Vehicles?edit=${vehicle.id}`)}>
                            <Button className="bg-slate-900 hover:bg-slate-800">
                                <Pencil className="w-4 h-4 mr-2" />Edit
                            </Button>
                        </Link>
                    </div>
                </div>

                {/* Tabs */}
                <Tabs defaultValue="overview">
                    <TabsList className="mb-6">
                        <TabsTrigger value="overview">Overview</TabsTrigger>
                        <TabsTrigger value="history" className="flex items-center gap-1.5">
                            <History className="w-4 h-4" />
                            Service History
                            {historyTimeline.length > 0 && (
                                <Badge className="ml-1 bg-emerald-100 text-emerald-700 border-0 text-xs">{historyTimeline.length}</Badge>
                            )}
                        </TabsTrigger>
                        <TabsTrigger value="documents">Documents</TabsTrigger>
                    </TabsList>

                    {/* ── OVERVIEW TAB ── */}
                    <TabsContent value="overview">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <div className="lg:col-span-2 space-y-6">
                                {/* Important Dates */}
                                <Card className="border-0 shadow-sm">
                                    <CardHeader>
                                        <CardTitle className="flex items-center justify-between">
                                            <span className="flex items-center gap-2">
                                                <Calendar className="w-5 h-5 text-slate-600" />Important Dates
                                            </span>
                                            {dvlaData && Object.keys(getDvlaSyncFields()).length > 0 && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={syncDvlaToVehicle}
                                                    disabled={dvlaSyncing}
                                                    className="h-7 text-xs gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                                                >
                                                    {dvlaSyncing
                                                        ? <Loader2 className="w-3 h-3 animate-spin" />
                                                        : <RefreshCw className="w-3 h-3" />
                                                    }
                                                    Sync from DVLA
                                                </Button>
                                            )}
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                        {getExpiryBadge("Insurance Expiry", vehicle.insurance_expiry_date, Shield)}
                                        {getExpiryBadge("Road Tax Expiry", vehicle.road_tax_expiry_date, FileCheck)}
                                        {/* MOT — show DVLA value hint if it differs */}
                                        {getExpiryBadge("MOT Due", vehicle.mot_due_date, FileCheck)}
                                        {dvlaData?.mot_due_date && dvlaData.mot_due_date !== vehicle.mot_due_date && (
                                            <div className="flex items-center gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                                                <Info className="w-3.5 h-3.5 shrink-0" />
                                                DVLA shows MOT expiry: <strong>{format(new Date(dvlaData.mot_due_date), "dd MMM yyyy")}</strong>
                                                — click "Sync from DVLA" to update
                                            </div>
                                        )}
                                        {getExpiryBadge("Council Test", vehicle.council_test_date, Building2)}
                                        {getExpiryBadge("Plate Expiry", vehicle.plate_expiry_date, CreditCard)}
                                        {!dvlaData && (
                                            <p className="text-xs text-slate-400 text-center pt-1">
                                                Fetch DVLA data (sidebar) to auto-sync MOT date
                                            </p>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Maintenance Schedule */}
                                <Card className="border-0 shadow-sm">
                                    <CardHeader>
                                        <CardTitle className="flex items-center justify-between">
                                            <span className="flex items-center gap-2">
                                                <Wrench className="w-5 h-5 text-blue-600" />Maintenance Schedule
                                            </span>
                                            <Button size="sm" onClick={() => { setEditingMaintenance(null); setMaintenanceModalOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
                                                <Plus className="w-4 h-4 mr-1" />Schedule
                                            </Button>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        {maintenance.filter(m => m.status !== "completed").length === 0 ? (
                                            <p className="text-slate-500 text-center py-4">No maintenance scheduled</p>
                                        ) : (
                                            <div className="space-y-3">
                                                {maintenance
                                                    .filter(m => m.status !== "completed")
                                                    .sort((a, b) => new Date(a.scheduled_date) - new Date(b.scheduled_date))
                                                    .map(item => (
                                                        <MaintenanceCard
                                                            key={item.id}
                                                            maintenance={item}
                                                            onEdit={(m) => { setEditingMaintenance(m); setMaintenanceModalOpen(true); }}
                                                            onComplete={completeMaintenance}
                                                        />
                                                    ))}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Damage Reports (open/in-progress only) */}
                                <Card className="border-0 shadow-sm">
                                    <CardHeader>
                                        <CardTitle className="flex items-center justify-between">
                                            <span className="flex items-center gap-2">
                                                <AlertTriangle className="w-5 h-5 text-amber-500" />Damage Reports
                                            </span>
                                            <Link to={createPageUrl("DamageReports")}>
                                                <Button size="sm" variant="outline">View All</Button>
                                            </Link>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        {damageReports.filter(r => r.repair_status !== "repaired").length === 0 ? (
                                            <p className="text-slate-500 text-center py-4">No open damage reports</p>
                                        ) : (
                                            <div className="space-y-3">
                                                {damageReports.filter(r => r.repair_status !== "repaired").slice(0, 5).map(report => (
                                                    <div key={report.id} className="p-3 bg-slate-50 rounded-lg">
                                                        <div className="flex items-center justify-between mb-1">
                                                            <Badge className={cn("text-xs",
                                                                report.repair_status === "in_progress" ? "bg-blue-100 text-blue-700" : "bg-amber-100 text-amber-700"
                                                            )}>
                                                                {report.repair_status?.replace('_', ' ')}
                                                            </Badge>
                                                            <span className="text-xs text-slate-500">{format(new Date(report.incident_date), "dd MMM yyyy")}</span>
                                                        </div>
                                                        <p className="text-sm text-slate-700 line-clamp-2">{report.description}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Sidebar */}
                            <div className="space-y-6">
                                <Card className="border-0 shadow-sm">
                                    <CardHeader>
                                        <CardTitle className="flex items-center gap-2">
                                            <UserCircle className="w-5 h-5 text-blue-600" />Current Driver
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        {currentAssignment ? (
                                            <div className="space-y-4">
                                                <div className="p-4 bg-blue-50 rounded-xl">
                                                    <p className="font-bold text-lg text-slate-900">{getDriver(currentAssignment.driver_id)?.full_name || "Unknown"}</p>
                                                    <p className="text-sm text-slate-500 mt-1">Since {format(new Date(currentAssignment.start_date), "dd MMM yyyy")}</p>
                                                </div>
                                                <Button variant="outline" className="w-full" onClick={() => endAssignmentMutation.mutate(currentAssignment.id)}>
                                                    End Assignment
                                                </Button>
                                            </div>
                                        ) : (
                                            <div className="text-center py-4">
                                                <p className="text-slate-500 mb-4">No driver assigned</p>
                                                <Button onClick={() => setAssignModalOpen(true)}>
                                                    <UserPlus className="w-4 h-4 mr-2" />Assign Driver
                                                </Button>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {pastAssignments.length > 0 && (
                                    <Card className="border-0 shadow-sm">
                                        <CardHeader>
                                            <CardTitle className="flex items-center gap-2">
                                                <Clock className="w-5 h-5 text-slate-600" />Driver History
                                            </CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-3">
                                                {pastAssignments.map(assignment => (
                                                    <div key={assignment.id} className="p-3 bg-slate-50 rounded-lg">
                                                        <p className="font-medium text-slate-900">{getDriver(assignment.driver_id)?.full_name || "Unknown"}</p>
                                                        <p className="text-xs text-slate-500 mt-1">
                                                            {format(new Date(assignment.start_date), "dd MMM yyyy")} —
                                                            {assignment.end_date ? format(new Date(assignment.end_date), " dd MMM yyyy") : " Present"}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}

                                {/* DVLA Live Info */}
                                <Card className="border-0 shadow-sm">
                                    <CardHeader className="pb-3">
                                        <CardTitle className="flex items-center justify-between text-base">
                                            <span className="flex items-center gap-2">
                                                <Info className="w-4 h-4 text-blue-600" />DVLA Information
                                            </span>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={fetchDvlaData}
                                                disabled={dvlaLoading}
                                                className="h-7 text-xs gap-1"
                                            >
                                                {dvlaLoading
                                                    ? <Loader2 className="w-3 h-3 animate-spin" />
                                                    : <RefreshCw className="w-3 h-3" />
                                                }
                                                {dvlaData ? "Refresh" : "Fetch"}
                                            </Button>
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent>
                                        {!dvlaData && !dvlaLoading && !dvlaError && (
                                            <div className="text-center py-4">
                                                <Search className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                                                <p className="text-xs text-slate-400">Click Fetch to load live DVLA data for this vehicle</p>
                                            </div>
                                        )}
                                        {dvlaLoading && (
                                            <div className="flex items-center justify-center py-6 gap-2 text-slate-500 text-sm">
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                Querying DVLA...
                                            </div>
                                        )}
                                        {dvlaError && (
                                            <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-lg p-3">
                                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                                {dvlaError}
                                            </div>
                                        )}
                                        {dvlaData && !dvlaLoading && (
                                            <div className="space-y-2">
                                                {[
                                                    { label: "Make", value: dvlaData.make },
                                                    { label: "Model", value: dvlaData.model },
                                                    { label: "Year", value: dvlaData.year },
                                                    { label: "Colour", value: dvlaData.color },
                                                    { label: "Fuel Type", value: dvlaData.fuel_type },
                                                    { label: "Engine (cc)", value: dvlaData.engine_capacity ? `${dvlaData.engine_capacity} cc` : null },
                                                    { label: "CO₂ (g/km)", value: dvlaData.co2_emissions ? `${dvlaData.co2_emissions} g/km` : null },
                                                    { label: "Tax Status", value: dvlaData.tax_status, badge: true },
                                                    { label: "MOT Status", value: dvlaData.mot_status, badge: true },
                                                    { label: "MOT Expiry", value: dvlaData.mot_due_date ? format(new Date(dvlaData.mot_due_date), "dd MMM yyyy") : null },
                                                ].filter(r => r.value).map(row => (
                                                    <div key={row.label} className="flex items-center justify-between py-1.5 border-b border-slate-50 last:border-0">
                                                        <span className="text-xs text-slate-500">{row.label}</span>
                                                        {row.badge ? (
                                                            <Badge className={cn("text-xs",
                                                                row.value?.toLowerCase().includes("taxed") || row.value?.toLowerCase() === "valid"
                                                                    ? "bg-green-100 text-green-700"
                                                                    : row.value?.toLowerCase().includes("not") || row.value?.toLowerCase().includes("sorn")
                                                                        ? "bg-red-100 text-red-700"
                                                                        : "bg-slate-100 text-slate-600"
                                                            )}>
                                                                {row.value}
                                                            </Badge>
                                                        ) : (
                                                            <span className="text-xs font-semibold text-slate-800">{row.value}</span>
                                                        )}
                                                    </div>
                                                ))}
                                                <p className="text-xs text-slate-400 pt-1 text-center">Source: DVLA</p>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {vehicle.notes && (
                                    <Card className="border-0 shadow-sm">
                                        <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
                                        <CardContent><p className="text-slate-600">{vehicle.notes}</p></CardContent>
                                    </Card>
                                )}
                            </div>
                        </div>
                    </TabsContent>

                    {/* ── HISTORY TAB ── */}
                    <TabsContent value="history">
                        {/* Summary stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                            <Card className="border-0 shadow-sm p-4 text-center">
                                <p className="text-2xl font-bold text-slate-900">{completedServices.length}</p>
                                <p className="text-xs text-slate-500 mt-1">Services Done</p>
                            </Card>
                            <Card className="border-0 shadow-sm p-4 text-center">
                                <p className="text-2xl font-bold text-slate-900">{repairedDamage.length}</p>
                                <p className="text-xs text-slate-500 mt-1">Repairs Done</p>
                            </Card>
                            <Card className="border-0 shadow-sm p-4 text-center">
                                <p className="text-2xl font-bold text-emerald-600">£{totalServiceCost.toFixed(0)}</p>
                                <p className="text-xs text-slate-500 mt-1">Service Costs</p>
                            </Card>
                            <Card className="border-0 shadow-sm p-4 text-center">
                                <p className="text-2xl font-bold text-amber-600">£{totalRepairCost.toFixed(0)}</p>
                                <p className="text-xs text-slate-500 mt-1">Repair Costs</p>
                            </Card>
                        </div>

                        {historyTimeline.length === 0 ? (
                            <Card className="border-0 shadow-sm p-12 text-center">
                                <History className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                                <h3 className="text-lg font-semibold text-slate-900 mb-2">No History Yet</h3>
                                <p className="text-slate-500">Completed services and repaired damage will appear here.</p>
                            </Card>
                        ) : (
                            <Card className="border-0 shadow-sm overflow-hidden">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <History className="w-5 h-5 text-emerald-600" />
                                        Full Service & Repair History
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="divide-y divide-slate-100">
                                        {historyTimeline.map(item => (
                                            <div key={`${item.type}-${item.id}`} className="px-6 py-4 hover:bg-slate-50 transition-colors">
                                                <div className="flex items-start justify-between gap-4">
                                                    <div className="flex items-start gap-3">
                                                        <div className={cn("p-2 rounded-lg mt-0.5 flex-shrink-0",
                                                            item.type === "service" ? "bg-emerald-100" : "bg-amber-100"
                                                        )}>
                                                            {item.type === "service"
                                                                ? <Wrench className="w-4 h-4 text-emerald-600" />
                                                                : <AlertTriangle className="w-4 h-4 text-amber-600" />
                                                            }
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2 mb-0.5">
                                                                <p className="font-semibold text-slate-900">{item.title}</p>
                                                                <Badge className={cn("text-xs border-0",
                                                                    item.type === "service" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                                                                )}>
                                                                    {item.type === "service" ? "Service" : "Repair"}
                                                                </Badge>
                                                            </div>
                                                            <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-slate-500">
                                                                <span className="flex items-center gap-1">
                                                                    <Calendar className="w-3 h-3" />
                                                                    {format(new Date(item.date), "dd MMM yyyy")}
                                                                </span>
                                                                {item.detail && (
                                                                    <span className="flex items-center gap-1">
                                                                        <MapPin className="w-3 h-3" />{item.detail}
                                                                    </span>
                                                                )}
                                                                {item.mileage && (
                                                                    <span>{item.mileage.toLocaleString()} mi</span>
                                                                )}
                                                            </div>
                                                            {item.notes && (
                                                                <p className="text-xs text-slate-400 mt-1 line-clamp-2">{item.notes}</p>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3 flex-shrink-0">
                                                        {item.cost > 0 && (
                                                            <span className="flex items-center gap-1 font-semibold text-slate-900 text-sm">
                                                                <DollarSign className="w-3 h-3" />£{item.cost.toFixed(2)}
                                                            </span>
                                                        )}
                                                        {item.type === "service" && (
                                                            <button
                                                                onClick={() => {
                                                                    if (confirm("Delete this service record? This cannot be undone.")) {
                                                                        deleteMaintenanceMutation.mutate(item.id);
                                                                    }
                                                                }}
                                                                className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                                                                title="Delete record"
                                                            >
                                                                <Trash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </TabsContent>

                    {/* ── DOCUMENTS TAB ── */}
                    <TabsContent value="documents">
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                        <FileCheck className="w-5 h-5 text-slate-600" />Documents
                                    </span>
                                    <Button size="sm" onClick={() => setDocumentUploadOpen(true)} className="bg-slate-900 hover:bg-slate-800">
                                        <Upload className="w-4 h-4 mr-1" />Upload
                                    </Button>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {documents.length === 0 ? (
                                    <p className="text-slate-500 text-center py-8">No documents uploaded</p>
                                ) : (
                                    <div className="space-y-3">
                                        {documents
                                            .sort((a, b) => new Date(b.upload_date) - new Date(a.upload_date))
                                            .map(doc => (
                                                <DocumentCard
                                                    key={doc.id}
                                                    document={doc}
                                                    onDelete={(d) => {
                                                        if (confirm("Delete this document?")) deleteDocumentMutation.mutate(d.id);
                                                    }}
                                                />
                                            ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            <AssignDriverModal
                open={assignModalOpen}
                onOpenChange={setAssignModalOpen}
                vehicle={vehicle}
                drivers={drivers}
                onAssign={(data) => assignMutation.mutate(data)}
                isLoading={assignMutation.isPending}
            />

            <MaintenanceForm
                open={maintenanceModalOpen}
                onOpenChange={setMaintenanceModalOpen}
                maintenance={editingMaintenance}
                vehicle={vehicle}
                onSave={(data) => {
                    if (editingMaintenance) {
                        updateMaintenanceMutation.mutate({ id: editingMaintenance.id, data });
                    } else {
                        createMaintenanceMutation.mutate(data);
                    }
                }}
                isLoading={createMaintenanceMutation.isPending || updateMaintenanceMutation.isPending}
            />

            <DocumentUploadForm
                open={documentUploadOpen}
                onOpenChange={setDocumentUploadOpen}
                entityType="vehicle"
                entityId={vehicle?.id}
                entityName={vehicle?.registration_number}
                onUploadComplete={(data) => uploadDocumentMutation.mutate(data)}
                documentTypes={[
                    { value: "mot_certificate", label: "MOT Certificate" },
                    { value: "insurance_policy", label: "Insurance Policy" },
                    { value: "v5c_logbook", label: "V5C Logbook" },
                    { value: "service_history", label: "Service History" },
                    { value: "warranty", label: "Warranty" },
                    { value: "purchase_invoice", label: "Purchase Invoice" },
                    { value: "other", label: "Other" }
                ]}
            />
        </div>
    );
}