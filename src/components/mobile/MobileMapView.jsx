import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, useMap } from "react-leaflet";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Navigation, RefreshCw, Building2, Car, User } from "lucide-react";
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

function createCarIcon(color, isMe = false) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${isMe ? 44 : 32}" height="${isMe ? 54 : 40}" viewBox="0 0 36 44">
        <circle cx="18" cy="18" r="${isMe ? 17 : 15}" fill="${color}" stroke="white" stroke-width="${isMe ? 3 : 2}"/>
        ${isMe ? '<circle cx="18" cy="18" r="22" fill="none" stroke="' + color + '" stroke-width="2" opacity="0.3"/>' : ''}
        <path d="M10 18 Q10 12 18 12 Q26 12 26 18 L24 22 H12 Z" fill="white" opacity="0.9"/>
        <circle cx="13" cy="23" r="2.5" fill="${color}"/>
        <circle cx="23" cy="23" r="2.5" fill="${color}"/>
        <rect x="12" y="19" width="12" height="5" rx="1" fill="white" opacity="0.9"/>
        <polygon points="18,36 13,28 23,28" fill="${color}"/>
    </svg>`;
    return new L.Icon({
        iconUrl: 'data:image/svg+xml;base64,' + btoa(svg),
        iconSize: [isMe ? 44 : 32, isMe ? 54 : 40],
        iconAnchor: [isMe ? 22 : 16, isMe ? 54 : 40],
        popupAnchor: [0, isMe ? -54 : -40]
    });
}

const baseIcon = new L.Icon({
    iconUrl: 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 36 44">
        <circle cx="18" cy="18" r="15" fill="#1e293b" stroke="white" stroke-width="2"/>
        <rect x="11" y="11" width="14" height="14" rx="2" fill="white" opacity="0.9"/>
        <rect x="14" y="17" width="4" height="8" fill="#1e293b"/>
        <rect x="13" y="13" width="4" height="3" rx="1" fill="#1e293b"/>
        <rect x="19" y="13" width="4" height="3" rx="1" fill="#1e293b"/>
        <polygon points="18,36 13,28 23,28" fill="#1e293b"/>
    </svg>`),
    iconSize: [32, 40],
    iconAnchor: [16, 40],
    popupAnchor: [0, -40]
});

function RecenterMap({ center }) {
    const map = useMap();
    useEffect(() => {
        if (center) map.setView(center, 14);
    }, [center?.[0], center?.[1]]);
    return null;
}

const BASE_COORDS = [55.8671, -4.3481];

