import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { differenceInDays, isPast } from "date-fns";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bell, Send, CheckCircle } from "lucide-react";
import { toast } from "sonner";

export default function ExpiryNotificationChecker() {
    const [sending, setSending] = useState(false);
    const [lastCheck, setLastCheck] = useState(null);

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => base44.entities.Driver.list()
    });

    const { data: settings = [] } = useQuery({
        queryKey: ['notification-settings'],
        queryFn: () => base44.entities.NotificationSettings.list()
    });

    const { data: maintenance = [] } = useQuery({
        queryKey: ['maintenance-schedules'],
        queryFn: () => base44.entities.MaintenanceSchedule.filter({ status: "scheduled" })
    });

    const checkAndSendNotifications = async () => {
        setSending(true);
        let sentCount = 0;

        try {
            for (const setting of settings) {
                const notifications = [];

                // Check vehicle documents
                for (const vehicle of vehicles) {
                    // Insurance
                    if (setting.insurance_expiry_alert && vehicle.insurance_expiry_date) {
                        const days = differenceInDays(new Date(vehicle.insurance_expiry_date), new Date());
                        if (days <= setting.insurance_alert_days && days >= 0) {
                            notifications.push({
                                type: "insurance_expiry",
                                subject: `Insurance expiring soon - ${vehicle.registration_number}`,
                                message: `The insurance for vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) will expire in ${days} days on ${vehicle.insurance_expiry_date}.`,
                                vehicle: vehicle.registration_number
                            });
                        }
                    }

                    // Road Tax
                    if (setting.road_tax_expiry_alert && vehicle.road_tax_expiry_date) {
                        const days = differenceInDays(new Date(vehicle.road_tax_expiry_date), new Date());
                        if (days <= setting.road_tax_alert_days && days >= 0) {
                            notifications.push({
                                type: "road_tax_expiry",
                                subject: `Road tax expiring soon - ${vehicle.registration_number}`,
                                message: `The road tax for vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) will expire in ${days} days on ${vehicle.road_tax_expiry_date}.`,
                                vehicle: vehicle.registration_number
                            });
                        }
                    }

                    // MOT
                    if (setting.mot_expiry_alert && vehicle.mot_due_date) {
                        const days = differenceInDays(new Date(vehicle.mot_due_date), new Date());
                        if (days <= setting.mot_alert_days && days >= 0) {
                            notifications.push({
                                type: "mot_expiry",
                                subject: `MOT due soon - ${vehicle.registration_number}`,
                                message: `The MOT for vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) is due in ${days} days on ${vehicle.mot_due_date}.`,
                                vehicle: vehicle.registration_number
                            });
                        }
                    }

                    // Council Test
                    if (setting.council_test_alert && vehicle.council_test_date) {
                        const days = differenceInDays(new Date(vehicle.council_test_date), new Date());
                        if (days <= setting.council_test_alert_days && days >= 0) {
                            notifications.push({
                                type: "council_test_expiry",
                                subject: `Council test due soon - ${vehicle.registration_number}`,
                                message: `The council test for vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) is due in ${days} days on ${vehicle.council_test_date}.`,
                                vehicle: vehicle.registration_number
                            });
                        }
                    }
                }

                // Check maintenance schedules
                for (const item of maintenance) {
                    if (setting.maintenance_alert && item.scheduled_date) {
                        const days = differenceInDays(new Date(item.scheduled_date), new Date());
                        if (days <= setting.maintenance_alert_days && days >= 0) {
                            const typeLabel = {
                                oil_change: "Oil Change",
                                tire_rotation: "Tire Rotation",
                                brake_service: "Brake Service",
                                air_filter: "Air Filter",
                                transmission_service: "Transmission Service",
                                other: item.custom_maintenance_type || "Maintenance"
                            }[item.maintenance_type] || item.maintenance_type;

                            notifications.push({
                                type: "maintenance_alert",
                                subject: `Maintenance due soon - ${item.vehicle_registration}`,
                                message: `${typeLabel} is scheduled for vehicle ${item.vehicle_registration} in ${days} days on ${item.scheduled_date}.${item.service_provider ? ` Service provider: ${item.service_provider}` : ""}`,
                                vehicle: item.vehicle_registration
                            });
                        }
                    }
                }

                // Check driver documents
                for (const driver of drivers) {
                    // Driver Licence
                    if (setting.driver_licence_alert && driver.drivers_licence_expiry) {
                        const days = differenceInDays(new Date(driver.drivers_licence_expiry), new Date());
                        if (days <= setting.driver_licence_alert_days && days >= 0) {
                            notifications.push({
                                type: "driver_licence_expiry",
                                subject: `Driver licence expiring soon - ${driver.full_name}`,
                                message: `The driving licence for ${driver.full_name} will expire in ${days} days on ${driver.drivers_licence_expiry}.`,
                                driver: driver.full_name
                            });
                        }
                    }

                    // Taxi Badge
                    if (setting.taxi_badge_alert && driver.taxi_badge_expiry) {
                        const days = differenceInDays(new Date(driver.taxi_badge_expiry), new Date());
                        if (days <= setting.taxi_badge_alert_days && days >= 0) {
                            notifications.push({
                                type: "taxi_badge_expiry",
                                subject: `Taxi badge expiring soon - ${driver.full_name}`,
                                message: `The taxi badge for ${driver.full_name} will expire in ${days} days on ${driver.taxi_badge_expiry}.`,
                                driver: driver.full_name
                            });
                        }
                    }
                }

                // Check maintenance schedules
                for (const item of maintenance) {
                    if (setting.maintenance_alert && item.scheduled_date) {
                        const days = differenceInDays(new Date(item.scheduled_date), new Date());
                        if (days <= setting.maintenance_alert_days && days >= 0) {
                            const typeLabel = {
                                oil_change: "Oil Change",
                                tire_rotation: "Tire Rotation",
                                brake_service: "Brake Service",
                                air_filter: "Air Filter",
                                transmission_service: "Transmission Service",
                                other: item.custom_maintenance_type || "Maintenance"
                            }[item.maintenance_type] || item.maintenance_type;

                            notifications.push({
                                type: "maintenance_alert",
                                subject: `Maintenance due soon - ${item.vehicle_registration}`,
                                message: `${typeLabel} is scheduled for vehicle ${item.vehicle_registration} in ${days} days on ${item.scheduled_date}.${item.service_provider ? ` Service provider: ${item.service_provider}` : ""}`,
                                vehicle: item.vehicle_registration
                            });
                        }
                    }
                }

                // Send notifications
                for (const notif of notifications) {
                    if (setting.notification_method === "email" || setting.notification_method === "both") {
                        try {
                            await base44.integrations.Core.SendEmail({
                                to: setting.user_email,
                                subject: notif.subject,
                                body: notif.message
                            });

                            await base44.entities.NotificationLog.create({
                                notification_type: notif.type,
                                recipient: setting.user_email,
                                method: "email",
                                subject: notif.subject,
                                message: notif.message,
                                status: "sent",
                                sent_at: new Date().toISOString()
                            });

                            sentCount++;
                        } catch (error) {
                            await base44.entities.NotificationLog.create({
                                notification_type: notif.type,
                                recipient: setting.user_email,
                                method: "email",
                                subject: notif.subject,
                                message: notif.message,
                                status: "failed",
                                error_message: error.message
                            });
                        }
                    }
                }
            }

            setLastCheck(new Date());
            toast.success(`Sent ${sentCount} notification${sentCount !== 1 ? 's' : ''}`);
        } catch (error) {
            toast.error("Failed to send notifications");
            console.error(error);
        } finally {
            setSending(false);
        }
    };

    return (
        <Card className="p-6 border-0 shadow-sm bg-gradient-to-br from-blue-50 to-indigo-50">
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                    <div className="p-3 bg-blue-600 rounded-xl">
                        <Bell className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h3 className="font-bold text-lg text-slate-900 mb-1">
                            Check & Send Notifications
                        </h3>
                        <p className="text-sm text-slate-600 mb-3">
                            Manually check for expiring documents and send notifications to configured recipients.
                        </p>
                        {lastCheck && (
                            <div className="flex items-center gap-2 text-xs text-slate-500">
                                <CheckCircle className="w-3 h-3 text-green-600" />
                                Last checked: {lastCheck.toLocaleTimeString()}
                            </div>
                        )}
                    </div>
                </div>
                <Button
                    onClick={checkAndSendNotifications}
                    disabled={sending}
                    className="bg-blue-600 hover:bg-blue-700"
                >
                    <Send className="w-4 h-4 mr-2" />
                    {sending ? "Sending..." : "Check Now"}
                </Button>
            </div>
        </Card>
    );
}