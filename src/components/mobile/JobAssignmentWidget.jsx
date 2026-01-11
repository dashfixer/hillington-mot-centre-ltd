import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
    Briefcase, MapPin, Clock, CheckCircle2, XCircle, 
    Navigation, Phone, AlertCircle, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { format, differenceInMinutes } from "date-fns";

export default function JobAssignmentWidget({ driver }) {
    const queryClient = useQueryClient();

    const { data: jobs = [] } = useQuery({
        queryKey: ['driver-jobs', driver.id],
        queryFn: () => base44.entities.JobAssignment.filter(
            { driver_id: driver.id, status: { $in: ['assigned', 'accepted', 'en_route', 'in_progress'] } },
            '-scheduled_time'
        ),
        refetchInterval: 10000 // Refresh every 10 seconds
    });

    const updateJobMutation = useMutation({
        mutationFn: ({ jobId, updates }) => base44.entities.JobAssignment.update(jobId, updates),
        onSuccess: () => {
            queryClient.invalidateQueries(['driver-jobs']);
            toast.success("Job updated");
        }
    });

    const acceptJob = (job) => {
        updateJobMutation.mutate({
            jobId: job.id,
            updates: {
                status: 'accepted',
                accepted_time: new Date().toISOString()
            }
        });
    };

    const startJob = (job) => {
        updateJobMutation.mutate({
            jobId: job.id,
            updates: {
                status: 'en_route',
                started_time: new Date().toISOString()
            }
        });
    };

    const completeJob = (job) => {
        const actualDuration = job.started_time 
            ? differenceInMinutes(new Date(), new Date(job.started_time))
            : null;

        updateJobMutation.mutate({
            jobId: job.id,
            updates: {
                status: 'completed',
                completed_time: new Date().toISOString(),
                actual_duration: actualDuration
            }
        });
    };

    const rejectJob = (job) => {
        updateJobMutation.mutate({
            jobId: job.id,
            updates: { status: 'cancelled' }
        });
    };

    const getPriorityColor = (priority) => {
        switch (priority) {
            case 'urgent': return 'bg-red-100 text-red-700';
            case 'high': return 'bg-orange-100 text-orange-700';
            case 'normal': return 'bg-blue-100 text-blue-700';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    const getStatusColor = (status) => {
        switch (status) {
            case 'assigned': return 'bg-amber-100 text-amber-700';
            case 'accepted': return 'bg-blue-100 text-blue-700';
            case 'en_route': return 'bg-indigo-100 text-indigo-700';
            case 'in_progress': return 'bg-purple-100 text-purple-700';
            default: return 'bg-slate-100 text-slate-700';
        }
    };

    if (jobs.length === 0) {
        return (
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Briefcase className="w-5 h-5 text-slate-600" />
                        Job Assignments
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <Alert>
                        <AlertCircle className="h-4 w-4" />
                        <AlertDescription>
                            No active job assignments. Check back later.
                        </AlertDescription>
                    </Alert>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                        <Briefcase className="w-5 h-5 text-blue-600" />
                        Job Assignments ({jobs.length})
                    </span>
                    <Badge variant="outline">{jobs.length} Active</Badge>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {jobs.map(job => (
                    <Card key={job.id} className="border-2">
                        <CardContent className="p-4 space-y-4">
                            {/* Header */}
                            <div className="flex items-start justify-between">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <Badge className={getPriorityColor(job.priority)}>
                                            {job.priority}
                                        </Badge>
                                        <Badge className={getStatusColor(job.status)}>
                                            {job.status.replace('_', ' ')}
                                        </Badge>
                                    </div>
                                    <h4 className="font-semibold text-slate-900 capitalize">
                                        {job.job_type.replace('_', ' ')}
                                    </h4>
                                </div>
                                <div className="text-right text-sm text-slate-500">
                                    <Clock className="w-4 h-4 inline mr-1" />
                                    {format(new Date(job.scheduled_time), 'HH:mm')}
                                </div>
                            </div>

                            {/* Locations */}
                            <div className="space-y-2 text-sm">
                                <div className="flex items-start gap-2">
                                    <MapPin className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <span className="text-xs text-slate-500">Pickup</span>
                                        <p className="text-slate-900">{job.pickup_location}</p>
                                    </div>
                                </div>
                                <div className="flex items-start gap-2">
                                    <MapPin className="w-4 h-4 text-red-600 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <span className="text-xs text-slate-500">Drop-off</span>
                                        <p className="text-slate-900">{job.dropoff_location}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Customer Info */}
                            {job.customer_name && (
                                <div className="bg-slate-50 p-3 rounded-lg text-sm">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className="font-medium">{job.customer_name}</p>
                                            {job.customer_phone && (
                                                <p className="text-slate-500 flex items-center gap-1 mt-1">
                                                    <Phone className="w-3 h-3" />
                                                    {job.customer_phone}
                                                </p>
                                            )}
                                        </div>
                                        {job.customer_phone && (
                                            <a href={`tel:${job.customer_phone}`}>
                                                <Button size="sm" variant="outline">
                                                    <Phone className="w-4 h-4" />
                                                </Button>
                                            </a>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Special Instructions */}
                            {job.special_instructions && (
                                <Alert>
                                    <AlertCircle className="h-4 w-4" />
                                    <AlertDescription className="text-sm">
                                        {job.special_instructions}
                                    </AlertDescription>
                                </Alert>
                            )}

                            {/* Route Details */}
                            {job.route_details && (
                                <div className="text-sm text-slate-600 bg-blue-50 p-3 rounded-lg">
                                    <Navigation className="w-4 h-4 inline mr-1" />
                                    {job.route_details}
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex gap-2">
                                {job.status === 'assigned' && (
                                    <>
                                        <Button 
                                            onClick={() => acceptJob(job)}
                                            className="flex-1 bg-green-600 hover:bg-green-700"
                                            disabled={updateJobMutation.isPending}
                                        >
                                            <CheckCircle2 className="w-4 h-4 mr-2" />
                                            Accept
                                        </Button>
                                        <Button 
                                            onClick={() => rejectJob(job)}
                                            variant="outline"
                                            disabled={updateJobMutation.isPending}
                                        >
                                            <XCircle className="w-4 h-4" />
                                        </Button>
                                    </>
                                )}
                                
                                {job.status === 'accepted' && (
                                    <Button 
                                        onClick={() => startJob(job)}
                                        className="flex-1 bg-blue-600 hover:bg-blue-700"
                                        disabled={updateJobMutation.isPending}
                                    >
                                        <Navigation className="w-4 h-4 mr-2" />
                                        Start Journey
                                    </Button>
                                )}

                                {(job.status === 'en_route' || job.status === 'in_progress') && (
                                    <Button 
                                        onClick={() => completeJob(job)}
                                        className="flex-1 bg-green-600 hover:bg-green-700"
                                        disabled={updateJobMutation.isPending}
                                    >
                                        {updateJobMutation.isPending ? (
                                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        ) : (
                                            <CheckCircle2 className="w-4 h-4 mr-2" />
                                        )}
                                        Complete Job
                                    </Button>
                                )}

                                {/* Navigation Link */}
                                {job.pickup_coordinates && (
                                    <a
                                        href={`https://www.google.com/maps/dir/?api=1&destination=${job.dropoff_coordinates || job.dropoff_location}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <Button variant="outline">
                                            <Navigation className="w-4 h-4" />
                                        </Button>
                                    </a>
                                )}
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </CardContent>
        </Card>
    );
}