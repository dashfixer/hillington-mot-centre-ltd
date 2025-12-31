import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export default function DriverRatingForm({ open, onOpenChange, driver, onSubmit, isLoading }) {
    const [rating, setRating] = useState({
        rating: 5,
        category: "overall",
        feedback: ""
    });
    const [hoveredStar, setHoveredStar] = useState(0);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({
            ...rating,
            driver_id: driver.id,
            driver_name: driver.full_name
        });
    };

    const categories = [
        { value: "overall", label: "Overall Performance" },
        { value: "vehicle_condition", label: "Vehicle Condition" },
        { value: "punctuality", label: "Punctuality" },
        { value: "communication", label: "Communication" },
        { value: "professionalism", label: "Professionalism" }
    ];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Rate {driver?.full_name}</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-2">
                        <Label>Category</Label>
                        <Select
                            value={rating.category}
                            onValueChange={(value) => setRating({ ...rating, category: value })}
                        >
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {categories.map(cat => (
                                    <SelectItem key={cat.value} value={cat.value}>
                                        {cat.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Rating</Label>
                        <div className="flex gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    onMouseEnter={() => setHoveredStar(star)}
                                    onMouseLeave={() => setHoveredStar(0)}
                                    onClick={() => setRating({ ...rating, rating: star })}
                                    className="transition-transform hover:scale-110"
                                >
                                    <Star
                                        className={cn(
                                            "w-8 h-8 transition-colors",
                                            (hoveredStar >= star || rating.rating >= star)
                                                ? "fill-yellow-400 text-yellow-400"
                                                : "text-slate-300"
                                        )}
                                    />
                                </button>
                            ))}
                        </div>
                        <p className="text-sm text-slate-500">
                            {rating.rating} star{rating.rating !== 1 ? 's' : ''}
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label>Feedback (Optional)</Label>
                        <Textarea
                            value={rating.feedback}
                            onChange={(e) => setRating({ ...rating, feedback: e.target.value })}
                            placeholder="Provide additional comments..."
                            rows={4}
                        />
                    </div>

                    <div className="flex gap-3 justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                        >
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isLoading}>
                            {isLoading ? "Submitting..." : "Submit Rating"}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}