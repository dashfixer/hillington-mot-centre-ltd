import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    Car, ArrowLeft, Calendar, Shield, FileCheck, Building2,
    UserCircle, Clock, Pencil, UserPlus, AlertTriangle, Wrench, Plus, Upload, CreditCard, MapPin, Home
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
import ServiceHistorySection from "@/components/vehicles/ServiceHistorySection";

const Vehicle = base44.entities.Vehicle;
const Driver = base44.entities.Driver;
const DriverAssignment = base44.entities.DriverAssignment;
const DamageReport = base44.entities.DamageReport;
const MaintenanceSchedule = base44.entities.MaintenanceSchedule;
const VehicleDocument = base44.entities.VehicleDocument;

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
            // Check if driver is already assigned to another vehicle
            const allAssignments = await DriverAssignment.filter({ is_current: true });
            const driverCurrentAssignment = allAssignments.find(a => 
                a.driver_id === data.driver_id && 
                a.vehicle_id !== data.vehicle_id
            );
            if (driverCurrentAssignment) {
                const allVehicles = await base44.entities.Vehicle.list();
                const otherVehicle = allVehicles.find(v => v.id === driverCurrentAssignment.vehicle_id);
                throw new Error(`Driver is already assigned to ${otherVehicle?.registration_number || 'another vehicle'}`);
            }

            const currentAssignment = assignments.find(a => a.is_current);
            if (currentAssignment) {
                await DriverAssignment.update(currentAssignment.id, { 
                    is_current: false, 
                    end_date: data.start_date 
                });
            }
            return DriverAssignment.create(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-assignments'] });
            setAssignModalOpen(false);
            toast.success("Driver assigned successfully");
        },
        onError: (error) => {
            toast.error(error.message || "Failed to assign driver");
        }
    });

    const endAssignmentMutation = useMutation({
        mutationFn: (assignmentId) => DriverAssignment.update(assignmentId, { 
            is_current: false, 
            end_date: new Date().toISOString().split('T')[0]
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
            data: {
                ...item,
                status: "completed",
                completed_date: new Date().toISOString().split('T')[0]
            }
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
                    <Link to={createPageUrl("Vehicles")}>
                        <Button>Back to Vehicles</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    const getExpiryBadge = (label, date, Icon) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        const expired = isPast(new Date(date));
        
        return (
            <div className={cn(
                "flex items-center justify-between p-4 rounded-xl",
                expired ? "bg-red-50" : days <= 14 ? "bg-amber-50" : "bg-slate-50"
            )}>
                <div className="flex items-center gap-3">
                    <div className={cn(
                        "p-2 rounded-lg",
                        expired ? "bg-red-100" : days <= 14 ? "bg-amber-100" : "bg-slate-100"
                    )}>
                        <Icon className={cn(
                            "w-4 h-4",
                            expired ? "text-red-600" : days <= 14 ? "text-amber-600" : "text-slate-600"
                        )} />
                    </div>
                    <span className="font-medium text-slate-900">{label}</span>
                </div>
                <div className="text-right">
                    <p className={cn(
                        "font-semibold",
                        expired ? "text-red-600" : days <= 14 ? "text-amber-600" : "text-slate-900"
                    )}>
                        {expired ? "Expired" : `${days} days`}
                    </p>
                    <p className="text-sm text-slate-500">{format(new Date(date), "dd MMM yyyy")}</p>
                </div>
            </div>
        );
    };

    const getDriver = (driverId) => drivers.find(d => d.id === driverId);
    const currentAssignment = assignments.find(a => a.is_current);
    const pastAssignments = assignments.filter(a => !a.is_current).sort((a, b) => 
        new Date(b.end_date) - new Date(a.end_date)
    );

    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600",
        maintenance: "bg-amber-100 text-amber-700"
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link to={createPageUrl("Vehicles")}>
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                        </Link>
                        <div className="flex items-center gap-4">
                            <div className="p-4 bg-slate-900 rounded-2xl">
                                <Car className="w-8 h-8 text-white" />
                            </div>
                            <div>
                                <div className="flex items-center gap-3">
                                    <h1 className="text-3xl font-bold text-slate-900 tracking-wide">
                                        {vehicle.registration_number}
                                    </h1>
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
                                                <span className="flex items-center gap-1 text-slate-600">
                                                    <Home className="w-3 h-3" />
                                                    {vehicle.base}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button 
                            variant="outline"
                            onClick={() => setAssignModalOpen(true)}
                        >
                            <UserPlus className="w-4 h-4 mr-2" />
                            Assign Driver
                        </Button>
                        <Link to={createPageUrl(`Vehicles?edit=${vehicle.id}`)}>
                            <Button className="bg-slate-900 hover:bg-slate-800">
                                <Pencil className="w-4 h-4 mr-2" />
                                Edit
                            </Button>
                        </Link>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Key Dates */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-slate-600" />
                                    Important Dates
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {getExpiryBadge("Insurance Expiry", vehicle.insurance_expiry_date, Shield)}
                                {getExpiryBadge("Road Tax Expiry", vehicle.road_tax_expiry_date, FileCheck)}
                                {getExpiryBadge("MOT Due", vehicle.mot_due_date, FileCheck)}
                                {getExpiryBadge("Council Test", vehicle.council_test_date, Building2)}
                                {getExpiryBadge("Plate Expiry", vehicle.plate_expiry_date, CreditCard)}
                            </CardContent>
                        </Card>

                        {/* Maintenance Schedule */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                        <Wrench className="w-5 h-5 text-blue-600" />
                                        Maintenance Schedule
                                    </span>
                                    <Button 
                                        size="sm" 
                                        onClick={() => {
                                            setEditingMaintenance(null);
                                            setMaintenanceModalOpen(true);
                                        }}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        <Plus className="w-4 h-4 mr-1" />
                                        Schedule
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
                                                    onEdit={(m) => {
                                                        setEditingMaintenance(m);
                                                        setMaintenanceModalOpen(true);
                                                    }}
                                                    onComplete={completeMaintenance}
                                                />
                                            ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Service History */}
                        <ServiceHistorySection maintenance={maintenance} />

                        {/* Documents */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                        <FileCheck className="w-5 h-5 text-slate-600" />
                                        Documents
                                    </span>
                                    <Button 
                                        size="sm" 
                                        onClick={() => setDocumentUploadOpen(true)}
                                        className="bg-slate-900 hover:bg-slate-800"
                                    >
                                        <Upload className="w-4 h-4 mr-1" />
                                        Upload
                                    </Button>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {documents.length === 0 ? (
                                    <p className="text-slate-500 text-center py-4">No documents uploaded</p>
                                ) : (
                                    <div className="space-y-3">
                                        {documents
                                            .sort((a, b) => new Date(b.upload_date) - new Date(a.upload_date))
                                            .map(doc => (
                                                <DocumentCard
                                                    key={doc.id}
                                                    document={doc}
                                                    onDelete={(d) => {
                                                        if (confirm("Delete this document?")) {
                                                            deleteDocumentMutation.mutate(d.id);
                                                        }
                                                    }}
                                                />
                                            ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Damage Reports */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                        <AlertTriangle className="w-5 h-5 text-amber-500" />
                                        Damage Reports
                                    </span>
                                    <Link to={createPageUrl("DamageReports")}>
                                        <Button size="sm" variant="outline">View All</Button>
                                    </Link>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {damageReports.length === 0 ? (
                                    <p className="text-slate-500 text-center py-4">No damage reports</p>
                                ) : (
                                    <div className="space-y-3">
                                        {damageReports.slice(0, 5).map(report => (
                                            <div key={report.id} className="p-3 bg-slate-50 rounded-lg">
                                                <div className="flex items-center justify-between mb-1">
                                                    <Badge className={cn(
                                                        "text-xs",
                                                        report.repair_status === "repaired" ? "bg-emerald-100 text-emerald-700" :
                                                        report.repair_status === "in_progress" ? "bg-blue-100 text-blue-700" :
                                                        "bg-amber-100 text-amber-700"
                                                    )}>
                                                        {report.repair_status?.replace('_', ' ')}
                                                    </Badge>
                                                    <span className="text-xs text-slate-500">
                                                        {format(new Date(report.incident_date), "dd MMM yyyy")}
                                                    </span>
                                                </div>
                                                <p className="text-sm text-slate-700 line-clamp-2">{report.description}</p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Driver Assignment */}
                    <div className="space-y-6">
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <UserCircle className="w-5 h-5 text-blue-600" />
                                    Current Driver
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {currentAssignment ? (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-blue-50 rounded-xl">
                                            <p className="font-bold text-lg text-slate-900">
                                                {getDriver(currentAssignment.driver_id)?.full_name || "Unknown"}
                                            </p>
                                            <p className="text-sm text-slate-500 mt-1">
                                                Since {format(new Date(currentAssignment.start_date), "dd MMM yyyy")}
                                            </p>
                                        </div>
                                        <Button 
                                            variant="outline" 
                                            className="w-full"
                                            onClick={() => endAssignmentMutation.mutate(currentAssignment.id)}
                                        >
                                            End Assignment
                                        </Button>
                                    </div>
                                ) : (
                                    <div className="text-center py-4">
                                        <p className="text-slate-500 mb-4">No driver assigned</p>
                                        <Button onClick={() => setAssignModalOpen(true)}>
                                            <UserPlus className="w-4 h-4 mr-2" />
                                            Assign Driver
                                        </Button>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Driver History */}
                        {pastAssignments.length > 0 && (
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle className="flex items-center gap-2">
                                        <Clock className="w-5 h-5 text-slate-600" />
                                        Driver History
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="space-y-3">
                                        {pastAssignments.map(assignment => (
                                            <div key={assignment.id} className="p-3 bg-slate-50 rounded-lg">
                                                <p className="font-medium text-slate-900">
                                                    {getDriver(assignment.driver_id)?.full_name || "Unknown"}
                                                </p>
                                                <p className="text-xs text-slate-500 mt-1">
                                                    {format(new Date(assignment.start_date), "dd MMM yyyy")} - 
                                                    {assignment.end_date ? format(new Date(assignment.end_date), " dd MMM yyyy") : " Present"}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {/* Notes */}
                        {vehicle.notes && (
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle>Notes</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-slate-600">{vehicle.notes}</p>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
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