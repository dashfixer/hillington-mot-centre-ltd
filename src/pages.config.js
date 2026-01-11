import AdminDashboard from './pages/AdminDashboard';
import AdminMessaging from './pages/AdminMessaging';
import ClientPortal from './pages/ClientPortal';
import DamageReports from './pages/DamageReports';
import DriverDashboard from './pages/DriverDashboard';
import DriverDetails from './pages/DriverDetails';
import DriverMobileApp from './pages/DriverMobileApp';
import DriverOnboarding from './pages/DriverOnboarding';
import DriverWaitingList from './pages/DriverWaitingList';
import Drivers from './pages/Drivers';
import MaintenanceManagement from './pages/MaintenanceManagement';
import Messages from './pages/Messages';
import NotificationHistory from './pages/NotificationHistory';
import NotificationSettings from './pages/NotificationSettings';
import Reports from './pages/Reports';
import RouteOptimizer from './pages/RouteOptimizer';
import VehicleDetails from './pages/VehicleDetails';
import Vehicles from './pages/Vehicles';
import AdminJobAssignment from './pages/AdminJobAssignment';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "AdminMessaging": AdminMessaging,
    "ClientPortal": ClientPortal,
    "DamageReports": DamageReports,
    "DriverDashboard": DriverDashboard,
    "DriverDetails": DriverDetails,
    "DriverMobileApp": DriverMobileApp,
    "DriverOnboarding": DriverOnboarding,
    "DriverWaitingList": DriverWaitingList,
    "Drivers": Drivers,
    "MaintenanceManagement": MaintenanceManagement,
    "Messages": Messages,
    "NotificationHistory": NotificationHistory,
    "NotificationSettings": NotificationSettings,
    "Reports": Reports,
    "RouteOptimizer": RouteOptimizer,
    "VehicleDetails": VehicleDetails,
    "Vehicles": Vehicles,
    "AdminJobAssignment": AdminJobAssignment,
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
    Layout: __Layout,
};