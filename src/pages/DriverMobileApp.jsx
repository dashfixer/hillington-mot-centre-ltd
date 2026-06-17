import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
    Home, Car, FileText, Map,
    MessageSquare, Bell, User, LogOut, AlertCircle, AlertTriangle, PoundSterling, Upload
} from "lucide-react";
import { cn } from "@/lib/utils";
import MobileVehicleInfo from "@/components/mobile/MobileVehicleInfo";
import MobileScheduleView from "@/components/mobile/MobileScheduleView";
import MobilePayments from "@/components/mobile/MobilePayments";
import MobileDocuments from "@/components/mobile/MobileDocuments";
import MobileSupport from "@/components/mobile/MobileSupport";
import MobileNotifications from "@/components/mobile/MobileNotifications";
import MobileChatbot from "@/components/mobile/MobileChatbot";
import TripInspectionForm from "@/components/mobile/TripInspectionForm";
import JobAssignmentWidget from "@/components/mobile/JobAssignmentWidget";
import EnhancedStatusUpdateWidget from "@/components/communication/EnhancedStatusUpdateWidget";
import DamageReportForm from "@/components/mobile/DamageReportForm";
import DriverPaymentHistory from "@/components/mobile/DriverPaymentHistory";
import DriverPerformanceBadge from "@/components/mobile/DriverPerformanceBadge";
import MobileMapView from "@/components/mobile/MobileMapView";

const Driver = base44.entities.Driver;

const navItems = [
    { id: "home", label: "Home", icon: Home },
    { id: "jobs", label: "Jobs", icon: Bell },
    { id: "payments", label: "Payments", icon: PoundSterling },
    { id: "report", label: "Report", icon: AlertTriangle },
    { id: "ai", label: "AI", icon: MessageSquare },
    { id: "documents", label: "Docs", icon: FileText }
];



