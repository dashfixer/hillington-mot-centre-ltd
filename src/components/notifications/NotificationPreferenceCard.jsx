import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

export default function NotificationPreferenceCard({ 
    title, 
    description, 
    enabled, 
    onEnabledChange, 
    daysValue, 
    onDaysChange,
    icon: Icon,
    color = "blue"
}) {
    const colorClasses = {
        blue: "text-blue-600",
        green: "text-green-600",
        amber: "text-amber-600",
        red: "text-red-600",
        purple: "text-purple-600"
    };

    return (
        <Card className="border-0 shadow-sm hover:shadow-md transition-shadow">
            <CardContent className="p-5">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1">
                        {Icon && (
                            <div className={`mt-1 ${colorClasses[color]}`}>
                                <Icon className="w-5 h-5" />
                            </div>
                        )}
                        <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-semibold text-slate-900">{title}</h3>
                                {enabled && (
                                    <Badge variant="secondary" className="bg-green-100 text-green-700 text-xs">
                                        Active
                                    </Badge>
                                )}
                            </div>
                            <p className="text-sm text-slate-500 mb-3">{description}</p>
                            
                            {enabled && daysValue !== undefined && (
                                <div className="flex items-center gap-3 mt-3">
                                    <Label htmlFor={`days-${title}`} className="text-sm text-slate-600 whitespace-nowrap">
                                        Alert
                                    </Label>
                                    <Input
                                        id={`days-${title}`}
                                        type="number"
                                        min="1"
                                        max="90"
                                        value={daysValue}
                                        onChange={(e) => onDaysChange?.(parseInt(e.target.value))}
                                        className="w-20 h-9"
                                    />
                                    <span className="text-sm text-slate-500">days before</span>
                                </div>
                            )}
                        </div>
                    </div>
                    <Switch
                        checked={enabled}
                        onCheckedChange={onEnabledChange}
                    />
                </div>
            </CardContent>
        </Card>
    );
}