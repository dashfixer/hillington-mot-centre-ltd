import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { RefreshCw, CheckCircle, AlertTriangle, Loader2, Car, Info } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function FleetDvlaSync({ vehicles }) {
    const queryClient = useQueryClient();
    const [open, setOpen] = useState(false);
    const [running, setRunning] = useState(false);
    const [results, setResults] = useState([]);
    const [done, setDone] = useState(false);

    const activeVehicles = vehicles.filter(v => v.registration_number);

    const runSync = async () => {
        setRunning(true);
        setDone(false);
        setResults([]);

        for (const vehicle of activeVehicles) {
            const row = { reg: vehicle.registration_number, id: vehicle.id, status: "loading", changes: [] };
            setResults(prev => [...prev, row]);

            try {
                const res = await base44.functions.invoke("vehicleRegLookup", {
                    registration: vehicle.registration_number
                });

                const dvla = res.data?.vehicle;
                if (!dvla) {
                    row.status = "error";
                    row.error = "No data returned";
                } else {
                    const updates = {};
                    const changes = [];

                    if (dvla.mot_due_date && dvla.mot_due_date !== vehicle.mot_due_date) {
                        updates.mot_due_date = dvla.mot_due_date;
                        changes.push(`MOT → ${dvla.mot_due_date}`);
                    }

                    if (dvla.tax_status) {
                        changes.push(`Tax: ${dvla.tax_status}`);
                    }

                    if (Object.keys(updates).length > 0) {
                        await base44.entities.Vehicle.update(vehicle.id, updates);
                        row.status = "updated";
                    } else {
                        row.status = "ok";
                    }
                    row.changes = changes;
                }
            } catch (err) {
                row.status = "error";
                row.error = err.response?.data?.error || err.message || "Failed";
            }

            setResults(prev => prev.map(r => r.id === vehicle.id ? { ...row } : r));
        }

        setDone(true);
        setRunning(false);
        queryClient.invalidateQueries({ queryKey: ['vehicles'] });
        toast.success("Fleet DVLA sync complete");
    };

    const handleOpen = () => {
        setResults([]);
        setDone(false);
        setOpen(true);
    };

    const statusIcon = (status) => {
        if (status === "loading") return <Loader2 className="w-4 h-4 animate-spin text-blue-500" />;
        if (status === "updated") return <CheckCircle className="w-4 h-4 text-green-600" />;
        if (status === "ok") return <CheckCircle className="w-4 h-4 text-slate-400" />;
        if (status === "error") return <AlertTriangle className="w-4 h-4 text-red-500" />;
        return null;
    };

    const updatedCount = results.filter(r => r.status === "updated").length;
    const errorCount = results.filter(r => r.status === "error").length;

    return (
        <>
            <Button variant="outline" size="sm" onClick={handleOpen} className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-50">
                <RefreshCw className="w-4 h-4" />
                DVLA Fleet Sync
            </Button>

            <Dialog open={open} onOpenChange={setOpen}>
                <DialogContent className="max-w-lg max-h-[80vh] flex flex-col">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Car className="w-5 h-5 text-blue-600" />
                            DVLA Fleet Sync
                        </DialogTitle>
                    </DialogHeader>

                    <div className="flex flex-col gap-4 overflow-hidden">
                        <div className="flex items-start gap-2 text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                                Queries DVLA for every vehicle and auto-updates <strong>MOT expiry dates</strong>. 
                                Road tax status is shown as info only. Insurance is updated manually.
                            </span>
                        </div>

                        {done && (
                            <div className="flex gap-3">
                                <Badge className="bg-green-100 text-green-700 border-0">{updatedCount} updated</Badge>
                                <Badge className="bg-slate-100 text-slate-600 border-0">{results.filter(r => r.status === "ok").length} already current</Badge>
                                {errorCount > 0 && <Badge className="bg-red-100 text-red-700 border-0">{errorCount} errors</Badge>}
                            </div>
                        )}

                        {results.length > 0 && (
                            <div className="overflow-y-auto space-y-1 max-h-64 pr-1">
                                {results.map(row => (
                                    <div
                                        key={row.id}
                                        className={cn(
                                            "flex items-start justify-between gap-2 px-3 py-2 rounded-lg text-sm",
                                            row.status === "updated" ? "bg-green-50" :
                                            row.status === "error" ? "bg-red-50" : "bg-slate-50"
                                        )}
                                    >
                                        <div className="flex items-center gap-2">
                                            {statusIcon(row.status)}
                                            <span className="font-mono font-semibold text-slate-800">{row.reg}</span>
                                        </div>
                                        <div className="text-right text-xs text-slate-500 max-w-[55%]">
                                            {row.status === "error" && <span className="text-red-600">{row.error}</span>}
                                            {row.status === "loading" && <span>Querying...</span>}
                                            {(row.status === "updated" || row.status === "ok") && row.changes?.length > 0 && (
                                                <div className="space-y-0.5">
                                                    {row.changes.map((c, i) => (
                                                        <div key={i} className={row.status === "updated" ? "text-green-700 font-medium" : "text-slate-500"}>{c}</div>
                                                    ))}
                                                </div>
                                            )}
                                            {row.status === "ok" && !row.changes?.some(c => !c.startsWith("Tax")) && (
                                                <span className="text-slate-400">Up to date</span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <div className="flex gap-3 pt-2 border-t border-slate-100">
                            <Button variant="outline" className="flex-1" onClick={() => setOpen(false)} disabled={running}>
                                {done ? "Close" : "Cancel"}
                            </Button>
                            <Button
                                className="flex-1 bg-blue-600 hover:bg-blue-700"
                                onClick={runSync}
                                disabled={running || activeVehicles.length === 0}
                            >
                                {running ? (
                                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Syncing {results.length}/{activeVehicles.length}...</>
                                ) : (
                                    <><RefreshCw className="w-4 h-4 mr-2" />{done ? "Run Again" : `Sync ${activeVehicles.length} Vehicles`}</>
                                )}
                            </Button>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}