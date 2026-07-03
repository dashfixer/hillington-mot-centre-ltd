import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { differenceInDays } from "date-fns";

export default function AutomatedExpiryAlerts() {
    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => base44.entities.Vehicle.list(),
        refetchInterval: 3600000
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => base44.entities.Driver.list(),
        refetchInterval: 3600000
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ['driver-assignments'],
        queryFn: () => base44.entities.DriverAssignment.filter({ is_current: true }),
        refetchInterval: 3600000
    });

    const isRunning = useRef(false);

    useEffect(() => {
        const checkAndNotify = async () => {
            if (isRunning.current) return;
            isRunning.current = true;

            try {
                const now = new Date();
                const today = now.toISOString().split('T')[0];

                // Fetch all existing expiry/maintenance notifications in ONE call
                const existingNotifs = await base44.entities.DriverNotification.filter({
                    notification_type: { $in: ["document_expiry", "maintenance_reminder"] }
                });

                const sentTodayKeys = new Set(
                    existingNotifs
                        .filter(n => n.created_date?.startsWith(today))
                        .map(n => `${n.driver_id}|${n.message}`)
                );

                // Fetch admin users ONCE
                const adminUsers = (await base44.entities.User.list()).filter(u => u.role === 'admin');

                const notificationsToCreate = [];
                const emailsToSend = [];

                // Check driver documents
                for (const driver of drivers) {
                    if (!driver.email) continue;

                    if (driver.drivers_licence_expiry) {
                        const days = differenceInDays(new Date(driver.drivers_licence_expiry), now);
                        if (days >= 0 && days <= 30) {
                            const message = `Your driving licence will expire ${days === 0 ? 'today' : `in ${days} days`} on ${driver.drivers_licence_expiry}. Please renew it and upload the new document to avoid service interruption.`;
                            if (!sentTodayKeys.has(`${driver.id}|${message}`)) {
                                notificationsToCreate.push({
                                    driver_id: driver.id,
                                    driver_email: driver.email,
                                    notification_type: "document_expiry",
                                    title: days === 0 ? "⚠️ License Expires TODAY" : `⚠️ License Expiring in ${days} Days`,
                                    message,
                                    priority: days <= 7 ? "urgent" : "high"
                                });
                                sentTodayKeys.add(`${driver.id}|${message}`);
                            }
                        }
                    }

                    if (driver.taxi_badge_expiry) {
                        const days = differenceInDays(new Date(driver.taxi_badge_expiry), now);
                        if (days >= 0 && days <= 30) {
                            const message = `Your taxi badge will expire ${days === 0 ? 'today' : `in ${days} days`} on ${driver.taxi_badge_expiry}. Please renew it immediately to continue operating.`;
                            if (!sentTodayKeys.has(`${driver.id}|${message}`)) {
                                notificationsToCreate.push({
                                    driver_id: driver.id,
                                    driver_email: driver.email,
                                    notification_type: "document_expiry",
                                    title: days === 0 ? "⚠️ Badge Expires TODAY" : `⚠️ Taxi Badge Expiring in ${days} Days`,
                                    message,
                                    priority: days <= 7 ? "urgent" : "high"
                                });
                                sentTodayKeys.add(`${driver.id}|${message}`);
                            }
                        }
                    }
                }

                // Check vehicle documents
                for (const vehicle of vehicles) {
                    const assignment = assignments.find(a => a.vehicle_id === vehicle.id);
                    const assignedDriver = assignment ? drivers.find(d => d.id === assignment.driver_id) : null;

                    if (vehicle.mot_due_date) {
                        const days = differenceInDays(new Date(vehicle.mot_due_date), now);
                        if (days >= 0 && days <= 30) {
                            const message = `MOT for your vehicle ${vehicle.registration_number} is due ${days === 0 ? 'today' : `in ${days} days`} on ${vehicle.mot_due_date}. Contact fleet management immediately.`;
                            if (assignedDriver?.email && !sentTodayKeys.has(`${assignedDriver.id}|${message}`)) {
                                notificationsToCreate.push({
                                    driver_id: assignedDriver.id,
                                    driver_email: assignedDriver.email,
                                    notification_type: "maintenance_reminder",
                                    title: days === 0 ? "🚨 MOT Due TODAY" : `⚠️ MOT Due in ${days} Days`,
                                    message,
                                    priority: days <= 7 ? "urgent" : "high"
                                });
                                sentTodayKeys.add(`${assignedDriver.id}|${message}`);
                            }

                            for (const admin of adminUsers) {
                                emailsToSend.push({
                                    to: admin.email,
                                    subject: `⚠️ MOT Alert: ${vehicle.registration_number} - ${days} days`,
                                    body: `Vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) has MOT due ${days === 0 ? 'TODAY' : `in ${days} days`} on ${vehicle.mot_due_date}.\n\nDriver: ${assignedDriver?.full_name || 'Unassigned'}\n\nPlease arrange MOT immediately.`
                                });
                            }
                        }
                    }

                    if (vehicle.insurance_expiry_date) {
                        const days = differenceInDays(new Date(vehicle.insurance_expiry_date), now);
                        if (days >= 0 && days <= 30) {
                            const message = `Insurance for your vehicle ${vehicle.registration_number} expires ${days === 0 ? 'TODAY' : `in ${days} days`} on ${vehicle.insurance_expiry_date}. DO NOT DRIVE without valid insurance.`;
                            if (assignedDriver?.email && !sentTodayKeys.has(`${assignedDriver.id}|${message}`)) {
                                notificationsToCreate.push({
                                    driver_id: assignedDriver.id,
                                    driver_email: assignedDriver.email,
                                    notification_type: "maintenance_reminder",
                                    title: days === 0 ? "🚨 Insurance Expires TODAY" : `⚠️ Insurance Expiring in ${days} Days`,
                                    message,
                                    priority: "urgent"
                                });
                                sentTodayKeys.add(`${assignedDriver.id}|${message}`);
                            }

                            for (const admin of adminUsers) {
                                emailsToSend.push({
                                    to: admin.email,
                                    subject: `🚨 URGENT: Insurance Alert ${vehicle.registration_number} - ${days} days`,
                                    body: `URGENT: Vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) insurance expires ${days === 0 ? 'TODAY' : `in ${days} days`} on ${vehicle.insurance_expiry_date}.\n\nDriver: ${assignedDriver?.full_name || 'Unassigned'}\n\nRenew immediately - vehicle cannot operate without insurance.`
                                });
                            }
                        }
                    }
                }

                // Batch create notifications
                if (notificationsToCreate.length > 0) {
                    await base44.entities.DriverNotification.bulkCreate(notificationsToCreate);
                }

                // Send emails (sequential but minimal)
                for (const email of emailsToSend) {
                    await base44.integrations.Core.SendEmail(email);
                }
            } catch (err) {
                console.error('AutomatedExpiryAlerts error:', err.message);
            } finally {
                isRunning.current = false;
            }
        };

        if (vehicles.length > 0 && drivers.length > 0) {
            checkAndNotify();
        }
    }, [vehicles, drivers, assignments]);

    return null;
}