import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
    ArrowLeft, FileText, TrendingUp, DollarSign, Download 
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import VehicleUtilizationReport from "@/components/reports/VehicleUtilizationReport";
import MaintenanceCostReport from "@/components/reports/MaintenanceCostReport";
import ExportReportModal from "@/components/reports/ExportReportModal";

export default function ReportsPage() {
    const [exportModalOpen, setExportModalOpen] = useState(false);
    const [exportType, setExportType] = useState(null);
    const [exportData, setExportData] = useState(null);

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const { data: maintenance = [] } = useQuery({
        queryKey: ['maintenance'],
        queryFn: () => base44.entities.MaintenanceSchedule.list()
    });

    const { data: mileageRecords = [] } = useQuery({
        queryKey: ['mileage-records'],
        queryFn: () => base44.entities.VehicleMileage.list()
    });

    const handleExport = (type, data) => {
        setExportType(type);
        setExportData(data);
        setExportModalOpen(true);
    };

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
                                Reports & Analytics
                            </h1>
                            <p className="text-slate-500 mt-1">
                                Fleet insights and performance metrics
                            </p>
                        </div>
                    </div>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                    <Card className="border-0 shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-slate-600">
                                Active Vehicles
                            </CardTitle>
                            <FileText className="w-4 h-4 text-blue-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{vehicles.filter(v => v.status === 'active').length}</div>
                            <p className="text-xs text-slate-500 mt-1">
                                Out of {vehicles.length} total
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-slate-600">
                                Total Maintenance
                            </CardTitle>
                            <TrendingUp className="w-4 h-4 text-green-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{maintenance.length}</div>
                            <p className="text-xs text-slate-500 mt-1">
                                {maintenance.filter(m => m.status === 'completed').length} completed
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-sm">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-sm font-medium text-slate-600">
                                Maintenance Costs
                            </CardTitle>
                            <DollarSign className="w-4 h-4 text-red-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">
                                £{maintenance.reduce((sum, m) => sum + (m.cost || 0), 0).toFixed(2)}
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                Total spent
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Reports Tabs */}
                <Tabs defaultValue="utilization" className="space-y-6">
                    <TabsList className="bg-white border border-slate-200">
                        <TabsTrigger value="utilization">Vehicle Utilization</TabsTrigger>
                        <TabsTrigger value="maintenance">Maintenance Costs</TabsTrigger>
                    </TabsList>

                    <TabsContent value="utilization">
                        <VehicleUtilizationReport
                            vehicles={vehicles}
                            mileageRecords={mileageRecords}
                            onExport={handleExport}
                        />
                    </TabsContent>

                    <TabsContent value="maintenance">
                        <MaintenanceCostReport
                            vehicles={vehicles}
                            maintenance={maintenance}
                            onExport={handleExport}
                        />
                    </TabsContent>
                </Tabs>
            </div>

            <ExportReportModal
                open={exportModalOpen}
                onOpenChange={setExportModalOpen}
                reportType={exportType}
                data={exportData}
            />
        </div>
    );
}