function parseCoords(location) {
    if (!location) return null;
    const match = location.match(/(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/);
    return match ? [parseFloat(match[1]), parseFloat(match[2])] : null;
}

export default function MobileMapView({ driver, vehicle }) {
    const [myCoords, setMyCoords] = useState(null);
    const [tracking, setTracking] = useState(false);
    const [myStatus, setMyStatus] = useState(null);

    // Get my own location
    useEffect(() => {
        if (navigator.geolocation) {
            const id = navigator.geolocation.watchPosition(
                (pos) => setMyCoords([pos.coords.latitude, pos.coords.longitude]),
                (err) => console.error(err),
                { enableHighAccuracy: true }
            );
            setTracking(true);
            return () => navigator.geolocation.clearWatch(id);
        }
    }, []);

    const { data: statusUpdates = [], refetch } = useQuery({
        queryKey: ['driver-locations-mobile'],
        queryFn: async () => {
            const updates = await base44.entities.DriverStatusUpdate.list('-timestamp', 200);
            const latestByDriver = {};
            updates.forEach(u => {
                if (u.location && !latestByDriver[u.driver_id]) {
                    latestByDriver[u.driver_id] = u;
                }
            });
            return Object.values(latestByDriver);
        },
        refetchInterval: 30000
    });

    // Find my latest status
    const myUpdate = statusUpdates.find(u => u.driver_id === driver?.id);
    const currentStatus = myUpdate?.status || "available";
    const myColor = STATUS_COLORS[currentStatus] || "#2563eb";

    const mapCenter = myCoords || (myUpdate?.location ? parseCoords(myUpdate.location) : null) || BASE_COORDS;

    const otherDrivers = statusUpdates
        .filter(u => u.driver_id !== driver?.id)
        .map(u => {
            const coords = parseCoords(u.location);
            if (!coords) return null;
            return { ...u, coords };
        })
        .filter(Boolean);

    return (
        <div className="flex flex-col h-[calc(100vh-8rem)]">
            {/* Status bar */}
            <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: myColor }} />
                    <span className="text-sm font-medium text-slate-700">
                        {STATUS_LABELS[currentStatus]}
                    </span>
                    {vehicle && (
                        <span className="text-xs text-slate-400">· {vehicle.registration_number}</span>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    {tracking && (
                        <Badge className="bg-green-100 text-green-700 text-xs">
                            <Navigation className="w-3 h-3 mr-1" />
                            GPS
                        </Badge>
                    )}
                    <Button size="sm" variant="outline" onClick={() => refetch()} className="h-7 px-2">
                        <RefreshCw className="w-3 h-3" />
                    </Button>
                </div>
            </div>

            {/* Map */}
            <div className="flex-1 relative">
                <MapContainer
                    center={mapCenter}
                    zoom={14}
                    scrollWheelZoom={true}
                    style={{ height: "100%", width: "100%", zIndex: 0 }}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {myCoords && <RecenterMap center={myCoords} />}

                    {/* Base location */}
                    <Marker position={BASE_COORDS} icon={baseIcon}>
                        <Popup>
                            <div className="p-1">
                                <p className="font-bold text-slate-800 text-sm">Hillington MOT Centre</p>
                                <p className="text-xs text-slate-500">5 Queensberry Ave, G52 4NL</p>
                            </div>
                        </Popup>
                    </Marker>

                    {/* My location */}
                    {myCoords && (
                        <>
                            <Circle
                                center={myCoords}
                                radius={80}
                                pathOptions={{ fillColor: myColor, fillOpacity: 0.15, color: myColor, weight: 1 }}
                            />
                            <Marker position={myCoords} icon={createCarIcon(myColor, true)}>
                                <Popup>
                                    <div className="p-1 space-y-1">
                                        <p className="font-bold text-sm">{driver?.full_name} (You)</p>
                                        {vehicle && <p className="text-xs text-slate-500">{vehicle.registration_number}</p>}
                                        <Badge className="text-xs" style={{ backgroundColor: myColor + '20', color: myColor }}>
                                            {STATUS_LABELS[currentStatus]}
                                        </Badge>
                                        <p className="text-xs text-slate-400">{myCoords[0].toFixed(5)}, {myCoords[1].toFixed(5)}</p>
                                    </div>
                                </Popup>
                            </Marker>
                        </>
                    )}

                    {/* Other drivers */}
                    {otherDrivers.map((u, idx) => {
                        const color = STATUS_COLORS[u.status] || "#64748b";
                        return (
                            <Marker key={idx} position={u.coords} icon={createCarIcon(color, false)}>
                                <Popup>
                                    <div className="p-1 space-y-1">
                                        <p className="font-semibold text-sm">{u.driver_name || "Driver"}</p>
                                        {u.vehicle_registration && <p className="text-xs text-slate-500">{u.vehicle_registration}</p>}
                                        <Badge className="text-xs bg-slate-100 text-slate-700">
                                            {STATUS_LABELS[u.status] || u.status}
                                        </Badge>
                                        {u.timestamp && (
                                            <p className="text-xs text-slate-400">
                                                {formatDistanceToNow(new Date(u.timestamp), { addSuffix: true })}
                                            </p>
                                        )}
                                    </div>
                                </Popup>
                            </Marker>
                        );
                    })}
                </MapContainer>

                {!myCoords && (
                    <div className="absolute bottom-4 left-0 right-0 flex justify-center z-10 pointer-events-none">
                        <div className="bg-white/90 backdrop-blur rounded-full px-4 py-2 shadow-md text-sm text-slate-600 flex items-center gap-2">
                            <MapPin className="w-4 h-4 text-amber-500" />
                            Waiting for GPS signal...
                        </div>
                    </div>
                )}
            </div>

            {/* Bottom info strip */}
            <div className="bg-white border-t border-slate-100 px-4 py-2 flex items-center justify-between text-xs text-slate-500">
                <span>{otherDrivers.length} other driver{otherDrivers.length !== 1 ? 's' : ''} on map</span>
                <span>Auto-refresh every 30s</span>
            </div>
        </div>
    );
}