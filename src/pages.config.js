/**
 * pages.config.js - Page routing configuration
 * 
 * This file is AUTO-GENERATED. Do not add imports or modify PAGES manually.
 * Pages are auto-registered when you create files in the ./pages/ folder.
 * 
 * THE ONLY EDITABLE VALUE: mainPage
 * This controls which page is the landing page (shown when users visit the app).
 * 
 * Example file structure:
 * 
 *   import HomePage from './pages/HomePage';
 *   import Dashboard from './pages/Dashboard';
 *   import Settings from './pages/Settings';
 *   
 *   export const PAGES = {
 *       "HomePage": HomePage,
 *       "Dashboard": Dashboard,
 *       "Settings": Settings,
 *   }
 *   
 *   export const pagesConfig = {
 *       mainPage: "HomePage",
 *       Pages: PAGES,
 *   };
 * 
 * Example with Layout (wraps all pages):
 *
 *   import Home from './pages/Home';
 *   import Settings from './pages/Settings';
 *   import __Layout from './Layout.jsx';
 *
 *   export const PAGES = {
 *       "Home": Home,
 *       "Settings": Settings,
 *   }
 *
 *   export const pagesConfig = {
 *       mainPage: "Home",
 *       Pages: PAGES,
 *       Layout: __Layout,
 *   };
 *
 * To change the main page from HomePage to Dashboard, use find_replace:
 *   Old: mainPage: "HomePage",
 *   New: mainPage: "Dashboard",
 *
 * The mainPage value must match a key in the PAGES object exactly.
 */
import AdminDashboard from './pages/AdminDashboard';
import AdminJobAssignment from './pages/AdminJobAssignment';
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
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "AdminJobAssignment": AdminJobAssignment,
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
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
    Layout: __Layout,
};