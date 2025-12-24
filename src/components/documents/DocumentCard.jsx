import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FileText, Download, Calendar, Trash2, Eye, AlertCircle } from "lucide-react";
import { format, isPast, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";

export default function DocumentCard({ document, onDelete, showActions = true }) {
    const typeLabels = {
        mot_certificate: "MOT Certificate",
        insurance_policy: "Insurance Policy",
        v5c_logbook: "V5C Logbook",
        service_history: "Service History",
        warranty: "Warranty",
        purchase_invoice: "Purchase Invoice",
        driving_licence: "Driving Licence",
        taxi_badge: "Taxi Badge",
        pco_licence: "PCO Licence",
        dbs_check: "DBS Check",
        medical_certificate: "Medical Certificate",
        passport: "Passport",
        proof_of_address: "Proof of Address",
        other: "Other Document"
    };

    const getExpiryStatus = () => {
        if (!document.expiry_date) return null;
        const days = differenceInDays(new Date(document.expiry_date), new Date());
        if (isPast(new Date(document.expiry_date))) return "expired";
        if (days <= 30) return "warning";
        return "ok";
    };

    const expiryStatus = getExpiryStatus();

    return (
        <Card className="p-4 bg-white border-0 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start gap-3">
                <div className="p-2.5 bg-blue-100 rounded-lg">
                    <FileText className="w-5 h-5 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="flex-1">
                            <h3 className="font-semibold text-slate-900 truncate">
                                {document.document_name}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {typeLabels[document.document_type]}
                            </p>
                        </div>
                        {expiryStatus && (
                            <Badge className={cn(
                                "text-xs",
                                expiryStatus === "expired" ? "bg-red-100 text-red-700" :
                                expiryStatus === "warning" ? "bg-amber-100 text-amber-700" :
                                "bg-green-100 text-green-700"
                            )}>
                                {expiryStatus === "expired" ? "Expired" : 
                                 expiryStatus === "warning" ? "Expiring Soon" : "Valid"}
                            </Badge>
                        )}
                    </div>

                    <div className="space-y-1.5 text-sm">
                        {document.expiry_date && (
                            <div className="flex items-center gap-2">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                <span className={cn(
                                    "text-slate-600",
                                    expiryStatus === "expired" && "text-red-600 font-medium",
                                    expiryStatus === "warning" && "text-amber-600 font-medium"
                                )}>
                                    Expires: {format(new Date(document.expiry_date), "dd MMM yyyy")}
                                </span>
                            </div>
                        )}
                        {document.upload_date && (
                            <p className="text-xs text-slate-500">
                                Uploaded: {format(new Date(document.upload_date), "dd MMM yyyy")}
                            </p>
                        )}
                        {document.notes && (
                            <p className="text-xs text-slate-500 pt-2 border-t">{document.notes}</p>
                        )}
                    </div>

                    {showActions && (
                        <div className="flex gap-2 mt-3 pt-3 border-t">
                            <a 
                                href={document.file_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="flex-1"
                            >
                                <Button variant="outline" size="sm" className="w-full">
                                    <Eye className="w-3.5 h-3.5 mr-2" />
                                    View
                                </Button>
                            </a>
                            <a 
                                href={document.file_url} 
                                download
                                className="flex-1"
                            >
                                <Button variant="outline" size="sm" className="w-full">
                                    <Download className="w-3.5 h-3.5 mr-2" />
                                    Download
                                </Button>
                            </a>
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => onDelete?.(document)}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    )}
                </div>
            </div>
        </Card>
    );
}