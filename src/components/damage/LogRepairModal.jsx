import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Wrench, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function LogRepairModal({ open, onOpenChange, report }) {
    const queryClient = useQueryClient();
    const [form, setForm] = useState({
        repair_status: "in_progress",
        repair_cost: "",
        repair_date: new Date().toISOString().split("T")[0],
        notes: ""
    });

    const mutation = useMutation({
        mutationFn: async () => {
            // Update the damage report
            await base44.entities.DamageReport.update(report.id, {
                repair_status: form.repair_status,
                repair_cost: form.repair_cost ? Number(form.repair_cost) : undefined,
                repair_date: form.repair_status === "repaired" ? form.repair_date : undefined,
                notes: form.notes || report.notes
            });

            // Log to MaintenanceSchedule if repaired
            if (form.repair_status === "repaired" && report.vehicle_id) {
                await base44.entities.MaintenanceSchedule.create({
                    vehicle_id: report.vehicle_id,
                    vehicle_registration: report.vehicle_registration,
                    maintenance_type: "other",
                    custom_maintenance_type: `Repair: ${report.description?.substring(0, 50)}`,
                    scheduled_date: form.repair_date,
                    completed_date: form.repair_date,
                    status: "completed",
                    cost: form.repair_cost ? Number(form.repair_cost) : undefined,
                    notes: form.notes || `Damage report repair — ${report.description}`
                });
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["damage-reports-admin"] });
            toast.success("Repair logged successfully");
            onOpenChange(false);
        },
        onError: (err) => toast.error("Failed to log repair: " + err.message)
    });

    if (!report) return null;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <Wrench className="w-5 h-5 text-blue-600" />
                        Log Repair
                    </DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                    <div className="p-3 bg-slate-50 rounded-lg text-sm">
                        <p className="font-medium text-slate-900">{report.vehicle_registration || "Unknown vehicle"}</p>
                        <p className="text-slate-500 mt-0.5 line-clamp-2">{report.description}</p>
                    </div>

                    <div className="space-y-2">
                        <Label>Repair Status</Label>
                        <Select value={form.repair_status} onValueChange={v => setForm(f => ({ ...f, repair_status: v }))}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="in_progress">Under Repair</SelectItem>
                                <SelectItem value="repaired">Repaired / Completed</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {form.repair_status === "repaired" && (
                        <div className="space-y-2">
                            <Label>Repair Date</Label>
                            <Input type="date" value={form.repair_date} onChange={e => setForm(f => ({ ...f, repair_date: e.target.value }))} />
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label>Repair Cost (£)</Label>
                        <Input type="number" placeholder="e.g. 250" value={form.repair_cost} onChange={e => setForm(f => ({ ...f, repair_cost: e.target.value }))} />
                    </div>

                    <div className="space-y-2">
                        <Label>Notes</Label>
                        <Textarea rows={3} placeholder="Repair details, parts used, garage name..." value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className="resize-none" />
                    </div>

                    <div className="flex gap-3 pt-2">
                        <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
                            {mutation.isPending ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</> : "Save Repair"}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}