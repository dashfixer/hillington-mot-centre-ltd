import { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const BASE_LOCATION = [55.8671, -4.3481];

const STATUS_COLORS_HEX = {
    available: "#16a34a",
    en_route: "#2563eb",
    arrived: "#4f46e5",
    on_job: "#d97706",
    break: "#64748b",
    completed: "#0d9488",
    offline: "#9ca3af",
    all: "#6366f1"
};

// Grid cell size in degrees (roughly 200m)
const GRID_SIZE = 0.002;

function gridKey(lat, lng) {
    const gridLat = Math.round(lat / GRID_SIZE) * GRID_SIZE;
    const gridLng = Math.round(lng / GRID_SIZE) * GRID_SIZE;
    return `${gridLat.toFixed(4)},${gridLng.toFixed(4)}`;
}

function MapFit({ points }) {
    const map = useMap();
    useEffect(() => {
        if (points.length > 0) {
            const bounds = L.latLngBounds(points);
            map.fitBounds(bounds, { padding: [40, 40] });
        }
    }, [points.length]);
    return null;
}

export default function DriverHeatmap({ drivers }) {
    const [statusFilter, setStatusFilter] = useState("all");
    const [driverFilter, setDriverFilter] = useState("all");

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: pings = [], isLoading } = useQuery({
        queryKey: ['heatmap-pings'],
        queryFn: () => base44.entities.DriverLocation.list('-pinged_at', 2000),
        staleTime: 5 * 60 * 1000
    });

    // Filter to last 7 days + selected filters
    const filtered = pings.filter(p => {
        const ts = new Date(p.pinged_at || p.created_date);
        if (ts < new Date(sevenDaysAgo)) return false;
        if (statusFilter !== "all" && p.status !== statusFilter) return false;
        if (driverFilter !== "all" && p.driver_id !== driverFilter) return false;
        if (!p.latitude || !p.longitude) return false;
        return true;
    });

    // Cluster pings into grid cells
    const grid = {};
    filtered.forEach(p => {
        const key = gridKey(p.latitude, p.longitude);
        if (!grid[key]) {
            grid[key] = {
                lat: Math.round(p.latitude / GRID_SIZE) * GRID_SIZE,
                lng: Math.round(p.longitude / GRID_SIZE) * GRID_SIZE,
                count: 0,
                drivers: new Set()
            };
        }
        grid[key].count++;
        if (p.driver_name) grid[key].drivers.add(p.driver_name);
    });

    const cells = Object.values(grid);
    const maxCount = Math.max(...cells.map(c => c.count), 1);

    const mapPoints = cells.map(c => [c.lat, c.lng]);

    // Color based on intensity
    function getColor(count) {
        const ratio = count / maxCount;
        if (ratio > 0.75) return "#dc2626"; // red - very busy
        if (ratio > 0.5) return "#f97316";  // orange - busy
        if (ratio > 0.25) return "#eab308"; // yellow - moderate
        return "#22c55e";                    // green - light
    }

    function getRadius(count) {
        const ratio = count / maxCount;
        return 8 + ratio * 28; // 8px to 36px
    }

    const uniqueDriversInData = [...new Set(pings
        .filter(p => new Date(p.pinged_at || p.created_date) >= new Date(sevenDaysAgo))
        .map(p => p.driver_id)
    )];

    return (
        <div className="space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap gap-3 items-center">
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-40">
                        <SelectValue placeholder="All statuses" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Statuses</SelectItem>
                        <SelectItem value="available">Available</SelectItem>
                        <SelectItem value="en_route">En Route</SelectItem>
                        <SelectItem value="on_job">On Job</SelectItem>
                        <SelectItem value="break">Break</SelectItem>
                        <SelectItem value="completed">Completed</SelectItem>
                    </SelectContent>
                </Select>

                <Select value={driverFilter} onValueChange={setDriverFilter}>
                    <SelectTrigger className="w-48">
                        <SelectValue placeholder="All drivers" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All Drivers</SelectItem>
                        {drivers
                            .filter(d => uniqueDriversInData.includes(d.id))
                            .map(d => (
                                <SelectItem key={d.id} value={d.id}>{d.full_name}</SelectItem>
                            ))
                        }
                    </SelectContent>
                </Select>

                <div className="flex items-center gap-2 ml-auto">
                    <Badge variant="outline">{filtered.length} pings</Badge>
                    <Badge variant="outline">{cells.length} locations</Badge>
                </div>
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="font-medium text-slate-700">Density:</span>
                {[
                    { color: "#22c55e", label: "Light" },
                    { color: "#eab308", label: "Moderate" },
                    { color: "#f97316", label: "Busy" },
                    { color: "#dc2626", label: "Very Busy" }
                ].map(({ color, label }) => (
                    <div key={label} className="flex items-center gap-1">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: color }} />
                        <span>{label}</span>
                    </div>
                ))}
            </div>

            {/* Map */}
            <div className="h-[520px] rounded-lg overflow-hidden border border-slate-200 relative">
                {isLoading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                        <div className="text-center">
                            <div className="w-8 h-8 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-2" />
                            <p className="text-sm text-slate-500">Loading movement data…</p>
                        </div>
                    </div>
                )}

                {!isLoading && cells.length === 0 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                        <div className="text-center">
                            <p className="text-slate-500 font-medium">No location data for the last 7 days</p>
                            <p className="text-xs text-slate-400 mt-1">Drivers need to share their location via the mobile app</p>
                        </div>
                    </div>
                )}

                <MapContainer
                    center={BASE_LOCATION}
                    zoom={12}
                    scrollWheelZoom={true}
                    style={{ height: "100%", width: "100%", zIndex: 0 }}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    {mapPoints.length > 0 && <MapFit points={mapPoints} />}

                    {cells.map((cell, idx) => (
                        <CircleMarker
                            key={idx}
                            center={[cell.lat, cell.lng]}
                            radius={getRadius(cell.count)}
                            pathOptions={{
                                fillColor: getColor(cell.count),
                                fillOpacity: 0.55,
                                color: getColor(cell.count),
                                weight: 1,
                                opacity: 0.8
                            }}
                        >
                            <Popup>
                                <div className="text-sm space-y-1 min-w-[140px]">
                                    <p className="font-semibold">{cell.count} pings here</p>
                                    {cell.drivers.size > 0 && (
                                        <div>
                                            <p className="text-xs text-slate-500 mb-1">Drivers:</p>
                                            {[...cell.drivers].map(name => (
                                                <p key={name} className="text-xs">• {name}</p>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </Popup>
                        </CircleMarker>
                    ))}
                </MapContainer>
            </div>
        </div>
    );
}