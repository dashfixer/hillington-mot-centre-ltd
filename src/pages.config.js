import AdminDashboard from './pages/AdminDashboard';
import Vehicles from './pages/Vehicles';
import Drivers from './pages/Drivers';
import DamageReports from './pages/DamageReports';
import VehicleDetails from './pages/VehicleDetails';
import DriverDetails from './pages/DriverDetails';
import ClientPortal from './pages/ClientPortal';
import NotificationSettings from './pages/NotificationSettings';
import NotificationHistory from './pages/NotificationHistory';
import __Layout from './Layout.jsx';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Vehicles": Vehicles,
    "Drivers": Drivers,
    "DamageReports": DamageReports,
    "VehicleDetails": VehicleDetails,
    "DriverDetails": DriverDetails,
    "ClientPortal": ClientPortal,
    "NotificationSettings": NotificationSettings,
    "NotificationHistory": NotificationHistory,
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
    Layout: __Layout,
};