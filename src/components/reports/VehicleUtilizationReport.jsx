import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Car, TrendingUp } from "lucide-react";
import { format, subMonths, isWithinInterval } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

export default function VehicleUtilizationReport({ vehicles, mileageRecords, onExport }) {
    const [timeRange, setTimeRange] = useState("30");
    const [selectedVehicle, setSelectedVehicle] = useState("all");

    const getFilteredRecords = () => {
        const endDate = new Date();
        const startDate = subMonths(endDate, parseInt(timeRange) / 30);
        
        return mileageRecords.filter(record => {
            const recordDate = new Date(record.recorded_date);
            const matchesTimeRange = isWithinInterval(recordDate, { start: startDate, end: endDate });
            const matchesVehicle = selectedVehicle === "all" || record.vehicle_id === selectedVehicle;
            return matchesTimeRange && matchesVehicle;
        });
    };

    const calculateUtilization = () => {
        const filtered = getFilteredRecords();
        const vehicleGroups = {};

        vehicles.forEach(vehicle => {
            if (selectedVehicle !== "all" && vehicle.id !== selectedVehicle) return;
            
            const vehicleRecords = filtered.filter(r => r.vehicle_id === vehicle.id);
            if (vehicleRecords.length < 2) return;

            // Sort by date
            vehicleRecords.sort((a, b) => new Date(a.recorded_date) - new Date(b.recorded_date));
            
            const totalMileage = vehicleRecords[vehicleRecords.length - 1].mileage - vehicleRecords[0].mileage;
            const daysDiff = Math.max(1, Math.floor((new Date(vehicleRecords[vehicleRecords.length - 1].recorded_date) - new Date(vehicleRecords[0].recorded_date)) / (1000 * 60 * 60 * 24)));
            const avgDailyMileage = totalMileage / daysDiff;

            vehicleGroups[vehicle.id] = {
                registration: vehicle.registration_number,
                totalMileage,
                avgDailyMileage: parseFloat(avgDailyMileage.toFixed(1)),
                recordCount: vehicleRecords.length
            };
        });

        return Object.values(vehicleGroups);
    };

    const utilizationData = calculateUtilization();

    const chartData = utilizationData.map(v => ({
        name: v.registration,
        mileage: v.totalMileage,
        avgDaily: v.avgDailyMileage
    }));

    const totalMileage = utilizationData.reduce((sum, v) => sum + v.totalMileage, 0);
    const avgMileage = utilizationData.length > 0 ? totalMileage / utilizationData.length : 0;

    return (
        <div className="space-y-6">
            {/* Controls */}
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <div className="flex items-center justify-between">
                        <CardTitle>Vehicle Utilization Analysis</CardTitle>
                        <Button
                            variant="outline"
                            onClick={() => onExport('utilization', utilizationData)}
                        >
                            <Download className="w-4 h-4 mr-2" />
                            Export Report
                        </Button>
                    </div>
                </CardHeader>
                <CardContent>
                    <div className="flex gap-4">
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

                        <Select value={timeRange} onValueChange={setTimeRange}>
                            <SelectTrigger className="w-48">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="30">Last 30 Days</SelectItem>
                                <SelectItem value="60">Last 60 Days</SelectItem>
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
                            Total Mileage
                        </CardTitle>
                        <Car className="w-4 h-4 text-blue-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{totalMileage.toFixed(0)} miles</div>
                        <p className="text-xs text-slate-500 mt-1">
                            Across {utilizationData.length} vehicle{utilizationData.length !== 1 ? 's' : ''}
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">
                            Average per Vehicle
                        </CardTitle>
                        <TrendingUp className="w-4 h-4 text-green-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{avgMileage.toFixed(0)} miles</div>
                        <p className="text-xs text-slate-500 mt-1">
                            Per vehicle in period
                        </p>
                    </CardContent>
                </Card>

                <Card className="border-0 shadow-sm">
                    <CardHeader className="flex flex-row items-center justify-between pb-2">
                        <CardTitle className="text-sm font-medium text-slate-600">
                            Data Points
                        </CardTitle>
                        <TrendingUp className="w-4 h-4 text-purple-600" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{getFilteredRecords().length}</div>
                        <p className="text-xs text-slate-500 mt-1">
                            Mileage records
                        </p>
                    </CardContent>
                </Card>
            </div>

            {/* Chart */}
            {chartData.length > 0 && (
                <Card className="border-0 shadow-sm">
                    <CardHeader>
                        <CardTitle>Mileage Comparison</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <ResponsiveContainer width="100%" height={400}>
                            <BarChart data={chartData}>
                                <CartesianGrid strokeDasharray="3 3" />
                                <XAxis dataKey="name" />
                                <YAxis />
                                <Tooltip />
                                <Legend />
                                <Bar dataKey="mileage" fill="#3b82f6" name="Total Mileage" />
                                <Bar dataKey="avgDaily" fill="#10b981" name="Avg Daily Mileage" />
                            </BarChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>
            )}

            {/* Detailed Table */}
            <Card className="border-0 shadow-sm">
                <CardHeader>
                    <CardTitle>Detailed Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                    {utilizationData.length === 0 ? (
                        <p className="text-center text-slate-500 py-8">
                            No data available for the selected period. Record mileage to see utilization reports.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-slate-200">
                                        <th className="text-left py-3 px-4 font-semibold text-slate-700">Vehicle</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Total Mileage</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Avg Daily</th>
                                        <th className="text-right py-3 px-4 font-semibold text-slate-700">Records</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {utilizationData.map((item, idx) => (
                                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                                            <td className="py-3 px-4 font-medium">{item.registration}</td>
                                            <td className="py-3 px-4 text-right">{item.totalMileage.toFixed(0)} miles</td>
                                            <td className="py-3 px-4 text-right">{item.avgDailyMileage} miles/day</td>
                                            <td className="py-3 px-4 text-right">{item.recordCount}</td>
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