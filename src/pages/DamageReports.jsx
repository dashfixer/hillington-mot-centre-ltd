import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
    AlertTriangle, Plus, Search, Filter, ArrowLeft,
    Eye, Pencil, Car, Calendar
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

import DamageReportForm from "@/components/damage/DamageReportForm";

const DamageReport = base44.entities.DamageReport;
const Vehicle = base44.entities.Vehicle;

export default function DamageReportsPage() {
    const [showForm, setShowForm] = useState(false);
    const [editingReport, setEditingReport] = useState(null);
    const [searchTerm, setSearchTerm] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");
    
    const queryClient = useQueryClient();

    const { data: reports = [], isLoading } = useQuery({
        queryKey: ['damage-reports'],
        queryFn: () => DamageReport.list('-incident_date')
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => Vehicle.list()
    });

    const createMutation = useMutation({
        mutationFn: async (data) => {
            const report = await DamageReport.create(data);
            
            // Send notification
            try {
                const settings = await base44.entities.NotificationSettings.list();
                for (const setting of settings) {
                    if (setting.damage_report_alert) {
                        const message = `New damage report submitted for vehicle ${data.vehicle_registration}. Type: ${data.report_type}. Description: ${data.description}`;
                        
                        if (setting.notification_method === "email" || setting.notification_method === "both") {
                            await base44.integrations.Core.SendEmail({
                                to: setting.user_email,
                                subject: `🚨 New Damage Report - ${data.vehicle_registration}`,
                                body: message
                            });
                            
                            await base44.entities.NotificationLog.create({
                                notification_type: "damage_report",
                                recipient: setting.user_email,
                                method: "email",
                                subject: `New Damage Report - ${data.vehicle_registration}`,
                                message: message,
                                related_entity_id: report.id,
                                related_entity_type: "DamageReport",
                                status: "sent",
                                sent_at: new Date().toISOString()
                            });
                        }
                    }
                }
            } catch (error) {
                console.error("Failed to send notification:", error);
            }
            
            return report;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['damage-reports'] });
            setShowForm(false);
            setEditingReport(null);
            toast.success("Report submitted successfully");
        }
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => DamageReport.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['damage-reports'] });
            setShowForm(false);
            setEditingReport(null);
            toast.success("Report updated successfully");
        }
    });

    const handleSave = (data) => {
        if (editingReport) {
            updateMutation.mutate({ id: editingReport.id, data });
        } else {
            createMutation.mutate(data);
        }
    };

    const handleEdit = (report) => {
        setEditingReport(report);
        setShowForm(true);
    };

    const statusColors = {
        pending: "bg-amber-100 text-amber-700",
        in_progress: "bg-blue-100 text-blue-700",
        repaired: "bg-emerald-100 text-emerald-700"
    };

    const typeColors = {
        damage: "bg-red-100 text-red-700",
        accident: "bg-orange-100 text-orange-700",
        servicing: "bg-purple-100 text-purple-700"
    };

    const filteredReports = reports.filter(r => {
        const matchesSearch = r.vehicle_registration?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.driver_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.description?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === "all" || r.repair_status === statusFilter;
        const matchesType = typeFilter === "all" || r.report_type === typeFilter;
        return matchesSearch && matchesStatus && matchesType;
    });

    if (showForm) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 sm:p-6 lg:p-8">
                <div className="max-w-4xl mx-auto">
                    <Button 
                        variant="ghost" 
                        onClick={() => { setShowForm(false); setEditingReport(null); }}
                        className="mb-4"
                    >
                        <ArrowLeft className="w-4 h-4 mr-2" />
                        Back to Reports
                    </Button>
                    <DamageReportForm
                        report={editingReport}
                        vehicles={vehicles}
                        onSave={handleSave}
                        onCancel={() => { setShowForm(false); setEditingReport(null); }}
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
                                Damage Reports
                            </h1>
                            <p className="text-slate-500 mt-1">
                                {reports.length} reports recorded
                            </p>
                        </div>
                    </div>
                    <Button 
                        className="bg-amber-500 hover:bg-amber-600"
                        onClick={() => setShowForm(true)}
                    >
                        <Plus className="w-4 h-4 mr-2" />
                        New Report
                    </Button>
                </div>

                {/* Filters */}
                <Card className="p-4 mb-6 bg-white border-0 shadow-sm">
                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Search by vehicle, driver, or description..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10"
                            />
                        </div>
                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="in_progress">In Progress</SelectItem>
                                <SelectItem value="repaired">Repaired</SelectItem>
                            </SelectContent>
                        </Select>
                        <Select value={typeFilter} onValueChange={setTypeFilter}>
                            <SelectTrigger className="w-40">
                                <SelectValue placeholder="Type" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Types</SelectItem>
                                <SelectItem value="damage">Damage</SelectItem>
                                <SelectItem value="accident">Accident</SelectItem>
                                <SelectItem value="servicing">Servicing</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </Card>

                {/* Reports List */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500"></div>
                    </div>
                ) : filteredReports.length === 0 ? (
                    <Card className="p-12 text-center bg-white border-0 shadow-sm">
                        <AlertTriangle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-2">No reports found</h3>
                        <p className="text-slate-500 mb-4">
                            {searchTerm || statusFilter !== "all" || typeFilter !== "all"
                                ? "Try adjusting your filters"
                                : "No damage reports have been submitted yet"
                            }
                        </p>
                    </Card>
                ) : (
                    <div className="space-y-4">
                        {filteredReports.map(report => (
                            <Card key={report.id} className="p-5 bg-white border-0 shadow-sm hover:shadow-md transition-shadow">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-start gap-4">
                                        <div className="p-3 bg-slate-100 rounded-xl">
                                            <AlertTriangle className="w-5 h-5 text-slate-600" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h3 className="font-bold text-slate-900">
                                                    {report.vehicle_registration}
                                                </h3>
                                                <Badge className={cn("font-medium", typeColors[report.report_type])}>
                                                    {report.report_type}
                                                </Badge>
                                                <Badge className={cn("font-medium", statusColors[report.repair_status])}>
                                                    {report.repair_status?.replace('_', ' ')}
                                                </Badge>
                                            </div>
                                            <p className="text-sm text-slate-500 mt-1 line-clamp-2">
                                                {report.description}
                                            </p>
                                            <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                                                <span className="flex items-center gap-1">
                                                    <Calendar className="w-3 h-3" />
                                                    {format(new Date(report.incident_date), "dd MMM yyyy")}
                                                </span>
                                                {report.driver_name && (
                                                    <span>Driver: {report.driver_name}</span>
                                                )}
                                                {report.location_on_vehicle && (
                                                    <span>Location: {report.location_on_vehicle}</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {report.photos?.length > 0 && (
                                            <Badge variant="outline" className="text-xs">
                                                {report.photos.length} photos
                                            </Badge>
                                        )}
                                        {report.repair_cost && (
                                            <Badge variant="outline" className="text-xs">
                                                £{report.repair_cost}
                                            </Badge>
                                        )}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleEdit(report)}
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}