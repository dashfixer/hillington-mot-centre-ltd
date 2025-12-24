import AdminDashboard from './pages/AdminDashboard';
import Vehicles from './pages/Vehicles';
import Drivers from './pages/Drivers';
import DamageReports from './pages/DamageReports';


export const PAGES = {
    "AdminDashboard": AdminDashboard,
    "Vehicles": Vehicles,
    "Drivers": Drivers,
    "DamageReports": DamageReports,
}

export const pagesConfig = {
    mainPage: "AdminDashboard",
    Pages: PAGES,
};