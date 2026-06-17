import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { 
    Activity, MapPin, Navigation, Loader2, CheckCircle2
} from "lucide-react";
import { toast } from "sonner";

export default function EnhancedStatusUpdateWidget({ driver, vehicle }) {
    const queryClient = useQueryClient();
    const [status, setStatus] = useState("available");
    const [location, setLocation] = useState("");
    const [autoLocation, setAutoLocation] = useState(false);
    const [coordinates, setCoordinates] = useState(null);

    // Auto-get GPS on mount
    useEffect(() => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const coords = `${position.coords.latitude},${position.coords.longitude}`;
                    setCoordinates(coords);
                    setLocation(coords);
                },
                () => {} // silent fail
            );
        }
    }, []);

    // Silently ping GPS location every 2 minutes while driver is active
    useEffect(() => {
        if (!driver?.id || status === "offline") return;
        const ping = () => {
            if (!navigator.geolocation) return;
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude, accuracy } = position.coords;
                    const coords = `${latitude},${longitude}`;
                    setCoordinates(coords);
                    setLocation(coords);
                    const now = new Date().toISOString();
                    // Write to real-time location log (map source)
                    await base44.entities.DriverLocation.create({
                        driver_id: driver.id,
                        driver_name: driver.full_name,
                        vehicle_id: vehicle?.id || null,
                        vehicle_registration: vehicle?.registration_number || null,
                        latitude,
                        longitude,
                        accuracy,
                        status,
                        pinged_at: now
                    });
                    // Write to history log for movement pattern tracking
                    await base44.entities.DriverStatusHistory.create({
                        driver_id: driver.id,
                        driver_name: driver.full_name,
                        vehicle_id: vehicle?.id || null,
                        vehicle_registration: vehicle?.registration_number || null,
                        status,
                        latitude,
                        longitude,
                        accuracy,
                        source: "auto_ping",
                        recorded_at: now
                    });
                    queryClient.invalidateQueries(['driver-locations']);
                },
                () => {} // silent fail
            );
        };
        ping(); // ping immediately on mount/status change
        const interval = setInterval(ping, 2 * 60 * 1000);
        return () => clearInterval(interval);
    }, [driver?.id, status]);

    useEffect(() => {
        if (autoLocation && navigator.geolocation) {
            const watchId = navigator.geolocation.watchPosition(
                (position) => {
                    const coords = `${position.coords.latitude},${position.coords.longitude}`;
                    setCoordinates(coords);
                    setLocation(coords);
                },
                (error) => {
                    console.error("Location error:", error);
                    setAutoLocation(false);
                }
            );

            return () => navigator.geolocation.clearWatch(watchId);
        }
    }, [autoLocation]);

    const updateStatusMutation = useMutation({
        mutationFn: async (statusData) => {
            const now = new Date().toISOString();
            const coordStr = statusData.location || "";
            const parts = coordStr.split(",").map(Number);
            const lat = parts.length === 2 && !isNaN(parts[0]) ? parts[0] : null;
            const lng = parts.length === 2 && !isNaN(parts[1]) ? parts[1] : null;

            // Write to DriverStatusUpdate (existing system)
            await base44.entities.DriverStatusUpdate.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                vehicle_id: vehicle?.id,
                vehicle_registration: vehicle?.registration_number,
                timestamp: now,
                ...statusData
            });

            // Also write a DriverLocation GPS ping so the map shows the driver immediately
            if (lat !== null && lng !== null) {
                await base44.entities.DriverLocation.create({
                    driver_id: driver.id,
                    driver_name: driver.full_name,
                    vehicle_id: vehicle?.id || null,
                    vehicle_registration: vehicle?.registration_number || null,
                    latitude: lat,
                    longitude: lng,
                    status: statusData.status,
                    pinged_at: now
                });
            }

            // Write to history log
            await base44.entities.DriverStatusHistory.create({
                driver_id: driver.id,
                driver_name: driver.full_name,
                vehicle_id: vehicle?.id || null,
                vehicle_registration: vehicle?.registration_number || null,
                status: statusData.status,
                latitude: lat,
                longitude: lng,
                location_label: lat === null ? (statusData.location || null) : null,
                source: "manual",
                recorded_at: now
            });
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['driver-locations']);
            queryClient.invalidateQueries(['driver-location-pings']);
            queryClient.invalidateQueries(['driver-status-updates-map']);
            toast.success("Status updated");
        },
        onError: () => {
            toast.error("Failed to update status");
        }
    });

    const handleStatusUpdate = (overrideStatus) => {
        updateStatusMutation.mutate({
            status: overrideStatus ?? status,
            location: coordinates || location || null,
            notes: ""
        });
    };

    // Auto-submit immediately when driver taps a status button
    const handleStatusSelect = (newStatus) => {
        setStatus(newStatus);
        handleStatusUpdate(newStatus);
    };

    const getCurrentLocation = () => {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const coords = `${position.coords.latitude},${position.coords.longitude}`;
                    setCoordinates(coords);
                    setLocation(coords);
                    toast.success("Location captured");
                },
                () => {
                    toast.error("Could not get location");
                }
            );
        } else {
            toast.error("Geolocation not supported");
        }
    };

    const statuses = [
        { value: "available", label: "Available", color: "bg-green-100 text-green-700" },
        { value: "en_route", label: "En Route", color: "bg-blue-100 text-blue-700" },
        { value: "arrived", label: "Arrived", color: "bg-indigo-100 text-indigo-700" },
        { value: "on_job", label: "On Job", color: "bg-purple-100 text-purple-700" },
        { value: "break", label: "Break", color: "bg-amber-100 text-amber-700" },
        { value: "completed", label: "Completed", color: "bg-teal-100 text-teal-700" },
        { value: "offline", label: "Offline", color: "bg-slate-100 text-slate-700" }
    ];

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Activity className="w-5 h-5 text-blue-600" />
                    Update Status & Location
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <Label>Current Status</Label>
                    <div className="grid grid-cols-2 gap-2">
                        {statuses.map(s => (
                            <button
                                key={s.value}
                                type="button"
                                onClick={() => handleStatusSelect(s.value)}
                                disabled={updateStatusMutation.isPending}
                                className={`p-3 rounded-lg border-2 transition-all ${
                                    status === s.value 
                                        ? `${s.color} border-current` 
                                        : 'border-slate-200 hover:border-slate-300'
                                }`}
                            >
                                <span className="text-sm font-medium">{s.label}</span>
                                {status === s.value && updateStatusMutation.isPending && (
                                    <span className="block text-xs opacity-60 mt-0.5">Saving...</span>
                                )}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-2">
                    <Label>Location</Label>
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Enter location or address"
                            className="flex-1 border rounded-md p-2 text-sm"
                            disabled={autoLocation}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={getCurrentLocation}
                            disabled={autoLocation}
                        >
                            <MapPin className="w-4 h-4" />
                        </Button>
                    </div>
                    
                    <label className="flex items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            checked={autoLocation}
                            onChange={(e) => setAutoLocation(e.target.checked)}
                            className="w-4 h-4"
                        />
                        <span>Auto-track location (GPS)</span>
                        {autoLocation && coordinates && (
                            <Badge variant="outline" className="text-xs">
                                <Navigation className="w-3 h-3 mr-1" />
                                Tracking
                            </Badge>
                        )}
                    </label>
                </div>

                <Button
                    onClick={handleStatusUpdate}
                    disabled={updateStatusMutation.isPending}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    size="lg"
                >
                    {updateStatusMutation.isPending ? (
                        <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Updating...
                        </>
                    ) : (
                        <>
                            <CheckCircle2 className="w-5 h-5 mr-2" />
                            Update Status
                        </>
                    )}
                </Button>

                {coordinates && (
                    <p className="text-xs text-slate-500 text-center">
                        GPS: {coordinates}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}