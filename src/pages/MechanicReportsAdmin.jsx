import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import EditInspectionModal from "@/components/mechanic/EditInspectionModal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    ArrowLeft, Wrench, Search, Filter, CheckCircle, AlertTriangle,
    Clock, Camera, ChevronDown, ChevronUp, Pencil, Send, Video
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const statusConfig = {
    completed: { label: "Completed", color: "bg-green-100 text-green-700", icon: CheckCircle },
    action_required: { label: "Action Required", color: "bg-red-100 text-red-700", icon: AlertTriangle },
    pending_review: { label: "Pending Review", color: "bg-amber-100 text-amber-700", icon: Clock }
};

const conditionColors = {
    good: "text-green-600", fair: "text-yellow-600", poor: "text-orange-600", critical: "text-red-600"
};

const tyreColor = { good: "text-green-600", wear: "text-amber-600", replace: "text-red-600" };

function InspectionDetailModal({ inspection, vehicles, open, onClose, onEdit }) {
    const [forwarded, setForwarded] = useState({});

    const forwardMutation = useMutation({
        mutationFn: async ({ url, mediaType }) => {
            if (!inspection?.driver_id) throw new Error("No driver assigned to this vehicle");
            await base44.entities.DriverNotification.create({
                driver_id: inspection.driver_id,
                driver_email: "",
                notification_type: "general",
                title: `Inspection Media — ${inspection.vehicle_registration}`,
                message: `A mechanic (${inspection.mechanic_name}) has shared a ${mediaType} from a vehicle inspection on ${inspection.vehicle_registration}.\n\nView here: ${url}`,
                priority: inspection.requires_action ? "high" : "normal",
                sent_by: inspection.mechanic_name
            });
            return url;
        },
        onSuccess: (url) => {
            setForwarded(prev => ({ ...prev, [url]: true }));
            toast.success("Forwarded to driver");
        },
        onError: (err) => {
            toast.error(err.message || "Failed to forward");
        }
    });

    if (!inspection) return null;

    const vehicle = vehicles.find(v => v.id === inspection.vehicle_id);
    const cfg = statusConfig[inspection.status] || statusConfig.completed;
    const Icon = cfg.icon;

    const ForwardButton = ({ url, mediaType }) => {
        const done = forwarded[url];
        const isPending = forwardMutation.isPending && forwardMutation.variables?.url === url;
        return (
            <button
                type="button"
                disabled={done || isPending || !inspection.driver_id}
                onClick={(e) => { e.stopPropagation(); forwardMutation.mutate({ url, mediaType }); }}
                title={!inspection.driver_id ? "No driver assigned" : done ? "Forwarded" : `Forward to ${inspection.driver_name}`}
                className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md transition-all border ${
                    done
                        ? "bg-emerald-50 text-emerald-600 border-emerald-200 cursor-default"
                        : isPending
                            ? "bg-blue-50 text-blue-500 border-blue-200 cursor-wait"
                            : !inspection.driver_id
                                ? "bg-slate-50 text-slate-300 border-slate-200 cursor-not-allowed"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-300"
                }`}
            >
                <Send className="w-3 h-3" />
                {done ? "Sent" : isPending ? "Sending..." : "Forward"}
            </button>
        );
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center justify-between">
                        <DialogTitle className="flex items-center gap-2">
                            <Wrench className="w-5 h-5 text-slate-600" />
                            Inspection Report — {inspection.vehicle_registration}
                        </DialogTitle>
                        <Button size="sm" variant="outline" onClick={onEdit} className="gap-1.5">
                            <Pencil className="w-3.5 h-3.5" />Edit
                        </Button>
                    </div>
                </DialogHeader>
                <div className="space-y-4 pt-1">
                    {/* Header info */}
                    <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={cn("text-xs", cfg.color)}>
                            <Icon className="w-3 h-3 mr-1" />{cfg.label}
                        </Badge>
                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded capitalize">
                            {inspection.inspection_type?.replace(/_/g, " ")}
                        </span>
                        {inspection.requires_action && (
                            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded font-medium">
                                Action Required
                            </span>
                        )}
                    </div>

                    {/* Grid details */}
                    <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-xs text-slate-500 mb-0.5">Mechanic</p>
                            <p className="font-medium">{inspection.mechanic_name}</p>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-xs text-slate-500 mb-0.5">Driver at Inspection</p>
                            <p className="font-medium">{inspection.driver_name || <span className="text-slate-400">None assigned</span>}</p>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-xs text-slate-500 mb-0.5">Vehicle</p>
                            <p className="font-medium">{inspection.vehicle_registration}</p>
                            {vehicle && <p className="text-xs text-slate-400">{vehicle.make} {vehicle.model}</p>}
                        </div>
                        <div className="p-3 bg-slate-50 rounded-lg">
                            <p className="text-xs text-slate-500 mb-0.5">Overall Condition</p>
                            <p className={cn("font-bold capitalize", conditionColors[inspection.overall_condition])}>
                                {inspection.overall_condition || "—"}
                            </p>
                        </div>
                        {inspection.odometer && (
                            <div className="p-3 bg-slate-50 rounded-lg">
                                <p className="text-xs text-slate-500 mb-0.5">Odometer</p>
                                <p className="font-medium">{inspection.odometer.toLocaleString()} mi</p>
                            </div>
                        )}
                        {inspection.created_date && (
                            <div className="p-3 bg-slate-50 rounded-lg">
                                <p className="text-xs text-slate-500 mb-0.5">Submitted</p>
                                <p className="font-medium">{format(new Date(inspection.created_date), "dd MMM yyyy HH:mm")}</p>
                            </div>
                        )}
                        {inspection.last_edited_at && (
                            <div className="p-3 bg-blue-50 rounded-lg">
                                <p className="text-xs text-blue-500 mb-0.5">Last Edited</p>
                                <p className="font-medium text-blue-800 text-sm">{format(new Date(inspection.last_edited_at), "dd MMM yyyy HH:mm")}</p>
                                <p className="text-xs text-blue-600">by {inspection.last_edited_by}</p>
                            </div>
                        )}
                    </div>

                    {/* Tyres */}
                    <div>
                        <p className="text-sm font-semibold text-slate-700 mb-2">Tyre Conditions</p>
                        <div className="grid grid-cols-2 gap-2">
                            {[["tyre_front_left", "Front Left"], ["tyre_front_right", "Front Right"], ["tyre_rear_left", "Rear Left"], ["tyre_rear_right", "Rear Right"]].map(([key, label]) => (
                                <div key={key} className="flex items-center justify-between p-2 bg-slate-50 rounded">
                                    <span className="text-xs text-slate-500">{label}</span>
                                    <span className={cn("text-xs font-bold capitalize", tyreColor[inspection[key]] || "text-slate-400")}>
                                        {inspection[key] || "—"}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {inspection.damage_notes && (
                        <div>
                            <p className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-1">
                                <AlertTriangle className="w-4 h-4 text-amber-500" /> Damage / Issues
                            </p>
                            <p className="text-sm text-slate-600 bg-amber-50 p-3 rounded-lg">{inspection.damage_notes}</p>
                        </div>
                    )}
                    {inspection.service_notes && (
                        <div>
                            <p className="text-sm font-semibold text-slate-700 mb-1">Service Notes</p>
                            <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">{inspection.service_notes}</p>
                        </div>
                    )}

                    {inspection.photos?.length > 0 && (
                        <div>
                            <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                                <Camera className="w-4 h-4" /> Photos ({inspection.photos.length})
                            </p>
                            <div className="space-y-2">
                                {inspection.photos.map((url, i) => (
                                    <div key={i} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border">
                                        <a href={url} target="_blank" rel="noopener noreferrer" className="flex-shrink-0">
                                            <img src={url} alt="" className="w-20 h-16 object-cover rounded-md border hover:opacity-80 transition-opacity" />
                                        </a>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs text-slate-500 truncate">Photo {i + 1}</p>
                                            {inspection.driver_name && (
                                                <p className="text-xs text-slate-400">Driver: {inspection.driver_name}</p>
                                            )}
                                        </div>
                                        <ForwardButton url={url} mediaType="photo" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                    {inspection.videos?.length > 0 && (
                        <div>
                            <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                                <Video className="w-4 h-4" /> Videos ({inspection.videos.length})
                            </p>
                            <div className="space-y-2">
                                {inspection.videos.map((url, i) => (
                                    <div key={i} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg border">
                                        <video src={url} className="w-20 h-16 object-cover rounded-md border flex-shrink-0" />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs text-slate-500 truncate">Video {i + 1}</p>
                                            {inspection.driver_name && (
                                                <p className="text-xs text-slate-400">Driver: {inspection.driver_name}</p>
                                            )}
                                        </div>
                                        <ForwardButton url={url} mediaType="video" />
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}

export default function MechanicReportsAdmin() {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [vehicleFilter, setVehicleFilter] = useState("all");
    const [selectedInspection, setSelectedInspection] = useState(null);
    const [editingInspection, setEditingInspection] = useState(null);
    const [user, setUser] = useState(null);

    useState(() => {
        base44.auth.me().then(u => setUser(u)).catch(() => {});
    });

    const { data: inspections = [], isLoading } = useQuery({
        queryKey: ["walk-arounds-admin"],
        queryFn: () => base44.entities.VehicleWalkAround.list("-created_date", 200)
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ["vehicles"],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const filtered = inspections.filter(i => {
        const matchSearch = !search ||
            i.vehicle_registration?.toLowerCase().includes(search.toLowerCase()) ||
            i.mechanic_name?.toLowerCase().includes(search.toLowerCase()) ||
            i.damage_notes?.toLowerCase().includes(search.toLowerCase());
        const matchStatus = statusFilter === "all" || i.status === statusFilter;
        const matchVehicle = vehicleFilter === "all" || i.vehicle_id === vehicleFilter;
        return matchSearch && matchStatus && matchVehicle;
    });

    const counts = {
        all: inspections.length,
        action_required: inspections.filter(i => i.status === "action_required").length,
        pending_review: inspections.filter(i => i.status === "pending_review").length,
        completed: inspections.filter(i => i.status === "completed").length,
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
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Mechanic Inspection Reports</h1>
                        <p className="text-slate-500 mt-1">{inspections.length} total walk-around reports submitted</p>
                    </div>
                </div>

                {/* Status pills */}
                <div className="flex flex-wrap gap-2 mb-6">
                    {[
                        { key: "all", label: "All" },
                        { key: "action_required", label: "Action Required" },
                        { key: "pending_review", label: "Pending Review" },
                        { key: "completed", label: "Completed" },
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
                                placeholder="Search by vehicle, mechanic, or notes..."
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
                                        {v.registration_number}{v.make ? ` — ${v.make}` : ""}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                </Card>

                {/* List */}
                {isLoading ? (
                    <div className="flex justify-center py-20">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900" />
                    </div>
                ) : filtered.length === 0 ? (
                    <Card className="p-12 text-center border-0 shadow-sm">
                        <Wrench className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                        <h3 className="text-lg font-semibold text-slate-900 mb-1">No reports found</h3>
                        <p className="text-slate-500">Mechanic reports will appear here once submitted</p>
                    </Card>
                ) : (
                    <div className="space-y-3">
                        {filtered.map(inspection => {
                            const cfg = statusConfig[inspection.status] || statusConfig.completed;
                            const Icon = cfg.icon;
                            const vehicle = vehicles.find(v => v.id === inspection.vehicle_id);
                            return (
                                <Card
                                    key={inspection.id}
                                    className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer"
                                    onClick={() => setSelectedInspection(inspection)}
                                >
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between gap-3">
                                            <div className="flex items-start gap-3 flex-1 min-w-0">
                                                <div className={cn("p-2 rounded-lg mt-0.5 flex-shrink-0", cfg.color)}>
                                                    <Icon className="w-4 h-4" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                                        <span className="font-bold text-slate-900">
                                                            {inspection.vehicle_registration || vehicle?.registration_number || "Unknown"}
                                                        </span>
                                                        <Badge className={cn("text-xs", cfg.color)}>
                                                            <Icon className="w-3 h-3 mr-1" />{cfg.label}
                                                        </Badge>
                                                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded capitalize">
                                                            {inspection.inspection_type?.replace(/_/g, " ")}
                                                        </span>
                                                        {inspection.overall_condition && (
                                                            <span className={cn("text-xs font-medium capitalize", conditionColors[inspection.overall_condition])}>
                                                                {inspection.overall_condition}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {inspection.damage_notes && (
                                                        <p className="text-sm text-slate-600 line-clamp-1 mb-1">{inspection.damage_notes}</p>
                                                    )}
                                                    <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                                                        <span>By: {inspection.mechanic_name}</span>
                                                        {inspection.odometer && <span>{inspection.odometer.toLocaleString()} mi</span>}
                                                        {(inspection.photos?.length > 0 || inspection.videos?.length > 0) && (
                                                            <span className="flex items-center gap-1 text-blue-600">
                                                                <Camera className="w-3 h-3" />
                                                                {(inspection.photos?.length || 0) + (inspection.videos?.length || 0)} media
                                                            </span>
                                                        )}
                                                        {inspection.created_date && (
                                                            <span>{formatDistanceToNow(new Date(inspection.created_date), { addSuffix: true })}</span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <Button variant="outline" size="sm" className="flex-shrink-0">
                                                View
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                )}
            </div>

            <InspectionDetailModal
                inspection={selectedInspection}
                vehicles={vehicles}
                open={!!selectedInspection}
                onClose={() => setSelectedInspection(null)}
                onEdit={() => { setEditingInspection(selectedInspection); setSelectedInspection(null); }}
            />

            <EditInspectionModal
                inspection={editingInspection}
                open={!!editingInspection}
                onClose={() => setEditingInspection(null)}
                editorName={user?.full_name || user?.email || "Admin"}
            />
        </div>
    );
}