import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { 
    Briefcase, Plus, Users, MapPin, Clock, CheckCircle2, 
    XCircle, AlertTriangle, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export default function AdminJobAssignment() {
    const queryClient = useQueryClient();
    const [showForm, setShowForm] = useState(false);
    const [formData, setFormData] = useState({
        driver_id: "",
        job_type: "pickup",
        priority: "normal",
        pickup_location: "",
        dropoff_location: "",
        scheduled_time: "",
        customer_name: "",
        customer_phone: "",
        special_instructions: "",
        route_details: ""
    });

    const { data: drivers = [] } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => base44.entities.Driver.filter({ status: "active" })
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ['driver-assignments'],
        queryFn: () => base44.entities.DriverAssignment.filter({ is_current: true })
    });

    const { data: jobs = [] } = useQuery({
        queryKey: ['job-assignments'],
        queryFn: () => base44.entities.JobAssignment.list('-scheduled_time')
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => base44.entities.Vehicle.list()
    });

    const createJobMutation = useMutation({
        mutationFn: async (jobData) => {
            const driver = drivers.find(d => d.id === jobData.driver_id);
            const assignment = assignments.find(a => a.driver_id === jobData.driver_id);
            const vehicle = vehicles.find(v => v.id === assignment?.vehicle_id);

            const job = await base44.entities.JobAssignment.create({
                ...jobData,
                driver_name: driver?.full_name,
                vehicle_id: vehicle?.id,
                vehicle_registration: vehicle?.registration_number,
                assigned_by: (await base44.auth.me()).email,
                status: "assigned"
            });

            // Notify driver
            await base44.entities.DriverNotification.create({
                driver_id: jobData.driver_id,
                driver_email: driver.email,
                notification_type: "job_assignment",
                title: "New Job Assignment",
                message: `You have been assigned a new ${jobData.job_type} job. Pickup: ${jobData.pickup_location}. Scheduled: ${format(new Date(jobData.scheduled_time), 'dd MMM yyyy HH:mm')}`,
                priority: jobData.priority === "urgent" ? "urgent" : "high"
            });

            return job;
        },
        onSuccess: () => {
            queryClient.invalidateQueries(['job-assignments']);
            setShowForm(false);
            setFormData({
                driver_id: "",
                job_type: "pickup",
                priority: "normal",
                pickup_location: "",
                dropoff_location: "",
                scheduled_time: "",
                customer_name: "",
                customer_phone: "",
                special_instructions: "",
                route_details: ""
            });
            toast.success("Job assigned successfully");
        },
        onError: () => {
            toast.error("Failed to assign job");
        }
    });

    const getDriverVehicle = (driverId) => {
        const assignment = assignments.find(a => a.driver_id === driverId);
        if (!assignment) return null;
        return vehicles.find(v => v.id === assignment.vehicle_id);
    };

    const getStatusColor = (status) => {
        switch (status) {
            case "assigned": return "bg-amber-100 text-amber-700";
            case "accepted": return "bg-blue-100 text-blue-700";
            case "en_route": return "bg-indigo-100 text-indigo-700";
            case "in_progress": return "bg-purple-100 text-purple-700";
            case "completed": return "bg-green-100 text-green-700";
            case "cancelled": return "bg-red-100 text-red-700";
            default: return "bg-slate-100 text-slate-700";
        }
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case "urgent": return "bg-red-100 text-red-700";
            case "high": return "bg-orange-100 text-orange-700";
            case "normal": return "bg-blue-100 text-blue-700";
            default: return "bg-slate-100 text-slate-700";
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900">Job Assignments</h1>
                        <p className="text-slate-500 mt-1">Assign and manage driver jobs</p>
                    </div>
                    <Dialog open={showForm} onOpenChange={setShowForm}>
                        <DialogTrigger asChild>
                            <Button className="bg-blue-600 hover:bg-blue-700">
                                <Plus className="w-5 h-5 mr-2" />
                                New Job
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                            <DialogHeader>
                                <DialogTitle>Create Job Assignment</DialogTitle>
                            </DialogHeader>
                            <form onSubmit={(e) => {
                                e.preventDefault();
                                createJobMutation.mutate(formData);
                            }} className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Driver *</Label>
                                        <select
                                            className="w-full border rounded-md p-2"
                                            value={formData.driver_id}
                                            onChange={(e) => setFormData({...formData, driver_id: e.target.value})}
                                            required
                                        >
                                            <option value="">Select driver</option>
                                            {drivers.map(d => (
                                                <option key={d.id} value={d.id}>
                                                    {d.full_name} {getDriverVehicle(d.id) ? `(${getDriverVehicle(d.id).registration_number})` : '(No vehicle)'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <Label>Job Type *</Label>
                                        <select
                                            className="w-full border rounded-md p-2"
                                            value={formData.job_type}
                                            onChange={(e) => setFormData({...formData, job_type: e.target.value})}
                                            required
                                        >
                                            <option value="pickup">Pickup</option>
                                            <option value="delivery">Delivery</option>
                                            <option value="transfer">Transfer</option>
                                            <option value="maintenance">Maintenance</option>
                                            <option value="other">Other</option>
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Priority *</Label>
                                        <select
                                            className="w-full border rounded-md p-2"
                                            value={formData.priority}
                                            onChange={(e) => setFormData({...formData, priority: e.target.value})}
                                            required
                                        >
                                            <option value="low">Low</option>
                                            <option value="normal">Normal</option>
                                            <option value="high">High</option>
                                            <option value="urgent">Urgent</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label>Scheduled Time *</Label>
                                        <Input
                                            type="datetime-local"
                                            value={formData.scheduled_time}
                                            onChange={(e) => setFormData({...formData, scheduled_time: e.target.value})}
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <Label>Pickup Location *</Label>
                                    <Input
                                        value={formData.pickup_location}
                                        onChange={(e) => setFormData({...formData, pickup_location: e.target.value})}
                                        placeholder="Enter pickup address"
                                        required
                                    />
                                </div>

                                <div>
                                    <Label>Drop-off Location *</Label>
                                    <Input
                                        value={formData.dropoff_location}
                                        onChange={(e) => setFormData({...formData, dropoff_location: e.target.value})}
                                        placeholder="Enter drop-off address"
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label>Customer Name</Label>
                                        <Input
                                            value={formData.customer_name}
                                            onChange={(e) => setFormData({...formData, customer_name: e.target.value})}
                                            placeholder="Customer name"
                                        />
                                    </div>
                                    <div>
                                        <Label>Customer Phone</Label>
                                        <Input
                                            value={formData.customer_phone}
                                            onChange={(e) => setFormData({...formData, customer_phone: e.target.value})}
                                            placeholder="Phone number"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <Label>Route Details</Label>
                                    <Textarea
                                        value={formData.route_details}
                                        onChange={(e) => setFormData({...formData, route_details: e.target.value})}
                                        placeholder="Any route instructions or notes..."
                                        rows={2}
                                    />
                                </div>

                                <div>
                                    <Label>Special Instructions</Label>
                                    <Textarea
                                        value={formData.special_instructions}
                                        onChange={(e) => setFormData({...formData, special_instructions: e.target.value})}
                                        placeholder="Any special requirements or notes..."
                                        rows={2}
                                    />
                                </div>

                                <div className="flex gap-2">
                                    <Button type="submit" disabled={createJobMutation.isPending} className="flex-1">
                                        {createJobMutation.isPending ? (
                                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Assigning...</>
                                        ) : (
                                            <>Assign Job</>
                                        )}
                                    </Button>
                                    <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                                        Cancel
                                    </Button>
                                </div>
                            </form>
                        </DialogContent>
                    </Dialog>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card>
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Total Jobs</p>
                                    <p className="text-2xl font-bold">{jobs.length}</p>
                                </div>
                                <Briefcase className="w-8 h-8 text-blue-600" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Active</p>
                                    <p className="text-2xl font-bold">
                                        {jobs.filter(j => ['assigned', 'accepted', 'en_route', 'in_progress'].includes(j.status)).length}
                                    </p>
                                </div>
                                <Clock className="w-8 h-8 text-amber-600" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Completed</p>
                                    <p className="text-2xl font-bold">
                                        {jobs.filter(j => j.status === 'completed').length}
                                    </p>
                                </div>
                                <CheckCircle2 className="w-8 h-8 text-green-600" />
                            </div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardContent className="p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm text-slate-500">Cancelled</p>
                                    <p className="text-2xl font-bold">
                                        {jobs.filter(j => j.status === 'cancelled').length}
                                    </p>
                                </div>
                                <XCircle className="w-8 h-8 text-red-600" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Jobs List */}
                <Card>
                    <CardHeader>
                        <CardTitle>All Jobs</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            {jobs.map(job => (
                                <Card key={job.id} className="border-2">
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between mb-4">
                                            <div>
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Badge className={getPriorityColor(job.priority)}>
                                                        {job.priority}
                                                    </Badge>
                                                    <Badge className={getStatusColor(job.status)}>
                                                        {job.status.replace('_', ' ')}
                                                    </Badge>
                                                    <Badge variant="outline" className="capitalize">
                                                        {job.job_type.replace('_', ' ')}
                                                    </Badge>
                                                </div>
                                                <p className="font-semibold text-slate-900">{job.driver_name}</p>
                                                {job.vehicle_registration && (
                                                    <p className="text-sm text-slate-500">{job.vehicle_registration}</p>
                                                )}
                                            </div>
                                            <div className="text-right text-sm">
                                                <p className="text-slate-500">Scheduled</p>
                                                <p className="font-medium">
                                                    {format(new Date(job.scheduled_time), 'dd MMM yyyy HH:mm')}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4 text-sm">
                                            <div>
                                                <p className="text-slate-500 flex items-center gap-1 mb-1">
                                                    <MapPin className="w-3 h-3 text-green-600" />
                                                    Pickup
                                                </p>
                                                <p className="text-slate-900">{job.pickup_location}</p>
                                            </div>
                                            <div>
                                                <p className="text-slate-500 flex items-center gap-1 mb-1">
                                                    <MapPin className="w-3 h-3 text-red-600" />
                                                    Drop-off
                                                </p>
                                                <p className="text-slate-900">{job.dropoff_location}</p>
                                            </div>
                                        </div>

                                        {job.customer_name && (
                                            <div className="mt-3 p-3 bg-slate-50 rounded-lg text-sm">
                                                <p className="font-medium">{job.customer_name}</p>
                                                {job.customer_phone && (
                                                    <p className="text-slate-600">{job.customer_phone}</p>
                                                )}
                                            </div>
                                        )}

                                        {job.special_instructions && (
                                            <Alert className="mt-3">
                                                <AlertDescription className="text-sm">
                                                    {job.special_instructions}
                                                </AlertDescription>
                                            </Alert>
                                        )}
                                    </CardContent>
                                </Card>
                            ))}
                            {jobs.length === 0 && (
                                <div className="text-center py-12">
                                    <Briefcase className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                                    <p className="text-slate-500">No jobs assigned yet</p>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}