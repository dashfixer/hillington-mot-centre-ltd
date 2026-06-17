import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Car, User, RefreshCw, Building2, Wifi, WifiOff, Gauge } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

const STATUS_COLORS = {
    available: "#16a34a",
    en_route: "#2563eb",
    arrived: "#4f46e5",
    on_job: "#d97706",
    break: "#64748b",
    completed: "#0d9488",
    offline: "#9ca3af"
};

const STATUS_LABELS = {
    available: "Available",
    en_route: "En Route",
    arrived: "Arrived",
    on_job: "On Job",
    break: "Break",
    completed: "Completed",
    offline: "Offline"
};

const STATUS_BADGE = {
    available: "bg-green-100 text-green-700",
    en_route: "bg-blue-100 text-blue-700",
    arrived: "bg-indigo-100 text-indigo-700",
    on_job: "bg-amber-100 text-amber-700",
    break: "bg-slate-100 text-slate-700",
    completed: "bg-teal-100 text-teal-700",
    offline: "bg-gray-100 text-gray-500"
};

const TRAIL_COLORS = [
    "#2563eb", "#16a34a", "#d97706", "#dc2626", "#7c3aed",
    "#0d9488", "#db2777", "#ea580c", "#65a30d", "#0284c7"
];

function createDriverIcon(status) {
    const color = STATUS_COLORS[status] || "#64748b";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">
        <circle cx="18" cy="18" r="16" fill="${color}" stroke="white" stroke-width="3"/>
        <path d="M10 18 Q10 12 18 12 Q26 12 26 18 L24 22 H12 Z" fill="white" opacity="0.9"/>
        <circle cx="13" cy="23" r="2.5" fill="${color}"/>
        <circle cx="23" cy="23" r="2.5" fill="${color}"/>
        <rect x="12" y="19" width="12" height="5" rx="1" fill="white" opacity="0.9"/>
        <polygon points="18,36 13,28 23,28" fill="${color}"/>
    </svg>`;
    return new L.Icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(svg),
        iconSize: [36, 44],
        iconAnchor: [18, 44],
        popupAnchor: [0, -44]
    });
}

const baseIcon = new L.Icon({
    iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="36" height="44" viewBox="0 0 36 44">
        <circle cx="18" cy="18" r="16" fill="#1e293b" stroke="white" stroke-width="3"/>
        <rect x="10" y="10" width="16" height="16" rx="2" fill="white" opacity="0.9"/>
        <rect x="14" y="18" width="4" height="8" fill="#1e293b"/>
        <rect x="13" y="13" width="5" height="4" rx="1" fill="#1e293b"/>
        <rect x="18" y="13" width="5" height="4" rx="1" fill="#1e293b"/>
        <polygon points="18,36 13,28 23,28" fill="#1e293b"/>
    </svg>`),
    iconSize: [36, 44],
    iconAnchor: [18, 44],
    popupAnchor: [0, -44]
});

const BASE_LOCATION = {
    coords: [55.8671, -4.3481],
    name: "Hillington MOT Centre Ltd",
    address: "5 Queensberry Avenue, Hillington, G52 4NL"
};

function MapBounds({ points }) {
    const map = useMap();
    useEffect(() => {
        if (points.length > 0) {
            const bounds = L.latLngBounds([BASE_LOCATION.coords, ...points]);
            map.fitBounds(bounds, { padding: [50, 50] });
        }
    }, [points.length]);
    return null;
}

