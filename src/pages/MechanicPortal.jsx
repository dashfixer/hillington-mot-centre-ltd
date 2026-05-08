import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Wrench, Car, ClipboardList, LogOut, User, AlertTriangle,
    CheckCircle, Clock, Camera, Eye, Pencil
} from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import { cn } from "@/lib/utils";
import WalkAroundForm from "@/components/mechanic/WalkAroundForm";
import EditInspectionModal from "@/components/mechanic/EditInspectionModal";
import MechanicAIAssistant from "@/components/mechanic/MechanicAIAssistant";

export default function MechanicPortal() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [selectedInspection, setSelectedInspection] = useState(null);
    const [editingInspection, setEditingInspection] = useState(null);

    useEffect(() => {
        base44.auth.me().then(u => {
            if (u.role === 'admin') {
                window.location.href = '/AdminDashboard';
                return;
            }
            if (u.role !== 'mechanic') {
                base44.auth.redirectToLogin();
                return;
            }
            setUser(u);
            setLoading(false);
        }).catch(() => {
            base44.auth.redirectToLogin();
        });
    }, []);

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles-mechanic'],
        queryFn: () => base44.entities.Vehicle.list('-created_date'),
        enabled: !!user
    });

    const { data: myInspections = [] } = useQuery({
        queryKey: ['walk-arounds', user?.email],
        queryFn: () => base44.entities.VehicleWalkAround.filter({ mechanic_email: user.email }, '-created_date', 50),
        enabled: !!user
    });

    const { data: allInspections = [] } = useQuery({
        queryKey: ['walk-arounds-all'],
        queryFn: () => base44.entities.VehicleWalkAround.list('-created_date', 100),
        enabled: !!user
    });

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-900 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white"></div>
            </div>
        );
    }

    const statusConfig = {
        completed: { label: "Completed", color: "bg-green-100 text-green-700", icon: CheckCircle },
        action_required: { label: "Action Required", color: "bg-red-100 text-red-700", icon: AlertTriangle },
        pending_review: { label: "Pending Review", color: "bg-amber-100 text-amber-700", icon: Clock }
    };

    const conditionColors = {
        good: "text-green-600", fair: "text-yellow-600", poor: "text-orange-600", critical: "text-red-600"
    };

    const tyreColor = { good: "text-green-600", wear: "text-amber-600", replace: "text-red-600" };

    const InspectionCard = ({ inspection }) => {
        const cfg = statusConfig[inspection.status] || statusConfig.completed;
        const Icon = cfg.icon;
        const vehicle = vehicles.find(v => v.id === inspection.vehicle_id);
        return (
            <Card className="border-0 shadow-sm hover:shadow-md transition-all cursor-pointer" onClick={() => setSelectedInspection(inspection)}>
                <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                        <div>
                            <p className="font-bold text-slate-900">{inspection.vehicle_registration || vehicle?.registration_number || "Unknown"}</p>
                            <p className="text-xs text-slate-500">{vehicle?.make} {vehicle?.model}</p>
                        </div>
                        <Badge className={cn("text-xs", cfg.color)}>
                            <Icon className="w-3 h-3 mr-1" />
                            {cfg.label}
                        </Badge>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded capitalize">
                            {inspection.inspection_type?.replace("_", " ")}
                        </span>
                        <span className={cn("text-xs font-medium capitalize", conditionColors[inspection.overall_condition])}>
                            {inspection.overall_condition}
                        </span>
                        {(inspection.photos?.length > 0 || inspection.videos?.length > 0) && (
                            <span className="text-xs text-blue-600 flex items-center gap-1">
                                <Camera className="w-3 h-3" />
                                {(inspection.photos?.length || 0) + (inspection.videos?.length || 0)} media
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                        {inspection.mechanic_name} · {inspection.created_date ? formatDistanceToNow(new Date(inspection.created_date), { addSuffix: true }) : ""}
                    </p>
                </CardContent>
            </Card>
        );
    };

    // Inspection Detail Modal
    if (selectedInspection) {
        const vehicle = vehicles.find(v => v.id === selectedInspection.vehicle_id);
        const cfg = statusConfig[selectedInspection.status] || statusConfig.completed;
        const Icon = cfg.icon;
        return (
            <div className="min-h-screen bg-slate-50 p-4">
                <div className="max-w-2xl mx-auto">
                    <div className="flex items-center justify-between mb-4">
                        <Button variant="ghost" onClick={() => setSelectedInspection(null)}>← Back</Button>
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => { setEditingInspection(selectedInspection); setSelectedInspection(null); }}>
                            <Pencil className="w-3.5 h-3.5" />Edit Report
                        </Button>
                    </div>
                    <Card className="border-0 shadow-lg">
                        <CardHeader className="bg-slate-800 text-white rounded-t-xl">
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle>{selectedInspection.vehicle_registration}</CardTitle>
                                    <p className="text-slate-300 text-sm">{vehicle?.make} {vehicle?.model}</p>
                                </div>
                                <Badge className={cn("text-xs", cfg.color)}>
                                    <Icon className="w-3 h-3 mr-1" />
                                    {cfg.label}
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="p-5 space-y-4">
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div><p className="text-slate-500">Mechanic</p><p className="font-medium">{selectedInspection.mechanic_name}</p></div>
                                <div><p className="text-slate-500">Type</p><p className="font-medium capitalize">{selectedInspection.inspection_type?.replace("_", " ")}</p></div>
                                <div><p className="text-slate-500">Overall Condition</p><p className={cn("font-bold capitalize", conditionColors[selectedInspection.overall_condition])}>{selectedInspection.overall_condition}</p></div>
                                {selectedInspection.odometer && <div><p className="text-slate-500">Odometer</p><p className="font-medium">{selectedInspection.odometer.toLocaleString()} mi</p></div>}
                                {selectedInspection.created_date && <div className="col-span-2"><p className="text-slate-500">Submitted</p><p className="font-medium">{format(new Date(selectedInspection.created_date), "dd MMM yyyy HH:mm")}</p></div>}
                            {selectedInspection.last_edited_at && (
                                <div className="col-span-2 bg-blue-50 p-2 rounded-lg">
                                    <p className="text-xs text-blue-500">Last Edited</p>
                                    <p className="font-medium text-blue-800 text-sm">{format(new Date(selectedInspection.last_edited_at), "dd MMM yyyy HH:mm")} by {selectedInspection.last_edited_by}</p>
                                </div>
                            )}
                            </div>

                            {/* Tyres */}
                            <div>
                                <p className="text-sm font-semibold text-slate-700 mb-2">Tyre Conditions</p>
                                <div className="grid grid-cols-2 gap-2">
                                    {[["tyre_front_left", "FL"], ["tyre_front_right", "FR"], ["tyre_rear_left", "RL"], ["tyre_rear_right", "RR"]].map(([key, label]) => (
                                        <div key={key} className="flex items-center justify-between p-2 bg-slate-50 rounded">
                                            <span className="text-xs text-slate-500">{label}</span>
                                            <span className={cn("text-xs font-bold capitalize", tyreColor[selectedInspection[key]])}>{selectedInspection[key]}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {selectedInspection.damage_notes && (
                                <div><p className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-1"><AlertTriangle className="w-4 h-4 text-amber-500" />Damage / Issues</p>
                                    <p className="text-sm text-slate-600 bg-amber-50 p-3 rounded-lg">{selectedInspection.damage_notes}</p></div>
                            )}
                            {selectedInspection.service_notes && (
                                <div><p className="text-sm font-semibold text-slate-700 mb-1">Service Notes</p>
                                    <p className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">{selectedInspection.service_notes}</p></div>
                            )}

                            {selectedInspection.photos?.length > 0 && (
                                <div>
                                    <p className="text-sm font-semibold text-slate-700 mb-2">Photos ({selectedInspection.photos.length})</p>
                                    <div className="grid grid-cols-3 gap-2">
                                        {selectedInspection.photos.map((url, i) => (
                                            <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                                                <img src={url} alt="" className="w-full h-24 object-cover rounded-lg border hover:opacity-80 transition-opacity" />
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {selectedInspection.videos?.length > 0 && (
                                <div>
                                    <p className="text-sm font-semibold text-slate-700 mb-2">Videos ({selectedInspection.videos.length})</p>
                                    <div className="grid grid-cols-2 gap-2">
                                        {selectedInspection.videos.map((url, i) => (
                                            <video key={i} src={url} controls className="w-full rounded-lg border" />
                                        ))}
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Header */}
            <div className="bg-slate-900 text-white px-4 py-4 sticky top-0 z-40">
                <div className="max-w-3xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-slate-700 rounded-xl">
                            <Wrench className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="font-bold">Mechanic Portal</h1>
                            <p className="text-xs text-slate-400">{user?.full_name}</p>
                        </div>
                    </div>
                    <button onClick={() => base44.auth.logout()} className="p-2 rounded-full hover:bg-slate-700 transition-colors">
                        <LogOut className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="max-w-3xl mx-auto px-4 py-6">
                {/* Stats */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                    <Card className="border-0 shadow-sm text-center p-4">
                        <p className="text-2xl font-bold text-slate-900">{myInspections.length}</p>
                        <p className="text-xs text-slate-500">My Inspections</p>
                    </Card>
                    <Card className="border-0 shadow-sm text-center p-4">
                        <p className="text-2xl font-bold text-red-600">{myInspections.filter(i => i.status === "action_required").length}</p>
                        <p className="text-xs text-slate-500">Action Required</p>
                    </Card>
                    <Card className="border-0 shadow-sm text-center p-4">
                        <p className="text-2xl font-bold text-slate-900">{vehicles.length}</p>
                        <p className="text-xs text-slate-500">Fleet Vehicles</p>
                    </Card>
                </div>

                <Tabs defaultValue="new">
                    <TabsList className="grid w-full grid-cols-4 mb-6">
                        <TabsTrigger value="new">New Inspection</TabsTrigger>
                        <TabsTrigger value="mine">My Reports</TabsTrigger>
                        <TabsTrigger value="all">All Reports</TabsTrigger>
                        <TabsTrigger value="ai">AI Assistant</TabsTrigger>
                    </TabsList>

                    <TabsContent value="new">
                        <WalkAroundForm vehicles={vehicles} mechanic={user} />
                    </TabsContent>

                    <TabsContent value="mine">
                        {myInspections.length === 0 ? (
                            <Card className="border-0 shadow-sm p-12 text-center">
                                <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                <p className="text-slate-500">No inspections submitted yet</p>
                            </Card>
                        ) : (
                            <div className="space-y-3">
                                {myInspections.map(i => <InspectionCard key={i.id} inspection={i} />)}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="all">
                        {allInspections.length === 0 ? (
                            <Card className="border-0 shadow-sm p-12 text-center">
                                <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                <p className="text-slate-500">No inspections on record</p>
                            </Card>
                        ) : (
                            <div className="space-y-3">
                                {allInspections.map(i => <InspectionCard key={i.id} inspection={i} />)}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="ai">
                        <MechanicAIAssistant mechanic={user} />
                    </TabsContent>
                </Tabs>
            </div>

            <EditInspectionModal
                inspection={editingInspection}
                open={!!editingInspection}
                onClose={() => setEditingInspection(null)}
                editorName={user?.full_name || user?.email || "Mechanic"}
            />
        </div>
    );
}