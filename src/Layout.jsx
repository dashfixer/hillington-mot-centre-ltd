import { Link, useLocation, useNavigate } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { 
    LayoutDashboard, Car, Users, AlertTriangle, 
    Menu, X, LogOut, UserCircle, Bell, Wrench, MessageSquare, FileBarChart, Clock, Calendar, PoundSterling, TrendingUp, CalendarCheck, MapPin, CreditCard, Landmark
} from "lucide-react";

import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { cn } from "@/lib/utils";

export default function Layout({ children, currentPageName }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState(null);
    const location = useLocation();
    const navigate = useNavigate();
    const hasRedirected = useRef(false);

    useEffect(() => {
        base44.auth.me().then(user => {
            setUser(user);
        }).catch(() => {
            // Not logged in, only redirect if not already on Login page
            if (currentPageName !== 'Login' && !hasRedirected.current) {
                hasRedirected.current = true;
                navigate(createPageUrl('Login'), { replace: true });
            }
        });
    }, [currentPageName, navigate]);

    // Pages with their own full layout
    if (currentPageName === "ClientPortal" || currentPageName === "DriverDashboard" || currentPageName === "DriverMobileApp" || currentPageName === "Login" || currentPageName === "RouteOptimizer" || currentPageName === "MechanicPortal") {
        return <>{children}</>;
    }

    // Redirect non-admin users trying to access admin pages
    if (user && user.role === 'mechanic' && currentPageName && !hasRedirected.current) {
        hasRedirected.current = true;
        navigate(createPageUrl('MechanicPortal'), { replace: true });
        return null;
    }
    if (user && (user.role === 'driver' || user.role === 'user') && user.role !== 'admin' && user.role !== 'mechanic' && currentPageName && !hasRedirected.current) {
        hasRedirected.current = true;
        navigate(createPageUrl('DriverDashboard'), { replace: true });
        return null;
    }

    const isAdmin = user?.role === 'admin';

    const navigation = [
        { name: "Dashboard", page: "AdminDashboard", icon: LayoutDashboard },
        { name: "Vehicles", page: "Vehicles", icon: Car },
        { name: "Drivers", page: "Drivers", icon: Users },
        { name: "Job Assignments", page: "AdminJobAssignment", icon: Bell },
        { name: "Waiting List", page: "DriverWaitingList", icon: Clock },
        { name: "Onboarding", page: "DriverOnboarding", icon: UserCircle },
        { name: "Messaging", page: "AdminMessaging", icon: MessageSquare },
        { name: "Maintenance", page: "MaintenanceManagement", icon: Wrench },
        { name: "Staff Calendar", page: "StaffCalendar", icon: Calendar },
        { name: "Driver Reports", page: "DamageReportsAdmin", icon: AlertTriangle },
        { name: "Mechanic Reports", page: "MechanicReportsAdmin", icon: Wrench },
        { name: "Rental Payments", page: "RentalPayments", icon: PoundSterling },
        { name: "Stripe Report", page: "StripePaymentReport", icon: CreditCard },
        { name: "Bank Reconciliation", page: "BankTransferReconciliation", icon: Landmark },
        { name: "Driver Performance", page: "DriverPerformance", icon: TrendingUp },
        { name: "Garage Bookings", page: "GarageBookings", icon: CalendarCheck },
        { name: "Movement Heatmap", page: "DriverHeatmapReport", icon: MapPin },
        { name: "Activity Summary", page: "DriverActivitySummary", icon: Clock },
    ];

    const reportsNav = [
        { name: "Reports", page: "Reports", icon: Bell }
    ];

    const secondaryNav = [
        { name: "Notifications", page: "NotificationSettings", icon: Bell }
    ];

    const NavItem = ({ item }) => {
        const isActive = currentPageName === item.page;
        return (
            <Link
                to={createPageUrl(item.page)}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200",
                    isActive 
                        ? "bg-slate-900 text-white shadow-lg" 
                        : "text-slate-600 hover:bg-slate-100"
                )}
            >
                <item.icon className="w-5 h-5" />
                <span className="font-medium">{item.name}</span>
            </Link>
        );
    };

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Mobile Header */}
            <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-40 flex items-center justify-between px-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-900 rounded-lg">
                        <Car className="w-5 h-5 text-white" />
                    </div>
                    <span className="font-bold text-slate-900">Fleet Manager</span>
                </div>
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSidebarOpen(!sidebarOpen)}
                >
                    {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
                </Button>
            </div>

            {/* Sidebar Overlay */}
            {sidebarOpen && (
                <div 
                    className="lg:hidden fixed inset-0 bg-black/50 z-40"
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* Sidebar */}
            <aside className={cn(
                "fixed top-0 left-0 h-full w-72 bg-white border-r border-slate-200 z-50 transition-transform duration-300 lg:translate-x-0",
                sidebarOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="p-6 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-slate-900 rounded-xl">
                                <Car className="w-6 h-6 text-white" />
                            </div>
                            <div>
                                <h1 className="font-bold text-lg text-slate-900">Fleet Manager</h1>
                                <p className="text-xs text-slate-500">Taxi Rental System</p>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                        {navigation.map((item) => (
                            <NavItem key={item.name} item={item} />
                        ))}
                        
                        <div className="pt-4 mt-4 border-t border-slate-100">
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 mb-2">
                                Reports
                            </p>
                            {reportsNav.map((item) => (
                                <NavItem key={item.name} item={{...item, icon: FileBarChart}} />
                            ))}
                        </div>

                        <div className="pt-4 mt-4 border-t border-slate-100">
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 mb-2">
                                Settings
                            </p>
                            {secondaryNav.map((item) => (
                                <NavItem key={item.name} item={item} />
                            ))}
                        </div>
                    </nav>

                    {/* Driver Portal Link */}
                    <div className="p-4 border-t border-slate-100">
                        <Link to={createPageUrl("ClientPortal")}>
                            <Button variant="outline" className="w-full justify-start gap-2">
                                <AlertTriangle className="w-4 h-4" />
                                Driver Portal
                            </Button>
                        </Link>
                    </div>

                    {/* User */}
                    {user && (
                        <div className="p-4 border-t border-slate-100">
                            <div className="flex items-center gap-3 mb-3">
                                <div className="p-2 bg-slate-100 rounded-full">
                                    <UserCircle className="w-5 h-5 text-slate-600" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="font-medium text-sm text-slate-900 truncate">
                                        {user.full_name || user.email}
                                    </p>
                                    <p className="text-xs text-slate-500 capitalize">{user.role}</p>
                                </div>
                            </div>
                            <Button 
                                variant="ghost" 
                                size="sm"
                                className="w-full justify-start text-slate-500"
                                onClick={() => base44.auth.logout()}
                            >
                                <LogOut className="w-4 h-4 mr-2" />
                                Sign Out
                            </Button>
                        </div>
                    )}
                </div>
            </aside>

            {/* Main Content */}
            <main className="lg:pl-72 pt-16 lg:pt-0">
                {children}
            </main>
        </div>
    );
}