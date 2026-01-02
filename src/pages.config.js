import AdminDashboard from './pages/AdminDashboard';
import ClientPortal from './pages/ClientPortal';
import DamageReports from './pages/DamageReports';
import DriverDashboard from './pages/DriverDashboard';
import DriverDetails from './pages/DriverDetails';
import Drivers from './pages/Drivers';
import MaintenanceManagement from './pages/MaintenanceManagement';
import NotificationHistory from './pages/NotificationHistory';
import NotificationSettings from './pages/NotificationSettings';
import RouteOptimizer from './pages/RouteOptimizer';
import VehicleDetails from './pages/VehicleDetails';
import Vehicles from './pages/Vehicles';
import Messages from './pages/Messages';
import DriverOnboarding from './pages/DriverOnboarding';
import DriverMobileApp from './pages/DriverMobileApp';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "ClientPortal": ClientPortal,
    "DamageReports": DamageReports,
    "DriverDashboard": DriverDashboard,
    "DriverDetails": DriverDetails,
    "Drivers": Drivers,
    "MaintenanceManagement": MaintenanceManagement,
    "NotificationHistory": NotificationHistory,
    "NotificationSettings": NotificationSettings,
    "RouteOptimizer": RouteOptimizer,
    "VehicleDetails": VehicleDetails,
    "Vehicles": Vehicles,
    "Messages": Messages,
    "DriverOnboarding": DriverOnboarding,
    "DriverMobileApp": DriverMobileApp,
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
    Layout: __Layout,
};