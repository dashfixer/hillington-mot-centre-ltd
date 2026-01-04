import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
    Users, Plus, ArrowLeft, Phone, Mail, Calendar, Search, Clock
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import WaitingListForm from "@/components/waitinglist/WaitingListForm";
import WaitingListCard from "@/components/waitinglist/WaitingListCard";

const DriverWaitingList = base44.entities.DriverWaitingList;
const Vehicle = base44.entities.Vehicle;

export default function DriverWaitingListPage() {
    const [formOpen, setFormOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const queryClient = useQueryClient();

    const { data: waitingList = [], isLoading } = useQuery({
        queryKey: ['driver-waiting-list'],
        queryFn: () => DriverWaitingList.list('enquiry_date')
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => Vehicle.list()
    });

    const createMutation = useMutation({
        mutationFn: (data) => DriverWaitingList.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-waiting-list'] });
            setFormOpen(false);
            setEditingEntry(null);
            toast.success("Added to waiting list");
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => DriverWaitingList.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-waiting-list'] });
            setFormOpen(false);
            setEditingEntry(null);
            toast.success("Updated successfully");
        }
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => DriverWaitingList.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-waiting-list'] });
            toast.success("Removed from waiting list");
        }
    });

    const handleSave = (data) => {
        if (editingEntry) {
            updateMutation.mutate({ id: editingEntry.id, data });
        } else {
            createMutation.mutate(data);
        }
    };

    const handleStatusChange = (entry, newStatus) => {
        updateMutation.mutate({
            id: entry.id,
            data: { ...entry, status: newStatus }
        });
    };

    const handleAssignVehicle = (entry, vehicleId) => {
        updateMutation.mutate({
            id: entry.id,
            data: {
                ...entry,
                status: 'assigned',
                assigned_vehicle_id: vehicleId,
                assigned_date: new Date().toISOString().split('T')[0]
            }
        });
    };

    const filteredList = waitingList.filter(entry => {
        const matchesSearch = 
            entry.driver_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            entry.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            entry.email?.toLowerCase().includes(searchTerm.toLowerCase());
        return matchesSearch;
    });

    const waitingCount = waitingList.filter(e => e.status === 'waiting').length;
    const contactedCount = waitingList.filter(e => e.status === 'contacted').length;
    const assignedCount = waitingList.filter(e => e.status === 'assigned').length;

    const availableVehicles = vehicles.filter(v => v.status === 'active');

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
                                Driver Waiting List
                            </h1>
                            <p className="text-slate-500 mt-1">
                                {waitingList.length} total enquiries
                            </p>
                        </div>
                    </div>
                    <Button 
                        className="bg-blue-600 hover:bg-blue-700"
                        onClick={() => {
                            setEditingEntry(null);
                            setFormOpen(true);
                        }}
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        Add to Waiting List
                    </Button>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
                    <Card className="border-0 shadow-sm">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Waiting</p>
                                    <p className="text-2xl font-bold">{waitingCount}</p>
                                </div>
                                <Clock className="w-8 h-8 text-amber-500" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Contacted</p>
                                    <p className="text-2xl font-bold">{contactedCount}</p>
                                </div>
                                <Phone className="w-8 h-8 text-blue-500" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Assigned</p>
                                    <p className="text-2xl font-bold">{assignedCount}</p>
                                </div>
                                <Users className="w-8 h-8 text-green-500" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Available Vehicles</p>
                                    <p className="text-2xl font-bold">{availableVehicles.length}</p>
                                </div>
                                <Users className="w-8 h-8 text-slate-500" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Search */}
                <Card className="p-4 mb-6 bg-white border-0 shadow-sm">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder="Search by name, phone, or email..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10"
                        />
                    </div>
                </Card>

                {/* Waiting List */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : filteredList.length === 0 ? (
                    <Card className="p-12 text-center bg-white border-0 shadow-sm">
                        <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No entries found</h3>
                        <p className="text-slate-500 mb-4">
                            {searchTerm ? "Try adjusting your search" : "Add drivers to the waiting list"}
                        </p>
                        {!searchTerm && (
                            <Button onClick={() => setFormOpen(true)}>
                                <Plus className="w-4 h-4 mr-2" />
                                Add to Waiting List
                            </Button>
                        )}
                    </Card>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filteredList.map(entry => (
                            <WaitingListCard
                                key={entry.id}
                                entry={entry}
                                vehicles={vehicles}
                                onEdit={(e) => {
                                    setEditingEntry(e);
                                    setFormOpen(true);
                                }}
                                onDelete={(e) => {
                                    if (confirm(`Remove ${e.driver_name} from waiting list?`)) {
                                        deleteMutation.mutate(e.id);
                                    }
                                }}
                                onStatusChange={handleStatusChange}
                                onAssignVehicle={handleAssignVehicle}
                            />
                        ))}
                    </div>
                )}
            </div>

            <WaitingListForm
                open={formOpen}
                onOpenChange={setFormOpen}
                entry={editingEntry}
                onSave={handleSave}
                isLoading={createMutation.isPending || updateMutation.isPending}
            />
        </div>
    );
}