// Haversine distance in km
function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Calculate avg speed in mph from a sorted array of pings
function calcAvgSpeedMph(pings) {
    if (pings.length < 2) return null;
    let totalDist = 0;
    let totalTimeSec = 0;
    for (let i = 1; i < pings.length; i++) {
        const p1 = pings[i - 1];
        const p2 = pings[i];
        const dist = haversineKm(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
        const timeSec = (new Date(p2.pinged_at) - new Date(p1.pinged_at)) / 1000;
        if (timeSec > 0 && timeSec < 3600) { // ignore gaps > 1hr
            totalDist += dist;
            totalTimeSec += timeSec;
        }
    }
    if (totalTimeSec === 0) return null;
    const kmph = (totalDist / totalTimeSec) * 3600;
    return Math.round(kmph * 0.621371); // to mph
}

function staleness(ts) {
    if (!ts) return null;
    const mins = Math.floor((Date.now() - new Date(ts)) / 60000);
    if (mins < 2) return { label: "Just now", color: "text-green-600" };
    if (mins < 10) return { label: `${mins}m ago`, color: "text-green-600" };
    if (mins < 60) return { label: `${mins}m ago`, color: "text-amber-500" };
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return { label: `${hrs}h ago`, color: "text-orange-500" };
    return { label: `${Math.floor(hrs / 24)}d ago`, color: "text-red-500" };
}

export default function DriverLocationMap({ drivers, vehicles }) {
    const [liveUpdate, setLiveUpdate] = useState(true);
    const [showTrails, setShowTrails] = useState(true);
    const [onlineOnly, setOnlineOnly] = useState(false);

    const CUTOFF_24H = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const CUTOFF_6H  = new Date(Date.now() - 6 * 60 * 60 * 1000);

    // Fetch last 24h of GPS pings (for trails + latest position)
    const { data: allPings = [], refetch, dataUpdatedAt, isFetching } = useQuery({
        queryKey: ['driver-location-pings'],
        queryFn: () => base44.entities.DriverLocation.list('-pinged_at', 2000),
        refetchInterval: liveUpdate ? 5000 : false,
        staleTime: 2000
    });

    // Also fetch recent manual status updates (to show drivers without GPS pings)
    const queryClient = useQueryClient();
    const { data: recentStatusUpdates = [] } = useQuery({
        queryKey: ['driver-status-updates-map'],
        queryFn: () => base44.entities.DriverStatusUpdate.list('-created_date', 200),
        refetchInterval: liveUpdate ? 5000 : false,
        staleTime: 2000
    });

    // Real-time subscription — invalidate immediately when any driver updates their status
    useEffect(() => {
        const unsub = base44.entities.DriverStatusUpdate.subscribe(() => {
            queryClient.invalidateQueries({ queryKey: ['driver-status-updates-map'] });
            queryClient.invalidateQueries({ queryKey: ['driver-online-status'] });
        });
        return unsub;
    }, [queryClient]);

    // Filter to last 24h only, must have valid coords
    const recentPings = allPings.filter(p => {
        const ts = new Date(p.pinged_at || p.created_date);
        return ts >= CUTOFF_24H && p.latitude && p.longitude;
    });

    // Group pings by driver_id, sorted oldest→newest
    const pingsByDriver = {};
    recentPings.forEach(p => {
        if (!pingsByDriver[p.driver_id]) pingsByDriver[p.driver_id] = [];
        pingsByDriver[p.driver_id].push(p);
    });
    Object.values(pingsByDriver).forEach(arr => arr.sort((a, b) => new Date(a.pinged_at) - new Date(b.pinged_at)));

    // Build latest manual status per driver FIRST (used below in both ping + no-GPS paths)
    const latestStatusByDriver = {};
    recentStatusUpdates.forEach(u => {
        const ts = u.timestamp || u.created_date;
        if (!latestStatusByDriver[u.driver_id] || new Date(ts) > new Date(latestStatusByDriver[u.driver_id].ts)) {
            latestStatusByDriver[u.driver_id] = { ...u, ts };
        }
    });

    // Build per-driver summary (latest ping + trail + speed)
    // Operational status comes from whichever is more recent: manual DriverStatusUpdate or GPS ping
    const driverSummariesFromPings = Object.entries(pingsByDriver).map(([driverId, pings], idx) => {
        const latestPing = pings[pings.length - 1];
        const driver = drivers.find(d => d.id === driverId);

        // Check if there's a more recent manual status update than the latest GPS ping
        const manualUpdate = latestStatusByDriver[driverId];
        const pingTs = new Date(latestPing.pinged_at || latestPing.created_date);
        const manualTs = manualUpdate ? new Date(manualUpdate.ts) : null;
        const useManualStatus = manualTs && manualTs > pingTs;

        const operationalStatus = useManualStatus ? manualUpdate.status : latestPing.status;
        const statusTs = useManualStatus ? manualUpdate.ts : (latestPing.pinged_at || latestPing.created_date);

        const vehicleId = useManualStatus ? (manualUpdate.vehicle_id || latestPing.vehicle_id) : latestPing.vehicle_id;
        const vehicle = vehicles.find(v => v.id === vehicleId);
        const trailPings = pings.filter(p => new Date(p.pinged_at) >= CUTOFF_6H);
        const trail = trailPings.map(p => [p.latitude, p.longitude]);
        const avgSpeed = calcAvgSpeedMph(trailPings.length > 1 ? trailPings : pings);
        const age = staleness(statusTs);
        return {
            driverId,
            driver: driver || { full_name: latestPing.driver_name || "Unknown Driver", id: driverId },
            vehicle,
            latestPing: { ...latestPing, status: operationalStatus },
            trail,
            avgSpeed,
            age,
            trailColor: TRAIL_COLORS[idx % TRAIL_COLORS.length],
            coords: [latestPing.latitude, latestPing.longitude],
            hasGps: true,
            statusSource: useManualStatus ? "manual" : "gps"
        };
    });

    // Find drivers with recent status updates (last 24h, not offline) but no GPS pings
    const pingDriverIds = new Set(Object.keys(pingsByDriver));
    const statusOnlyDrivers = Object.entries(latestStatusByDriver)
        .filter(([driverId, u]) => 
            !pingDriverIds.has(driverId) && 
            u.status !== 'offline' && 
            new Date(u.ts) > CUTOFF_24H
        )
        .map(([driverId, u], idx) => {
            const driver = drivers.find(d => d.id === driverId);
            const vehicle = vehicles.find(v => v.id === u.vehicle_id);
            const age = staleness(u.ts);
            return {
                driverId,
                driver: driver || { full_name: u.driver_name || "Unknown Driver", id: driverId },
                vehicle,
                latestPing: { status: u.status, pinged_at: u.ts },
                trail: [],
                avgSpeed: null,
                age,
                trailColor: TRAIL_COLORS[(driverSummariesFromPings.length + idx) % TRAIL_COLORS.length],
                coords: BASE_LOCATION.coords, // show at base if no GPS
                hasGps: false
            };
        });

    const driverSummaries = [...driverSummariesFromPings, ...statusOnlyDrivers];

    // "Online" = any non-offline operational status
    const ONLINE_STATUSES = new Set(['available', 'en_route', 'arrived', 'on_job', 'break', 'completed']);
    const displayed = onlineOnly
        ? driverSummaries.filter(d => ONLINE_STATUSES.has(d.latestPing.status))
        : driverSummaries;

    const allLatestCoords = displayed.map(d => d.coords);

    // Build today's sign-in list from GPS pings + manual status updates
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayPings = allPings.filter(p => new Date(p.pinged_at || p.created_date) >= todayStart);

    const signIns = {};

    // From GPS pings: earliest available ping today
    todayPings.forEach(p => {
        if (p.status === 'available') {
            const ts = new Date(p.pinged_at || p.created_date);
            if (!signIns[p.driver_id] || ts < signIns[p.driver_id].ts) {
                signIns[p.driver_id] = {
                    ts,
                    name: p.driver_name || drivers.find(d => d.id === p.driver_id)?.full_name || "Unknown",
                };
            }
        }
    });

    // From manual status updates: include any driver who had any non-offline update today
    recentStatusUpdates.forEach(u => {
        const ts = new Date(u.timestamp || u.created_date);
        if (ts >= todayStart && u.status !== 'offline') {
            // Use earliest today entry as the sign-in time
            if (!signIns[u.driver_id] || ts < signIns[u.driver_id].ts) {
                signIns[u.driver_id] = {
                    ts,
                    name: u.driver_name || drivers.find(d => d.id === u.driver_id)?.full_name || "Unknown",
                };
            }
        }
    });

    // Latest status per driver (GPS pings + manual updates combined)
    const latestTodayStatus = {};
    todayPings.forEach(p => {
        const ts = new Date(p.pinged_at || p.created_date);
        if (!latestTodayStatus[p.driver_id] || ts > latestTodayStatus[p.driver_id].ts) {
            latestTodayStatus[p.driver_id] = { ts, status: p.status };
        }
    });
    recentStatusUpdates.forEach(u => {
        const ts = new Date(u.timestamp || u.created_date);
        if (!latestTodayStatus[u.driver_id] || ts > latestTodayStatus[u.driver_id].ts) {
            latestTodayStatus[u.driver_id] = { ts, status: u.status };
        }
    });

    const signInList = Object.entries(signIns)
        .map(([driverId, info]) => ({
            driverId,
            name: info.name,
            signInTime: info.ts,
            currentStatus: latestTodayStatus[driverId]?.status || 'available'
        }))
        .filter(s => s.currentStatus !== 'offline')
        .sort((a, b) => a.signInTime - b.signInTime);

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-blue-600" />
                        Live Driver Tracking
                        <Badge className="bg-blue-100 text-blue-700 font-normal">
                            {displayed.length}{onlineOnly ? " online" : " active"}
                        </Badge>
                    </CardTitle>
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            onClick={() => setOnlineOnly(v => !v)}
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-colors ${onlineOnly ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                        >
                            {onlineOnly ? "Online Only" : "All Drivers"}
                        </button>
                        <button
                            onClick={() => setShowTrails(v => !v)}
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-colors ${showTrails ? 'bg-indigo-50 border-indigo-200 text-indigo-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                        >
                            {showTrails ? "Trails: On" : "Trails: Off"}
                        </button>
                        <button
                            onClick={() => setLiveUpdate(v => !v)}
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-colors ${liveUpdate ? 'bg-green-50 border-green-200 text-green-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                        >
                            {liveUpdate ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                            {liveUpdate ? "Live" : "Paused"}
                        </button>
                        <Button size="sm" variant="outline" onClick={refetch} disabled={isFetching}>
                            <RefreshCw className={`w-4 h-4 mr-1 ${isFetching ? 'animate-spin' : ''}`} />
                            {isFetching ? 'Refreshing...' : 'Refresh'}
                        </Button>
                    </div>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                    Showing last 24h of pings · Trails show last 6h · Speed calculated from GPS intervals
                    {dataUpdatedAt && ` · Updated ${formatDistanceToNow(new Date(dataUpdatedAt), { addSuffix: true })}`}
                    {liveUpdate && " · Auto-refreshes every 10s"}
                </p>
            </CardHeader>
            <CardContent>
                <div className="flex gap-4 flex-col lg:flex-row">
                    {/* Map */}
                    <div className="flex-1 min-w-0 h-[500px] rounded-lg overflow-hidden border border-slate-200 relative">
                        <MapContainer
                            center={BASE_LOCATION.coords}
                            zoom={12}
                            scrollWheelZoom={true}
                            style={{ height: "100%", width: "100%", zIndex: 0 }}
                        >
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <MapBounds points={allLatestCoords} />

                            {/* Base marker */}
                            <Marker position={BASE_LOCATION.coords} icon={baseIcon}>
                                <Popup>
                                    <div className="p-1 space-y-1">
                                        <div className="flex items-center gap-2 font-bold text-slate-800">
                                            <Building2 className="w-4 h-4 text-blue-600" />
                                            {BASE_LOCATION.name}
                                        </div>
                                        <p className="text-xs text-slate-500">{BASE_LOCATION.address}</p>
                                    </div>
                                </Popup>
                            </Marker>

                            {/* Per-driver: trail polyline + current position marker */}
                            {displayed.map((d) => (
                                <span key={d.driverId}>
                                    {showTrails && d.trail.length > 1 && (
                                        <Polyline
                                            positions={d.trail}
                                            pathOptions={{
                                                color: d.trailColor,
                                                weight: 3,
                                                opacity: 0.7,
                                                dashArray: "6 4"
                                            }}
                                        />
                                    )}
                                    <Marker position={d.coords} icon={createDriverIcon(d.latestPing.status)}>
                                        <Popup>
                                            <div className="p-1 space-y-2 min-w-[170px]">
                                                <div className="flex items-center gap-2 font-semibold">
                                                    <User className="w-4 h-4" />
                                                    {d.driver.full_name}
                                                </div>
                                                {d.vehicle && (
                                                    <div className="flex items-center gap-1 text-sm text-slate-600">
                                                        <Car className="w-3 h-3" />
                                                        {d.vehicle.registration_number}
                                                        {d.vehicle.make && ` · ${d.vehicle.make}`}
                                                    </div>
                                                )}
                                                <Badge className={STATUS_BADGE[d.latestPing.status] || "bg-slate-100 text-slate-700"}>
                                                    {STATUS_LABELS[d.latestPing.status] || d.latestPing.status}
                                                </Badge>
                                                {d.avgSpeed !== null && (
                                                    <div className="flex items-center gap-1 text-sm text-slate-700">
                                                        <Gauge className="w-3 h-3" />
                                                        Avg speed: <strong>{d.avgSpeed} mph</strong>
                                                    </div>
                                                )}
                                                {d.age && (
                                                   <p className={`text-xs font-medium ${d.age.color}`}>
                                                       📍 {d.age.label}
                                                   </p>
                                                )}
                                                {!d.hasGps && (
                                                   <p className="text-xs text-amber-500 font-medium">⚠️ No GPS — shown at base</p>
                                                )}
                                                {d.hasGps && (
                                                   <p className="text-xs text-slate-400">
                                                       {d.statusSource === "manual" ? "✋ Manual status" : "📡 GPS status"} · {d.trail.length} pings in last 6h
                                                   </p>
                                                )}
                                            </div>
                                        </Popup>
                                    </Marker>
                                </span>
                            ))}
                        </MapContainer>

                        {displayed.length === 0 && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 pointer-events-none">
                                <div className="text-center">
                                    <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                    <p className="text-slate-500 font-medium">No driver locations in the last 24 hours</p>
                                    <p className="text-xs text-slate-400 mt-1">Drivers share location automatically when logged into the app</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Active Drivers Panel */}
                    <div className="lg:w-64 w-full flex flex-col h-[500px]">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-1.5">
                                <User className="w-4 h-4 text-slate-500" />
                                <p className="text-sm font-semibold text-slate-700">Active Drivers</p>
                            </div>
                            <Badge className="bg-slate-100 text-slate-600 font-normal text-xs">
                                {signInList.length} today
                            </Badge>
                        </div>

                        {signInList.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center border border-dashed border-slate-200 rounded-lg">
                                <div className="text-center px-4">
                                    <User className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                                    <p className="text-xs text-slate-400">No drivers signed in today yet.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                                {signInList.map((s) => {
                                    const statusColor = STATUS_COLORS[s.currentStatus] || "#9ca3af";
                                    return (
                                        <div key={s.driverId} className="flex items-center gap-3 p-2.5 rounded-lg bg-white border border-slate-100 hover:border-slate-200 transition-colors">
                                            {/* Status dot */}
                                            <div
                                                className="w-3 h-3 rounded-full flex-shrink-0 ring-2 ring-white shadow-sm"
                                                style={{ backgroundColor: statusColor }}
                                            />
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-slate-800 truncate leading-tight">{s.name}</p>
                                                <p className="text-xs text-slate-400 mt-0.5">
                                                    In: {s.signInTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </div>
                                            <Badge className={`text-xs flex-shrink-0 ${STATUS_BADGE[s.currentStatus] || 'bg-slate-100 text-slate-600'}`}>
                                                {STATUS_LABELS[s.currentStatus] || s.currentStatus}
                                            </Badge>
                                        </div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Status breakdown counts */}
                        {signInList.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-x-3 gap-y-1">
                                {Object.entries(
                                    signInList.reduce((acc, s) => {
                                        acc[s.currentStatus] = (acc[s.currentStatus] || 0) + 1;
                                        return acc;
                                    }, {})
                                ).map(([status, count]) => (
                                    <div key={status} className="flex items-center gap-1">
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] || "#9ca3af" }} />
                                        <span className="text-xs text-slate-500">{STATUS_LABELS[status] || status}: <strong>{count}</strong></span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Status legend */}
                <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t border-slate-100">
                    {Object.entries(STATUS_LABELS).map(([key, label]) => (
                        <div key={key} className="flex items-center gap-1.5">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[key] }} />
                            <span className="text-xs text-slate-500">{label}</span>
                        </div>
                    ))}
                </div>
            </CardContent>
        </Card>
    );
}