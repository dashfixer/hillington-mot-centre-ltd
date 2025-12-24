import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { X, Edit3, Upload, UserPlus } from "lucide-react";

export default function BulkActionsBar({ 
    selectedCount, 
    onClearSelection,
    onBulkStatusUpdate,
    onBulkDocumentUpload,
    onBulkDriverAssign
}) {
    return (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-in slide-in-from-bottom">
            <div className="bg-slate-900 text-white rounded-2xl shadow-2xl px-6 py-4 flex items-center gap-4">
                <div className="flex items-center gap-3">
                    <Badge className="bg-blue-600 text-white font-semibold">
                        {selectedCount} Selected
                    </Badge>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onClearSelection}
                        className="text-white hover:bg-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </Button>
                </div>
                <div className="h-6 w-px bg-slate-700" />
                <div className="flex items-center gap-2">
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onBulkStatusUpdate}
                        className="text-white hover:bg-slate-800"
                    >
                        <Edit3 className="w-4 h-4 mr-2" />
                        Update Status
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onBulkDocumentUpload}
                        className="text-white hover:bg-slate-800"
                    >
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Docs
                    </Button>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onBulkDriverAssign}
                        className="text-white hover:bg-slate-800"
                    >
                        <UserPlus className="w-4 h-4 mr-2" />
                        Assign Driver
                    </Button>
                </div>
            </div>
        </div>
    );
}