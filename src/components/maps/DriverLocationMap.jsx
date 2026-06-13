import { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Car, User, RefreshCw, Building2, Wifi, WifiOff } from "lucide-react";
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

// Component to recenter map when data changes
function MapBounds({ locations, baseCoords }) {
    const map = useMap();
    useEffect(() => {
        if (locations.length > 0) {
            const points = [baseCoords, ...locations.map(l => l.coords)];
            const bounds = L.latLngBounds(points);
            map.fitBounds(bounds, { padding: [40, 40] });
        }
    }, [locations.length]);
    return null;
}

const BASE_LOCATION = {
    coords: [55.8671, -4.3481],
    name: "Hillington MOT Centre Ltd",
    address: "5 Queensberry Avenue, Hillington, G52 4NL"
};

function parseCoords(location) {
    if (!location) return null;
    const match = location.match(/(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/);
    if (match) return [parseFloat(match[1]), parseFloat(match[2])];
    const cities = {
        "glasgow": [55.8642, -4.2518],
        "london": [51.5074, -0.1278],
        "manchester": [53.4808, -2.2426],
        "birmingham": [52.4862, -1.8904],
        "edinburgh": [55.9533, -3.1883],
        "liverpool": [53.4084, -2.9916]
    };
    const city = Object.keys(cities).find(c => location.toLowerCase().includes(c));
    return city ? cities[city] : null;
}

export default function DriverLocationMap({ drivers, vehicles }) {
    const [lastRefresh, setLastRefresh] = useState(new Date());
    const [liveUpdate, setLiveUpdate] = useState(true);

    const { data: statusUpdates = [], refetch, dataUpdatedAt, isFetching } = useQuery({
        queryKey: ['driver-locations'],
        queryFn: async () => {
            // Fetch both sources in parallel
            const [pings, legacyUpdates] = await Promise.all([
                base44.entities.DriverLocation.list('-pinged_at', 500),
                base44.entities.DriverStatusUpdate.list('-created_date', 500)
            ]);

            // Build a map of the latest GPS ping per driver (preferred source)
            // Only include pings from the last 24 hours
            const latestPingByDriver = {};
            pings.forEach(p => {
                const ts = new Date(p.pinged_at || p.created_date);
                if (ts < cutoff) return;
                if (!latestPingByDriver[p.driver_id]) {
                    latestPingByDriver[p.driver_id] = p;
                }
            });

            // Build a map of the latest status update per driver (fallback source)
            // Only include updates from the last 24 hours to avoid stale data
            const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
            const latestStatusByDriver = {};
            legacyUpdates.forEach(u => {
                const ts = new Date(u.timestamp || u.created_date);
                if (ts < cutoff) return;
                if (!latestStatusByDriver[u.driver_id]) {
                    latestStatusByDriver[u.driver_id] = u;
                }
            });

            // Collect all driver IDs from both sources
            const allDriverIds = new Set([
                ...Object.keys(latestPingByDriver),
                ...Object.keys(latestStatusByDriver)
            ]);

            return Array.from(allDriverIds).map(driverId => {
                const ping = latestPingByDriver[driverId];
                const legacy = latestStatusByDriver[driverId];

                if (ping) {
                    // Prefer the new GPS ping
                    return {
                        ...ping,
                        location: `${ping.latitude},${ping.longitude}`,
                        gpsTimestamp: ping.pinged_at,
                    };
                } else {
                    // Fall back to legacy DriverStatusUpdate
                    return {
                        ...legacy,
                        gpsTimestamp: legacy.timestamp || legacy.created_date,
                    };
                }
            });
        },
        refetchInterval: liveUpdate ? 10000 : false
    });

    useEffect(() => {
        if (liveUpdate && dataUpdatedAt) {
            setLastRefresh(new Date(dataUpdatedAt));
        }
    }, [dataUpdatedAt]);

    const now = new Date();
    const getstaleness = (ts) => {
        if (!ts) return null;
        const mins = Math.floor((now - new Date(ts)) / 60000);
        if (mins < 2) return { label: "Just now", color: "text-green-600" };
        if (mins < 10) return { label: `${mins}m ago`, color: "text-green-600" };
        if (mins < 60) return { label: `${mins}m ago`, color: "text-amber-500" };
        const hrs = Math.floor(mins / 60);
        if (hrs < 24) return { label: `${hrs}h ago`, color: "text-orange-500" };
        return { label: `${Math.floor(hrs/24)}d ago`, color: "text-red-500" };
    };

    // All drivers with a location ping (for sidebar + map)
    const driverStatuses = statusUpdates
        .map(update => {
            const driver = drivers.find(d => d.id === update.driver_id);
            const vehicle = vehicles.find(v => v.id === update.vehicle_id);
            if (!driver) return null;
            // Use raw lat/lng directly if available, otherwise fall back to parseCoords
            const coords = (update.latitude && update.longitude)
                ? [update.latitude, update.longitude]
                : parseCoords(update.location);
            const staleness = getstaleness(update.gpsTimestamp);
            return { driver, vehicle, status: update.status, location: update.location, coords, timestamp: update.pinged_at, staleness };
        })
        .filter(Boolean);

    // Only those with parseable GPS coords go on the map
    const driverLocations = driverStatuses.filter(d => d.coords !== null);

    const handleRefresh = async () => {
        await refetch();
        setLastRefresh(new Date());
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-blue-600" />
                        Live Driver Locations
                        <Badge className="bg-blue-100 text-blue-700 font-normal">
                            {driverStatuses.length} active
                        </Badge>
                    </CardTitle>
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setLiveUpdate(v => !v)}
                            className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full border transition-colors ${liveUpdate ? 'bg-green-50 border-green-200 text-green-700' : 'bg-slate-50 border-slate-200 text-slate-500'}`}
                        >
                            {liveUpdate ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                            {liveUpdate ? "Live" : "Paused"}
                        </button>
                        <Button size="sm" variant="outline" onClick={handleRefresh} disabled={isFetching}>
                            <RefreshCw className={`w-4 h-4 mr-1 ${isFetching ? 'animate-spin' : ''}`} />
                            {isFetching ? 'Refreshing...' : 'Refresh'}
                        </Button>
                    </div>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                    Last updated: {formatDistanceToNow(lastRefresh, { addSuffix: true })}
                    {liveUpdate && " · Auto-refreshes every 10s"}
                </p>
            </CardHeader>
            <CardContent>
                <div className="flex gap-4 flex-col lg:flex-row">
                    {/* Map */}
                    <div className="flex-1 h-[480px] rounded-lg overflow-hidden border border-slate-200 relative">
                        <MapContainer
                            center={BASE_LOCATION.coords}
                            zoom={12}
                            scrollWheelZoom={true}
                            style={{ height: "100%", width: "100%", zIndex: 0 }}
                        >
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            <MapBounds locations={driverLocations} baseCoords={BASE_LOCATION.coords} />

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

                            {/* Driver markers */}
                            {driverLocations.map((loc, idx) => (
                                <Marker key={idx} position={loc.coords} icon={createDriverIcon(loc.status)}>
                                    <Popup>
                                        <div className="p-1 space-y-2 min-w-[160px]">
                                            <div className="flex items-center gap-2 font-semibold">
                                                <User className="w-4 h-4" />
                                                {loc.driver.full_name}
                                            </div>
                                            {loc.vehicle && (
                                                <div className="flex items-center gap-1 text-sm text-slate-600">
                                                    <Car className="w-3 h-3" />
                                                    {loc.vehicle.registration_number}
                                                    {loc.vehicle.make && ` · ${loc.vehicle.make}`}
                                                </div>
                                            )}
                                            <Badge className={STATUS_BADGE[loc.status] || "bg-slate-100 text-slate-700"}>
                                                {STATUS_LABELS[loc.status] || loc.status}
                                            </Badge>
                                            {loc.staleness && (
                                                <p className={`text-xs font-medium ${loc.staleness.color}`}>
                                                    📍 {loc.staleness.label}
                                                </p>
                                            )}
                                        </div>
                                    </Popup>
                                </Marker>
                            ))}
                        </MapContainer>

                        {driverLocations.length === 0 && (
                            <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                                <div className="text-center">
                                    <MapPin className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                    <p className="text-slate-500 font-medium">No driver locations yet</p>
                                    <p className="text-xs text-slate-400 mt-1">Locations appear automatically when drivers are logged in</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Driver List Sidebar */}
                    {driverStatuses.length > 0 && (
                        <div className="w-full lg:w-64 space-y-2 max-h-[480px] overflow-y-auto">
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Active Drivers</p>
                            {driverStatuses.map((loc, idx) => (
                                <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 transition-colors">
                                    <div className="flex items-start gap-2">
                                        <div
                                            className="w-3 h-3 rounded-full mt-1 flex-shrink-0"
                                            style={{ backgroundColor: STATUS_COLORS[loc.status] || "#64748b" }}
                                        />
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium text-sm text-slate-800 truncate">{loc.driver.full_name}</p>
                                            {loc.vehicle && (
                                                <p className="text-xs text-slate-500">{loc.vehicle.registration_number}</p>
                                            )}
                                            <Badge className={`mt-1 text-xs ${STATUS_BADGE[loc.status]}`}>
                                                {STATUS_LABELS[loc.status]}
                                            </Badge>
                                            {loc.staleness ? (
                                                <p className={`text-xs mt-1 font-medium ${loc.staleness.color}`}>
                                                    📍 {loc.staleness.label}
                                                </p>
                                            ) : (
                                                <p className="text-xs text-slate-400 italic mt-0.5">No GPS location</p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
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