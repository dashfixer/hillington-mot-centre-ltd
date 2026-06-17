import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { Card } from "@/components/ui/card";
import { 
    Users, Plus, Search, ArrowLeft, MessageSquare, Send, ChevronDown, ChevronUp, Archive, UserPlus, RefreshCw
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

import DriverCard from "@/components/drivers/DriverCard";
import DriverForm from "@/components/drivers/DriverForm";
import MassMessaging from "@/components/communication/MassMessaging";

const Driver = base44.entities.Driver;

export default function DriversPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const editDriverId = urlParams.get('edit');
    
    const [showForm, setShowForm] = useState(!!editDriverId);
    const [editingDriver, setEditingDriver] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [massMessageOpen, setMassMessageOpen] = useState(false);
    const [sendingAppLinks, setSendingAppLinks] = useState(false);
    const [bulkInviting, setBulkInviting] = useState(false);
    const [syncingRoles, setSyncingRoles] = useState(false);
    const [showInactive, setShowInactive] = useState(false);
    
    const queryClient = useQueryClient();

    const { data: drivers = [], isLoading } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => Driver.list('-created_date')
    });

    // Auto-load driver for editing if URL param exists
    useEffect(() => {
        if (editDriverId && drivers.length > 0 && !editingDriver) {
            const driverToEdit = drivers.find(d => d.id === editDriverId);
            if (driverToEdit) {
                setEditingDriver(driverToEdit);
                setShowForm(true);
            }
        }
    }, [editDriverId, drivers, editingDriver]);

    const { data: allFines = [] } = useQuery({
        queryKey: ['driver-fines'],
        queryFn: () => base44.entities.DriverFine.list()
    });

    const { data: allAssignments = [] } = useQuery({
        queryKey: ['driver-assignments'],
        queryFn: () => base44.entities.DriverAssignment.list()
    });

    const { data: allVehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const currentAssignments = allAssignments.filter(a => a.is_current);
    const assignedDriverIds = new Set(currentAssignments.map(a => a.driver_id));

    const getAssignedVehicle = (driverId) => {
        const assignment = currentAssignments.find(a => a.driver_id === driverId);
        if (!assignment) return null;
        return allVehicles.find(v => v.id === assignment.vehicle_id) || null;
    };

    const { data: recentStatusUpdates = [] } = useQuery({
        queryKey: ['driver-online-status'],
        queryFn: () => base44.entities.DriverStatusUpdate.list('-created_date', 200),
        refetchInterval: 15000
    });

    // Build latest operational status per driver (within 24h)
    const latestOpStatusByDriver = (() => {
        const latestByDriver = {};
        recentStatusUpdates.forEach(u => {
            const ts = u.timestamp || u.created_date;
            if (!latestByDriver[u.driver_id] || new Date(ts) > new Date(latestByDriver[u.driver_id].ts)) {
                latestByDriver[u.driver_id] = { ...u, ts };
            }
        });
        const cutoff = Date.now() - 24 * 60 * 60 * 1000;
        const result = {};
        Object.entries(latestByDriver).forEach(([id, u]) => {
            if (u.ts && new Date(u.ts).getTime() > cutoff) {
                result[id] = u.status;
            }
        });
        return result;
    })();
    const onlineDriverIds = new Set(Object.entries(latestOpStatusByDriver).filter(([, s]) => s !== 'offline').map(([id]) => id));

    const createMutation = useMutation({
        mutationFn: async (data) => {
            return await Driver.create(data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
            setShowForm(false);
            setEditingDriver(null);
            toast.success("Driver added successfully");
        },
        onError: (error) => {
            console.error("Create error:", error);
            toast.error(error.message || "Failed to add driver");
        }
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }) => {
            return await Driver.update(id, data);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
            setShowForm(false);
            setEditingDriver(null);
            window.history.pushState({}, '', createPageUrl('Drivers'));
            toast.success("Driver updated successfully");
        },
        onError: (error) => {
            console.error("Update error:", error);
            toast.error(error.message || "Failed to update driver");
        }
    });

    const deleteMutation = useMutation({
        mutationFn: async (id) => {
            return await Driver.delete(id);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
            setShowForm(false);
            setEditingDriver(null);
            window.history.pushState({}, '', createPageUrl('Drivers'));
            toast.success("Driver deleted successfully");
        },
        onError: (error) => {
            console.error("Delete error:", error);
            toast.error(error.message || "Failed to delete driver");
        }
    });

    const handleSave = (data) => {
        // Check for duplicate phone number with trimmed comparison
        if (data.phone && data.phone.trim()) {
            const normalizedPhone = data.phone.trim();
            const duplicate = drivers.find(d => 
                d.phone && 
                d.phone.trim() === normalizedPhone && 
                d.id !== editingDriver?.id
            );
            
            if (duplicate) {
                toast.error(`Phone number already exists for driver: ${duplicate.full_name}`);
                return;
            }
        }

        // Convert empty strings to null for optional fields
        const cleanedData = {
            ...data,
            phone: data.phone?.trim() || null,
            email: data.email?.trim() || null,
            address: data.address?.trim() || null,
            drivers_licence_number: data.drivers_licence_number?.trim() || null,
            drivers_licence_expiry: data.drivers_licence_expiry || null,
            drivers_licence_image: data.drivers_licence_image || null,
            taxi_badge_number: data.taxi_badge_number?.trim() || null,
            taxi_badge_expiry: data.taxi_badge_expiry || null,
            taxi_badge_image: data.taxi_badge_image || null,
            bank_payment_reference: data.bank_payment_reference?.trim() || null,
            notes: data.notes?.trim() || null
        };

        if (editingDriver) {
            updateMutation.mutate({ id: editingDriver.id, data: cleanedData });
        } else {
            createMutation.mutate(cleanedData);
        }
    };

    const handleSendAppLinkToAll = async () => {
        const driversWithEmail = drivers.filter(d => d.email && d.status === "active");
        if (driversWithEmail.length === 0) {
            toast.error("No active drivers with email addresses found");
            return;
        }
        if (!confirm(`Send app link to ${driversWithEmail.length} driver(s) with email addresses?`)) return;

        setSendingAppLinks(true);
        const appUrl = window.location.origin;
        const driverAppLink = `${appUrl}/DriverMobileApp`;
        let successCount = 0;
        let failCount = 0;

        for (const d of driversWithEmail) {
            try {
                await base44.integrations.Core.SendEmail({
                    to: d.email,
                    subject: "Your Driver App Access Link",
                    body: `Hi ${d.full_name},\n\nHere is your link to access the Driver Mobile App:\n\n${driverAppLink}\n\nBookmark this link on your phone for easy access to:\n• Job assignments\n• Vehicle information\n• AI assistance\n• Document access\n• Damage reporting\n• Notifications\n\nBest regards,\nFleet Management`
                });
                successCount++;
            } catch {
                failCount++;
            }
        }

        setSendingAppLinks(false);
        if (failCount === 0) {
            toast.success(`App link sent to ${successCount} driver(s)`);
        } else {
            toast.success(`Sent to ${successCount} driver(s), failed for ${failCount}`);
        }
    };

    const handleBulkInvite = async () => {
        const driversWithEmail = drivers.filter(d => d.email && d.status === "active");
        if (driversWithEmail.length === 0) {
            toast.error("No active drivers with email addresses found");
            return;
        }
        if (!confirm(`This will invite ${driversWithEmail.length} driver(s) to the app as users. They will receive an email invite. Continue?`)) return;

        setBulkInviting(true);
        let successCount = 0;
        let failCount = 0;
        const alreadyExists = [];

        for (const d of driversWithEmail) {
            try {
                await base44.users.inviteUser(d.email, "driver");
                successCount++;
            } catch (err) {
                const msg = err?.message || "";
                if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exist")) {
                    alreadyExists.push(d.full_name);
                } else {
                    failCount++;
                }
            }
        }

        setBulkInviting(false);

        let summary = `Invited ${successCount} driver(s) successfully.`;
        if (alreadyExists.length > 0) summary += ` ${alreadyExists.length} already had accounts.`;
        if (failCount > 0) summary += ` ${failCount} failed.`;
        toast.success(summary);
    };

    const handleInviteDriver = async (driver) => {
        if (!driver.email) {
            toast.error("This driver has no email address");
            return;
        }
        try {
            await base44.users.inviteUser(driver.email, "driver");
            toast.success(`Invite sent to ${driver.full_name}`);
        } catch (err) {
            const msg = err?.message || "";
            if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exist")) {
                toast.info(`${driver.full_name} already has an account`);
            } else {
                toast.error(`Failed to invite ${driver.full_name}: ${msg}`);
            }
        }
    };

    const handleSyncDriverRoles = async () => {
        if (!confirm("This will scan all existing users and automatically set their role to 'driver' if their email matches a driver record. Continue?")) return;
        setSyncingRoles(true);
        try {
            const res = await base44.functions.invoke("autoAssignDriverRole", {});
            toast.success(res.data?.message || "Sync complete");
        } catch (err) {
            toast.error(err?.message || "Sync failed");
        }
        setSyncingRoles(false);
    };

    const handleEdit = (driver) => {
        setEditingDriver(driver);
        setShowForm(true);
    };

    const activeDrivers = drivers.filter(d => d.status !== "inactive");
    const inactiveDrivers = drivers.filter(d => d.status === "inactive");

    const filterDriver = (d) =>
        d.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        d.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        d.bank_payment_reference?.toLowerCase().includes(searchTerm.toLowerCase());

    const filteredActive = activeDrivers.filter(filterDriver);
    const filteredInactive = inactiveDrivers.filter(filterDriver);

    const getDriverOutstandingFines = (driverId) => {
        return allFines
            .filter(f => f.driver_id === driverId && f.status !== "paid")
            .reduce((sum, fine) => sum + (fine.amount_outstanding || 0), 0);
    };

    if (showForm) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6 lg:p-8">
                <div className="max-w-4xl mx-auto">
                    <Button 
                        variant="ghost" 
                        onClick={() => { 
                            setShowForm(false); 
                            setEditingDriver(null);
                            window.history.pushState({}, '', createPageUrl('Drivers'));
                        }}
                        className="mb-4"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Drivers
                    </Button>
                    <DriverForm
                        driver={editingDriver}
                        onSave={handleSave}
                        onCancel={() => { 
                            setShowForm(false); 
                            setEditingDriver(null);
                            window.history.pushState({}, '', createPageUrl('Drivers'));
                        }}
                        onDelete={editingDriver ? () => {
                            if (confirm(`Are you sure you want to delete ${editingDriver.full_name}? This action cannot be undone.`)) {
                                deleteMutation.mutate(editingDriver.id);
                            }
                        } : null}
                        isLoading={createMutation.isPending || updateMutation.isPending || deleteMutation.isPending}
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
                                Drivers
                            </h1>
                            <p className="text-slate-500 mt-1">
                                <span className="text-emerald-600 font-medium">{activeDrivers.length} current</span>
                                {inactiveDrivers.length > 0 && (
                                    <span className="text-slate-400"> · {inactiveDrivers.length} deregistered</span>
                                )}
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                        <Button 
                            variant="outline"
                            onClick={handleSyncDriverRoles}
                            disabled={syncingRoles}
                        >
                            <RefreshCw className={`w-4 h-4 mr-2 ${syncingRoles ? "animate-spin" : ""}`} />
                            {syncingRoles ? "Syncing..." : "Sync Driver Roles"}
                        </Button>
                        <Button 
                            variant="outline"
                            onClick={handleBulkInvite}
                            disabled={bulkInviting}
                        >
                            <UserPlus className="w-4 h-4 mr-2" />
                            {bulkInviting ? "Inviting..." : "Bulk Invite Drivers"}
                        </Button>
                        <Button 
                            variant="outline"
                            onClick={handleSendAppLinkToAll}
                            disabled={sendingAppLinks}
                        >
                            <Send className="w-4 h-4 mr-2" />
                            {sendingAppLinks ? "Sending..." : "Send App Link to All"}
                        </Button>
                        <Button 
                            variant="outline"
                            onClick={() => setMassMessageOpen(true)}
                        >
                            <MessageSquare className="w-4 h-4 mr-2" />
                            Message All
                        </Button>
                        <Button 
                            className="bg-blue-600 hover:bg-blue-700"
                            onClick={() => setShowForm(true)}
                        >
                            <Plus className="w-4 h-4 mr-2" />
                            Add Driver
                        </Button>
                    </div>
                </div>

                {/* Search */}
                <Card className="p-4 mb-6 bg-white border-0 shadow-sm">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input
                            placeholder="Search by name, phone, or payment reference..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10"
                        />
                    </div>
                </Card>

                {/* Active Drivers */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : filteredActive.length === 0 && !searchTerm ? (
                    <Card className="p-12 text-center bg-white border-0 shadow-sm">
                        <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No drivers yet</h3>
                        <p className="text-slate-500 mb-4">Add your first driver to get started</p>
                        <Button onClick={() => setShowForm(true)}>
                            <Plus className="w-4 h-4 mr-2" />
                            Add Driver
                        </Button>
                    </Card>
                ) : (
                    <>
                        {filteredActive.length > 0 && (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
                                {filteredActive.map(driver => (
                                    <DriverCard
                                       key={driver.id}
                                       driver={driver}
                                       onView={() => window.location.href = createPageUrl(`DriverDetails?id=${driver.id}`)}
                                         onEdit={() => handleEdit(driver)}
                                         onInvite={handleInviteDriver}
                                         outstandingFines={getDriverOutstandingFines(driver.id)}
                                         isOnline={onlineDriverIds.has(driver.id)}
                                         currentOperationalStatus={latestOpStatusByDriver[driver.id] || 'offline'}
                                         onStatusChanged={() => queryClient.invalidateQueries({ queryKey: ['driver-online-status'] })}
                                         isUnassigned={!assignedDriverIds.has(driver.id)}
                                         assignedVehicle={getAssignedVehicle(driver.id)}
                                    />
                                ))}
                            </div>
                        )}
                        {searchTerm && filteredActive.length === 0 && (
                            <p className="text-slate-400 text-sm mb-6">No current drivers match your search.</p>
                        )}

                        {/* Deregistered Drivers - Collapsible */}
                        {filteredInactive.length > 0 && (
                            <div>
                                <button
                                    onClick={() => setShowInactive(v => !v)}
                                    className="flex items-center gap-2 mb-4 text-slate-500 hover:text-slate-700 transition-colors group"
                                >
                                    <Archive className="w-4 h-4" />
                                    <span className="text-sm font-medium">
                                        Deregistered Drivers ({filteredInactive.length})
                                    </span>
                                    {showInactive ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </button>
                                {showInactive && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 opacity-60">
                                        {filteredInactive.map(driver => (
                                            <DriverCard
                                                key={driver.id}
                                                driver={driver}
                                                onView={() => window.location.href = createPageUrl(`DriverDetails?id=${driver.id}`)}
                                                onEdit={() => handleEdit(driver)}
                                                outstandingFines={getDriverOutstandingFines(driver.id)}
                                                isOnline={false}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </>
                )}

                <MassMessaging
                    open={massMessageOpen}
                    onOpenChange={setMassMessageOpen}
                    drivers={drivers}
                />
            </div>
        </div>
    );
}