import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
    Navigation, TrendingUp, History, DollarSign, 
    Clock, Gauge, AlertCircle, MapPin, Zap, Loader2
} from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import RouteCard from "@/components/routes/RouteCard";
import RecurringRoutesAnalysis from "@/components/routes/RecurringRoutesAnalysis";

export default function RouteOptimizerPage() {
    const [origin, setOrigin] = useState("");
    const [destination, setDestination] = useState("");
    const [optimizing, setOptimizing] = useState(false);
    const [optimizedRoute, setOptimizedRoute] = useState(null);

    const queryClient = useQueryClient();

    const { data: user } = useQuery({
        queryKey: ['current-user'],
        queryFn: () => base44.auth.me()
    });

    const { data: routeHistory = [] } = useQuery({
        queryKey: ['route-history', user?.email],
        queryFn: () => base44.entities.RouteHistory.filter({ driver_name: user?.full_name || user?.email }),
        enabled: !!user
    });

    const saveRouteMutation = useMutation({
        mutationFn: (data) => base44.entities.RouteHistory.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['route-history'] });
            toast.success("Route saved to history");
        }
    });

    const optimizeRoute = async () => {
        if (!origin || !destination) {
            toast.error("Please enter both origin and destination");
            return;
        }

        setOptimizing(true);
        try {
            const prompt = `Analyze the best route from "${origin}" to "${destination}" for a taxi driver. 
            Consider current traffic conditions, distance, fuel efficiency, and estimated time.
            Provide a detailed route optimization analysis.
            
            Return your response as JSON with this exact structure:
            {
                "recommended_route": "detailed route description with street names",
                "alternative_routes": ["alternative 1 description", "alternative 2 description"],
                "distance_miles": number,
                "estimated_duration_minutes": number,
                "traffic_level": "light" | "moderate" | "heavy",
                "estimated_fuel_cost_gbp": number (assume £1.50/liter and 35 mpg average),
                "traffic_insights": "brief traffic analysis",
                "time_saving_tips": ["tip 1", "tip 2"],
                "fuel_saving_tips": ["tip 1", "tip 2"]
            }`;

            const result = await base44.integrations.Core.InvokeLLM({
                prompt: prompt,
                add_context_from_internet: true,
                response_json_schema: {
                    type: "object",
                    properties: {
                        recommended_route: { type: "string" },
                        alternative_routes: { type: "array", items: { type: "string" } },
                        distance_miles: { type: "number" },
                        estimated_duration_minutes: { type: "number" },
                        traffic_level: { type: "string" },
                        estimated_fuel_cost_gbp: { type: "number" },
                        traffic_insights: { type: "string" },
                        time_saving_tips: { type: "array", items: { type: "string" } },
                        fuel_saving_tips: { type: "array", items: { type: "string" } }
                    }
                }
            });

            setOptimizedRoute({
                ...result,
                origin,
                destination,
                timestamp: new Date().toISOString()
            });

        } catch (error) {
            toast.error("Failed to optimize route");
            console.error(error);
        } finally {
            setOptimizing(false);
        }
    };

    const saveRoute = () => {
        if (!optimizedRoute) return;

        saveRouteMutation.mutate({
            driver_name: user?.full_name || user?.email,
            origin: optimizedRoute.origin,
            destination: optimizedRoute.destination,
            route_taken: optimizedRoute.recommended_route,
            distance_miles: optimizedRoute.distance_miles,
            duration_minutes: optimizedRoute.estimated_duration_minutes,
            fuel_cost: optimizedRoute.estimated_fuel_cost_gbp,
            traffic_conditions: optimizedRoute.traffic_level,
            date: new Date().toISOString().split('T')[0],
            time_of_day: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
        });
    };

    const trafficColors = {
        light: { bg: "bg-green-50", text: "text-green-700", border: "border-green-200" },
        moderate: { bg: "bg-amber-50", text: "text-amber-700", border: "border-amber-200" },
        heavy: { bg: "bg-red-50", text: "text-red-700", border: "border-red-200" }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-6xl mx-auto px-4 py-8">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-slate-900 mb-2">AI Route Optimizer</h1>
                    <p className="text-slate-600">Smart routing with real-time traffic analysis</p>
                </div>

                <Tabs defaultValue="optimize" className="space-y-6">
                    <TabsList>
                        <TabsTrigger value="optimize">Optimize Route</TabsTrigger>
                        <TabsTrigger value="history">Route History</TabsTrigger>
                        <TabsTrigger value="analysis">Recurring Routes</TabsTrigger>
                    </TabsList>

                    <TabsContent value="optimize" className="space-y-6">
                        {/* Input Form */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Navigation className="w-5 h-5 text-blue-600" />
                                    Plan Your Route
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Starting Location</Label>
                                        <div className="relative">
                                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-600" />
                                            <Input
                                                value={origin}
                                                onChange={(e) => setOrigin(e.target.value)}
                                                placeholder="Enter starting address"
                                                className="pl-10"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Destination</Label>
                                        <div className="relative">
                                            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-red-600" />
                                            <Input
                                                value={destination}
                                                onChange={(e) => setDestination(e.target.value)}
                                                placeholder="Enter destination address"
                                                className="pl-10"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <Button 
                                    onClick={optimizeRoute} 
                                    disabled={optimizing || !origin || !destination}
                                    className="w-full bg-blue-600 hover:bg-blue-700"
                                    size="lg"
                                >
                                    {optimizing ? (
                                        <>
                                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                            Analyzing Routes...
                                        </>
                                    ) : (
                                        <>
                                            <Zap className="w-5 h-5 mr-2" />
                                            Optimize Route
                                        </>
                                    )}
                                </Button>
                            </CardContent>
                        </Card>

                        {/* Optimized Route Results */}
                        {optimizedRoute && (
                            <div className="space-y-4">
                                {/* Key Metrics */}
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                                    <Card className="border-0 shadow-sm">
                                        <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-slate-600">Distance</p>
                                                    <p className="text-2xl font-bold text-slate-900">
                                                        {optimizedRoute.distance_miles.toFixed(1)}
                                                    </p>
                                                    <p className="text-xs text-slate-500">miles</p>
                                                </div>
                                                <Gauge className="w-8 h-8 text-blue-600" />
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card className="border-0 shadow-sm">
                                        <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-slate-600">Duration</p>
                                                    <p className="text-2xl font-bold text-slate-900">
                                                        {optimizedRoute.estimated_duration_minutes}
                                                    </p>
                                                    <p className="text-xs text-slate-500">minutes</p>
                                                </div>
                                                <Clock className="w-8 h-8 text-amber-600" />
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card className="border-0 shadow-sm">
                                        <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-slate-600">Fuel Cost</p>
                                                    <p className="text-2xl font-bold text-slate-900">
                                                        £{optimizedRoute.estimated_fuel_cost_gbp.toFixed(2)}
                                                    </p>
                                                    <p className="text-xs text-slate-500">estimated</p>
                                                </div>
                                                <DollarSign className="w-8 h-8 text-green-600" />
                                            </div>
                                        </CardContent>
                                    </Card>

                                    <Card className={`border-2 shadow-sm ${trafficColors[optimizedRoute.traffic_level].bg} ${trafficColors[optimizedRoute.traffic_level].border}`}>
                                        <CardContent className="pt-6">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className="text-sm text-slate-600">Traffic</p>
                                                    <p className={`text-2xl font-bold capitalize ${trafficColors[optimizedRoute.traffic_level].text}`}>
                                                        {optimizedRoute.traffic_level}
                                                    </p>
                                                    <p className="text-xs text-slate-500">current</p>
                                                </div>
                                                <AlertCircle className={`w-8 h-8 ${trafficColors[optimizedRoute.traffic_level].text}`} />
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>

                                {/* Recommended Route */}
                                <Card className="border-0 shadow-sm">
                                    <CardHeader>
                                        <div className="flex items-center justify-between">
                                            <CardTitle className="flex items-center gap-2">
                                                <TrendingUp className="w-5 h-5 text-green-600" />
                                                Recommended Route
                                            </CardTitle>
                                            <Button onClick={saveRoute} disabled={saveRouteMutation.isPending}>
                                                Save to History
                                            </Button>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                                            <p className="text-slate-900 leading-relaxed">
                                                {optimizedRoute.recommended_route}
                                            </p>
                                        </div>

                                        {optimizedRoute.traffic_insights && (
                                            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                                <p className="text-sm font-medium text-blue-900 mb-1">Traffic Analysis</p>
                                                <p className="text-sm text-slate-700">{optimizedRoute.traffic_insights}</p>
                                            </div>
                                        )}

                                        {optimizedRoute.time_saving_tips?.length > 0 && (
                                            <div className="space-y-2">
                                                <p className="text-sm font-medium text-slate-900">Time-Saving Tips:</p>
                                                <ul className="space-y-1">
                                                    {optimizedRoute.time_saving_tips.map((tip, idx) => (
                                                        <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                                                            <Clock className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
                                                            {tip}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {optimizedRoute.fuel_saving_tips?.length > 0 && (
                                            <div className="space-y-2">
                                                <p className="text-sm font-medium text-slate-900">Fuel-Saving Tips:</p>
                                                <ul className="space-y-1">
                                                    {optimizedRoute.fuel_saving_tips.map((tip, idx) => (
                                                        <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                                                            <DollarSign className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                                                            {tip}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>

                                {/* Alternative Routes */}
                                {optimizedRoute.alternative_routes?.length > 0 && (
                                    <Card className="border-0 shadow-sm">
                                        <CardHeader>
                                            <CardTitle className="text-lg">Alternative Routes</CardTitle>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="space-y-3">
                                                {optimizedRoute.alternative_routes.map((route, idx) => (
                                                    <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                                                        <div className="flex items-start gap-2">
                                                            <Badge variant="secondary" className="mt-0.5">
                                                                Option {idx + 1}
                                                            </Badge>
                                                            <p className="text-sm text-slate-700 flex-1">{route}</p>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </CardContent>
                                    </Card>
                                )}
                            </div>
                        )}
                    </TabsContent>

                    <TabsContent value="history">
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <History className="w-5 h-5 text-slate-600" />
                                    Your Route History
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {routeHistory.length === 0 ? (
                                    <div className="text-center py-12">
                                        <History className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                        <p className="text-slate-600">No route history yet</p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {routeHistory
                                            .sort((a, b) => new Date(b.date) - new Date(a.date))
                                            .map(route => (
                                                <RouteCard key={route.id} route={route} />
                                            ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent value="analysis">
                        <RecurringRoutesAnalysis routeHistory={routeHistory} />
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}