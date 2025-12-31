import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star, MessageSquare } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

export default function DriverRatingsList({ ratings = [] }) {
    const categoryLabels = {
        overall: "Overall",
        vehicle_condition: "Vehicle Condition",
        punctuality: "Punctuality",
        communication: "Communication",
        professionalism: "Professionalism"
    };

    // Calculate average by category
    const avgByCategory = {};
    const categories = ["overall", "vehicle_condition", "punctuality", "communication", "professionalism"];
    
    categories.forEach(cat => {
        const catRatings = ratings.filter(r => r.category === cat);
        if (catRatings.length > 0) {
            avgByCategory[cat] = (catRatings.reduce((sum, r) => sum + r.rating, 0) / catRatings.length).toFixed(1);
        }
    });

    return (
        <Card className="border-0 shadow-sm">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-yellow-500" />
                    Ratings & Feedback
                </CardTitle>
            </CardHeader>
            <CardContent>
                {/* Category Averages */}
                {Object.keys(avgByCategory).length > 0 && (
                    <div className="mb-4 p-4 bg-slate-50 rounded-lg">
                        <p className="text-sm font-medium text-slate-700 mb-3">Average Ratings</p>
                        <div className="grid grid-cols-2 gap-3">
                            {Object.entries(avgByCategory).map(([cat, avg]) => (
                                <div key={cat} className="flex items-center justify-between">
                                    <span className="text-xs text-slate-600">{categoryLabels[cat]}</span>
                                    <div className="flex items-center gap-1">
                                        <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                                        <span className="text-sm font-bold text-slate-900">{avg}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Individual Ratings */}
                {ratings.length === 0 ? (
                    <p className="text-slate-500 text-center py-8">No ratings yet</p>
                ) : (
                    <div className="space-y-3 max-h-96 overflow-y-auto">
                        {ratings
                            .sort((a, b) => new Date(b.created_date) - new Date(a.created_date))
                            .map(rating => (
                                <div key={rating.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200">
                                    <div className="flex items-start justify-between mb-2">
                                        <div>
                                            <Badge variant="secondary" className="mb-2">
                                                {categoryLabels[rating.category]}
                                            </Badge>
                                            <div className="flex items-center gap-1">
                                                {[1, 2, 3, 4, 5].map(star => (
                                                    <Star
                                                        key={star}
                                                        className={cn(
                                                            "w-4 h-4",
                                                            star <= rating.rating
                                                                ? "fill-yellow-400 text-yellow-400"
                                                                : "text-slate-300"
                                                        )}
                                                    />
                                                ))}
                                            </div>
                                        </div>
                                        <span className="text-xs text-slate-500">
                                            {format(new Date(rating.created_date), "dd MMM yyyy")}
                                        </span>
                                    </div>
                                    
                                    {rating.feedback && (
                                        <div className="mt-3 pt-3 border-t border-slate-200">
                                            <div className="flex items-start gap-2">
                                                <MessageSquare className="w-4 h-4 text-slate-400 mt-0.5" />
                                                <p className="text-sm text-slate-700 flex-1">
                                                    {rating.feedback}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                    
                                    {rating.submitted_by && (
                                        <p className="text-xs text-slate-500 mt-2">
                                            By: {rating.submitted_by}
                                        </p>
                                    )}
                                </div>
                            ))}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}