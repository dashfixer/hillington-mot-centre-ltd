import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { CreditCard, Loader2 } from "lucide-react";
import { toast } from "sonner";

export default function StripePayToggle({ driver, onToggle }) {
    const queryClient = useQueryClient();
    const [toggling, setToggling] = useState(false);
    const enabled = driver.stripe_payment_enabled;

    const handleToggle = async () => {
        setToggling(true);
        try {
            await base44.entities.Driver.update(driver.id, {
                stripe_payment_enabled: !enabled
            });
            toast.success(!enabled
                ? `${driver.full_name} can now pay via Stripe`
                : `${driver.full_name} will pay via bank transfer`
            );
            queryClient.invalidateQueries({ queryKey: ['drivers'] });
            queryClient.invalidateQueries({ queryKey: ['driver', driver.id] });
            onToggle?.();
        } catch {
            toast.error("Failed to update payment method");
        } finally {
            setToggling(false);
        }
    };

    return (
        <button
            onClick={handleToggle}
            disabled={toggling}
            className={cn(
                "w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors border",
                enabled
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-slate-50 text-slate-500 border-slate-200"
            )}
        >
            <span className="flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5" />
                Stripe Payment
            </span>
            {toggling ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
                <span className={cn(
                    "relative inline-flex h-4 w-7 items-center rounded-full transition-colors",
                    enabled ? "bg-blue-600" : "bg-slate-300"
                )}>
                    <span className={cn(
                        "inline-block h-3 w-3 transform rounded-full bg-white transition-transform",
                        enabled ? "translate-x-3.5" : "translate-x-0.5"
                    )} />
                </span>
            )}
        </button>
    );
}