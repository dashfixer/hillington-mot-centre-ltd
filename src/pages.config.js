import AdminDashboard from './pages/AdminDashboard';
import ClientPortal from './pages/ClientPortal';
import DamageReports from './pages/DamageReports';
import DriverDetails from './pages/DriverDetails';
import Drivers from './pages/Drivers';
import NotificationHistory from './pages/NotificationHistory';
import NotificationSettings from './pages/NotificationSettings';
import VehicleDetails from './pages/VehicleDetails';
import Vehicles from './pages/Vehicles';
import DriverDashboard from './pages/DriverDashboard';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "ClientPortal": ClientPortal,
    "DamageReports": DamageReports,
    "DriverDetails": DriverDetails,
    "Drivers": Drivers,
    "NotificationHistory": NotificationHistory,
    "NotificationSettings": NotificationSettings,
    "VehicleDetails": VehicleDetails,
    "Vehicles": Vehicles,
    "DriverDashboard": DriverDashboard,
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
    Layout: __Layout,
};