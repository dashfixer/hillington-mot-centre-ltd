import AdminDashboard from './pages/AdminDashboard';
import ClientPortal from './pages/ClientPortal';
import DamageReports from './pages/DamageReports';
import DriverDashboard from './pages/DriverDashboard';
import DriverDetails from './pages/DriverDetails';
import Drivers from './pages/Drivers';
import NotificationHistory from './pages/NotificationHistory';
import NotificationSettings from './pages/NotificationSettings';
import VehicleDetails from './pages/VehicleDetails';
import Vehicles from './pages/Vehicles';
import MaintenanceManagement from './pages/MaintenanceManagement';
import RouteOptimizer from './pages/RouteOptimizer';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "ClientPortal": ClientPortal,
    "DamageReports": DamageReports,
    "DriverDashboard": DriverDashboard,
    "DriverDetails": DriverDetails,
    "Drivers": Drivers,
    "NotificationHistory": NotificationHistory,
    "NotificationSettings": NotificationSettings,
    "VehicleDetails": VehicleDetails,
    "Vehicles": Vehicles,
    "MaintenanceManagement": MaintenanceManagement,
    "RouteOptimizer": RouteOptimizer,
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
    Layout: __Layout,
};