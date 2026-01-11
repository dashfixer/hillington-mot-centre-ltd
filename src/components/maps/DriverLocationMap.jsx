import { useState, useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Car, User, RefreshCw, Building2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

// Fix for default marker icons in react-leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

// Custom icon for base location
const baseIcon = new L.Icon({
    iconUrl: 'data:image/svg+xml;base64,' + btoa(`
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="rgb(59, 130, 246)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect width="16" height="20" x="4" y="2" rx="2" ry="2"/>
            <path d="M9 22v-4h6v4"/>
            <path d="M8 6h.01"/>
            <path d="M16 6h.01"/>
            <path d="M12 6h.01"/>
            <path d="M12 10h.01"/>
            <path d="M12 14h.01"/>
            <path d="M16 10h.01"/>
            <path d="M16 14h.01"/>
            <path d="M8 10h.01"/>
            <path d="M8 14h.01"/>
        </svg>
    `),
    iconSize: [40, 40],
    iconAnchor: [20, 40],
    popupAnchor: [0, -40]
});

export default function DriverLocationMap({ drivers, vehicles }) {
    const [refreshKey, setRefreshKey] = useState(0);

    const { data: statusUpdates = [], refetch } = useQuery({
        queryKey: ['driver-locations', refreshKey],
        queryFn: async () => {
            const updates = await base44.entities.DriverStatusUpdate.list('-timestamp');
            // Get the most recent location for each driver
            const latestByDriver = {};
            updates.forEach(update => {
                if (update.location && !latestByDriver[update.driver_id]) {
                    latestByDriver[update.driver_id] = update;
                }
            });
            return Object.values(latestByDriver);
        },
        refetchInterval: 30000 // Auto-refresh every 30 seconds
    });

    // Parse location strings to coordinates
    const getCoordinates = (location) => {
        if (!location) return null;
        
        // Try to parse if it's a coordinate string like "51.5074,-0.1278"
        const coordMatch = location.match(/(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/);
        if (coordMatch) {
            return [parseFloat(coordMatch[1]), parseFloat(coordMatch[2])];
        }
        
        // Default locations for common UK cities (for demo purposes)
        const cityCoords = {
            "glasgow": [55.8642, -4.2518],
            "london": [51.5074, -0.1278],
            "manchester": [53.4808, -2.2426],
            "birmingham": [52.4862, -1.8904],
            "edinburgh": [55.9533, -3.1883],
            "liverpool": [53.4084, -2.9916]
        };
        
        const cityMatch = Object.keys(cityCoords).find(city => 
            location.toLowerCase().includes(city)
        );
        
        return cityMatch ? cityCoords[cityMatch] : null;
    };

    const driverLocations = statusUpdates
        .map(update => {
            const driver = drivers.find(d => d.id === update.driver_id);
            const vehicle = vehicles.find(v => v.id === update.vehicle_id);
            const coords = getCoordinates(update.location);
            
            if (!coords || !driver) return null;
            
            return {
                driver,
                vehicle,
                status: update.status,
                location: update.location,
                coords,
                timestamp: update.timestamp
            };
        })
        .filter(Boolean);

    // Base location coordinates - Hillington MOT Centre Ltd
    const baseLocation = {
        coords: [55.8671, -4.3481],
        name: "Hillington MOT Centre Ltd",
        address: "5 Queensberry Avenue, Hillington, G52 4NL"
    };

    const center = driverLocations.length > 0 
        ? driverLocations[0].coords 
        : baseLocation.coords;

    const getStatusColor = (status) => {
        switch (status) {
            case "available": return "bg-green-100 text-green-700";
            case "en_route": return "bg-blue-100 text-blue-700";
            case "on_job": return "bg-amber-100 text-amber-700";
            case "break": return "bg-slate-100 text-slate-700";
            default: return "bg-slate-100 text-slate-700";
        }
    };

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-blue-600" />
                        Driver Locations ({driverLocations.length})
                    </CardTitle>
                    <Button 
                        size="sm" 
                        variant="outline"
                        onClick={() => {
                            setRefreshKey(k => k + 1);
                            refetch();
                        }}
                    >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                    </Button>
                </div>
            </CardHeader>
            <CardContent>
                <div className="h-[500px] rounded-lg overflow-hidden border-2 border-slate-200 relative">
                    <MapContainer
                        center={center}
                        zoom={12}
                        scrollWheelZoom={true}
                        dragging={true}
                        style={{ height: "100%", width: "100%", zIndex: 0 }}
                    >
                        <TileLayer
                            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                        />
                        
                        {/* Base Location Marker */}
                        <Marker position={baseLocation.coords} icon={baseIcon}>
                            <Popup>
                                <div className="space-y-2 p-2">
                                    <div className="flex items-center gap-2">
                                        <Building2 className="w-5 h-5 text-blue-600" />
                                        <span className="font-bold text-blue-600">{baseLocation.name}</span>
                                    </div>
                                    <p className="text-sm text-slate-600">{baseLocation.address}</p>
                                    <Badge className="bg-blue-100 text-blue-700">Base Location</Badge>
                                </div>
                            </Popup>
                        </Marker>

                        {/* Driver Location Markers */}
                        {driverLocations.map((loc, idx) => (
                            <Marker key={idx} position={loc.coords}>
                                <Popup>
                                    <div className="space-y-2 p-2">
                                        <div className="flex items-center gap-2">
                                            <User className="w-4 h-4" />
                                            <span className="font-semibold">{loc.driver.full_name}</span>
                                        </div>
                                        {loc.vehicle && (
                                            <div className="flex items-center gap-2 text-sm">
                                                <Car className="w-3 h-3" />
                                                <span>{loc.vehicle.registration_number}</span>
                                            </div>
                                        )}
                                        <Badge className={getStatusColor(loc.status)}>
                                            {loc.status?.replace('_', ' ')}
                                        </Badge>
                                        <p className="text-xs text-slate-500">{loc.location}</p>
                                    </div>
                                </Popup>
                            </Marker>
                        ))}
                    </MapContainer>
                    
                    {driverLocations.length === 0 && (
                        <div className="absolute inset-0 flex items-center justify-center bg-slate-50/90 z-10">
                            <div className="text-center">
                                <MapPin className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                                <p className="text-slate-500">No active driver locations available</p>
                                <p className="text-xs text-slate-400 mt-1">
                                    Drivers must update their status with location to appear on the map
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}