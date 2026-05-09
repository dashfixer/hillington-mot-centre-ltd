import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
    UserPlus, Search, CheckCircle2, Clock, AlertCircle, 
    TrendingUp, Users, FileCheck, UserX, Trash2
} from "lucide-react";
import { cn } from "@/lib/utils";
import { differenceInWeeks } from "date-fns";
import { toast } from "sonner";
import OnboardingWizard from "@/components/onboarding/OnboardingWizard";
import BulkOnboardingWizard from "@/components/onboarding/BulkOnboardingWizard";
import OnboardingProgressCard from "@/components/onboarding/OnboardingProgressCard";

const Driver = base44.entities.Driver;
const OnboardingChecklist = base44.entities.OnboardingChecklist;
const DriverAssignment = base44.entities.DriverAssignment;

export default function DriverOnboardingPage() {
    const [searchTerm, setSearchTerm] = useState("");
    const [wizardOpen, setWizardOpen] = useState(false);
    const [bulkWizardOpen, setBulkWizardOpen] = useState(false);
    const [selectedDriver, setSelectedDriver] = useState(null);

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => Driver.list('-created_date')
    });

    const { data: onboardingRecords = [] } = useQuery({
        queryKey: ['onboarding-checklists'],
        queryFn: () => OnboardingChecklist.list('-created_date')
    });

    const { data: allAssignments = [] } = useQuery({
        queryKey: ['all-assignments'],
        queryFn: () => DriverAssignment.list('-created_date', 500)
    });

    const queryClient = useQueryClient();

    const removeStaleDriverMutation = useMutation({
        mutationFn: async (driver) => {
            // Delete their onboarding record(s)
            const records = onboardingRecords.filter(r => r.driver_id === driver.id);
            await Promise.all(records.map(r => OnboardingChecklist.delete(r.id)));
            // Set driver to inactive
            await Driver.update(driver.id, { status: 'inactive' });
        },
        onSuccess: (_, driver) => {
            queryClient.invalidateQueries({ queryKey: ['onboarding-checklists'] });
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
            toast.success(`${driver.full_name} removed from onboarding and set to inactive`);
        }
    });

    // Get drivers without onboarding records
    const driversWithoutOnboarding = drivers.filter(driver => 
        !onboardingRecords.some(record => record.driver_id === driver.id)
    );

    // Drivers with onboarding records but no vehicle assignment for 4+ weeks
    const staleDrivers = drivers.filter(driver => {
        const hasOnboarding = onboardingRecords.some(r => r.driver_id === driver.id);
        if (!hasOnboarding) return false;
        if (driver.status === 'inactive') return false;
        const driverAssignments = allAssignments.filter(a => a.driver_id === driver.id);
        if (driverAssignments.length === 0) {
            // Never assigned — check how long they've been a driver
            const weeksOld = differenceInWeeks(new Date(), new Date(driver.created_date));
            return weeksOld >= 4;
        }
        const mostRecent = driverAssignments.sort((a, b) => new Date(b.start_date) - new Date(a.start_date))[0];
        const isCurrentlyAssigned = mostRecent.is_current;
        if (isCurrentlyAssigned) return false;
        const endDate = mostRecent.end_date ? new Date(mostRecent.end_date) : new Date(mostRecent.start_date);
        return differenceInWeeks(new Date(), endDate) >= 4;
    });

    // Filter onboarding records
    const filteredRecords = onboardingRecords.filter(record =>
        record.driver_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.driver_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        record.unique_driver_id?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const statusCounts = {
        not_started: onboardingRecords.filter(r => r.onboarding_status === 'not_started').length,
        in_progress: onboardingRecords.filter(r => r.onboarding_status === 'in_progress').length,
        completed: onboardingRecords.filter(r => r.onboarding_status === 'completed').length
    };

    const statusColors = {
        not_started: "bg-slate-100 text-slate-700",
        in_progress: "bg-blue-100 text-blue-700",
        completed: "bg-emerald-100 text-emerald-700"
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                            Driver Onboarding
                        </h1>
                        <p className="text-slate-500 mt-1">
                            Manage automated onboarding flows for new drivers
                        </p>
                    </div>
                    <div className="flex gap-2">
                        {driversWithoutOnboarding.length > 1 && (
                            <Button 
                                onClick={() => setBulkWizardOpen(true)}
                                variant="outline"
                            >
                                <Users className="w-4 h-4 mr-2" />
                                Bulk Onboard ({driversWithoutOnboarding.length})
                            </Button>
                        )}
                        <Button 
                            onClick={() => {
                                setSelectedDriver(null);
                                setWizardOpen(true);
                            }}
                            className="bg-blue-600 hover:bg-blue-700"
                        >
                            <UserPlus className="w-4 h-4 mr-2" />
                            Start Onboarding
                        </Button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-slate-100 rounded-xl">
                                    <Clock className="w-6 h-6 text-slate-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Not Started</p>
                                    <p className="text-2xl font-bold text-slate-900">
                                        {statusCounts.not_started}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-blue-100 rounded-xl">
                                    <TrendingUp className="w-6 h-6 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">In Progress</p>
                                    <p className="text-2xl font-bold text-slate-900">
                                        {statusCounts.in_progress}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-emerald-100 rounded-xl">
                                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Completed</p>
                                    <p className="text-2xl font-bold text-slate-900">
                                        {statusCounts.completed}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-amber-100 rounded-xl">
                                    <AlertCircle className="w-6 h-6 text-amber-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Need Onboarding</p>
                                    <p className="text-2xl font-bold text-slate-900">
                                        {driversWithoutOnboarding.length}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Search */}
                <Card className="mb-6 border-0 shadow-sm">
                    <CardContent className="pt-6">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                            <Input
                                placeholder="Search by driver name, email, or ID..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-11 h-12"
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Stale Drivers Warning */}
                {staleDrivers.length > 0 && (
                    <Card className="border-0 shadow-sm mb-6 border-l-4 border-l-amber-400 bg-amber-50">
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-amber-800 text-base">
                                <UserX className="w-5 h-5" />
                                Likely Inactive Drivers ({staleDrivers.length})
                                <Badge className="bg-amber-200 text-amber-800 border-0 ml-1">No vehicle for 4+ weeks</Badge>
                            </CardTitle>
                            <p className="text-sm text-amber-700">These drivers haven't been assigned a vehicle in over 4 weeks and may no longer be active.</p>
                        </CardHeader>
                        <CardContent className="space-y-2">
                            {staleDrivers.map(driver => (
                                <div key={driver.id} className="flex items-center justify-between bg-white rounded-lg px-4 py-3 border border-amber-100">
                                    <div>
                                        <p className="font-medium text-slate-900">{driver.full_name}</p>
                                        {driver.email && <p className="text-sm text-slate-500">{driver.email}</p>}
                                    </div>
                                    <Button
                                        size="sm"
                                        variant="destructive"
                                        onClick={() => removeStaleDriverMutation.mutate(driver)}
                                        disabled={removeStaleDriverMutation.isPending}
                                        className="gap-1"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        Remove
                                    </Button>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}

                {/* Onboarding Records */}
                <Card className="border-0 shadow-sm">
                    <CardHeader>
                        <CardTitle>Onboarding Status ({filteredRecords.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {filteredRecords.length === 0 ? (
                            <div className="text-center py-12">
                                <FileCheck className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                <p className="text-slate-500">No onboarding records found</p>
                                {driversWithoutOnboarding.length > 0 && (
                                    <Button 
                                        onClick={() => setWizardOpen(true)}
                                        className="mt-4"
                                        variant="outline"
                                    >
                                        Start Onboarding for {driversWithoutOnboarding.length} Driver(s)
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                {filteredRecords.map(record => (
                                    <OnboardingProgressCard 
                                        key={record.id}
                                        record={record}
                                        onEdit={() => {
                                            setSelectedDriver(drivers.find(d => d.id === record.driver_id));
                                            setWizardOpen(true);
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <OnboardingWizard
                open={wizardOpen}
                onOpenChange={setWizardOpen}
                driver={selectedDriver}
                drivers={driversWithoutOnboarding}
            />

            <BulkOnboardingWizard
                open={bulkWizardOpen}
                onOpenChange={setBulkWizardOpen}
                drivers={driversWithoutOnboarding}
            />
        </div>
    );
}