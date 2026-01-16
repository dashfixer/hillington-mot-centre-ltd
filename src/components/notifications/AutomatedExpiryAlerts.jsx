import { useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { differenceInDays } from "date-fns";

export default function AutomatedExpiryAlerts() {
    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => base44.entities.Vehicle.list(),
        refetchInterval: 3600000 // Check every hour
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

    useEffect(() => {
        const checkAndNotify = async () => {
            const now = new Date();
            const today = now.toISOString().split('T')[0];

            // Check driver documents
            for (const driver of drivers) {
                if (!driver.email) continue;

                // Check driving license expiry
                if (driver.drivers_licence_expiry) {
                    const days = differenceInDays(new Date(driver.drivers_licence_expiry), now);
                    if (days >= 0 && days <= 30) {
                        // Check if notification already sent today
                        const existingNotifs = await base44.entities.DriverNotification.filter({
                            driver_id: driver.id,
                            notification_type: "document_expiry"
                        });
                        
                        const sentToday = existingNotifs.some(n => 
                            n.created_date?.startsWith(today) && 
                            n.message.includes("driving licence")
                        );

                        if (!sentToday) {
                            await base44.entities.DriverNotification.create({
                                driver_id: driver.id,
                                driver_email: driver.email,
                                notification_type: "document_expiry",
                                title: days === 0 ? "⚠️ License Expires TODAY" : `⚠️ License Expiring in ${days} Days`,
                                message: `Your driving licence will expire ${days === 0 ? 'today' : `in ${days} days`} on ${driver.drivers_licence_expiry}. Please renew it and upload the new document to avoid service interruption.`,
                                priority: days <= 7 ? "urgent" : "high"
                            });
                        }
                    }
                }

                // Check taxi badge expiry
                if (driver.taxi_badge_expiry) {
                    const days = differenceInDays(new Date(driver.taxi_badge_expiry), now);
                    if (days >= 0 && days <= 30) {
                        const existingNotifs = await base44.entities.DriverNotification.filter({
                            driver_id: driver.id,
                            notification_type: "document_expiry"
                        });
                        
                        const sentToday = existingNotifs.some(n => 
                            n.created_date?.startsWith(today) && 
                            n.message.includes("taxi badge")
                        );

                        if (!sentToday) {
                            await base44.entities.DriverNotification.create({
                                driver_id: driver.id,
                                driver_email: driver.email,
                                notification_type: "document_expiry",
                                title: days === 0 ? "⚠️ Badge Expires TODAY" : `⚠️ Taxi Badge Expiring in ${days} Days`,
                                message: `Your taxi badge will expire ${days === 0 ? 'today' : `in ${days} days`} on ${driver.taxi_badge_expiry}. Please renew it immediately to continue operating.`,
                                priority: days <= 7 ? "urgent" : "high"
                            });
                        }
                    }
                }
            }

            // Check vehicle documents and notify both driver AND fleet manager
            for (const vehicle of vehicles) {
                // Find current driver for this vehicle
                const assignment = assignments.find(a => a.vehicle_id === vehicle.id);
                const assignedDriver = assignment ? drivers.find(d => d.id === assignment.driver_id) : null;

                // Check MOT
                if (vehicle.mot_due_date) {
                    const days = differenceInDays(new Date(vehicle.mot_due_date), now);
                    if (days >= 0 && days <= 30) {
                        // Notify driver
                        if (assignedDriver?.email) {
                            const existingNotifs = await base44.entities.DriverNotification.filter({
                                driver_id: assignedDriver.id,
                                notification_type: "maintenance_reminder"
                            });
                            
                            const sentToday = existingNotifs.some(n => 
                                n.created_date?.startsWith(today) && 
                                n.message.includes("MOT") && 
                                n.message.includes(vehicle.registration_number)
                            );

                            if (!sentToday) {
                                await base44.entities.DriverNotification.create({
                                    driver_id: assignedDriver.id,
                                    driver_email: assignedDriver.email,
                                    notification_type: "maintenance_reminder",
                                    title: days === 0 ? "🚨 MOT Due TODAY" : `⚠️ MOT Due in ${days} Days`,
                                    message: `MOT for your vehicle ${vehicle.registration_number} is due ${days === 0 ? 'today' : `in ${days} days`} on ${vehicle.mot_due_date}. Contact fleet management immediately.`,
                                    priority: days <= 7 ? "urgent" : "high"
                                });
                            }
                        }

                        // Notify fleet manager (admin users)
                        const adminUsers = await base44.entities.User.list();
                        for (const admin of adminUsers.filter(u => u.role === 'admin')) {
                            await base44.integrations.Core.SendEmail({
                                to: admin.email,
                                subject: `⚠️ MOT Alert: ${vehicle.registration_number} - ${days} days`,
                                body: `Vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) has MOT due ${days === 0 ? 'TODAY' : `in ${days} days`} on ${vehicle.mot_due_date}.\n\nDriver: ${assignedDriver?.full_name || 'Unassigned'}\n\nPlease arrange MOT immediately.`
                            });
                        }
                    }
                }

                // Check Insurance
                if (vehicle.insurance_expiry_date) {
                    const days = differenceInDays(new Date(vehicle.insurance_expiry_date), now);
                    if (days >= 0 && days <= 30) {
                        // Notify driver
                        if (assignedDriver?.email) {
                            const existingNotifs = await base44.entities.DriverNotification.filter({
                                driver_id: assignedDriver.id,
                                notification_type: "maintenance_reminder"
                            });
                            
                            const sentToday = existingNotifs.some(n => 
                                n.created_date?.startsWith(today) && 
                                n.message.includes("Insurance") && 
                                n.message.includes(vehicle.registration_number)
                            );

                            if (!sentToday) {
                                await base44.entities.DriverNotification.create({
                                    driver_id: assignedDriver.id,
                                    driver_email: assignedDriver.email,
                                    notification_type: "maintenance_reminder",
                                    title: days === 0 ? "🚨 Insurance Expires TODAY" : `⚠️ Insurance Expiring in ${days} Days`,
                                    message: `Insurance for your vehicle ${vehicle.registration_number} expires ${days === 0 ? 'TODAY' : `in ${days} days`} on ${vehicle.insurance_expiry_date}. DO NOT DRIVE without valid insurance.`,
                                    priority: "urgent"
                                });
                            }
                        }

                        // Notify fleet manager
                        const adminUsers = await base44.entities.User.list();
                        for (const admin of adminUsers.filter(u => u.role === 'admin')) {
                            await base44.integrations.Core.SendEmail({
                                to: admin.email,
                                subject: `🚨 URGENT: Insurance Alert ${vehicle.registration_number} - ${days} days`,
                                body: `URGENT: Vehicle ${vehicle.registration_number} (${vehicle.make} ${vehicle.model}) insurance expires ${days === 0 ? 'TODAY' : `in ${days} days`} on ${vehicle.insurance_expiry_date}.\n\nDriver: ${assignedDriver?.full_name || 'Unassigned'}\n\nRenew immediately - vehicle cannot operate without insurance.`
                            });
                        }
                    }
                }
            }
        };

        if (vehicles.length > 0 && drivers.length > 0) {
            checkAndNotify();
        }
    }, [vehicles, drivers, assignments]);

    return null; // This is a background component
}