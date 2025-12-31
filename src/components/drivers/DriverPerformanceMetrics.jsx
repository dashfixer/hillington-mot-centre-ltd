import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
    TrendingUp, AlertTriangle, CheckCircle, Star, 
    FileCheck, Clock
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function DriverPerformanceMetrics({ 
    driver, 
    damageReports = [], 
    ratings = [],
    documents = []
}) {
    // Calculate metrics
    const totalReports = damageReports.length;
    const accidents = damageReports.filter(r => r.report_type === "accident").length;
    const damageOnly = damageReports.filter(r => r.report_type === "damage").length;
    const servicing = damageReports.filter(r => r.report_type === "servicing").length;
    
    // Calculate average rating
    const avgRating = ratings.length > 0 
        ? (ratings.reduce((sum, r) => sum + r.rating, 0) / ratings.length).toFixed(1)
        : null;
    
    // Calculate on-time document submissions
    const expiredDocs = documents.filter(doc => {
        if (!doc.expiry_date) return false;
        return new Date(doc.expiry_date) < new Date();
    }).length;
    
    // Document compliance
    const docCompliance = documents.length > 0 
        ? Math.round(((documents.length - expiredDocs) / documents.length) * 100)
        : 100;

    const metrics = [
        {
            label: "Overall Rating",
            value: avgRating ? `${avgRating}/5` : "No ratings",
            icon: Star,
            color: avgRating >= 4 ? "text-green-600" : avgRating >= 3 ? "text-amber-600" : "text-red-600",
            bg: avgRating >= 4 ? "bg-green-50" : avgRating >= 3 ? "bg-amber-50" : "bg-red-50"
        },
        {
            label: "Total Reports",
            value: totalReports,
            icon: FileCheck,
            color: "text-blue-600",
            bg: "bg-blue-50"
        },
        {
            label: "Accidents",
            value: accidents,
            icon: AlertTriangle,
            color: accidents === 0 ? "text-green-600" : "text-red-600",
            bg: accidents === 0 ? "bg-green-50" : "bg-red-50"
        },
        {
            label: "Document Compliance",
            value: `${docCompliance}%`,
            icon: CheckCircle,
            color: docCompliance >= 90 ? "text-green-600" : docCompliance >= 70 ? "text-amber-600" : "text-red-600",
            bg: docCompliance >= 90 ? "bg-green-50" : docCompliance >= 70 ? "bg-amber-50" : "bg-red-50"
        }
    ];

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-600" />
                    Performance Metrics
                </CardTitle>
            </CardHeader>
            <CardContent>
                <div className="grid grid-cols-2 gap-4">
                    {metrics.map((metric, idx) => {
                        const Icon = metric.icon;
                        return (
                            <div key={idx} className={cn("p-4 rounded-xl", metric.bg)}>
                                <div className="flex items-center gap-2 mb-2">
                                    <Icon className={cn("w-4 h-4", metric.color)} />
                                    <span className="text-xs font-medium text-slate-600">
                                        {metric.label}
                                    </span>
                                </div>
                                <p className={cn("text-2xl font-bold", metric.color)}>
                                    {metric.value}
                                </p>
                            </div>
                        );
                    })}
                </div>

                {/* Detailed breakdown */}
                <div className="mt-4 pt-4 border-t border-slate-200">
                    <p className="text-sm font-medium text-slate-700 mb-3">Report Breakdown</p>
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600">Accidents</span>
                            <Badge variant="secondary" className={accidents === 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}>
                                {accidents}
                            </Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600">Damage Reports</span>
                            <Badge variant="secondary">{damageOnly}</Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600">Servicing Reports</span>
                            <Badge variant="secondary" className="bg-blue-100 text-blue-700">{servicing}</Badge>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}