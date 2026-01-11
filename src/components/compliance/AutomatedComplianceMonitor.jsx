import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { 
    Shield, Loader2, AlertTriangle, CheckCircle2, 
    FileCheck, Car, Users, Mail, Bell
} from "lucide-react";
import { toast } from "sonner";
import { differenceInDays, format } from "date-fns";

export default function AutomatedComplianceMonitor({ vehicles, drivers }) {
    const [monitoring, setMonitoring] = useState(false);
    const [results, setResults] = useState(null);
    const [progress, setProgress] = useState(0);

    const runComplianceCheck = async () => {
        setMonitoring(true);
        setProgress(0);
        
        try {
            // Step 1: Gather all expiry data
            setProgress(20);
            const complianceData = {
                drivers: drivers.map(d => ({
                    id: d.id,
                    name: d.full_name,
                    email: d.email,
                    licence_number: d.drivers_licence_number,
                    licence_expiry: d.drivers_licence_expiry,
                    badge_number: d.taxi_badge_number,
                    badge_expiry: d.taxi_badge_expiry,
                    status: d.status
                })),
                vehicles: vehicles.map(v => ({
                    id: v.id,
                    registration: v.registration_number,
                    make: v.make,
                    model: v.model,
                    insurance_expiry: v.insurance_expiry_date,
                    road_tax_expiry: v.road_tax_expiry_date,
                    mot_expiry: v.mot_due_date,
                    council_test: v.council_test_date,
                    plate_expiry: v.plate_expiry_date,
                    status: v.status
                }))
            };

            // Step 2: AI Analysis
            setProgress(40);
            const aiAnalysis = await base44.integrations.Core.InvokeLLM({
                prompt: `You are a compliance monitoring AI. Analyze the following fleet data and identify compliance issues.

Current Date: ${new Date().toISOString().split('T')[0]}

Fleet Data:
${JSON.stringify(complianceData, null, 2)}

Identify:
1. Critical issues (expired or expiring within 7 days)
2. High priority (expiring within 14 days)
3. Medium priority (expiring within 30 days)
4. Low priority (expiring within 60 days)

For each issue, specify:
- Type (driver_licence, taxi_badge, insurance, mot, road_tax, etc.)
- Entity (driver name or vehicle registration)
- Expiry date
- Days until expiry (can be negative if expired)
- Recommended action
- Who to notify

Return JSON with categorized issues.`,
                response_json_schema: {
                    type: "object",
                    properties: {
                        critical_issues: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    entity_id: { type: "string" },
                                    entity_name: { type: "string" },
                                    entity_type: { type: "string" },
                                    compliance_type: { type: "string" },
                                    expiry_date: { type: "string" },
                                    days_until_expiry: { type: "number" },
                                    recommended_action: { type: "string" },
                                    notify: { type: "array", items: { type: "string" } }
                                }
                            }
                        },
                        high_priority: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    entity_id: { type: "string" },
                                    entity_name: { type: "string" },
                                    entity_type: { type: "string" },
                                    compliance_type: { type: "string" },
                                    expiry_date: { type: "string" },
                                    days_until_expiry: { type: "number" },
                                    recommended_action: { type: "string" },
                                    notify: { type: "array", items: { type: "string" } }
                                }
                            }
                        },
                        medium_priority: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    entity_id: { type: "string" },
                                    entity_name: { type: "string" },
                                    entity_type: { type: "string" },
                                    compliance_type: { type: "string" },
                                    expiry_date: { type: "string" },
                                    days_until_expiry: { type: "number" },
                                    recommended_action: { type: "string" },
                                    notify: { type: "array", items: { type: "string" } }
                                }
                            }
                        },
                        compliance_summary: { type: "string" },
                        total_issues: { type: "number" }
                    }
                }
            });

            setProgress(60);

            // Step 3: Send Notifications
            const notificationsSent = {
                drivers: 0,
                admins: 0
            };

            // Send driver notifications
            for (const issue of [...aiAnalysis.critical_issues, ...aiAnalysis.high_priority]) {
                if (issue.entity_type === "driver") {
                    const driver = drivers.find(d => d.id === issue.entity_id);
                    if (driver) {
                        // In-app notification
                        await base44.entities.DriverNotification.create({
                            driver_id: driver.id,
                            driver_email: driver.email,
                            notification_type: "document_expiry",
                            title: `⚠️ ${issue.compliance_type.replace(/_/g, ' ').toUpperCase()} Expiring Soon`,
                            message: `Your ${issue.compliance_type.replace(/_/g, ' ')} expires on ${format(new Date(issue.expiry_date), 'dd MMM yyyy')} (${Math.abs(issue.days_until_expiry)} days ${issue.days_until_expiry < 0 ? 'overdue' : 'remaining'}). ${issue.recommended_action}`,
                            priority: issue.days_until_expiry < 0 ? "urgent" : "high"
                        });

                        // Email notification
                        if (driver.email && issue.days_until_expiry <= 7) {
                            await base44.integrations.Core.SendEmail({
                                to: driver.email,
                                subject: `URGENT: ${issue.compliance_type.replace(/_/g, ' ').toUpperCase()} Expiring`,
                                body: `Dear ${driver.full_name},\n\nYour ${issue.compliance_type.replace(/_/g, ' ')} ${issue.days_until_expiry < 0 ? 'has expired' : 'is expiring soon'}.\n\nExpiry Date: ${format(new Date(issue.expiry_date), 'dd MMM yyyy')}\nDays ${issue.days_until_expiry < 0 ? 'Overdue' : 'Remaining'}: ${Math.abs(issue.days_until_expiry)}\n\nAction Required: ${issue.recommended_action}\n\nPlease update your documents immediately to maintain compliance.\n\nBest regards,\nFleet Management Team`
                            });
                        }
                        notificationsSent.drivers++;
                    }
                }
            }

            setProgress(80);

            // Send admin notification summary
            const admin = await base44.auth.me();
            const criticalCount = aiAnalysis.critical_issues.length;
            const highCount = aiAnalysis.high_priority.length;
            
            if (criticalCount > 0 || highCount > 0) {
                await base44.integrations.Core.SendEmail({
                    to: admin.email,
                    subject: `Fleet Compliance Alert - ${criticalCount} Critical, ${highCount} High Priority Issues`,
                    body: `Fleet Compliance Monitoring Report
Generated: ${format(new Date(), 'dd MMM yyyy HH:mm')}

Summary:
- Critical Issues: ${criticalCount}
- High Priority Issues: ${highCount}
- Medium Priority Issues: ${aiAnalysis.medium_priority.length}
- Total Issues: ${aiAnalysis.total_issues}

${aiAnalysis.compliance_summary}

CRITICAL ISSUES:
${aiAnalysis.critical_issues.map(i => `• ${i.entity_name}: ${i.compliance_type.replace(/_/g, ' ')} ${i.days_until_expiry < 0 ? 'EXPIRED' : 'expires in ' + i.days_until_expiry + ' days'}`).join('\n')}

HIGH PRIORITY ISSUES:
${aiAnalysis.high_priority.map(i => `• ${i.entity_name}: ${i.compliance_type.replace(/_/g, ' ')} expires in ${i.days_until_expiry} days`).join('\n')}

Please review the dashboard for full details and take necessary actions.

Best regards,
Automated Compliance System`
                });
                notificationsSent.admins++;
            }

            // Step 4: Log compliance check
            await base44.entities.NotificationLog.create({
                notification_type: "daily_summary",
                recipient: admin.email,
                method: "email",
                subject: "Automated Compliance Check Completed",
                message: `Compliance check completed. ${aiAnalysis.total_issues} issues found. ${notificationsSent.drivers} drivers notified, ${notificationsSent.admins} admins notified.`,
                status: "sent",
                sent_at: new Date().toISOString()
            });

            setProgress(100);
            setResults({ ...aiAnalysis, notificationsSent });
            toast.success(`Compliance check complete - ${aiAnalysis.total_issues} issues found`);
            
        } catch (error) {
            console.error("Compliance check error:", error);
            toast.error("Failed to complete compliance check");
        } finally {
            setMonitoring(false);
        }
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case "critical": return "bg-red-100 text-red-700 border-red-300";
            case "high": return "bg-orange-100 text-orange-700 border-orange-300";
            case "medium": return "bg-amber-100 text-amber-700 border-amber-300";
            default: return "bg-blue-100 text-blue-700 border-blue-300";
        }
    };

    const IssuesList = ({ issues, priority }) => (
        <div className="space-y-2">
            {issues.map((issue, idx) => (
                <Alert key={idx} className={getPriorityColor(priority)}>
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <p className="font-semibold">
                                    {issue.entity_type === "driver" ? <Users className="w-3 h-3 inline mr-1" /> : <Car className="w-3 h-3 inline mr-1" />}
                                    {issue.entity_name}
                                </p>
                                <p className="text-sm mt-1">
                                    {issue.compliance_type.replace(/_/g, ' ').toUpperCase()}
                                    {issue.days_until_expiry < 0 
                                        ? ` - EXPIRED ${Math.abs(issue.days_until_expiry)} days ago`
                                        : ` - expires in ${issue.days_until_expiry} days`
                                    }
                                </p>
                                <p className="text-xs mt-1 opacity-90">{issue.recommended_action}</p>
                            </div>
                            <Badge variant="outline" className="text-xs">
                                {format(new Date(issue.expiry_date), 'dd MMM')}
                            </Badge>
                        </div>
                    </AlertDescription>
                </Alert>
            ))}
        </div>
    );

    return (
        <Card className="border-2 border-blue-200 bg-gradient-to-br from-blue-50 to-white">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Shield className="w-6 h-6 text-blue-600" />
                    Automated Compliance Monitoring
                </CardTitle>
                <p className="text-sm text-slate-500">
                    AI-powered system to check driver and vehicle document expiries
                </p>
            </CardHeader>
            <CardContent className="space-y-6">
                <Button
                    onClick={runComplianceCheck}
                    disabled={monitoring}
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    size="lg"
                >
                    {monitoring ? (
                        <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Running Compliance Check...
                        </>
                    ) : (
                        <>
                            <FileCheck className="w-5 h-5 mr-2" />
                            Run Compliance Check
                        </>
                    )}
                </Button>

                {monitoring && (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-600">Progress</span>
                            <span className="font-semibold">{progress}%</span>
                        </div>
                        <Progress value={progress} className="h-2" />
                    </div>
                )}

                {results && (
                    <div className="space-y-6">
                        {/* Summary */}
                        <Alert className="bg-slate-50 border-slate-200">
                            <CheckCircle2 className="h-4 w-4 text-slate-600" />
                            <AlertDescription>
                                <p className="font-semibold mb-2">Compliance Check Summary</p>
                                <p className="text-sm">{results.compliance_summary}</p>
                                <div className="flex items-center gap-4 mt-3 text-sm">
                                    <span className="flex items-center gap-1">
                                        <Mail className="w-3 h-3" />
                                        {results.notificationsSent.drivers} drivers notified
                                    </span>
                                    <span className="flex items-center gap-1">
                                        <Bell className="w-3 h-3" />
                                        {results.notificationsSent.admins} admins notified
                                    </span>
                                </div>
                            </AlertDescription>
                        </Alert>

                        {/* Critical Issues */}
                        {results.critical_issues?.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5 text-red-600" />
                                    <h3 className="font-bold text-slate-900">
                                        Critical Issues ({results.critical_issues.length})
                                    </h3>
                                </div>
                                <IssuesList issues={results.critical_issues} priority="critical" />
                            </div>
                        )}

                        {/* High Priority */}
                        {results.high_priority?.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5 text-orange-600" />
                                    <h3 className="font-bold text-slate-900">
                                        High Priority ({results.high_priority.length})
                                    </h3>
                                </div>
                                <IssuesList issues={results.high_priority} priority="high" />
                            </div>
                        )}

                        {/* Medium Priority */}
                        {results.medium_priority?.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                                    <h3 className="font-bold text-slate-900">
                                        Medium Priority ({results.medium_priority.length})
                                    </h3>
                                </div>
                                <IssuesList issues={results.medium_priority} priority="medium" />
                            </div>
                        )}

                        {/* All Clear */}
                        {results.total_issues === 0 && (
                            <Alert className="bg-green-50 border-green-200">
                                <CheckCircle2 className="h-4 w-4 text-green-600" />
                                <AlertDescription className="text-green-800">
                                    ✅ All driver and vehicle documents are compliant. No upcoming expiries detected.
                                </AlertDescription>
                            </Alert>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}