export default function DriverMobileApp() {
    const [activeTab, setActiveTab] = useState("home");
    const [user, setUser] = useState(null);
    const [driver, setDriver] = useState(null);
    const [currentAssignment, setCurrentAssignment] = useState(null);
    const [vehicle, setVehicle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);
    const photoInputRef = useRef(null);

    useEffect(() => {
        const init = async () => {
            try {
                const currentUser = await base44.auth.me();
                setUser(currentUser);
                
                if (currentUser.role === 'admin') {
                    window.location.href = '/';
                    return;
                }

                // Use backend function to bypass RLS mismatch (driver entity id ≠ auth user id)
                const res = await base44.functions.invoke('getDriverAssignment', {});
                const data = res.data;
                if (data?.driver) {
                    setDriver(data.driver);
                    setCurrentAssignment(data.assignment);
                    setVehicle(data.vehicle);
                }
            } catch (error) {
                console.error("Auth error:", error);
                base44.auth.redirectToLogin();
            } finally {
                setLoading(false);
            }
        };
        init();
    }, []);

    const handlePhotoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setUploadingPhoto(true);
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
        await base44.entities.Driver.update(driver.id, { profile_photo: file_url });
        setDriver(prev => ({ ...prev, profile_photo: file_url }));
        setUploadingPhoto(false);
    };

    const { data: unreadNotifications = [] } = useQuery({
        queryKey: ['unread-notifications', driver?.id],
        queryFn: () => base44.entities.DriverNotification.filter({ 
            driver_id: driver.id, 
            is_read: false 
        }),
        enabled: !!driver?.id,
        refetchInterval: 30000
    });

    // Auto-refresh all data every 30 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            base44.functions.invoke('getDriverAssignment', {}).then(res => {
                const data = res.data;
                if (data?.driver) {
                    setDriver(data.driver);
                    setCurrentAssignment(data.assignment);
                    setVehicle(data.vehicle);
                }
            }).catch(() => {});
        }, 30000);
        return () => clearInterval(interval);
    }, []);





    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!driver) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
                <Card className="max-w-md w-full p-8 text-center">
                    <User className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <h2 className="text-xl font-bold mb-2">Driver Profile Not Found</h2>
                    <p className="text-slate-600 mb-4">
                        Your email ({user?.email}) is not associated with a driver profile.
                    </p>
                    <Button onClick={() => base44.auth.logout()}>Sign Out</Button>
                </Card>
            </div>
        );
    }

    if (driver.status === 'inactive') {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center p-4">
                <Card className="max-w-md w-full p-8 text-center border-2 border-amber-200">
                    <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                    <h2 className="text-xl font-bold mb-2">Account Inactive</h2>
                    <p className="text-slate-600 mb-4">
                        Your driver account is currently inactive.
                    </p>
                    <p className="text-sm text-slate-500 mb-6">
                        Please contact your fleet administrator for more information.
                    </p>
                    <Button onClick={() => base44.auth.logout()}>Sign Out</Button>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 pb-20">
            {/* Mobile Header */}
            <div className="bg-white border-b border-slate-200 sticky top-0 z-40">
                <div className="px-4 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <button type="button" onClick={() => photoInputRef.current?.click()} className="block">
                                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-blue-600 flex items-center justify-center">
                                        {driver.profile_photo
                                            ? <img src={driver.profile_photo} alt={driver.full_name} className="w-full h-full object-cover" />
                                            : <User className="w-5 h-5 text-white" />}
                                    </div>
                                    <span className="absolute -bottom-1 -right-1 bg-white border border-slate-200 rounded-full p-0.5">
                                        {uploadingPhoto
                                            ? <div className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                            : <Upload className="w-2.5 h-2.5 text-slate-500" />}
                                    </span>
                                </button>
                                <input ref={photoInputRef} type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
                            </div>
                            <div>
                                <h1 className="font-bold text-slate-900">Driver App</h1>
                                <p className="text-xs text-slate-500">{driver.full_name}</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setActiveTab("notifications")}
                                className="relative p-2 rounded-full hover:bg-slate-100"
                            >
                                <Bell className="w-5 h-5 text-slate-600" />
                                {unreadNotifications.length > 0 && (
                                    <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full"></span>
                                )}
                            </button>
                            <button
                                onClick={() => base44.auth.logout()}
                                className="p-2 rounded-full hover:bg-slate-100"
                            >
                                <LogOut className="w-5 h-5 text-slate-600" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Content */}
            <div className={cn("max-w-2xl mx-auto", (activeTab === "ai" || activeTab === "map") ? "h-[calc(100vh-8rem)]" : "px-4 py-6 space-y-4")}>
                {activeTab === "home" && (
                    <>
                        {/* Profile Photo Section */}
                        <Card>
                            <CardContent className="pt-4 pb-4">
                                <div className="flex items-center gap-4">
                                    <div className="w-16 h-16 rounded-full overflow-hidden bg-blue-600 flex items-center justify-center flex-shrink-0">
                                        {driver.profile_photo
                                            ? <img src={driver.profile_photo} alt={driver.full_name} className="w-full h-full object-cover" />
                                            : <User className="w-8 h-8 text-white" />}
                                    </div>
                                    <div className="flex-1">
                                        <p className="font-semibold text-slate-900">{driver.full_name}</p>
                                        <p className="text-sm text-slate-500 mb-2">{driver.email}</p>
                                        <button
                                            type="button"
                                            onClick={() => photoInputRef.current?.click()}
                                            disabled={uploadingPhoto}
                                            className="flex items-center gap-1.5 text-sm text-blue-600 font-medium hover:text-blue-700 disabled:opacity-50"
                                        >
                                            <Upload className="w-4 h-4" />
                                            {uploadingPhoto ? "Uploading..." : "Upload Profile Photo"}
                                        </button>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                        <DriverPerformanceBadge driver={driver} />
                        <MobileVehicleInfo driver={driver} vehicle={vehicle} currentAssignment={currentAssignment} />
                        {vehicle && <EnhancedStatusUpdateWidget driver={driver} vehicle={vehicle} />}
                        {vehicle && (
                            <Tabs defaultValue="pre-trip" className="w-full">
                                <TabsList className="grid w-full grid-cols-2">
                                    <TabsTrigger value="pre-trip">Pre-Trip Check</TabsTrigger>
                                    <TabsTrigger value="post-trip">Post-Trip Check</TabsTrigger>
                                </TabsList>
                                <TabsContent value="pre-trip" className="mt-4">
                                    <TripInspectionForm 
                                        driver={driver} 
                                        vehicle={vehicle} 
                                        type="pre_trip"
                                        onComplete={() => setActiveTab("jobs")}
                                    />
                                </TabsContent>
                                <TabsContent value="post-trip" className="mt-4">
                                    <TripInspectionForm 
                                        driver={driver} 
                                        vehicle={vehicle} 
                                        type="post_trip"
                                        onComplete={() => null}
                                    />
                                </TabsContent>
                            </Tabs>
                        )}
                    </>
                )}
                {activeTab === "jobs" && <JobAssignmentWidget driver={driver} />}
                {activeTab === "map" && <MobileMapView driver={driver} vehicle={vehicle} />}
                {activeTab === "report" && <DamageReportForm driver={driver} vehicle={vehicle} />}
                {activeTab === "ai" && <MobileChatbot driver={driver} vehicle={vehicle} />}
                {activeTab === "payments" && <DriverPaymentHistory driver={driver} />}
                {activeTab === "documents" && <MobileDocuments driver={driver} />}
                {activeTab === "notifications" && <MobileNotifications driver={driver} />}
            </div>

            {/* Bottom Navigation */}
            <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 z-50">
                <div className="flex items-center justify-around px-1 py-2">
                    {navItems.map(item => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;
                        return (
                            <button
                                key={item.id}
                                onClick={() => setActiveTab(item.id)}
                                className={cn(
                                    "flex flex-col items-center gap-1 px-2 py-2 rounded-xl transition-colors flex-1",
                                    isActive 
                                        ? "bg-blue-600 text-white" 
                                        : "text-slate-600 hover:bg-slate-100"
                                )}
                            >
                                <Icon className="w-5 h-5" />
                                <span className="text-xs font-medium">{item.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}