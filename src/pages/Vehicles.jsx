import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { 
    Car, Plus, Search, Filter, ArrowLeft, UserPlus 
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

import VehicleCard from "@/components/vehicles/VehicleCard";
import VehicleForm from "@/components/vehicles/VehicleForm";
import AssignDriverModal from "@/components/assignments/AssignDriverModal";
import BulkActionsBar from "@/components/vehicles/BulkActionsBar";
import BulkStatusUpdateModal from "@/components/vehicles/BulkStatusUpdateModal";
import BulkDocumentUploadModal from "@/components/vehicles/BulkDocumentUploadModal";
import { Checkbox } from "@/components/ui/checkbox";

const Vehicle = base44.entities.Vehicle;
const Driver = base44.entities.Driver;
const DriverAssignment = base44.entities.DriverAssignment;
const VehicleDocument = base44.entities.VehicleDocument;

export default function VehiclesPage() {
    const [showForm, setShowForm] = useState(false);
    const [editingVehicle, setEditingVehicle] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [assignModalOpen, setAssignModalOpen] = useState(false);
    const [selectedVehicle, setSelectedVehicle] = useState(null);
    const [selectedVehicleIds, setSelectedVehicleIds] = useState([]);
    const [bulkStatusModalOpen, setBulkStatusModalOpen] = useState(false);
    const [bulkDocumentModalOpen, setBulkDocumentModalOpen] = useState(false);
    const [bulkAssignModalOpen, setBulkAssignModalOpen] = useState(false);
    
    const queryClient = useQueryClient();
    const urlParams = new URLSearchParams(window.location.search);
    const editId = urlParams.get('edit');

    const { data: vehicles = [], isLoading } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => Vehicle.list('-created_date')
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => Driver.list()
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ['assignments'],
        queryFn: () => DriverAssignment.filter({ is_current: true })
    });

    useEffect(() => {
        if (editId && vehicles.length > 0) {
            const vehicle = vehicles.find(v => v.id === editId);
            if (vehicle) {
                setEditingVehicle(vehicle);
                setShowForm(true);
            }
        }
    }, [editId, vehicles]);

    const createMutation = useMutation({
        mutationFn: (data) => Vehicle.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicles'] });
            setShowForm(false);
            setEditingVehicle(null);
            toast.success("Vehicle added successfully");
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => Vehicle.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicles'] });
            setShowForm(false);
            setEditingVehicle(null);
            toast.success("Vehicle updated successfully");
        }
    });

    const assignMutation = useMutation({
        mutationFn: async (data) => {
            // Check if driver is already assigned to another vehicle
            const driverCurrentAssignment = assignments.find(a => 
                a.driver_id === data.driver_id && 
                a.is_current &&
                a.vehicle_id !== data.vehicle_id
            );
            if (driverCurrentAssignment) {
                const otherVehicle = vehicles.find(v => v.id === driverCurrentAssignment.vehicle_id);
                throw new Error(`Driver is already assigned to ${otherVehicle?.registration_number || 'another vehicle'}`);
            }

            // End current assignment for this vehicle
            const currentAssignment = assignments.find(a => a.vehicle_id === data.vehicle_id);
            if (currentAssignment) {
                await DriverAssignment.update(currentAssignment.id, { 
                    is_current: false, 
                    end_date: data.start_date 
                });
            }
            // Create new assignment
            return DriverAssignment.create(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['assignments'] });
            setAssignModalOpen(false);
            setSelectedVehicle(null);
            toast.success("Driver assigned successfully");
        },
        onError: (error) => {
            toast.error(error.message || "Failed to assign driver");
        }
    });

    const bulkStatusMutation = useMutation({
        mutationFn: async (status) => {
            const promises = selectedVehicleIds.map(id => 
                Vehicle.update(id, { status })
            );
            return Promise.all(promises);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicles'] });
            setBulkStatusModalOpen(false);
            setSelectedVehicleIds([]);
            toast.success("Vehicles updated successfully");
        }
    });

    const bulkDocumentMutation = useMutation({
        mutationFn: async (documents) => {
            const promises = documents.map(doc => VehicleDocument.create(doc));
            return Promise.all(promises);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['vehicle-documents'] });
            setBulkDocumentModalOpen(false);
            setSelectedVehicleIds([]);
            toast.success("Documents uploaded successfully");
        }
    });

    const bulkAssignMutation = useMutation({
        mutationFn: async (data) => {
            const promises = selectedVehicleIds.map(async (vehicleId) => {
                // End current assignment
                const currentAssignment = assignments.find(a => a.vehicle_id === vehicleId);
                if (currentAssignment) {
                    await DriverAssignment.update(currentAssignment.id, { 
                        is_current: false, 
                        end_date: data.start_date 
                    });
                }
                // Create new assignment
                return DriverAssignment.create({
                    ...data,
                    vehicle_id: vehicleId
                });
            });
            return Promise.all(promises);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['assignments'] });
            setBulkAssignModalOpen(false);
            setSelectedVehicleIds([]);
            toast.success("Driver assigned to vehicles successfully");
        }
    });

    const handleSave = (data) => {
        // Check for duplicate registration number
        const duplicateReg = vehicles.find(v => 
            v.registration_number?.toLowerCase() === data.registration_number?.toLowerCase() && 
            v.id !== editingVehicle?.id
        );
        if (duplicateReg) {
            toast.error(`Registration number ${data.registration_number} already exists`);
            return;
        }

        // Check for duplicate council plate number
        if (data.council_plate_number) {
            const duplicatePlate = vehicles.find(v => 
                v.council_plate_number === data.council_plate_number && 
                v.id !== editingVehicle?.id
            );
            if (duplicatePlate) {
                toast.error(`Council plate number ${data.council_plate_number} already exists for ${duplicatePlate.registration_number}`);
                return;
            }
        }

        if (editingVehicle) {
            updateMutation.mutate({ id: editingVehicle.id, data });
        } else {
            createMutation.mutate(data);
        }
    };

    const handleEdit = (vehicle) => {
        setEditingVehicle(vehicle);
        setShowForm(true);
    };

    const handleAssignDriver = (vehicle) => {
        setSelectedVehicle(vehicle);
        setAssignModalOpen(true);
    };

    const getVehicleDriver = (vehicleId) => {
        const assignment = assignments.find(a => a.vehicle_id === vehicleId && a.is_current);
        if (!assignment) return null;
        const driver = drivers.find(d => d.id === assignment.driver_id);
        return driver?.full_name || null;
    };

    const filteredVehicles = vehicles.filter(v => {
        const driverName = getVehicleDriver(v.id);
        const matchesSearch = v.registration_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            v.make?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            v.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            driverName?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === "all" || v.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const toggleVehicleSelection = (vehicleId) => {
        setSelectedVehicleIds(prev => 
            prev.includes(vehicleId) 
                ? prev.filter(id => id !== vehicleId)
                : [...prev, vehicleId]
        );
    };

    const toggleSelectAll = () => {
        if (selectedVehicleIds.length === filteredVehicles.length) {
            setSelectedVehicleIds([]);
        } else {
            setSelectedVehicleIds(filteredVehicles.map(v => v.id));
        }
    };

    const selectedVehicles = vehicles.filter(v => selectedVehicleIds.includes(v.id));

    if (showForm) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6 lg:p-8">
                <div className="max-w-4xl mx-auto">
                    <Button 
                        variant="ghost" 
                        onClick={() => { setShowForm(false); setEditingVehicle(null); }}
                        className="mb-4"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Vehicles
                    </Button>
                    <VehicleForm
                        vehicle={editingVehicle}
                        onSave={handleSave}
                        onCancel={() => { setShowForm(false); setEditingVehicle(null); }}
                        isLoading={createMutation.isPending || updateMutation.isPending}
                    />
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link to={createPageUrl("AdminDashboard")}>
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                                Vehicles
                            </h1>
                            <p className="text-slate-500 mt-1">
                                {vehicles.length} vehicles in your fleet
                            </p>
                        </div>
                    </div>
                    <Button 
                        className="bg-slate-900 hover:bg-slate-800"
                        onClick={() => setShowForm(true)}
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Add Vehicle
                    </Button>
                </div>

                {/* Filters */}
                <Card className="p-4 mb-6 bg-white border-0 shadow-sm">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="flex items-center gap-3">
                            <Checkbox
                                checked={filteredVehicles.length > 0 && selectedVehicleIds.length === filteredVehicles.length}
                                onCheckedChange={toggleSelectAll}
                            />
                            <span className="text-sm text-slate-600">Select All</span>
                        </div>
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Search by registration, make, model, or driver..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10"
                            />
                        </div>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-40">
                                <Filter className="w-4 h-4 mr-2" />
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                                <SelectItem value="maintenance">Maintenance</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </Card>

                {/* Vehicle Grid */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
                    </div>
                ) : filteredVehicles.length === 0 ? (
                    <Card className="p-12 text-center bg-white border-0 shadow-sm">
                        <Car className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No vehicles found</h3>
                        <p className="text-slate-500 mb-4">
                            {searchTerm || statusFilter !== "all" 
                                ? "Try adjusting your filters"
                                : "Add your first vehicle to get started"
                            }
                        </p>
                        {!searchTerm && statusFilter === "all" && (
                            <Button onClick={() => setShowForm(true)}>
                                <Plus className="w-4 h-4 mr-2" />
                                Add Vehicle
                            </Button>
                        )}
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredVehicles.map(vehicle => (
                            <div key={vehicle.id} className="relative group">
                                <div className="absolute top-2 left-2 z-10">
                                    <Checkbox
                                        checked={selectedVehicleIds.includes(vehicle.id)}
                                        onCheckedChange={() => toggleVehicleSelection(vehicle.id)}
                                        className="bg-white border-2"
                                    />
                                </div>
                                <VehicleCard
                                    vehicle={vehicle}
                                    currentDriver={getVehicleDriver(vehicle.id)}
                                    onView={() => window.location.href = createPageUrl(`VehicleDetails?id=${vehicle.id}`)}
                                    onEdit={() => handleEdit(vehicle)}
                                />
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity bg-white"
                                    onClick={() => handleAssignDriver(vehicle)}
                                >
                                    <UserPlus className="w-4 h-4" />
                                </Button>
                            </div>
                        ))}
                    </div>
                )}

                {selectedVehicleIds.length > 0 && (
                    <BulkActionsBar
                        selectedCount={selectedVehicleIds.length}
                        onClearSelection={() => setSelectedVehicleIds([])}
                        onBulkStatusUpdate={() => setBulkStatusModalOpen(true)}
                        onBulkDocumentUpload={() => setBulkDocumentModalOpen(true)}
                        onBulkDriverAssign={() => setBulkAssignModalOpen(true)}
                    />
                )}
            </div>

            <AssignDriverModal
                open={assignModalOpen}
                onOpenChange={setAssignModalOpen}
                vehicle={selectedVehicle}
                drivers={drivers}
                onAssign={(data) => assignMutation.mutate(data)}
                isLoading={assignMutation.isPending}
            />

            <BulkStatusUpdateModal
                open={bulkStatusModalOpen}
                onOpenChange={setBulkStatusModalOpen}
                selectedCount={selectedVehicleIds.length}
                onConfirm={(status) => bulkStatusMutation.mutate(status)}
                isLoading={bulkStatusMutation.isPending}
            />

            <BulkDocumentUploadModal
                open={bulkDocumentModalOpen}
                onOpenChange={setBulkDocumentModalOpen}
                selectedVehicles={selectedVehicles}
                onComplete={(docs) => bulkDocumentMutation.mutate(docs)}
            />

            <AssignDriverModal
                open={bulkAssignModalOpen}
                onOpenChange={setBulkAssignModalOpen}
                vehicle={{ registration_number: `${selectedVehicleIds.length} vehicles` }}
                drivers={drivers}
                onAssign={(data) => bulkAssignMutation.mutate(data)}
                isLoading={bulkAssignMutation.isPending}
            />
        </div>
    );
}