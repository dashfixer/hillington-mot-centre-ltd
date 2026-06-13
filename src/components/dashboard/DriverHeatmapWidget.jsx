import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from "react-leaflet";
import { MapPin, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { useEffect } from "react";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

const BASE_LOCATION = [55.8671, -4.3481];
const GRID_SIZE = 0.002;

function gridKey(lat, lng) {
    const gLat = Math.round(lat / GRID_SIZE) * GRID_SIZE;
    const gLng = Math.round(lng / GRID_SIZE) * GRID_SIZE;
    return `${gLat.toFixed(4)},${gLng.toFixed(4)}`;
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

function getColor(ratio) {
    if (ratio > 0.75) return "#dc2626";
    if (ratio > 0.5) return "#f97316";
    if (ratio > 0.25) return "#eab308";
    return "#22c55e";
}

function getRadius(ratio) {
    return 7 + ratio * 24;
}

export default function DriverHeatmapWidget() {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const { data: pings = [], isLoading } = useQuery({
        queryKey: ['heatmap-pings'],
        queryFn: () => base44.entities.DriverLocation.list('-pinged_at', 2000),
        staleTime: 5 * 60 * 1000
    });

    const filtered = pings.filter(p => {
        const ts = new Date(p.pinged_at || p.created_date);
        return ts >= sevenDaysAgo && p.latitude && p.longitude;
    });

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
    const activeDrivers = new Set(filtered.map(p => p.driver_id)).size;

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-indigo-600" />
                        Driver Movement Heatmap
                        <Badge className="bg-indigo-100 text-indigo-700 font-normal">Last 7 days</Badge>
                    </CardTitle>
                    <Link to={createPageUrl("DriverHeatmapReport")}>
                        <Button variant="outline" size="sm" className="gap-1">
                            Full Report <ExternalLink className="w-3 h-3" />
                        </Button>
                    </Link>
                </div>
                <div className="flex items-center gap-4 mt-1">
                    <p className="text-xs text-slate-500">{filtered.length} location pings · {activeDrivers} drivers · {cells.length} distinct areas</p>
                    <div className="flex items-center gap-3 ml-auto">
                        {[
                            { color: "#22c55e", label: "Light" },
                            { color: "#eab308", label: "Moderate" },
                            { color: "#f97316", label: "Busy" },
                            { color: "#dc2626", label: "Very Busy" }
                        ].map(({ color, label }) => (
                            <div key={label} className="flex items-center gap-1">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                                <span className="text-xs text-slate-500">{label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <div className="h-[380px] rounded-lg overflow-hidden border border-slate-200 relative">
                    {isLoading && (
                        <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                            <div className="w-7 h-7 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin" />
                        </div>
                    )}
                    {!isLoading && cells.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                            <div className="text-center">
                                <MapPin className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                                <p className="text-sm text-slate-500 font-medium">No location data in the last 7 days</p>
                                <p className="text-xs text-slate-400 mt-1">Drivers must share their location via the mobile app</p>
                            </div>
                        </div>
                    )}
                    <MapContainer
                        center={BASE_LOCATION}
                        zoom={12}
                        scrollWheelZoom={false}
                        style={{ height: "100%", width: "100%", zIndex: 0 }}
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        {mapPoints.length > 0 && <MapFit points={mapPoints} />}
                        {cells.map((cell, idx) => {
                            const ratio = cell.count / maxCount;
                            return (
                                <CircleMarker
                                    key={idx}
                                    center={[cell.lat, cell.lng]}
                                    radius={getRadius(ratio)}
                                    pathOptions={{
                                        fillColor: getColor(ratio),
                                        fillOpacity: 0.55,
                                        color: getColor(ratio),
                                        weight: 1,
                                        opacity: 0.8
                                    }}
                                >
                                    <Popup>
                                        <div className="text-sm space-y-1 min-w-[130px]">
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
                            );
                        })}
                    </MapContainer>
                </div>
            </CardContent>
        </Card>
    );
}