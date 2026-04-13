import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, AlertTriangle, Search, Wrench, Camera, CheckCircle, Clock, Filter } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import LogRepairModal from "@/components/damage/LogRepairModal";

const statusConfig = {
    pending: { label: "Pending", color: "bg-amber-100 text-amber-700", icon: Clock },
    in_progress: { label: "Under Repair", color: "bg-blue-100 text-blue-700", icon: Wrench },
    repaired: { label: "Repaired", color: "bg-green-100 text-green-700", icon: CheckCircle }
};

const typeConfig = {
    damage: { label: "Damage", color: "bg-red-100 text-red-700" },
    accident: { label: "Accident", color: "bg-orange-100 text-orange-700" },
    servicing: { label: "Servicing", color: "bg-slate-100 text-slate-600" }
};

export default function DamageReportsAdmin() {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [vehicleFilter, setVehicleFilter] = useState("all");
    const [logRepairReport, setLogRepairReport] = useState(null);
    const [expandedId, setExpandedId] = useState(null);

    const { data: reports = [], isLoading } = useQuery({
        queryKey: ["damage-reports-admin"],
        queryFn: () => base44.entities.DamageReport.list("-created_date", 200)
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ["vehicles"],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const filtered = reports.filter(r => {
        const matchSearch = !search ||
            r.vehicle_registration?.toLowerCase().includes(search.toLowerCase()) ||
            r.driver_name?.toLowerCase().includes(search.toLowerCase()) ||
            r.description?.toLowerCase().includes(search.toLowerCase());
        const matchStatus = statusFilter === "all" || r.repair_status === statusFilter;
        const matchVehicle = vehicleFilter === "all" || r.vehicle_id === vehicleFilter;
        return matchSearch && matchStatus && matchVehicle;
    });

    const counts = {
        all: reports.length,
        pending: reports.filter(r => r.repair_status === "pending").length,
        in_progress: reports.filter(r => r.repair_status === "in_progress").length,
        repaired: reports.filter(r => r.repair_status === "repaired").length
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex items-center gap-4 mb-8">
                    <Link to={createPageUrl("AdminDashboard")}>
                        <Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button>
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Damage Reports</h1>
                        <p className="text-slate-500 mt-1">{reports.length} total reports across all vehicles</p>
                    </div>
                </div>

                {/* Status summary pills */}
                <div className="flex flex-wrap gap-2 mb-6">
                    {[
                        { key: "all", label: "All" },
                        { key: "pending", label: "Pending" },
                        { key: "in_progress", label: "Under Repair" },
                        { key: "repaired", label: "Repaired" }
                    ].map(({ key, label }) => (
                        <button
                            key={key}
                            onClick={() => setStatusFilter(key)}
                            className={cn(
                                "px-4 py-1.5 rounded-full text-sm font-medium border transition-all",
                                statusFilter === key
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : "bg-white text-slate-600 border-slate-200 hover:border-slate-400"
                            )}
                        >
                            {label} <span className="ml-1 opacity-70">({counts[key]})</span>
                        </button>
                    ))}
                </div>

                {/* Filters */}
                <Card className="p-4 mb-6 border-0 shadow-sm">
                    <div className="flex flex-col sm:flex-row gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <Input
                                placeholder="Search by vehicle, driver, or description..."
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                className="pl-10"
                            />
                        </div>
                        <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
                            <SelectTrigger className="w-full sm:w-56">
                                <Filter className="w-4 h-4 mr-2 text-slate-400" />
                                <SelectValue placeholder="All vehicles" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Vehicles</SelectItem>
                                {vehicles.map(v => (
                                    <SelectItem key={v.id} value={v.id}>
                                        {v.registration_number} {v.make && `— ${v.make}`}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </Card>

                {/* Reports list */}
                {isLoading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
                    </div>
                ) : filtered.length === 0 ? (
                    <Card className="p-12 text-center border-0 shadow-sm">
                        <AlertTriangle className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-1">No reports found</h3>
                        <p className="text-slate-500">Try adjusting your filters</p>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {filtered.map(report => {
                            const scfg = statusConfig[report.repair_status] || statusConfig.pending;
                            const StatusIcon = scfg.icon;
                            const tcfg = typeConfig[report.report_type] || typeConfig.damage;
                            const isExpanded = expandedId === report.id;

                            return (
                                <Card key={report.id} className="border-0 shadow-sm overflow-hidden">
                                    <CardContent className="p-0">
                                        {/* Main row */}
                                        <div
                                            className="flex items-start gap-4 p-4 cursor-pointer hover:bg-slate-50 transition-colors"
                                            onClick={() => setExpandedId(isExpanded ? null : report.id)}
                                        >
                                            <div className={cn("p-2 rounded-lg mt-0.5", tcfg.color)}>
                                                <AlertTriangle className="w-4 h-4" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex flex-wrap items-center gap-2 mb-1">
                                                    <span className="font-bold text-slate-900">{report.vehicle_registration || "Unknown"}</span>
                                                    <Badge className={cn("text-xs", tcfg.color)}>{tcfg.label}</Badge>
                                                    <Badge className={cn("text-xs", scfg.color)}>
                                                        <StatusIcon className="w-3 h-3 mr-1" />
                                                        {scfg.label}
                                                    </Badge>
                                                </div>
                                                <p className="text-sm text-slate-700 line-clamp-1">{report.description}</p>
                                                <div className="flex flex-wrap gap-3 mt-1 text-xs text-slate-500">
                                                    {report.driver_name && <span>Driver: {report.driver_name}</span>}
                                                    {report.incident_date && <span>{format(new Date(report.incident_date), "dd MMM yyyy")}</span>}
                                                    {report.location_on_vehicle && <span>Location: {report.location_on_vehicle}</span>}
                                                    {report.photos?.length > 0 && (
                                                        <span className="flex items-center gap-1">
                                                            <Camera className="w-3 h-3" /> {report.photos.length} photo(s)
                                                        </span>
                                                    )}
                                                    {report.repair_cost && <span className="text-emerald-600 font-medium">£{report.repair_cost}</span>}
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2 flex-shrink-0">
                                                {report.repair_status !== "repaired" && (
                                                    <Button
                                                        size="sm"
                                                        className="bg-blue-600 hover:bg-blue-700"
                                                        onClick={e => { e.stopPropagation(); setLogRepairReport(report); }}
                                                    >
                                                        <Wrench className="w-3.5 h-3.5 mr-1" />
                                                        Log Repair
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Expanded details */}
                                        {isExpanded && (
                                            <div className="border-t border-slate-100 px-4 pb-4 pt-3 bg-slate-50 space-y-3">
                                                {report.description && (
                                                    <div>
                                                        <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Description</p>
                                                        <p className="text-sm text-slate-700">{report.description}</p>
                                                    </div>
                                                )}
                                                {report.notes && (
                                                    <div>
                                                        <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Notes</p>
                                                        <p className="text-sm text-slate-700">{report.notes}</p>
                                                    </div>
                                                )}
                                                {report.photos?.length > 0 && (
                                                    <div>
                                                        <p className="text-xs font-semibold text-slate-500 uppercase mb-2">Photos</p>
                                                        <div className="flex flex-wrap gap-2">
                                                            {report.photos.map((url, i) => (
                                                                <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                                                    <img src={url} alt="" className="w-20 h-20 object-cover rounded-lg border hover:opacity-80 transition-opacity" />
                                                                </a>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </div>

            <LogRepairModal
                open={!!logRepairReport}
                onOpenChange={open => !open && setLogRepairReport(null)}
                report={logRepairReport}
            />
        </div>
    );
}