import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Car, User, RefreshCw, Building2, Wifi, WifiOff, Gauge, LogIn } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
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
    const [selectedDriver, setSelectedDriver] = useState(null);

    const CUTOFF_24H = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const CUTOFF_6H  = new Date(Date.now() - 6 * 60 * 60 * 1000);

    // Fetch last 24h of GPS pings (for trails + latest position)
    const { data: allPings = [], refetch, dataUpdatedAt, isFetching } = useQuery({
        queryKey: ['driver-location-pings'],
        queryFn: () => base44.entities.DriverLocation.list('-pinged_at', 2000),
        refetchInterval: liveUpdate ? 10000 : false,
        staleTime: 5000
    });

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

    // Build per-driver summary (latest ping + trail + speed)
    const driverSummaries = Object.entries(pingsByDriver).map(([driverId, pings], idx) => {
        const latestPing = pings[pings.length - 1];
        const driver = drivers.find(d => d.id === driverId);
        const vehicle = vehicles.find(v => v.id === latestPing.vehicle_id);
        // Trail: last 6h of pings to keep it clean
        const trailPings = pings.filter(p => new Date(p.pinged_at) >= CUTOFF_6H);
        const trail = trailPings.map(p => [p.latitude, p.longitude]);
        const avgSpeed = calcAvgSpeedMph(trailPings.length > 1 ? trailPings : pings);
        const age = staleness(latestPing.pinged_at || latestPing.created_date);
        return {
            driverId,
            driver: driver || { full_name: latestPing.driver_name || "Unknown Driver", id: driverId },
            vehicle,
            latestPing,
            trail,
            avgSpeed,
            age,
            trailColor: TRAIL_COLORS[idx % TRAIL_COLORS.length],
            coords: [latestPing.latitude, latestPing.longitude]
        };
    });

    const allLatestCoords = driverSummaries.map(d => d.coords);
    const displayed = selectedDriver
        ? driverSummaries.filter(d => d.driverId === selectedDriver)
        : driverSummaries;

    // Build today's sign-in list: first ping of the day per driver where status = 'available'
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayPings = allPings.filter(p => new Date(p.pinged_at || p.created_date) >= todayStart);

    // For each driver, find earliest "available" ping today = sign-in time
    const signIns = {};
    todayPings.forEach(p => {
        if (p.status === 'available') {
            const ts = new Date(p.pinged_at || p.created_date);
            if (!signIns[p.driver_id] || ts < signIns[p.driver_id].ts) {
                signIns[p.driver_id] = {
                    ts,
                    name: p.driver_name || drivers.find(d => d.id === p.driver_id)?.full_name || "Unknown",
                    status: p.status
                };
            }
        }
    });

    // Also capture latest status for each driver today (may have changed since sign-in)
    const latestTodayStatus = {};
    todayPings.forEach(p => {
        const ts = new Date(p.pinged_at || p.created_date);
        if (!latestTodayStatus[p.driver_id] || ts > latestTodayStatus[p.driver_id].ts) {
            latestTodayStatus[p.driver_id] = { ts, status: p.status };
        }
    });

    const signInList = Object.entries(signIns)
        .map(([driverId, info]) => ({
            driverId,
            name: info.name,
            signInTime: info.ts,
            currentStatus: latestTodayStatus[driverId]?.status || 'available'
        }))
        .sort((a, b) => a.signInTime - b.signInTime);

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-blue-600" />
                        Live Driver Tracking
                        <Badge className="bg-blue-100 text-blue-700 font-normal">
                            {driverSummaries.length} active
                        </Badge>
                    </CardTitle>
                    <div className="flex items-center gap-2 flex-wrap">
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
                                                <p className="text-xs text-slate-400">
                                                    {d.trail.length} pings in last 6h
                                                </p>
                                            </div>
                                        </Popup>
                                    </Marker>
                                </span>
                            ))}
                        </MapContainer>

                        {driverSummaries.length === 0 && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10 pointer-events-none">
                                <div className="text-center">
                                    <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                    <p className="text-slate-500 font-medium">No driver locations in the last 24 hours</p>
                                    <p className="text-xs text-slate-400 mt-1">Drivers share location automatically when logged into the app</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Driver Sidebar + Sign-ins stacked */}
                    <div className="flex flex-col gap-4 lg:w-56 w-full">

                    {/* Live Drivers */}
                    {driverSummaries.length > 0 && (
                        <div className="space-y-2 max-h-[230px] overflow-y-auto">
                            <div className="flex items-center justify-between mb-2">
                                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Live Drivers</p>
                                {selectedDriver && (
                                    <button onClick={() => setSelectedDriver(null)} className="text-xs text-blue-600 hover:underline">Show all</button>
                                )}
                            </div>
                            {driverSummaries.map((d) => (
                                <div
                                    key={d.driverId}
                                    onClick={() => setSelectedDriver(d.driverId === selectedDriver ? null : d.driverId)}
                                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${d.driverId === selectedDriver ? 'border-blue-400 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                                >
                                    <div className="flex items-start gap-2">
                                        <div className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0" style={{ backgroundColor: d.trailColor }} />
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-sm text-slate-800 truncate">{d.driver.full_name}</p>
                                            {d.vehicle && (
                                                <p className="text-xs text-slate-500">{d.vehicle.registration_number}</p>
                                            )}
                                            <Badge className={`mt-1 text-xs ${STATUS_BADGE[d.latestPing.status] || 'bg-slate-100 text-slate-700'}`}>
                                                {STATUS_LABELS[d.latestPing.status] || d.latestPing.status}
                                            </Badge>
                                            <div className="flex items-center gap-2 mt-1">
                                                {d.avgSpeed !== null && (
                                                    <span className="text-xs text-slate-600 flex items-center gap-0.5">
                                                        <Gauge className="w-3 h-3" /> {d.avgSpeed} mph
                                                    </span>
                                                )}
                                            </div>
                                            {d.age && (
                                                <p className={`text-xs font-medium mt-0.5 ${d.age.color}`}>
                                                    📍 {d.age.label}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Today's Sign-in Feed */}
                    <div className="flex flex-col max-h-[260px]">
                        <div className="flex items-center gap-1.5 mb-2">
                            <LogIn className="w-3.5 h-3.5 text-green-600" />
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Today's Sign-ins</p>
                        </div>
                        {signInList.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center">
                                <p className="text-xs text-slate-400 text-center py-4">No drivers have signed in as available today yet.</p>
                            </div>
                        ) : (
                            <div className="space-y-2 overflow-y-auto flex-1">
                                {signInList.map((s, idx) => (
                                    <div key={s.driverId} className="p-3 rounded-lg border border-slate-200 bg-white">
                                        <div className="flex items-center gap-2">
                                            <div className="w-6 h-6 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                                                <LogIn className="w-3 h-3 text-green-600" />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-slate-800 truncate">{s.name}</p>
                                                <p className="text-xs font-semibold text-green-700">
                                                    {s.signInTime.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                                                </p>
                                            </div>
                                            <Badge className={`text-xs flex-shrink-0 ${STATUS_BADGE[s.currentStatus] || 'bg-slate-100 text-slate-600'}`}>
                                                {STATUS_LABELS[s.currentStatus] || s.currentStatus}
                                            </Badge>
                                        </div>
                                    </div>
                                ))}
                                <p className="text-xs text-slate-400 text-center pt-1">{signInList.length} driver{signInList.length !== 1 ? 's' : ''} signed in today</p>
                            </div>
                        )}
                    </div>

                    </div> {/* end right column */}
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