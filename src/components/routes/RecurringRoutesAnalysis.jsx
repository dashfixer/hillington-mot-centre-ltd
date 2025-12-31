import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Repeat, AlertTriangle, Loader2, Lightbulb } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";

export default function RecurringRoutesAnalysis({ routeHistory }) {
    const [analyzing, setAnalyzing] = useState(false);
    const [analysis, setAnalysis] = useState(null);

    // Find recurring routes (same origin-destination pairs)
    const findRecurringRoutes = () => {
        const routePairs = {};
        
        routeHistory.forEach(route => {
            const key = `${route.origin}|${route.destination}`;
            if (!routePairs[key]) {
                routePairs[key] = [];
            }
            routePairs[key].push(route);
        });

        return Object.entries(routePairs)
            .filter(([_, routes]) => routes.length >= 2)
            .map(([key, routes]) => {
                const [origin, destination] = key.split('|');
                const avgDuration = routes.reduce((sum, r) => sum + (r.duration_minutes || 0), 0) / routes.length;
                const avgFuelCost = routes.reduce((sum, r) => sum + (r.fuel_cost || 0), 0) / routes.length;
                const totalTrips = routes.length;
                
                return {
                    origin,
                    destination,
                    trips: totalTrips,
                    avgDuration,
                    avgFuelCost,
                    routes
                };
            })
            .sort((a, b) => b.trips - a.trips);
    };

    const recurringRoutes = findRecurringRoutes();

    const analyzeInefficiencies = async () => {
        if (recurringRoutes.length === 0) {
            toast.error("Need at least 2 trips on the same route to analyze");
            return;
        }

        setAnalyzing(true);
        try {
            const topRoute = recurringRoutes[0];
            const routeData = topRoute.routes.map(r => ({
                date: r.date,
                duration: r.duration_minutes,
                distance: r.distance_miles,
                fuel_cost: r.fuel_cost,
                traffic: r.traffic_conditions,
                time_of_day: r.time_of_day
            }));

            const prompt = `Analyze this recurring route for inefficiencies and suggest improvements.

Route: ${topRoute.origin} to ${topRoute.destination}
Times traveled: ${topRoute.trips}
Average duration: ${topRoute.avgDuration.toFixed(0)} minutes
Average fuel cost: £${topRoute.avgFuelCost.toFixed(2)}

Historical data:
${JSON.stringify(routeData, null, 2)}

Provide analysis in JSON format:
{
    "inefficiency_score": number (1-10, where 10 is most inefficient),
    "key_findings": ["finding 1", "finding 2", "finding 3"],
    "recommendations": ["recommendation 1", "recommendation 2", "recommendation 3"],
    "best_time_to_travel": "time range with explanation",
    "potential_savings": {
        "time_minutes": number,
        "fuel_cost_gbp": number
    },
    "alternative_route_suggestion": "suggested alternative route if applicable"
}`;

            const result = await base44.integrations.Core.InvokeLLM({
                prompt: prompt,
                add_context_from_internet: true,
                response_json_schema: {
                    type: "object",
                    properties: {
                        inefficiency_score: { type: "number" },
                        key_findings: { type: "array", items: { type: "string" } },
                        recommendations: { type: "array", items: { type: "string" } },
                        best_time_to_travel: { type: "string" },
                        potential_savings: {
                            type: "object",
                            properties: {
                                time_minutes: { type: "number" },
                                fuel_cost_gbp: { type: "number" }
                            }
                        },
                        alternative_route_suggestion: { type: "string" }
                    }
                }
            });

            setAnalysis({ route: topRoute, insights: result });
        } catch (error) {
            toast.error("Failed to analyze routes");
            console.error(error);
        } finally {
            setAnalyzing(false);
        }
    };

    return (
        <div className="space-y-6">
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle className="flex items-center gap-2">
                            <Repeat className="w-5 h-5 text-purple-600" />
                            Recurring Routes
                        </CardTitle>
                        <Badge variant="secondary">{recurringRoutes.length} found</Badge>
                    </div>
                </CardHeader>
                <CardContent>
                    {recurringRoutes.length === 0 ? (
                        <div className="text-center py-8">
                            <Repeat className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                            <p className="text-slate-600">No recurring routes detected yet</p>
                            <p className="text-sm text-slate-500 mt-1">Use the same routes multiple times to enable analysis</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {recurringRoutes.map((route, idx) => (
                                <div key={idx} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                                    <div className="flex items-start justify-between mb-2">
                                        <div className="flex-1">
                                            <p className="font-medium text-slate-900">{route.origin}</p>
                                            <p className="text-sm text-slate-600">→ {route.destination}</p>
                                        </div>
                                        <Badge className="bg-purple-100 text-purple-700">
                                            {route.trips} trips
                                        </Badge>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2 text-sm mt-3">
                                        <div>
                                            <p className="text-slate-500">Avg Duration</p>
                                            <p className="font-medium text-slate-900">{route.avgDuration.toFixed(0)} min</p>
                                        </div>
                                        <div>
                                            <p className="text-slate-500">Avg Fuel Cost</p>
                                            <p className="font-medium text-slate-900">£{route.avgFuelCost.toFixed(2)}</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            {recurringRoutes.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <TrendingUp className="w-5 h-5 text-blue-600" />
                            AI Efficiency Analysis
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {!analysis ? (
                            <div className="text-center py-8">
                                <Button 
                                    onClick={analyzeInefficiencies}
                                    disabled={analyzing}
                                    size="lg"
                                    className="bg-blue-600 hover:bg-blue-700"
                                >
                                    {analyzing ? (
                                        <>
                                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                            Analyzing...
                                        </>
                                    ) : (
                                        <>
                                            <TrendingUp className="w-5 h-5 mr-2" />
                                            Analyze Most Frequent Route
                                        </>
                                    )}
                                </Button>
                                <p className="text-sm text-slate-500 mt-2">
                                    Get AI-powered insights to optimize your most traveled route
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {/* Inefficiency Score */}
                                <div className="p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg border border-blue-200">
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="font-medium text-slate-900">Efficiency Score</p>
                                        <Badge className={
                                            analysis.insights.inefficiency_score <= 3 ? "bg-green-600" :
                                            analysis.insights.inefficiency_score <= 6 ? "bg-amber-600" :
                                            "bg-red-600"
                                        }>
                                            {analysis.insights.inefficiency_score}/10
                                        </Badge>
                                    </div>
                                    <p className="text-sm text-slate-600">
                                        Route: {analysis.route.origin} → {analysis.route.destination}
                                    </p>
                                </div>

                                {/* Key Findings */}
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-2">
                                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                                        <p className="font-medium text-slate-900">Key Findings</p>
                                    </div>
                                    <ul className="space-y-2">
                                        {analysis.insights.key_findings.map((finding, idx) => (
                                            <li key={idx} className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">
                                                • {finding}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Recommendations */}
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2 mb-2">
                                        <Lightbulb className="w-4 h-4 text-yellow-500" />
                                        <p className="font-medium text-slate-900">Recommendations</p>
                                    </div>
                                    <ul className="space-y-2">
                                        {analysis.insights.recommendations.map((rec, idx) => (
                                            <li key={idx} className="text-sm text-slate-700 bg-green-50 p-3 rounded-lg border border-green-200">
                                                ✓ {rec}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Potential Savings */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                                        <p className="text-sm text-slate-600 mb-1">Time Savings</p>
                                        <p className="text-2xl font-bold text-blue-600">
                                            {analysis.insights.potential_savings.time_minutes} min
                                        </p>
                                    </div>
                                    <div className="p-4 bg-green-50 rounded-lg border border-green-200">
                                        <p className="text-sm text-slate-600 mb-1">Cost Savings</p>
                                        <p className="text-2xl font-bold text-green-600">
                                            £{analysis.insights.potential_savings.fuel_cost_gbp.toFixed(2)}
                                        </p>
                                    </div>
                                </div>

                                {/* Best Time to Travel */}
                                <div className="p-4 bg-purple-50 rounded-lg border border-purple-200">
                                    <p className="font-medium text-slate-900 mb-1">Best Time to Travel</p>
                                    <p className="text-sm text-slate-700">{analysis.insights.best_time_to_travel}</p>
                                </div>

                                {/* Alternative Route */}
                                {analysis.insights.alternative_route_suggestion && (
                                    <div className="p-4 bg-amber-50 rounded-lg border border-amber-200">
                                        <p className="font-medium text-slate-900 mb-1">Alternative Route</p>
                                        <p className="text-sm text-slate-700">{analysis.insights.alternative_route_suggestion}</p>
                                    </div>
                                )}

                                <Button 
                                    variant="outline" 
                                    onClick={() => setAnalysis(null)}
                                    className="w-full"
                                >
                                    Analyze Different Route
                                </Button>
                            </div>
                        )}
                    </CardContent>
                </Card>
            )}
        </div>
    );
}