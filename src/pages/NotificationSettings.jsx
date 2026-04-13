import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { 
    Bell, Save, ArrowLeft, Shield, FileCheck, Building2, 
    BadgeCheck, Calendar, AlertTriangle, Mail, MessageSquare,
    Phone, Wrench
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

import NotificationPreferenceCard from "@/components/notifications/NotificationPreferenceCard";

const NotificationSettings = base44.entities.NotificationSettings;

export default function NotificationSettingsPage() {
    const [user, setUser] = useState(null);
    const queryClient = useQueryClient();

    const [settings, setSettings] = useState({
        phone_number: "",
        notification_method: "email",
        insurance_expiry_alert: true,
        insurance_alert_days: 30,
        road_tax_expiry_alert: true,
        road_tax_alert_days: 30,
        mot_expiry_alert: true,
        mot_alert_days: 14,
        council_test_alert: true,
        council_test_alert_days: 14,
        driver_licence_alert: true,
        driver_licence_alert_days: 60,
        taxi_badge_alert: true,
        taxi_badge_alert_days: 30,
        damage_report_alert: true,
        maintenance_alert: true,
        maintenance_alert_days: 7,
        daily_summary: false
    });

    useEffect(() => {
        base44.auth.me().then(setUser).catch(() => {});
    }, []);

    const { data: existingSettings, isLoading } = useQuery({
        queryKey: ['notification-settings', user?.email],
        queryFn: async () => {
            if (!user?.email) return null;
            const list = await NotificationSettings.filter({ user_email: user.email });
            return list[0] || null;
        },
        enabled: !!user?.email
    });

    useEffect(() => {
        if (existingSettings) {
            setSettings(prev => ({
                ...prev,
                ...existingSettings
            }));
        } else if (user?.email) {
            setSettings(prev => ({
                ...prev,
                user_email: user.email
            }));
        }
    }, [existingSettings, user]);

    const saveMutation = useMutation({
        mutationFn: async (data) => {
            if (existingSettings?.id) {
                return NotificationSettings.update(existingSettings.id, data);
            } else {
                return NotificationSettings.create({ ...data, user_email: user.email });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['notification-settings'] });
            toast.success("Notification settings saved successfully");
        }
    });

    const handleSave = () => {
        saveMutation.mutate(settings);
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-slate-900"></div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link to={createPageUrl("AdminDashboard")}>
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                        </Link>
                        <div>
                            <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                                Notification Settings
                            </h1>
                            <p className="text-slate-500 mt-1">
                                Configure alerts for expiring documents and events
                            </p>
                        </div>
                    </div>
                    <Button 
                        className="bg-slate-900 hover:bg-slate-800"
                        onClick={handleSave}
                        disabled={saveMutation.isPending}
                    >
                        <Save className="w-4 h-4 mr-2" />
                        {saveMutation.isPending ? "Saving..." : "Save Settings"}
                    </Button>
                </div>

                <Tabs defaultValue="preferences" className="space-y-6">
                    <TabsList className="bg-white border border-slate-200">
                        <TabsTrigger value="preferences">
                            <Bell className="w-4 h-4 mr-2" />
                            Preferences
                        </TabsTrigger>
                        <TabsTrigger value="contact">
                            <Phone className="w-4 h-4 mr-2" />
                            Contact Info
                        </TabsTrigger>
                    </TabsList>

                    {/* Contact Info Tab */}
                    <TabsContent value="contact" className="space-y-6">
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle>Contact Information</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email Address</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        value={user?.email || ""}
                                        disabled
                                        className="bg-slate-50"
                                    />
                                    <p className="text-sm text-slate-500">
                                        Email notifications will be sent to this address
                                    </p>
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="phone">Phone Number (for SMS)</Label>
                                    <Input
                                        id="phone"
                                        type="tel"
                                        value={settings.phone_number}
                                        onChange={(e) => setSettings({...settings, phone_number: e.target.value})}
                                        placeholder="+44 7123 456789"
                                    />
                                    <p className="text-sm text-slate-500">
                                        Include country code (e.g., +44 for UK)
                                    </p>
                                </div>

                                <div className="space-y-3">
                                    <Label>Notification Method</Label>
                                    <RadioGroup 
                                        value={settings.notification_method}
                                        onValueChange={(value) => setSettings({...settings, notification_method: value})}
                                    >
                                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <RadioGroupItem value="email" id="method-email" />
                                            <Label htmlFor="method-email" className="flex items-center gap-2 cursor-pointer flex-1">
                                                <Mail className="w-4 h-4 text-blue-600" />
                                                <div>
                                                    <p className="font-medium">Email Only</p>
                                                    <p className="text-xs text-slate-500">Receive notifications via email</p>
                                                </div>
                                            </Label>
                                        </div>
                                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <RadioGroupItem value="sms" id="method-sms" />
                                            <Label htmlFor="method-sms" className="flex items-center gap-2 cursor-pointer flex-1">
                                                <MessageSquare className="w-4 h-4 text-green-600" />
                                                <div>
                                                    <p className="font-medium">SMS Only</p>
                                                    <p className="text-xs text-slate-500">Receive notifications via text message</p>
                                                </div>
                                            </Label>
                                        </div>
                                        <div className="flex items-center space-x-3 p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <RadioGroupItem value="both" id="method-both" />
                                            <Label htmlFor="method-both" className="flex items-center gap-2 cursor-pointer flex-1">
                                                <Bell className="w-4 h-4 text-purple-600" />
                                                <div>
                                                    <p className="font-medium">Both Email & SMS</p>
                                                    <p className="text-xs text-slate-500">Receive notifications via both channels</p>
                                                </div>
                                            </Label>
                                        </div>
                                    </RadioGroup>
                                </div>

                                {(settings.notification_method === "sms" || settings.notification_method === "both") && !settings.phone_number && (
                                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg">
                                        <p className="text-sm text-amber-800">
                                            ⚠️ Please add your phone number above to receive SMS notifications
                                        </p>
                                    </div>
                                )}

                                <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                                    <p className="text-sm text-blue-800 font-medium mb-1">
                                        📱 SMS Feature Note
                                    </p>
                                    <p className="text-sm text-blue-700">
                                        SMS notifications require backend functions to be enabled. Currently, email notifications are fully functional. Enable backend functions in your app settings to activate SMS.
                                    </p>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    {/* Preferences Tab */}
                    <TabsContent value="preferences" className="space-y-6">
                        {/* Vehicle Alerts */}
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 mb-4">Vehicle Document Alerts</h2>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <NotificationPreferenceCard
                                    title="Insurance Expiry"
                                    description="Get notified when vehicle insurance is expiring"
                                    enabled={settings.insurance_expiry_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, insurance_expiry_alert: checked})}
                                    daysValue={settings.insurance_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, insurance_alert_days: days})}
                                    icon={Shield}
                                    color="blue"
                                />
                                <NotificationPreferenceCard
                                    title="Road Tax Expiry"
                                    description="Get notified when vehicle road tax is expiring"
                                    enabled={settings.road_tax_expiry_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, road_tax_expiry_alert: checked})}
                                    daysValue={settings.road_tax_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, road_tax_alert_days: days})}
                                    icon={FileCheck}
                                    color="green"
                                />
                                <NotificationPreferenceCard
                                    title="MOT Due Date"
                                    description="Get notified when vehicle MOT is due"
                                    enabled={settings.mot_expiry_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, mot_expiry_alert: checked})}
                                    daysValue={settings.mot_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, mot_alert_days: days})}
                                    icon={FileCheck}
                                    color="amber"
                                />
                                <NotificationPreferenceCard
                                    title="Council Test"
                                    description="Get notified when council test is due"
                                    enabled={settings.council_test_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, council_test_alert: checked})}
                                    daysValue={settings.council_test_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, council_test_alert_days: days})}
                                    icon={Building2}
                                    color="purple"
                                />
                            </div>
                        </div>

                        {/* Driver Alerts */}
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 mb-4">Driver Document Alerts</h2>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <NotificationPreferenceCard
                                    title="Driving Licence Expiry"
                                    description="Get notified when driver's licence is expiring"
                                    enabled={settings.driver_licence_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, driver_licence_alert: checked})}
                                    daysValue={settings.driver_licence_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, driver_licence_alert_days: days})}
                                    icon={BadgeCheck}
                                    color="blue"
                                />
                                <NotificationPreferenceCard
                                    title="Taxi Badge Expiry"
                                    description="Get notified when taxi badge/PCO licence is expiring"
                                    enabled={settings.taxi_badge_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, taxi_badge_alert: checked})}
                                    daysValue={settings.taxi_badge_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, taxi_badge_alert_days: days})}
                                    icon={Calendar}
                                    color="green"
                                />
                            </div>
                        </div>

                        {/* Other Alerts */}
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 mb-4">Event Alerts</h2>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <NotificationPreferenceCard
                                    title="New Damage Reports"
                                    description="Get notified immediately when a damage report is submitted"
                                    enabled={settings.damage_report_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, damage_report_alert: checked})}
                                    icon={AlertTriangle}
                                    color="red"
                                />
                                <NotificationPreferenceCard
                                    title="Scheduled Maintenance"
                                    description="Get notified before scheduled vehicle maintenance"
                                    enabled={settings.maintenance_alert}
                                    onEnabledChange={(checked) => setSettings({...settings, maintenance_alert: checked})}
                                    daysValue={settings.maintenance_alert_days}
                                    onDaysChange={(days) => setSettings({...settings, maintenance_alert_days: days})}
                                    icon={Wrench}
                                    color="blue"
                                />
                                <NotificationPreferenceCard
                                    title="Daily Summary"
                                    description="Receive a daily summary of fleet status and upcoming expirations"
                                    enabled={settings.daily_summary}
                                    onEnabledChange={(checked) => setSettings({...settings, daily_summary: checked})}
                                    icon={Bell}
                                    color="purple"
                                />
                            </div>
                        </div>
                    </TabsContent>
                </Tabs>
            </div>
        </div>
    );
}