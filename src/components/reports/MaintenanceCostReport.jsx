import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, DollarSign, TrendingUp, Wrench } from "lucide-react";
import { format, subMonths, isWithinInterval } from "date-fns";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export default function MaintenanceCostReport({ vehicles, maintenance, onExport }) {
    const [timeRange, setTimeRange] = useState("90");
    const [selectedVehicle, setSelectedVehicle] = useState("all");
    const [groupBy, setGroupBy] = useState("vehicle");

    const getFilteredMaintenance = () => {
        const endDate = new Date();
        const startDate = subMonths(endDate, parseInt(timeRange) / 30);
        
        return maintenance.filter(record => {
            const recordDate = new Date(record.completed_date || record.scheduled_date);
            const matchesTimeRange = isWithinInterval(recordDate, { start: startDate, end: endDate });
            const matchesVehicle = selectedVehicle === "all" || record.vehicle_id === selectedVehicle;
            const hasCost = record.cost && record.cost > 0;
            return matchesTimeRange && matchesVehicle && hasCost;
        });
    };

    const calculateCosts = () => {
        const filtered = getFilteredMaintenance();
        
        if (groupBy === "vehicle") {
            const vehicleGroups = {};
            
            filtered.forEach(m => {
                if (!vehicleGroups[m.vehicle_id]) {
                    const vehicle = vehicles.find(v => v.id === m.vehicle_id);
                    vehicleGroups[m.vehicle_id] = {
                        id: m.vehicle_id,
                        name: vehicle?.registration_number || "Unknown",
                        total: 0,
                        count: 0,
                        types: {}
                    };
                }
                vehicleGroups[m.vehicle_id].total += m.cost;
                vehicleGroups[m.vehicle_id].count += 1;
                
                const type = m.custom_maintenance_type || m.maintenance_type;
                vehicleGroups[m.vehicle_id].types[type] = (vehicleGroups[m.vehicle_id].types[type] || 0) + m.cost;
            });
            
            return Object.values(vehicleGroups).map(v => ({
                ...v,
                average: v.total / v.count
            }));
        } else {
            const typeGroups = {};
            
            filtered.forEach(m => {
                const type = m.custom_maintenance_type || m.maintenance_type;
                if (!typeGroups[type]) {
                    typeGroups[type] = {
                        name: type,
                        total: 0,
                        count: 0
                    };
                }
                typeGroups[type].total += m.cost;
                typeGroups[type].count += 1;
            });
            
            return Object.values(typeGroups).map(t => ({
                ...t,
                average: t.total / t.count
            }));
        }
    };

    const costData = calculateCosts();
    const totalCost = costData.reduce((sum, item) => sum + item.total, 0);
    const avgCost = costData.length > 0 ? totalCost / costData.length : 0;

    const pieData = costData.map(item => ({
        name: item.name,
        value: item.total
    }));

    const barData = costData.slice(0, 10).map(item => ({
        name: item.name,
        total: item.total,
        average: item.average
    }));

    return (
        <div className="space-y-6">
            {/* Controls */}
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle>Maintenance Cost Analysis</CardTitle>
                        <Button
                            variant="outline"
                            onClick={() => onExport('maintenance', costData)}
                        >
                            <Download className="w-4 h-4 mr-2" />
                            Export Report
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex gap-4 flex-wrap">
                        <Select value={groupBy} onValueChange={setGroupBy}>
                            <SelectTrigger className="w-48">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="vehicle">By Vehicle</SelectItem>
                                <SelectItem value="type">By Type</SelectItem>
                            </SelectContent>
                        </Select>

                        {groupBy === "vehicle" && (
                            <Select value={selectedVehicle} onValueChange={setSelectedVehicle}>
                                <SelectTrigger className="w-64">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Vehicles</SelectItem>
                                    {vehicles.map(v => (
                                        <SelectItem key={v.id} value={v.id}>
                                            {v.registration_number}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        <Select value={timeRange} onValueChange={setTimeRange}>
                            <SelectTrigger className="w-48">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="30">Last 30 Days</SelectItem>
                                <SelectItem value="90">Last 90 Days</SelectItem>
                                <SelectItem value="180">Last 6 Months</SelectItem>
                                <SelectItem value="365">Last Year</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="border-0 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">
                            Total Costs
                        </CardTitle>
                        <DollarSign className="w-4 h-4 text-red-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">£{totalCost.toFixed(2)}</div>
                        <p className="text-xs text-slate-500 mt-1">
                            In selected period
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">
                            Average Cost
                        </CardTitle>
                        <TrendingUp className="w-4 h-4 text-blue-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">£{avgCost.toFixed(2)}</div>
                        <p className="text-xs text-slate-500 mt-1">
                            Per {groupBy}
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">
                            Maintenance Jobs
                        </CardTitle>
                        <Wrench className="w-4 h-4 text-green-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{getFilteredMaintenance().length}</div>
                        <p className="text-xs text-slate-500 mt-1">
                            Completed with costs
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Charts */}
            {costData.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="border-0 shadow-sm">
                        <CardHeader>
                            <CardTitle>Cost Distribution</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ResponsiveContainer width="100%" height={300}>
                                <PieChart>
                                    <Pie
                                        data={pieData}
                                        cx="50%"
                                        cy="50%"
                                        labelLine={false}
                                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                        outerRadius={100}
                                        fill="#8884d8"
                                        dataKey="value"
                                    >
                                        {pieData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip formatter={(value) => `£${value.toFixed(2)}`} />
                                </PieChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>

                    <Card className="border-0 shadow-sm">
                        <CardHeader>
                            <CardTitle>Cost Comparison</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <ResponsiveContainer width="100%" height={300}>
                                <BarChart data={barData}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                                    <YAxis />
                                    <Tooltip formatter={(value) => `£${value.toFixed(2)}`} />
                                    <Legend />
                                    <Bar dataKey="total" fill="#3b82f6" name="Total Cost" />
                                </BarChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>
            )}

            {/* Detailed Table */}
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <CardTitle>Detailed Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                    {costData.length === 0 ? (
                        <p className="text-center text-slate-500 py-8">
                            No maintenance cost data available for the selected period.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-slate-200">
                                        <th className="text-left py-3 px-4 font-semibold text-slate-700">
                                            {groupBy === "vehicle" ? "Vehicle" : "Type"}
                                        </th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Total Cost</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Jobs</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Avg Cost</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {costData.map((item, idx) => (
                                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                                            <td className="py-3 px-4 font-medium">{item.name}</td>
                                            <td className="py-3 px-4 text-right">£{item.total.toFixed(2)}</td>
                                            <td className="py-3 px-4 text-right">{item.count}</td>
                                            <td className="py-3 px-4 text-right">£{item.average.toFixed(2)}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}