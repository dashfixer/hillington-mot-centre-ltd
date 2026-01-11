import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
    Wrench, Plus, Calendar, Clock, CheckCircle, 
    AlertTriangle, ArrowLeft, Filter, Search, Repeat
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

import MaintenanceTemplateForm from "@/components/maintenance/MaintenanceTemplateForm";
import MaintenanceTemplateCard from "@/components/maintenance/MaintenanceTemplateCard";
import MaintenanceScheduleList from "@/components/maintenance/MaintenanceScheduleList";
import BulkMaintenanceScheduler from "@/components/maintenance/BulkMaintenanceScheduler";
import MaintenanceForecast from "@/components/maintenance/MaintenanceForecast";
import RecommendedActions from "@/components/maintenance/RecommendedActions";
import PredictiveMaintenanceAnalyzer from "@/components/maintenance/PredictiveMaintenanceAnalyzer";

const MaintenanceSchedule = base44.entities.MaintenanceSchedule;
const MaintenanceTemplate = base44.entities.MaintenanceTemplate;
const Vehicle = base44.entities.Vehicle;

export default function MaintenanceManagementPage() {
    const [activeTab, setActiveTab] = useState("scheduled");
    const [searchTerm, setSearchTerm] = useState("");
    const [templateModalOpen, setTemplateModalOpen] = useState(false);
    const [bulkSchedulerOpen, setBulkSchedulerOpen] = useState(false);
    const [editingTemplate, setEditingTemplate] = useState(null);

    const queryClient = useQueryClient();

    const { data: schedules = [] } = useQuery({
        queryKey: ['maintenance-schedules'],
        queryFn: () => MaintenanceSchedule.list('-scheduled_date')
    });

    const { data: templates = [] } = useQuery({
        queryKey: ['maintenance-templates'],
        queryFn: () => MaintenanceTemplate.list()
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => Vehicle.list()
    });

    const { data: mileageRecords = [] } = useQuery({
        queryKey: ['vehicle-mileage'],
        queryFn: () => base44.entities.VehicleMileage.list()
    });

    const createTemplateMutation = useMutation({
        mutationFn: (data) => MaintenanceTemplate.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-templates'] });
            setTemplateModalOpen(false);
            setEditingTemplate(null);
            toast.success("Template created");
        }
    });

    const updateTemplateMutation = useMutation({
        mutationFn: ({ id, data }) => MaintenanceTemplate.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-templates'] });
            setTemplateModalOpen(false);
            setEditingTemplate(null);
            toast.success("Template updated");
        }
    });

    const deleteTemplateMutation = useMutation({
        mutationFn: (id) => MaintenanceTemplate.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['maintenance-templates'] });
            toast.success("Template deleted");
        }
    });

    const scheduledTasks = schedules.filter(s => s.status === "scheduled");
    const overdueTasks = scheduledTasks.filter(s => isPast(new Date(s.scheduled_date)));
    const upcomingTasks = scheduledTasks.filter(s => !isPast(new Date(s.scheduled_date)));
    const completedTasks = schedules.filter(s => s.status === "completed");

    const filteredSchedules = schedules.filter(s => {
        const matchesSearch = s.vehicle_registration?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.maintenance_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.service_provider?.toLowerCase().includes(searchTerm.toLowerCase());
        
        if (activeTab === "scheduled") return s.status === "scheduled" && matchesSearch;
        if (activeTab === "overdue") return s.status === "scheduled" && isPast(new Date(s.scheduled_date)) && matchesSearch;
        if (activeTab === "completed") return s.status === "completed" && matchesSearch;
        return matchesSearch;
    });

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
                                Maintenance Management
                            </h1>
                            <p className="text-slate-500 mt-1">
                                Schedule and track vehicle maintenance
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button 
                            variant="outline"
                            onClick={() => setBulkSchedulerOpen(true)}
                        >
                            <Calendar className="w-4 h-4 mr-2" />
                            Bulk Schedule
                        </Button>
                        <Button 
                            className="bg-slate-900 hover:bg-slate-800"
                            onClick={() => {
                                setEditingTemplate(null);
                                setTemplateModalOpen(true);
                            }}
                        >
                            <Plus className="w-4 h-4 mr-2" />
                            New Template
                        </Button>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-8">
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-600">Scheduled</p>
                                    <p className="text-2xl font-bold text-slate-900">{scheduledTasks.length}</p>
                                </div>
                                <Clock className="w-8 h-8 text-blue-600" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm border-2 border-red-200">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-red-600 font-medium">Overdue</p>
                                    <p className="text-2xl font-bold text-red-600">{overdueTasks.length}</p>
                                </div>
                                <AlertTriangle className="w-8 h-8 text-red-600" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-600">Upcoming</p>
                                    <p className="text-2xl font-bold text-slate-900">{upcomingTasks.length}</p>
                                </div>
                                <Calendar className="w-8 h-8 text-amber-600" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-600">Completed</p>
                                    <p className="text-2xl font-bold text-slate-900">{completedTasks.length}</p>
                                </div>
                                <CheckCircle className="w-8 h-8 text-green-600" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* AI Predictive Maintenance */}
                <div className="mb-8">
                    <PredictiveMaintenanceAnalyzer
                        vehicles={vehicles}
                        maintenance={schedules}
                        mileageRecords={mileageRecords}
                    />
                </div>

                {/* Predictive Analytics */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                    <RecommendedActions 
                        vehicles={vehicles}
                        schedules={schedules}
                        templates={templates}
                    />
                    <MaintenanceForecast
                        vehicles={vehicles}
                        schedules={schedules}
                        templates={templates}
                        mileageRecords={mileageRecords}
                    />
                </div>

                {/* Main Content */}
                <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <div className="flex flex-col sm:flex-row gap-4 mb-6">
                        <TabsList className="grid grid-cols-4 w-full sm:w-auto">
                            <TabsTrigger value="scheduled">All Scheduled</TabsTrigger>
                            <TabsTrigger value="overdue">
                                Overdue
                                {overdueTasks.length > 0 && (
                                    <Badge className="ml-2 bg-red-600">{overdueTasks.length}</Badge>
                                )}
                            </TabsTrigger>
                            <TabsTrigger value="completed">Completed</TabsTrigger>
                            <TabsTrigger value="templates">Templates</TabsTrigger>
                        </TabsList>
                        
                        {activeTab !== "templates" && (
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <Input
                                    placeholder="Search by vehicle, type, or provider..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-10"
                                />
                            </div>
                        )}
                    </div>

                    <TabsContent value="scheduled">
                        <MaintenanceScheduleList 
                            schedules={filteredSchedules} 
                            vehicles={vehicles}
                        />
                    </TabsContent>

                    <TabsContent value="overdue">
                        <MaintenanceScheduleList 
                            schedules={filteredSchedules} 
                            vehicles={vehicles}
                            showOverdueOnly
                        />
                    </TabsContent>

                    <TabsContent value="completed">
                        <MaintenanceScheduleList 
                            schedules={filteredSchedules} 
                            vehicles={vehicles}
                            showCompleted
                        />
                    </TabsContent>

                    <TabsContent value="templates">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {templates.filter(t => t.is_active).map(template => (
                                <MaintenanceTemplateCard
                                    key={template.id}
                                    template={template}
                                    vehicles={vehicles}
                                    onEdit={() => {
                                        setEditingTemplate(template);
                                        setTemplateModalOpen(true);
                                    }}
                                    onDelete={(t) => {
                                        if (confirm("Delete this template?")) {
                                            deleteTemplateMutation.mutate(t.id);
                                        }
                                    }}
                                />
                            ))}
                            {templates.filter(t => t.is_active).length === 0 && (
                                <Card className="col-span-full p-12 text-center border-dashed">
                                    <Repeat className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                                    <h3 className="text-lg font-semibold text-slate-900 mb-2">
                                        No Templates
                                    </h3>
                                    <p className="text-slate-500 mb-4">
                                        Create templates for recurring maintenance tasks
                                    </p>
                                    <Button onClick={() => setTemplateModalOpen(true)}>
                                        <Plus className="w-4 h-4 mr-2" />
                                        Create Template
                                    </Button>
                                </Card>
                            )}
                        </div>
                    </TabsContent>
                </Tabs>
            </div>

            <MaintenanceTemplateForm
                open={templateModalOpen}
                onOpenChange={setTemplateModalOpen}
                template={editingTemplate}
                onSave={(data) => {
                    if (editingTemplate) {
                        updateTemplateMutation.mutate({ id: editingTemplate.id, data });
                    } else {
                        createTemplateMutation.mutate(data);
                    }
                }}
                isLoading={createTemplateMutation.isPending || updateTemplateMutation.isPending}
            />

            <BulkMaintenanceScheduler
                open={bulkSchedulerOpen}
                onOpenChange={setBulkSchedulerOpen}
                vehicles={vehicles}
                templates={templates}
            />
        </div>
    );
}