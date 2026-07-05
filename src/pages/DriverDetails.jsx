import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    User, ArrowLeft, Phone, Mail, MapPin, CreditCard,
    BadgeCheck, Calendar, Car, Clock, Pencil, Image, AlertCircle, Plus, Upload, FileText, Star, MessageSquare, Send
} from "lucide-react";
import { Link } from "react-router-dom";
import { createPageUrl } from "@/utils";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import FineCard from "@/components/fines/FineCard";
import FineForm from "@/components/fines/FineForm";
import PaymentModal from "@/components/fines/PaymentModal";
import DocumentCard from "@/components/documents/DocumentCard";
import DocumentUploadForm from "@/components/documents/DocumentUploadForm";
import DriverPerformanceMetrics from "@/components/drivers/DriverPerformanceMetrics";
import DriverRatingsList from "@/components/drivers/DriverRatingsList";
import DriverRatingForm from "@/components/drivers/DriverRatingForm";
import RentalPaymentTracker from "@/components/rental/RentalPaymentTracker";
import DriverMessaging from "@/components/communication/DriverMessaging";
import DriverMovementLog from "@/components/drivers/DriverMovementLog";

const Driver = base44.entities.Driver;
const Vehicle = base44.entities.Vehicle;
const DriverAssignment = base44.entities.DriverAssignment;
const DriverFine = base44.entities.DriverFine;
const DriverDocument = base44.entities.DriverDocument;
const DamageReport = base44.entities.DamageReport;
const DriverRating = base44.entities.DriverRating;

