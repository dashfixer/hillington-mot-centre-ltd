import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { format, differenceInDays } from "date-fns";

function TyreCorner({ label, dateValue, mileageValue, onDateChange, onMileageChange, readOnly }) {
    const daysAgo = dateValue ? differenceInDays(new Date(), new Date(dateValue)) : null;
    const isOld = daysAgo !== null && daysAgo > 365;

    return (
        <div className="flex flex-col items-center gap-1.5 p-3 bg-white rounded-lg border border-slate-200">
            <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{label}</span>

            {/* Date */}
            {readOnly ? (
                <div className={cn(
                    "text-xs font-medium px-2 py-1 rounded text-center w-full",
                    dateValue
                        ? isOld ? "bg-amber-100 text-amber-700" : "bg-green-100 text-green-700"
                        : "bg-slate-100 text-slate-400"
                )}>
                    {dateValue ? format(new Date(dateValue), "dd/MM/yyyy") : "No date"}
                </div>
            ) : (
                <Input
                    type="date"
                    value={dateValue || ""}
                    onChange={(e) => onDateChange(e.target.value)}
                    className="text-xs h-8 w-full text-center"
                />
            )}

            {/* Mileage */}
            {readOnly ? (
                <div className="text-xs font-medium px-2 py-1 rounded text-center w-full bg-slate-100 text-slate-600">
                    {mileageValue ? `${Number(mileageValue).toLocaleString()} mi` : "No mileage"}
                </div>
            ) : (
                <Input
                    type="number"
                    placeholder="Mileage"
                    value={mileageValue || ""}
                    onChange={(e) => onMileageChange(e.target.value)}
                    className="text-xs h-8 w-full text-center"
                />
            )}

            {dateValue && daysAgo !== null && (
                <span className={cn("text-xs", isOld ? "text-amber-600 font-medium" : "text-slate-400")}>
                    {daysAgo === 0 ? "Today" : `${daysAgo}d ago`}
                    {isOld && " ⚠️"}
                </span>
            )}
        </div>
    );
}

export default function TyreTracker({ vehicle, onChange, readOnly = false }) {
    const handleChange = (field, value) => {
        if (onChange) onChange({ ...vehicle, [field]: value });
    };

    return (
        <div className="border rounded-xl p-4 bg-slate-50">
            <h3 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
                🔧 Tyre Change Dates
            </h3>

            {/* Vehicle diagram */}
            <div className="relative bg-white rounded-xl border-2 border-slate-200 p-6 mx-auto" style={{ maxWidth: 400 }}>
                {/* Car body shape */}
                <div className="relative mx-auto bg-slate-200 rounded-2xl flex items-center justify-center"
                    style={{ width: 100, height: 160 }}>
                    <span className="text-slate-400 text-xs font-bold text-center leading-tight">
                        {vehicle?.registration_number || "Vehicle"}
                    </span>
                    {/* Front label */}
                    <span className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs text-slate-400 font-medium">FRONT</span>
                    {/* Rear label */}
                    <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs text-slate-400 font-medium">REAR</span>
                </div>

                {/* Wheels at each corner */}
                {/* Front Left */}
                <div className="absolute top-4 left-4">
                    <div className="w-8 h-14 bg-slate-800 rounded-md mb-1" />
                </div>
                {/* Front Right */}
                <div className="absolute top-4 right-4">
                    <div className="w-8 h-14 bg-slate-800 rounded-md mb-1" />
                </div>
                {/* Rear Left */}
                <div className="absolute bottom-4 left-4">
                    <div className="w-8 h-14 bg-slate-800 rounded-md" />
                </div>
                {/* Rear Right */}
                <div className="absolute bottom-4 right-4">
                    <div className="w-8 h-14 bg-slate-800 rounded-md" />
                </div>
            </div>

            {/* Tyre inputs in grid matching wheel positions */}
            <div className="grid grid-cols-2 gap-4 mt-6">
                <TyreCorner
                    label="Front Left"
                    dateValue={vehicle?.tyre_front_left_date}
                    mileageValue={vehicle?.tyre_front_left_mileage}
                    onDateChange={(v) => handleChange("tyre_front_left_date", v)}
                    onMileageChange={(v) => handleChange("tyre_front_left_mileage", v)}
                    readOnly={readOnly}
                />
                <TyreCorner
                    label="Front Right"
                    dateValue={vehicle?.tyre_front_right_date}
                    mileageValue={vehicle?.tyre_front_right_mileage}
                    onDateChange={(v) => handleChange("tyre_front_right_date", v)}
                    onMileageChange={(v) => handleChange("tyre_front_right_mileage", v)}
                    readOnly={readOnly}
                />
                <TyreCorner
                    label="Rear Left"
                    dateValue={vehicle?.tyre_rear_left_date}
                    mileageValue={vehicle?.tyre_rear_left_mileage}
                    onDateChange={(v) => handleChange("tyre_rear_left_date", v)}
                    onMileageChange={(v) => handleChange("tyre_rear_left_mileage", v)}
                    readOnly={readOnly}
                />
                <TyreCorner
                    label="Rear Right"
                    dateValue={vehicle?.tyre_rear_right_date}
                    mileageValue={vehicle?.tyre_rear_right_mileage}
                    onDateChange={(v) => handleChange("tyre_rear_right_date", v)}
                    onMileageChange={(v) => handleChange("tyre_rear_right_mileage", v)}
                    readOnly={readOnly}
                />
            </div>
        </div>
    );
}