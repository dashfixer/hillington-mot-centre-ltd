import { useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { FileText, Download } from "lucide-react";
import { format } from "date-fns";
import jsPDF from "jspdf";
import { toast } from "sonner";

export default function ExportReportModal({ open, onOpenChange, reportType, data }) {
    const [exportFormat, setExportFormat] = useState("csv");
    const [exporting, setExporting] = useState(false);

    const exportToCSV = () => {
        if (!data || data.length === 0) {
            toast.error("No data to export");
            return;
        }

        let csvContent = "";
        
        if (reportType === "utilization") {
            csvContent = "Vehicle Registration,Total Mileage,Average Daily Mileage,Number of Records\n";
            data.forEach(row => {
                csvContent += `${row.registration},${row.totalMileage},${row.avgDailyMileage},${row.recordCount}\n`;
            });
        } else if (reportType === "maintenance") {
            csvContent = "Name,Total Cost,Job Count,Average Cost\n";
            data.forEach(row => {
                csvContent += `${row.name},${row.total.toFixed(2)},${row.count},${row.average.toFixed(2)}\n`;
            });
        }

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `${reportType}_report_${format(new Date(), "yyyy-MM-dd")}.csv`);
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const exportToPDF = () => {
        if (!data || data.length === 0) {
            toast.error("No data to export");
            return;
        }

        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();
        
        // Title
        doc.setFontSize(18);
        doc.setFont(undefined, "bold");
        const title = reportType === "utilization" 
            ? "Vehicle Utilization Report" 
            : "Maintenance Cost Report";
        doc.text(title, pageWidth / 2, 20, { align: "center" });
        
        // Date
        doc.setFontSize(10);
        doc.setFont(undefined, "normal");
        doc.text(`Generated: ${format(new Date(), "dd MMM yyyy")}`, pageWidth / 2, 28, { align: "center" });
        
        // Table
        let y = 40;
        doc.setFontSize(10);
        
        if (reportType === "utilization") {
            // Headers
            doc.setFont(undefined, "bold");
            doc.text("Vehicle", 20, y);
            doc.text("Total Mileage", 80, y);
            doc.text("Avg Daily", 130, y);
            doc.text("Records", 170, y);
            
            y += 8;
            doc.setFont(undefined, "normal");
            
            // Data
            data.forEach(row => {
                if (y > 270) {
                    doc.addPage();
                    y = 20;
                }
                doc.text(row.registration, 20, y);
                doc.text(`${row.totalMileage.toFixed(0)} mi`, 80, y);
                doc.text(`${row.avgDailyMileage} mi/day`, 130, y);
                doc.text(String(row.recordCount), 170, y);
                y += 7;
            });
        } else if (reportType === "maintenance") {
            // Headers
            doc.setFont(undefined, "bold");
            doc.text("Name", 20, y);
            doc.text("Total Cost", 90, y);
            doc.text("Jobs", 140, y);
            doc.text("Avg Cost", 170, y);
            
            y += 8;
            doc.setFont(undefined, "normal");
            
            // Data
            data.forEach(row => {
                if (y > 270) {
                    doc.addPage();
                    y = 20;
                }
                doc.text(row.name, 20, y);
                doc.text(`£${row.total.toFixed(2)}`, 90, y);
                doc.text(String(row.count), 140, y);
                doc.text(`£${row.average.toFixed(2)}`, 170, y);
                y += 7;
            });
        }
        
        doc.save(`${reportType}_report_${format(new Date(), "yyyy-MM-dd")}.pdf`);
    };

    const handleExport = async () => {
        setExporting(true);
        
        try {
            if (exportFormat === "csv") {
                exportToCSV();
            } else if (exportFormat === "pdf") {
                exportToPDF();
            }
            
            toast.success("Report exported successfully");
            onOpenChange(false);
        } catch (error) {
            console.error("Export error:", error);
            toast.error("Failed to export report");
        } finally {
            setExporting(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FileText className="w-5 h-5 text-blue-600" />
                        Export Report
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-6 py-4">
                    <div className="space-y-2">
                        <Label>Select Format</Label>
                        <RadioGroup value={exportFormat} onValueChange={setExportFormat}>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="csv" id="csv" />
                                <Label htmlFor="csv" className="cursor-pointer">
                                    CSV (Comma Separated Values)
                                </Label>
                            </div>
                            <div className="flex items-center space-x-2">
                                <RadioGroupItem value="pdf" id="pdf" />
                                <Label htmlFor="pdf" className="cursor-pointer">
                                    PDF (Portable Document Format)
                                </Label>
                            </div>
                        </RadioGroup>
                    </div>

                    <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                        <p className="text-sm text-blue-900">
                            {exportFormat === "csv" 
                                ? "CSV files can be opened in Excel, Google Sheets, or any spreadsheet application."
                                : "PDF files are ideal for printing and sharing formatted reports."
                            }
                        </p>
                    </div>
                </div>

                <div className="flex justify-end gap-2">
                    <Button
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={exporting}
                    >
                        Cancel
                    </Button>
                    <Button
                        onClick={handleExport}
                        disabled={exporting || !data || data.length === 0}
                        className="bg-blue-600 hover:bg-blue-700"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        {exporting ? "Exporting..." : "Export"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}