export default function DriverDetailsPage() {
    const urlParams = new URLSearchParams(window.location.search);
    const driverId = urlParams.get('id');
    const queryClient = useQueryClient();
    const [fineModalOpen, setFineModalOpen] = useState(false);
    const [paymentModalOpen, setPaymentModalOpen] = useState(false);
    const [editingFine, setEditingFine] = useState(null);
    const [selectedFine, setSelectedFine] = useState(null);
    const [documentUploadOpen, setDocumentUploadOpen] = useState(false);
    const [ratingModalOpen, setRatingModalOpen] = useState(false);
    const [messageModalOpen, setMessageModalOpen] = useState(false);

    const { data: driver, isLoading } = useQuery({
        queryKey: ['driver', driverId],
        queryFn: () => Driver.list().then(list => list.find(d => d.id === driverId)),
        enabled: !!driverId
    });

    const { data: vehicles = [] } = useQuery({
        queryKey: ['vehicles'],
        queryFn: () => Vehicle.list()
    });

    const { data: assignments = [] } = useQuery({
        queryKey: ['driver-assignments', driverId],
        queryFn: () => DriverAssignment.filter({ driver_id: driverId }),
        enabled: !!driverId
    });

    const { data: fines = [] } = useQuery({
        queryKey: ['driver-fines', driverId],
        queryFn: () => DriverFine.filter({ driver_id: driverId }),
        enabled: !!driverId
    });

    const { data: documents = [] } = useQuery({
        queryKey: ['driver-documents', driverId],
        queryFn: () => DriverDocument.filter({ driver_id: driverId }),
        enabled: !!driverId
    });

    const { data: damageReports = [] } = useQuery({
        queryKey: ['driver-damage-reports', driverId],
        queryFn: async () => {
            const allReports = await DamageReport.list();
            return allReports.filter(r => r.driver_name === driver?.full_name);
        },
        enabled: !!driver?.full_name
    });

    const { data: ratings = [] } = useQuery({
        queryKey: ['driver-ratings', driverId],
        queryFn: () => DriverRating.filter({ driver_id: driverId }),
        enabled: !!driverId
    });

    const createFineMutation = useMutation({
        mutationFn: (data) => DriverFine.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-fines'] });
            setFineModalOpen(false);
            setEditingFine(null);
            toast.success("Fine added");
        }
    });

    const updateFineMutation = useMutation({
        mutationFn: ({ id, data }) => DriverFine.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-fines'] });
            setFineModalOpen(false);
            setPaymentModalOpen(false);
            setEditingFine(null);
            setSelectedFine(null);
            toast.success("Fine updated");
        }
    });

    const uploadDocumentMutation = useMutation({
        mutationFn: (data) => DriverDocument.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-documents'] });
            setDocumentUploadOpen(false);
            toast.success("Document uploaded");
        }
    });

    const deleteDocumentMutation = useMutation({
        mutationFn: (id) => DriverDocument.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-documents'] });
            toast.success("Document deleted");
        }
    });

    const createRatingMutation = useMutation({
        mutationFn: (data) => DriverRating.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['driver-ratings'] });
            setRatingModalOpen(false);
            toast.success("Rating submitted");
        }
    });

    const sendAppLinkMutation = useMutation({
        mutationFn: async () => {
            const appUrl = window.location.origin;
            const driverAppLink = `${appUrl}/?page=DriverMobileApp`;
            
            await base44.integrations.Core.SendEmail({
                to: driver.email,
                subject: "Your Driver App Access Link",
                body: `Hi ${driver.full_name},\n\nHere is your link to access the Driver Mobile App:\n\n${driverAppLink}\n\nBookmark this link on your phone for easy access to:\n• Job assignments\n• Vehicle information\n• AI assistance\n• Document access\n• Damage reporting\n• Notifications\n\nBest regards,\nFleet Management`
            });

            await base44.entities.DriverNotification.create({
                driver_id: driver.id,
                driver_email: driver.email,
                notification_type: "general",
                title: "Driver App Link Sent",
                message: `Your driver app access link has been sent to ${driver.email}. Check your email and bookmark the link.`,
                priority: "normal"
            });
        },
        onSuccess: () => {
            toast.success(`App link sent to ${driver.email}`);
        },
        onError: () => {
            toast.error("Failed to send app link");
        }
    });

    if (isLoading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    if (!driver) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-8">
                <Card className="max-w-md mx-auto p-8 text-center">
                    <User className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                    <h2 className="text-xl font-bold mb-2">Driver Not Found</h2>
                    <Link to={createPageUrl("Drivers")}>
                        <Button>Back to Drivers</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    const getVehicle = (vehicleId) => vehicles.find(v => v.id === vehicleId);
    const currentAssignment = assignments.find(a => a.is_current);
    const pastAssignments = assignments.filter(a => !a.is_current).sort((a, b) => 
        new Date(b.end_date) - new Date(a.end_date)
    );

    const totalOutstanding = fines.reduce((sum, fine) => sum + (fine.amount_outstanding || 0), 0);
    const outstandingFines = fines.filter(f => f.status !== "paid");

    const getExpiryStatus = (date) => {
        if (!date) return null;
        const days = differenceInDays(new Date(date), new Date());
        if (isPast(new Date(date))) return "expired";
        if (days <= 30) return "warning";
        return "ok";
    };

    const licenceStatus = getExpiryStatus(driver.drivers_licence_expiry);
    const badgeStatus = getExpiryStatus(driver.taxi_badge_expiry);

    const statusColors = {
        active: "bg-emerald-100 text-emerald-700",
        inactive: "bg-slate-100 text-slate-600"
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
                    <div className="flex items-center gap-4">
                        <Link to={createPageUrl("Drivers")}>
                            <Button variant="ghost" size="icon">
                                <ArrowLeft className="w-5 h-5" />
                            </Button>
                        </Link>
                        <div className="flex items-center gap-4">
                            <div className="p-4 bg-blue-600 rounded-2xl">
                                <User className="w-8 h-8 text-white" />
                            </div>
                            <div>
                                <div className="flex items-center gap-3">
                                    <h1 className="text-3xl font-bold text-slate-900">
                                        {driver.full_name}
                                    </h1>
                                    <Badge className={cn("font-medium", statusColors[driver.status || "active"])}>
                                        {driver.status || "Active"}
                                    </Badge>
                                </div>
                                {driver.bank_payment_reference && (
                                    <p className="text-slate-500 mt-1 flex items-center gap-2">
                                        <CreditCard className="w-4 h-4" />
                                        {driver.bank_payment_reference}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <Button
                            variant="outline"
                            onClick={() => sendAppLinkMutation.mutate()}
                            disabled={!driver.email || sendAppLinkMutation.isPending}
                        >
                            <Send className="w-4 h-4 mr-2" />
                            {sendAppLinkMutation.isPending ? "Sending..." : "Send App Link"}
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setMessageModalOpen(true)}
                        >
                            <MessageSquare className="w-4 h-4 mr-2" />
                            Message
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => setRatingModalOpen(true)}
                        >
                            <Star className="w-4 h-4 mr-2" />
                            Rate Driver
                        </Button>
                        <Button 
                            className="bg-blue-600 hover:bg-blue-700"
                            onClick={() => window.location.href = createPageUrl(`Drivers?edit=${driverId}`)}
                        >
                            <Pencil className="w-4 h-4 mr-2" />
                            Edit
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Contact & Documents */}
                    <div className="lg:col-span-2 space-y-6">
                        {/* Contact Details */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle>Contact Details</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {driver.phone && (
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Phone className="w-5 h-5 text-slate-600" />
                                        <div>
                                            <p className="text-sm text-slate-500">Phone</p>
                                            <p className="font-medium">{driver.phone}</p>
                                        </div>
                                    </div>
                                )}
                                {driver.email && (
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <Mail className="w-5 h-5 text-slate-600" />
                                        <div>
                                            <p className="text-sm text-slate-500">Email</p>
                                            <p className="font-medium">{driver.email}</p>
                                        </div>
                                    </div>
                                )}
                                {driver.address && (
                                    <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                                        <MapPin className="w-5 h-5 text-slate-600" />
                                        <div>
                                            <p className="text-sm text-slate-500">Address</p>
                                            <p className="font-medium">{driver.address}</p>
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Driving Licence */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <BadgeCheck className="w-5 h-5 text-slate-600" />
                                    Driving Licence
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-slate-50 rounded-lg">
                                        <p className="text-sm text-slate-500 mb-1">Licence Number</p>
                                        <p className="font-bold text-lg">{driver.drivers_licence_number || "Not provided"}</p>
                                    </div>
                                    <div className={cn(
                                        "p-4 rounded-lg",
                                        licenceStatus === "expired" ? "bg-red-50" :
                                        licenceStatus === "warning" ? "bg-amber-50" : "bg-slate-50"
                                    )}>
                                        <p className="text-sm text-slate-500 mb-1">Expiry Date</p>
                                        <p className={cn(
                                            "font-bold text-lg",
                                            licenceStatus === "expired" ? "text-red-600" :
                                            licenceStatus === "warning" ? "text-amber-600" : ""
                                        )}>
                                            {driver.drivers_licence_expiry 
                                                ? format(new Date(driver.drivers_licence_expiry), "dd MMM yyyy")
                                                : "Not provided"
                                            }
                                        </p>
                                    </div>
                                </div>
                                {driver.drivers_licence_image && (
                                    <a 
                                        href={driver.drivers_licence_image} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 mt-4 text-blue-600 hover:underline"
                                    >
                                        <Image className="w-4 h-4" />
                                        View Licence Document
                                    </a>
                                )}
                            </CardContent>
                        </Card>

                        {/* Taxi Badge */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-slate-600" />
                                    Taxi Badge / PCO Licence
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-slate-50 rounded-lg">
                                        <p className="text-sm text-slate-500 mb-1">Badge Number</p>
                                        <p className="font-bold text-lg">{driver.taxi_badge_number || "Not provided"}</p>
                                    </div>
                                    <div className={cn(
                                        "p-4 rounded-lg",
                                        badgeStatus === "expired" ? "bg-red-50" :
                                        badgeStatus === "warning" ? "bg-amber-50" : "bg-slate-50"
                                    )}>
                                        <p className="text-sm text-slate-500 mb-1">Expiry Date</p>
                                        <p className={cn(
                                            "font-bold text-lg",
                                            badgeStatus === "expired" ? "text-red-600" :
                                            badgeStatus === "warning" ? "text-amber-600" : ""
                                        )}>
                                            {driver.taxi_badge_expiry 
                                                ? format(new Date(driver.taxi_badge_expiry), "dd MMM yyyy")
                                                : "Not provided"
                                            }
                                        </p>
                                    </div>
                                </div>
                                {driver.taxi_badge_image && (
                                    <a 
                                        href={driver.taxi_badge_image} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="flex items-center gap-2 mt-4 text-blue-600 hover:underline"
                                    >
                                        <Image className="w-4 h-4" />
                                        View Badge Document
                                    </a>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Current & Past Vehicles */}
                    <div className="space-y-6">
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Car className="w-5 h-5 text-blue-600" />
                                    Current Vehicle
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {currentAssignment ? (() => {
                                    const v = getVehicle(currentAssignment.vehicle_id);
                                    return (
                                        <div className="space-y-4">
                                            <div className="p-4 bg-blue-50 rounded-xl">
                                                <p className="font-bold text-xl text-slate-900 tracking-wide">{v?.registration_number || "Unknown"}</p>
                                                {v && (
                                                    <p className="text-sm text-slate-600 mt-1">
                                                        {v.make} {v.model}{v.year ? ` (${v.year})` : ""}{v.color ? ` · ${v.color}` : ""}
                                                    </p>
                                                )}
                                                <p className="text-xs text-slate-500 mt-2">
                                                    Since {format(new Date(currentAssignment.start_date), "dd MMM yyyy")}
                                                </p>
                                            </div>
                                            {v && (
                                                <Link to={createPageUrl(`VehicleDetails?id=${v.id}`)}>
                                                    <Button variant="outline" className="w-full">
                                                        <Car className="w-4 h-4 mr-2" />View Vehicle Details
                                                    </Button>
                                                </Link>
                                            )}
                                        </div>
                                    );
                                })() : (
                                    <p className="text-slate-500 text-center py-4">No vehicle assigned</p>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-slate-600" />
                                    Vehicle Assignment History
                                    {pastAssignments.length > 0 && (
                                        <Badge variant="secondary" className="ml-auto text-xs">{pastAssignments.length} past</Badge>
                                    )}
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {pastAssignments.length === 0 ? (
                                    <p className="text-slate-500 text-center py-4 text-sm">No previous vehicle assignments</p>
                                ) : (
                                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                                        {pastAssignments.map(assignment => {
                                            const vehicle = getVehicle(assignment.vehicle_id);
                                            const startDate = new Date(assignment.start_date);
                                            const endDate = assignment.end_date ? new Date(assignment.end_date) : null;
                                            const durationDays = endDate ? Math.floor((endDate - startDate) / (1000 * 60 * 60 * 24)) : 0;
                                            
                                            return (
                                                <div key={assignment.id} className="p-4 bg-slate-50 rounded-lg border border-slate-200 hover:border-slate-300 transition-colors">
                                                    <div className="flex items-start justify-between mb-2">
                                                        <div className="flex items-center gap-2">
                                                            <Car className="w-4 h-4 text-slate-600" />
                                                            <span className="font-bold text-slate-900 text-lg">
                                                                {vehicle?.registration_number || "Unknown Vehicle"}
                                                            </span>
                                                        </div>
                                                        {durationDays > 0 && (
                                                            <Badge variant="secondary" className="text-xs">
                                                                {durationDays} days
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    {vehicle && (
                                                        <p className="text-sm text-slate-600 mb-3">
                                                            {vehicle.make} {vehicle.model} {vehicle.year && `(${vehicle.year})`}
                                                        </p>
                                                    )}
                                                    <div className="grid grid-cols-2 gap-3">
                                                        <div className="flex items-start gap-2">
                                                            <div className="p-1.5 bg-green-100 rounded-md mt-0.5">
                                                                <Calendar className="w-3 h-3 text-green-600" />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs text-slate-500">Start Date</p>
                                                                <p className="font-medium text-sm text-slate-900">
                                                                    {format(startDate, "dd MMM yyyy")}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-start gap-2">
                                                            <div className="p-1.5 bg-red-100 rounded-md mt-0.5">
                                                                <Calendar className="w-3 h-3 text-red-600" />
                                                            </div>
                                                            <div>
                                                                <p className="text-xs text-slate-500">End Date</p>
                                                                <p className="font-medium text-sm text-slate-900">
                                                                    {endDate ? format(endDate, "dd MMM yyyy") : "Present"}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    {assignment.notes && (
                                                        <p className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-200">
                                                            {assignment.notes}
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {/* Documents */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center justify-between">
                                    <span className="flex items-center gap-2">
                                        <FileText className="w-5 h-5 text-slate-600" />
                                        Documents
                                    </span>
                                    <Button 
                                        size="sm" 
                                        onClick={() => setDocumentUploadOpen(true)}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        <Upload className="w-3.5 h-3.5 mr-1" />
                                        Upload
                                    </Button>
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                {documents.length === 0 ? (
                                    <p className="text-slate-500 text-center py-4 text-sm">No documents uploaded</p>
                                ) : (
                                    <div className="space-y-2">
                                        {documents
                                            .sort((a, b) => new Date(b.upload_date) - new Date(a.upload_date))
                                            .slice(0, 3)
                                            .map(doc => (
                                                <DocumentCard
                                                    key={doc.id}
                                                    document={doc}
                                                    onDelete={(d) => {
                                                        if (confirm("Delete this document?")) {
                                                            deleteDocumentMutation.mutate(d.id);
                                                        }
                                                    }}
                                                />
                                            ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {driver.notes && (
                            <Card className="border-0 shadow-sm">
                                <CardHeader>
                                    <CardTitle>Notes</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <p className="text-slate-600">{driver.notes}</p>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>

                {/* Rental Payments */}
                <div className="mt-6">
                    <RentalPaymentTracker driver={driver} />
                </div>

                {/* Performance & Ratings Section */}
                <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <DriverPerformanceMetrics 
                        driver={driver}
                        damageReports={damageReports}
                        ratings={ratings}
                        documents={documents}
                    />
                    <DriverRatingsList ratings={ratings} />
                </div>

                {/* Movement Log */}
                <div className="mt-6">
                    <DriverMovementLog driverId={driverId} />
                </div>

                {/* Fines & Charges Section */}
                <div className="mt-6">
                    <Card className="border-0 shadow-sm">
                        <CardHeader>
                            <div className="flex items-center justify-between">
                                <div>
                                    <CardTitle className="flex items-center gap-2">
                                        <AlertCircle className="w-5 h-5 text-red-600" />
                                        Fines & Charges
                                    </CardTitle>
                                    {totalOutstanding > 0 && (
                                        <p className="text-sm text-slate-500 mt-1">
                                            Total Outstanding: <span className="font-bold text-red-600">£{totalOutstanding.toFixed(2)}</span>
                                        </p>
                                    )}
                                </div>
                                <Button 
                                    onClick={() => {
                                        setEditingFine(null);
                                        setFineModalOpen(true);
                                    }}
                                    className="bg-red-600 hover:bg-red-700"
                                >
                                    <Plus className="w-4 h-4 mr-2" />
                                    Add Fine
                                </Button>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {fines.length === 0 ? (
                                <p className="text-slate-500 text-center py-8">No fines or charges recorded</p>
                            ) : (
                                <div className="space-y-3">
                                    {fines
                                        .sort((a, b) => new Date(b.incident_date) - new Date(a.incident_date))
                                        .map(fine => (
                                            <FineCard
                                                key={fine.id}
                                                fine={fine}
                                                onEdit={(f) => {
                                                    setEditingFine(f);
                                                    setFineModalOpen(true);
                                                }}
                                                onRecordPayment={(f) => {
                                                    setSelectedFine(f);
                                                    setPaymentModalOpen(true);
                                                }}
                                            />
                                        ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>

            <FineForm
                open={fineModalOpen}
                onOpenChange={setFineModalOpen}
                fine={editingFine}
                driver={driver}
                vehicles={vehicles}
                onSave={(data) => {
                    if (editingFine) {
                        updateFineMutation.mutate({ id: editingFine.id, data });
                    } else {
                        createFineMutation.mutate(data);
                    }
                }}
                isLoading={createFineMutation.isPending || updateFineMutation.isPending}
            />

            <PaymentModal
                open={paymentModalOpen}
                onOpenChange={setPaymentModalOpen}
                fine={selectedFine}
                onRecordPayment={(updatedFine) => {
                    updateFineMutation.mutate({ id: updatedFine.id, data: updatedFine });
                }}
                isLoading={updateFineMutation.isPending}
            />

            <DocumentUploadForm
                open={documentUploadOpen}
                onOpenChange={setDocumentUploadOpen}
                entityType="driver"
                entityId={driver?.id}
                entityName={driver?.full_name}
                onUploadComplete={(data) => uploadDocumentMutation.mutate(data)}
                documentTypes={[
                    { value: "driving_licence", label: "Driving Licence" },
                    { value: "taxi_badge", label: "Taxi Badge" },
                    { value: "pco_licence", label: "PCO Licence" },
                    { value: "dbs_check", label: "DBS Check" },
                    { value: "medical_certificate", label: "Medical Certificate" },
                    { value: "passport", label: "Passport" },
                    { value: "proof_of_address", label: "Proof of Address" },
                    { value: "other", label: "Other" }
                ]}
            />

            <DriverRatingForm
                open={ratingModalOpen}
                onOpenChange={setRatingModalOpen}
                driver={driver}
                onSubmit={(data) => createRatingMutation.mutate(data)}
                isLoading={createRatingMutation.isPending}
            />

            <DriverMessaging
                open={messageModalOpen}
                onOpenChange={setMessageModalOpen}
                driver={driver}
            />
        </div>
    );
}