import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
    MessageSquare, Search, Users, Mail, User, Phone
} from "lucide-react";
import { cn } from "@/lib/utils";
import DriverMessaging from "@/components/communication/DriverMessaging";
import MassMessaging from "@/components/communication/MassMessaging";

const Driver = base44.entities.Driver;

export default function MessagesPage() {
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedDriver, setSelectedDriver] = useState(null);
    const [messageModalOpen, setMessageModalOpen] = useState(false);
    const [massMessageOpen, setMassMessageOpen] = useState(false);

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => Driver.list('-created_date')
    });

    const filteredDrivers = drivers.filter(driver => 
        (driver.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
         driver.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
         driver.phone?.toLowerCase().includes(searchTerm.toLowerCase())) &&
        driver.status === 'active'
    );

    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600"
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
                            Driver Messages
                        </h1>
                        <p className="text-slate-500 mt-1">
                            Send messages to drivers via email or in-app notifications
                        </p>
                    </div>
                    <Button 
                        onClick={() => setMassMessageOpen(true)}
                        className="bg-blue-600 hover:bg-blue-700"
                    >
                        <Users className="w-4 h-4 mr-2" />
                        Message All Drivers
                    </Button>
                </div>

                {/* Search */}
                <Card className="mb-6 border-0 shadow-sm">
                    <CardContent className="pt-6">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                            <Input
                                placeholder="Search drivers by name, email, or phone..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-11 h-12"
                            />
                        </div>
                    </CardContent>
                </Card>

                {/* Stats */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-emerald-100 rounded-xl">
                                    <User className="w-6 h-6 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">Active Drivers</p>
                                    <p className="text-2xl font-bold text-slate-900">
                                        {drivers.filter(d => d.status === 'active').length}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-0 shadow-sm">
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-blue-100 rounded-xl">
                                    <Mail className="w-6 h-6 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-sm text-slate-500">With Email</p>
                                    <p className="text-2xl font-bold text-slate-900">
                                        {drivers.filter(d => d.status === 'active' && d.email).length}
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Driver List */}
                <Card className="border-0 shadow-sm">
                    <CardHeader>
                        <CardTitle>Active Drivers ({filteredDrivers.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {filteredDrivers.length === 0 ? (
                            <div className="text-center py-8">
                                <User className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                                <p className="text-slate-500">No drivers found</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {filteredDrivers.map(driver => (
                                    <div 
                                        key={driver.id}
                                        className="p-4 bg-slate-50 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors"
                                    >
                                        <div className="flex items-start justify-between gap-4">
                                            <div className="flex items-start gap-4 flex-1">
                                                <div className="p-3 bg-blue-100 rounded-xl">
                                                    <User className="w-5 h-5 text-blue-600" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <h3 className="font-semibold text-slate-900">
                                                            {driver.full_name}
                                                        </h3>
                                                        <Badge className={cn("text-xs", statusColors[driver.status])}>
                                                            {driver.status}
                                                        </Badge>
                                                    </div>
                                                    <div className="space-y-1">
                                                        {driver.email && (
                                                            <div className="flex items-center gap-2 text-sm text-slate-600">
                                                                <Mail className="w-4 h-4" />
                                                                {driver.email}
                                                            </div>
                                                        )}
                                                        {driver.phone && (
                                                            <div className="flex items-center gap-2 text-sm text-slate-600">
                                                                <Phone className="w-4 h-4" />
                                                                {driver.phone}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                            <Button
                                                variant="outline"
                                                onClick={() => {
                                                    setSelectedDriver(driver);
                                                    setMessageModalOpen(true);
                                                }}
                                            >
                                                <MessageSquare className="w-4 h-4 mr-2" />
                                                Message
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            <DriverMessaging
                open={messageModalOpen}
                onOpenChange={setMessageModalOpen}
                driver={selectedDriver}
            />

            <MassMessaging
                open={massMessageOpen}
                onOpenChange={setMassMessageOpen}
                drivers={drivers}
            />
        </div>
    );
}