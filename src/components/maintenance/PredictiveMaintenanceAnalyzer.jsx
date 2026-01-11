import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
    Brain, Loader2, AlertTriangle, TrendingUp, Wrench, 
    DollarSign, Calendar, Activity
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function PredictiveMaintenanceAnalyzer({ vehicles, maintenance, mileageRecords, onScheduleMaintenance }) {
    const [analyzing, setAnalyzing] = useState(false);
    const [predictions, setPredictions] = useState(null);

    const analyzePredictiveMaintenance = async () => {
        setAnalyzing(true);
        try {
            // Prepare comprehensive data for AI analysis
            const vehicleData = vehicles.map(vehicle => {
                const vehicleMaintenance = maintenance.filter(m => m.vehicle_id === vehicle.id);
                const vehicleMileage = mileageRecords.filter(m => m.vehicle_id === vehicle.id);
                
                const latestMileage = vehicleMileage.length > 0 
                    ? Math.max(...vehicleMileage.map(m => m.mileage))
                    : 0;

                const maintenanceHistory = vehicleMaintenance.map(m => ({
                    type: m.maintenance_type,
                    date: m.completed_date || m.scheduled_date,
                    cost: m.cost || 0,
                    mileage: m.mileage || 0,
                    status: m.status
                }));

                // Calculate metrics
                const totalMaintenanceCost = maintenanceHistory.reduce((sum, m) => sum + m.cost, 0);
                const avgMaintenanceInterval = vehicleMaintenance.length > 1
                    ? Math.round((latestMileage - (vehicleMileage[0]?.mileage || 0)) / vehicleMaintenance.length)
                    : 0;

                return {
                    id: vehicle.id,
                    registration: vehicle.registration_number,
                    make: vehicle.make,
                    model: vehicle.model,
                    year: vehicle.year,
                    current_mileage: latestMileage,
                    maintenance_history: maintenanceHistory,
                    total_maintenance_cost: totalMaintenanceCost,
                    avg_maintenance_interval: avgMaintenanceInterval,
                    last_mot: vehicle.mot_due_date,
                    insurance_expiry: vehicle.insurance_expiry_date,
                    status: vehicle.status
                };
            });

            const prompt = `You are an expert automotive maintenance analyst. Analyze the following fleet vehicle data and predict potential mechanical failures.

Fleet Data:
${JSON.stringify(vehicleData, null, 2)}

For each vehicle, analyze:
1. Maintenance patterns and frequency
2. Mileage and wear indicators
3. Historical repair costs
4. Common failure points based on make/model/year
5. Time since last major service

Provide predictions in JSON format with the following structure for each vehicle that requires attention:
{
  "high_risk_vehicles": [
    {
      "vehicle_id": "string",
      "registration": "string",
      "risk_score": number (0-100, where 100 is highest risk),
      "predicted_failures": [
        {
          "component": "string (e.g., 'Brake System', 'Engine', 'Transmission')",
          "probability": number (0-100),
          "estimated_failure_timeframe": "string (e.g., '2-4 weeks', '1-2 months')",
          "estimated_cost_range": "string (e.g., '£300-£500')",
          "urgency": "critical|high|medium|low",
          "reasoning": "string (brief explanation)"
        }
      ],
      "recommended_actions": ["string array of recommended actions"],
      "estimated_total_cost": "string (total estimated cost range)"
    }
  ],
  "medium_risk_vehicles": [similar structure],
  "general_recommendations": ["string array of fleet-wide recommendations"]
}

Only include vehicles that show concerning patterns or require attention. Focus on actionable insights.`;

            const response = await base44.integrations.Core.InvokeLLM({
                prompt: prompt,
                response_json_schema: {
                    type: "object",
                    properties: {
                        high_risk_vehicles: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    vehicle_id: { type: "string" },
                                    registration: { type: "string" },
                                    risk_score: { type: "number" },
                                    predicted_failures: {
                                        type: "array",
                                        items: {
                                            type: "object",
                                            properties: {
                                                component: { type: "string" },
                                                probability: { type: "number" },
                                                estimated_failure_timeframe: { type: "string" },
                                                estimated_cost_range: { type: "string" },
                                                urgency: { type: "string" },
                                                reasoning: { type: "string" }
                                            }
                                        }
                                    },
                                    recommended_actions: {
                                        type: "array",
                                        items: { type: "string" }
                                    },
                                    estimated_total_cost: { type: "string" }
                                }
                            }
                        },
                        medium_risk_vehicles: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    vehicle_id: { type: "string" },
                                    registration: { type: "string" },
                                    risk_score: { type: "number" },
                                    predicted_failures: {
                                        type: "array",
                                        items: {
                                            type: "object",
                                            properties: {
                                                component: { type: "string" },
                                                probability: { type: "number" },
                                                estimated_failure_timeframe: { type: "string" },
                                                estimated_cost_range: { type: "string" },
                                                urgency: { type: "string" },
                                                reasoning: { type: "string" }
                                            }
                                        }
                                    },
                                    recommended_actions: {
                                        type: "array",
                                        items: { type: "string" }
                                    },
                                    estimated_total_cost: { type: "string" }
                                }
                            }
                        },
                        general_recommendations: {
                            type: "array",
                            items: { type: "string" }
                        }
                    }
                }
            });

            setPredictions(response);
            toast.success("AI analysis complete");
        } catch (error) {
            console.error("Prediction error:", error);
            toast.error("Failed to analyze maintenance data");
        } finally {
            setAnalyzing(false);
        }
    };

    const getUrgencyColor = (urgency) => {
        switch (urgency) {
            case "critical": return "bg-red-100 text-red-700 border-red-300";
            case "high": return "bg-orange-100 text-orange-700 border-orange-300";
            case "medium": return "bg-amber-100 text-amber-700 border-amber-300";
            default: return "bg-blue-100 text-blue-700 border-blue-300";
        }
    };

    const getRiskColor = (score) => {
        if (score >= 80) return "text-red-600";
        if (score >= 60) return "text-orange-600";
        if (score >= 40) return "text-amber-600";
        return "text-blue-600";
    };

    const VehiclePredictionCard = ({ vehicleData, riskLevel }) => {
        const vehicle = vehicles.find(v => v.id === vehicleData.vehicle_id);
        
        return (
            <Card className="border-2">
                <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                        <div>
                            <CardTitle className="text-lg">{vehicleData.registration}</CardTitle>
                            <p className="text-sm text-slate-500">
                                {vehicle?.make} {vehicle?.model} {vehicle?.year}
                            </p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs text-slate-500">Risk Score</p>
                            <p className={cn("text-2xl font-bold", getRiskColor(vehicleData.risk_score))}>
                                {vehicleData.risk_score}
                            </p>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    {/* Predicted Failures */}
                    <div className="space-y-3">
                        {vehicleData.predicted_failures.map((failure, idx) => (
                            <Alert key={idx} className={cn("border", getUrgencyColor(failure.urgency))}>
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription>
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <p className="font-semibold">{failure.component}</p>
                                            <Badge variant="outline" className="text-xs">
                                                {failure.probability}% probability
                                            </Badge>
                                        </div>
                                        <p className="text-sm">{failure.reasoning}</p>
                                        <div className="flex items-center gap-4 text-sm">
                                            <span className="flex items-center gap-1">
                                                <Calendar className="w-3 h-3" />
                                                {failure.estimated_failure_timeframe}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <DollarSign className="w-3 h-3" />
                                                {failure.estimated_cost_range}
                                            </span>
                                        </div>
                                    </div>
                                </AlertDescription>
                            </Alert>
                        ))}
                    </div>

                    {/* Recommended Actions */}
                    <div className="bg-slate-50 rounded-lg p-3">
                        <p className="font-semibold text-sm mb-2 flex items-center gap-2">
                            <Wrench className="w-4 h-4 text-blue-600" />
                            Recommended Actions
                        </p>
                        <ul className="space-y-1">
                            {vehicleData.recommended_actions.map((action, idx) => (
                                <li key={idx} className="text-sm text-slate-700 flex items-start gap-2">
                                    <span className="text-blue-600 mt-1">•</span>
                                    <span>{action}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Total Cost */}
                    <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                        <span className="font-semibold text-slate-900">Estimated Total Cost:</span>
                        <span className="font-bold text-blue-600">{vehicleData.estimated_total_cost}</span>
                    </div>

                    {/* Schedule Maintenance Button */}
                    {onScheduleMaintenance && (
                        <Button
                            onClick={() => onScheduleMaintenance(vehicleData.vehicle_id)}
                            className="w-full"
                            variant="outline"
                        >
                            Schedule Maintenance
                        </Button>
                    )}
                </CardContent>
            </Card>
        );
    };

    return (
        <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-white">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Brain className="w-6 h-6 text-blue-600" />
                    AI Predictive Maintenance
                </CardTitle>
                <p className="text-sm text-slate-500">
                    Analyze vehicle data to predict potential failures and estimate repair costs
                </p>
            </CardHeader>
            <CardContent className="space-y-6">
                <Button
                    onClick={analyzePredictiveMaintenance}
                    disabled={analyzing || vehicles.length === 0}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    size="lg"
                >
                    {analyzing ? (
                        <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Analyzing Fleet Data...
                        </>
                    ) : (
                        <>
                            <Activity className="w-5 h-5 mr-2" />
                            Run AI Predictive Analysis
                        </>
                    )}
                </Button>

                {predictions && (
                    <div className="space-y-6">
                        {/* High Risk Vehicles */}
                        {predictions.high_risk_vehicles?.length > 0 && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5 text-red-600" />
                                    <h3 className="font-bold text-lg text-slate-900">
                                        Critical Risk Vehicles ({predictions.high_risk_vehicles.length})
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {predictions.high_risk_vehicles.map((vehicle, idx) => (
                                        <VehiclePredictionCard
                                            key={idx}
                                            vehicleData={vehicle}
                                            riskLevel="high"
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Medium Risk Vehicles */}
                        {predictions.medium_risk_vehicles?.length > 0 && (
                            <div className="space-y-4">
                                <div className="flex items-center gap-2">
                                    <TrendingUp className="w-5 h-5 text-amber-600" />
                                    <h3 className="font-bold text-lg text-slate-900">
                                        Moderate Risk Vehicles ({predictions.medium_risk_vehicles.length})
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                    {predictions.medium_risk_vehicles.map((vehicle, idx) => (
                                        <VehiclePredictionCard
                                            key={idx}
                                            vehicleData={vehicle}
                                            riskLevel="medium"
                                        />
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* General Recommendations */}
                        {predictions.general_recommendations?.length > 0 && (
                            <Alert className="bg-blue-50 border-blue-200">
                                <Brain className="h-4 w-4 text-blue-600" />
                                <AlertDescription>
                                    <p className="font-semibold mb-2">Fleet-Wide Recommendations:</p>
                                    <ul className="space-y-1">
                                        {predictions.general_recommendations.map((rec, idx) => (
                                            <li key={idx} className="text-sm flex items-start gap-2">
                                                <span className="text-blue-600 mt-1">•</span>
                                                <span>{rec}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </AlertDescription>
                            </Alert>
                        )}

                        {/* No Issues Found */}
                        {predictions.high_risk_vehicles?.length === 0 && predictions.medium_risk_vehicles?.length === 0 && (
                            <Alert className="bg-green-50 border-green-200">
                                <AlertDescription className="text-green-800">
                                    ✅ No immediate maintenance concerns detected. All vehicles appear to be in good condition based on current data.
                                </AlertDescription>
                            </Alert>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}