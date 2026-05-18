import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
    ChevronLeft, ChevronRight, Plus, Calendar, Users,
    Trash2, Clock, TrendingDown, X, Car, Wrench
} from "lucide-react";
import {
    format, startOfMonth, endOfMonth, eachDayOfInterval,
    getDay, addMonths, subMonths, isSameDay, isSameMonth,
    isWeekend, parseISO
} from "date-fns";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const LEAVE_TYPES = {
    holiday: { label: "Holiday", color: "bg-blue-100 text-blue-700 border-blue-200" },
    sick: { label: "Sick Day", color: "bg-red-100 text-red-700 border-red-200" },
    appointment: { label: "Appointment", color: "bg-amber-100 text-amber-700 border-amber-200" },
    other: { label: "Other", color: "bg-slate-100 text-slate-700 border-slate-200" }
};

const STATUS_COLORS = {
    approved: "bg-green-100 text-green-700",
    pending: "bg-amber-100 text-amber-700",
    rejected: "bg-red-100 text-red-700"
};

const HOURS_OPTIONS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8];

export default function StaffCalendar() {
    const queryClient = useQueryClient();
    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState(null);
    const [showAddModal, setShowAddModal] = useState(false);
    const [activeTab, setActiveTab] = useState("calendar"); // "calendar" | "tally"
    const [calendarMode, setCalendarMode] = useState("staff"); // "staff" | "drivers" | "mechanics"
    const [filterUser, setFilterUser] = useState("all");
    const [tallyYear, setTallyYear] = useState(new Date().getFullYear());
    const [showAddMechanicModal, setShowAddMechanicModal] = useState(false);
    const [mechanicForm, setMechanicForm] = useState({ full_name: "", email: "", phone: "" });

    const [form, setForm] = useState({
        user_id: "",
        user_name: "",
        user_email: "",
        leave_type: "holiday",
        date: "",
        date_to: "",
        hours: 8,
        notes: "",
        status: "approved"
    });

    // For date range: list of weekdays between date and date_to, with checked state
    const [rangeDays, setRangeDays] = useState([]);

    const buildRangeDays = (from, to) => {
        if (!from || !to) { setRangeDays([]); return; }
        const start = parseISO(from);
        const end = parseISO(to);
        if (end < start) { setRangeDays([]); return; }
        const all = eachDayOfInterval({ start, end });
        setRangeDays(all.map(d => ({ date: d, checked: !isWeekend(d) })));
    };

    // Fetch all users (for staff) and all Driver records
    const { data: allUsers = [] } = useQuery({
        queryKey: ["staff-users"],
        queryFn: () => base44.entities.User.list()
    });

    const { data: allDriverRecords = [] } = useQuery({
        queryKey: ["all-drivers"],
        queryFn: () => base44.entities.Driver.list('-created_date', 200)
    });

    const { data: allMechanicRecords = [] } = useQuery({
        queryKey: ["all-mechanics"],
        queryFn: () => base44.entities.Mechanic.list('-created_date', 200)
    });

    // Staff = users who are admin/user (not driver or mechanic)
    const staff = allUsers.filter(member => member.role !== 'driver' && member.role !== 'mechanic');

    // Mechanics = built from the Mechanic entity (all mechanics regardless of sign-in status)
    const mechanics = allMechanicRecords
        .filter(m => m.status === 'active')
        .map(m => ({
            id: m.id,
            full_name: m.full_name,
            email: m.email || '',
            role: 'mechanic'
        }));

    // Drivers = built from the Driver entity (all drivers regardless of sign-in status)
    const drivers = allDriverRecords
        .filter(d => d.status === 'active')
        .map(d => ({
            id: d.id,
            full_name: d.full_name,
            email: d.email || '',
            role: 'driver'
        }));

    // Active group based on switch
    const activeGroup = calendarMode === "staff" ? staff : calendarMode === "mechanics" ? mechanics : drivers;

    // Fetch all leave entries
    const { data: leaves = [] } = useQuery({
        queryKey: ["staff-leave"],
        queryFn: () => base44.entities.StaffLeave.list("-date", 500)
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.StaffLeave.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["staff-leave"] });
            setShowAddModal(false);
            resetForm();
            toast.success("Leave entry added");
        },
        onError: (e) => toast.error("Failed: " + e.message)
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.StaffLeave.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["staff-leave"] });
            toast.success("Entry removed");
        }
    });

    const resetForm = () => {
        setForm({ user_id: "", user_name: "", user_email: "", leave_type: "holiday", date: "", date_to: "", hours: 8, notes: "", status: "approved" });
        setRangeDays([]);
    };

    const addMechanicMutation = useMutation({
        mutationFn: (data) => base44.entities.Mechanic.create({ ...data, status: "active" }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["all-mechanics"] });
            setShowAddMechanicModal(false);
            setMechanicForm({ full_name: "", email: "", phone: "" });
            toast.success("Mechanic added");
        },
        onError: (e) => toast.error("Failed: " + e.message)
    });

    const handleAddMechanic = () => {
        if (!mechanicForm.full_name.trim()) {
            toast.error("Name is required");
            return;
        }
        addMechanicMutation.mutate(mechanicForm);
    };

    const handleStaffSelect = (userId) => {
        const member = activeGroup.find(s => s.id === userId);
        if (member) {
            setForm(f => ({
                ...f,
                user_id: member.id,
                user_name: member.full_name,
                user_email: member.email
            }));
        }
    };

    const bulkCreateMutation = useMutation({
        mutationFn: async (entries) => {
            for (const entry of entries) {
                await base44.entities.StaffLeave.create(entry);
            }
        },
        onSuccess: (_, entries) => {
            queryClient.invalidateQueries({ queryKey: ["staff-leave"] });
            setShowAddModal(false);
            resetForm();
            toast.success(`${entries.length} leave day(s) added`);
        },
        onError: (e) => toast.error("Failed: " + e.message)
    });

    const handleSubmit = () => {
        if (!form.user_id || !form.hours) {
            toast.error("Please fill in all required fields");
            return;
        }
        // Date range mode
        if (form.date && form.date_to) {
            const selected = rangeDays.filter(d => d.checked);
            if (selected.length === 0) {
                toast.error("No days selected in range");
                return;
            }
            const entries = selected.map(d => ({
                user_id: form.user_id,
                user_name: form.user_name,
                user_email: form.user_email,
                leave_type: form.leave_type,
                date: format(d.date, "yyyy-MM-dd"),
                hours: form.hours,
                notes: form.notes,
                status: form.status
            }));
            bulkCreateMutation.mutate(entries);
            return;
        }
        if (!form.date) {
            toast.error("Please select a date");
            return;
        }
        createMutation.mutate(form);
    };

    const openAddForDay = (date) => {
        if (isWeekend(date)) return;
        setForm(f => ({ ...f, date: format(date, "yyyy-MM-dd") }));
        setShowAddModal(true);
    };

    // Calendar days
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

    // Padding for the first row (Mon = 0)
    const startDayOfWeek = (getDay(monthStart) + 6) % 7; // 0=Mon
    const paddingDays = Array(startDayOfWeek).fill(null);

    // Active group user IDs for filtering leaves
    const activeGroupIds = new Set(activeGroup.map(m => m.id));

    // Filter leaves to current month for the calendar — only show current group's members
    const monthLeaves = leaves.filter(l => {
        const d = parseISO(l.date);
        return isSameMonth(d, currentMonth)
            && activeGroupIds.has(l.user_id)
            && (filterUser === "all" || l.user_id === filterUser);
    });

    const getLeavesForDay = (day) => monthLeaves.filter(l => isSameDay(parseISO(l.date), day));

    const STAFF_HOLIDAY_ALLOWANCE = 28;
    const DRIVER_HOLIDAY_ALLOWANCE = 14;
    const MECHANIC_HOLIDAY_ALLOWANCE = 28;
    const HOLIDAY_ALLOWANCE = calendarMode === "drivers" ? DRIVER_HOLIDAY_ALLOWANCE : calendarMode === "mechanics" ? MECHANIC_HOLIDAY_ALLOWANCE : STAFF_HOLIDAY_ALLOWANCE;

    // Format hours as "Xd Yh" e.g. 70h → "8d 6h"
    const formatDaysHours = (hours) => {
        const days = Math.floor(hours / 8);
        const remainingHours = hours % 8;
        if (days === 0) return `${remainingHours}h`;
        if (remainingHours === 0) return `${days}d`;
        return `${days}d ${remainingHours}h`;
    };

    // Format remaining allowance hours as "Xd Yh"
    const formatRemaining = (totalUsedHours) => {
        const allowanceHours = HOLIDAY_ALLOWANCE * 8;
        const remainingHours = Math.max(0, allowanceHours - totalUsedHours);
        return formatDaysHours(remainingHours);
    };

    // Tally calculations — filtered by selected year and active group
    const tallyByUser = activeGroup.map(member => {
        const isDriver = member.role === 'driver';
        const memberLeaves = leaves.filter(l => {
            if (l.user_id !== member.id || l.status === "rejected") return false;
            const year = parseInt(l.date?.slice(0, 4));
            return year === tallyYear;
        });
        const totalHours = memberLeaves.reduce((sum, l) => sum + (l.hours || 0), 0);
        const totalDays = totalHours / 8;
        const byType = {};
        Object.keys(LEAVE_TYPES).forEach(t => {
            const typeHours = memberLeaves.filter(l => l.leave_type === t).reduce((s, l) => s + (l.hours || 0), 0);
            byType[t] = typeHours;
        });
        const holidayDays = totalDays;
        const remainingHolidays = Math.max(0, HOLIDAY_ALLOWANCE - holidayDays);
        return { ...member, totalHours, totalDays, byType, leaveCount: memberLeaves.length, holidayDays, remainingHolidays, isDriver };
    });

    const selectedDayLeaves = selectedDay
        ? leaves.filter(l => isSameDay(parseISO(l.date), selectedDay) && activeGroupIds.has(l.user_id))
        : [];

    return (
        <div className="min-h-screen bg-slate-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900">Staff Calendar</h1>
                        <p className="text-slate-500 mt-1">Track holidays, sick days and time off</p>
                    </div>
                    <div className="flex gap-2">
                        {calendarMode === "mechanics" && (
                            <Button onClick={() => setShowAddMechanicModal(true)} variant="outline" className="border-orange-300 text-orange-700 hover:bg-orange-50">
                                <Wrench className="w-4 h-4 mr-2" /> Add Mechanic
                            </Button>
                        )}
                        <Button onClick={() => { resetForm(); setShowAddModal(true); }} className="bg-slate-900 hover:bg-slate-800">
                            <Plus className="w-4 h-4 mr-2" /> Add Leave
                        </Button>
                    </div>
                </div>

                {/* Staff / Drivers toggle */}
                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit mb-6 shadow-sm">
                    <button
                        onClick={() => { setCalendarMode("staff"); setFilterUser("all"); setSelectedDay(null); }}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                            calendarMode === "staff"
                                ? "bg-slate-900 text-white shadow"
                                : "text-slate-600 hover:bg-slate-50"
                        )}
                    >
                        <Users className="w-4 h-4" /> Staff
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full", calendarMode === "staff" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500")}>
                            {staff.length}
                        </span>
                    </button>
                    <button
                        onClick={() => { setCalendarMode("drivers"); setFilterUser("all"); setSelectedDay(null); }}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                            calendarMode === "drivers"
                                ? "bg-blue-600 text-white shadow"
                                : "text-slate-600 hover:bg-slate-50"
                        )}
                    >
                        <Car className="w-4 h-4" /> Drivers
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full", calendarMode === "drivers" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500")}>
                            {drivers.length}
                        </span>
                    </button>
                    <button
                        onClick={() => { setCalendarMode("mechanics"); setFilterUser("all"); setSelectedDay(null); }}
                        className={cn(
                            "flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                            calendarMode === "mechanics"
                                ? "bg-orange-600 text-white shadow"
                                : "text-slate-600 hover:bg-slate-50"
                        )}
                    >
                        <Wrench className="w-4 h-4" /> Mechanics
                        <span className={cn("text-xs px-1.5 py-0.5 rounded-full", calendarMode === "mechanics" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500")}>
                            {mechanics.length}
                        </span>
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex gap-2 mb-6">
                    <button
                        onClick={() => setActiveTab("calendar")}
                        className={cn("px-4 py-2 rounded-lg font-medium text-sm transition-all", activeTab === "calendar" ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200")}
                    >
                        <Calendar className="w-4 h-4 inline mr-2" />Calendar
                    </button>
                    <button
                        onClick={() => setActiveTab("tally")}
                        className={cn("px-4 py-2 rounded-lg font-medium text-sm transition-all", activeTab === "tally" ? "bg-slate-900 text-white" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200")}
                    >
                        <Users className="w-4 h-4 inline mr-2" />Staff Tally
                    </button>
                </div>

                {activeTab === "calendar" && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Calendar */}
                        <div className="lg:col-span-2">
                            <Card className="border-0 shadow-sm">
                                <CardHeader className="pb-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <button onClick={() => setCurrentMonth(m => subMonths(m, 1))} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                                                <ChevronLeft className="w-5 h-5" />
                                            </button>
                                            <h2 className="text-xl font-bold text-slate-900 w-40 text-center">
                                                {format(currentMonth, "MMMM yyyy")}
                                            </h2>
                                            <button onClick={() => setCurrentMonth(m => addMonths(m, 1))} className="p-1.5 rounded-lg hover:bg-slate-100 transition-colors">
                                                <ChevronRight className="w-5 h-5" />
                                            </button>
                                        </div>
                                        {/* Filter by staff */}
                                        <Select value={filterUser} onValueChange={setFilterUser}>
                                            <SelectTrigger className="w-44">
                                                <SelectValue placeholder="All staff" />
                                            </SelectTrigger>
                                            <SelectContent>
                                            <SelectItem value="all">{calendarMode === "drivers" ? "All Drivers" : calendarMode === "mechanics" ? "All Mechanics" : "All Staff"}</SelectItem>
                                            {activeGroup.map(s => (
                                               <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                                            ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {/* Day headers */}
                                    <div className="grid grid-cols-7 mb-2">
                                        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => (
                                            <div key={d} className={cn("text-center text-xs font-semibold py-2", (d === "Sat" || d === "Sun") ? "text-slate-300" : "text-slate-500")}>
                                                {d}
                                            </div>
                                        ))}
                                    </div>
                                    {/* Calendar grid */}
                                    <div className="grid grid-cols-7 gap-1">
                                        {paddingDays.map((_, i) => <div key={`pad-${i}`} />)}
                                        {days.map(day => {
                                            const dayLeaves = getLeavesForDay(day);
                                            const isWeekendDay = isWeekend(day);
                                            const isSelected = selectedDay && isSameDay(day, selectedDay);
                                            const isToday = isSameDay(day, new Date());
                                            return (
                                                <div
                                                    key={day.toString()}
                                                    onClick={() => !isWeekendDay && setSelectedDay(isSameDay(day, selectedDay) ? null : day)}
                                                    onDoubleClick={() => openAddForDay(day)}
                                                    className={cn(
                                                        "min-h-[72px] p-1.5 rounded-lg border transition-all",
                                                        isWeekendDay ? "bg-slate-50 border-slate-100 opacity-40" : "cursor-pointer hover:border-slate-300",
                                                        isSelected ? "border-slate-900 bg-slate-50" : "border-transparent",
                                                        isToday && !isSelected ? "border-blue-300 bg-blue-50" : ""
                                                    )}
                                                >
                                                    <div className={cn("text-xs font-semibold mb-1", isToday ? "text-blue-600" : "text-slate-700")}>
                                                        {format(day, "d")}
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        {dayLeaves.slice(0, 3).map(l => (
                                                            <div key={l.id} className={cn("text-xs px-1 py-0.5 rounded truncate border", LEAVE_TYPES[l.leave_type]?.color)}>
                                                                {l.user_name?.split(" ")[0]} {l.hours < 8 ? `(${l.hours}h)` : ""}
                                                            </div>
                                                        ))}
                                                        {dayLeaves.length > 3 && (
                                                            <div className="text-xs text-slate-400">+{dayLeaves.length - 3} more</div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Legend */}
                                    <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-slate-100">
                                        {Object.entries(LEAVE_TYPES).map(([k, v]) => (
                                            <span key={k} className={cn("text-xs px-2 py-0.5 rounded-full border", v.color)}>{v.label}</span>
                                        ))}
                                        <span className="text-xs text-slate-400 ml-auto">Double-click a day to add leave</span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Day detail panel */}
                        <div>
                            {selectedDay ? (
                                <Card className="border-0 shadow-sm">
                                    <CardHeader className="pb-3">
                                        <div className="flex items-center justify-between">
                                            <CardTitle className="text-base">{format(selectedDay, "EEEE, d MMMM")}</CardTitle>
                                            <button onClick={() => setSelectedDay(null)} className="p-1 rounded hover:bg-slate-100">
                                                <X className="w-4 h-4 text-slate-400" />
                                            </button>
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        {selectedDayLeaves.length === 0 ? (
                                            <p className="text-sm text-slate-400 text-center py-4">No leave on this day</p>
                                        ) : (
                                            <div className="space-y-2">
                                                {selectedDayLeaves.map(l => (
                                                    <div key={l.id} className="flex items-start justify-between p-3 bg-slate-50 rounded-lg">
                                                        <div>
                                                            <p className="text-sm font-medium text-slate-900">{l.user_name}</p>
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <Badge className={cn("text-xs", LEAVE_TYPES[l.leave_type]?.color)}>
                                                                    {LEAVE_TYPES[l.leave_type]?.label}
                                                                </Badge>
                                                                <span className="text-xs text-slate-500 flex items-center gap-1">
                                                                    <Clock className="w-3 h-3" />{l.hours}h {l.hours < 8 ? `(${(l.hours / 8 * 100).toFixed(0)}% day)` : "(full day)"}
                                                                </span>
                                                            </div>
                                                            {l.notes && <p className="text-xs text-slate-500 mt-1">{l.notes}</p>}
                                                        </div>
                                                        <button
                                                            onClick={() => deleteMutation.mutate(l.id)}
                                                            className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                        <Button
                                            size="sm"
                                            className="w-full mt-3 bg-slate-900 hover:bg-slate-800"
                                            onClick={() => openAddForDay(selectedDay)}
                                        >
                                            <Plus className="w-3.5 h-3.5 mr-1" /> Add Leave for This Day
                                        </Button>
                                    </CardContent>
                                </Card>
                            ) : (
                                <Card className="border-0 shadow-sm">
                                    <CardContent className="py-12 text-center">
                                        <Calendar className="w-10 h-10 text-slate-200 mx-auto mb-3" />
                                        <p className="text-sm text-slate-400">Click a weekday to see leave entries</p>
                                    </CardContent>
                                </Card>
                            )}

                            {/* Monthly summary */}
                            <Card className="border-0 shadow-sm mt-4">
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm text-slate-600">This Month's Summary</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-2">
                                    {Object.entries(LEAVE_TYPES).map(([key, cfg]) => {
                                        const count = monthLeaves.filter(l => l.leave_type === key).reduce((s, l) => s + (l.hours || 0), 0);
                                        if (count === 0) return null;
                                        return (
                                            <div key={key} className="flex items-center justify-between">
                                                <span className={cn("text-xs px-2 py-0.5 rounded-full border", cfg.color)}>{cfg.label}</span>
                                                <span className="text-xs font-semibold text-slate-700">{count}h ({(count / 8).toFixed(1)} days)</span>
                                            </div>
                                        );
                                    })}
                                    {monthLeaves.length === 0 && <p className="text-xs text-slate-400 text-center py-2">No leave this month</p>}
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                )}

                {activeTab === "tally" && (
                    <div className="space-y-4">
                        {/* Year selector */}
                        <div className="flex items-center gap-3">
                            <button onClick={() => setTallyYear(y => y - 1)} className="p-1.5 rounded-lg hover:bg-slate-200 transition-colors bg-white border border-slate-200">
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="text-lg font-bold text-slate-900 w-20 text-center">{tallyYear}</span>
                            <button onClick={() => setTallyYear(y => y + 1)} className="p-1.5 rounded-lg hover:bg-slate-200 transition-colors bg-white border border-slate-200">
                                <ChevronRight className="w-4 h-4" />
                            </button>
                            <span className="text-xs text-slate-400 ml-2">
                                1 Jan {tallyYear} – 31 Dec {tallyYear} · {calendarMode === "drivers" ? "Drivers" : calendarMode === "mechanics" ? "Mechanics" : "Staff"} holiday allowance: {HOLIDAY_ALLOWANCE} days/year
                            </span>
                        </div>

                        {/* Per-staff/driver cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {tallyByUser.map(member => {
                                const pct = Math.min(100, (member.holidayDays / HOLIDAY_ALLOWANCE) * 100);
                                const isOver = member.holidayDays > HOLIDAY_ALLOWANCE;
                                return (
                                    <Card key={member.id} className="border-0 shadow-sm hover:shadow-md transition-all">
                                        <CardHeader className="pb-2">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <CardTitle className="text-base">{member.full_name}</CardTitle>
                                                    <p className="text-xs text-slate-400">{member.email}</p>
                                                </div>
                                                <div className="text-right">
                                                    <div className={cn("text-2xl font-bold", isOver ? "text-red-600" : "text-slate-900")}>{formatDaysHours(member.totalHours)}</div>
                                                    <div className="text-xs text-slate-400">of {HOLIDAY_ALLOWANCE} days used</div>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent>
                                            <div className="mb-3">
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="text-slate-500">Allowance used</span>
                                                    <span className={cn("font-semibold", isOver ? "text-red-600" : member.remainingHolidays <= 3 ? "text-amber-600" : "text-green-600")}>
                                                        {isOver ? `${formatDaysHours((member.holidayDays - HOLIDAY_ALLOWANCE) * 8)} over` : `${formatRemaining(member.totalHours)} remaining`}
                                                    </span>
                                                </div>
                                                <div className="w-full bg-slate-100 rounded-full h-2.5">
                                                    <div
                                                        className={cn("h-2.5 rounded-full transition-all", isOver ? "bg-red-500" : pct > 80 ? "bg-amber-500" : "bg-green-500")}
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                            {/* By type breakdown */}
                                            <div className="space-y-1.5">
                                                {Object.entries(LEAVE_TYPES).map(([key, cfg]) => {
                                                    const h = member.byType[key] || 0;
                                                    if (h === 0) return null;
                                                    return (
                                                        <div key={key} className="flex items-center justify-between">
                                                            <span className={cn("text-xs px-2 py-0.5 rounded-full border", cfg.color)}>{cfg.label}</span>
                                                            <span className="text-xs font-medium text-slate-600">{formatDaysHours(h)}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })}
                            {tallyByUser.length === 0 && (
                                <div className="col-span-3 text-center py-12 text-slate-400">No leave records for {tallyYear}</div>
                            )}
                        </div>

                        {/* Summary table */}
                        <Card className="border-0 shadow-sm">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <TrendingDown className="w-4 h-4" /> {tallyYear} Leave Summary
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead>
                                            <tr className="border-b border-slate-100">
                                                <th className="text-left py-2 px-3 text-slate-500 font-medium">Staff Member</th>
                                                <th className="text-center py-2 px-3 text-blue-600 font-medium">Days Used</th>
                                                <th className="text-center py-2 px-3 text-green-600 font-medium">Remaining</th>
                                                <th className="text-center py-2 px-3 text-red-600 font-medium">Sick</th>
                                                <th className="text-center py-2 px-3 text-amber-600 font-medium">Appt.</th>
                                                <th className="text-center py-2 px-3 text-slate-600 font-medium">Other</th>
                                                <th className="text-right py-2 px-3 text-slate-700 font-semibold">Total Days Off</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {tallyByUser.map((member, i) => (
                                            <tr key={member.id} className={i % 2 === 0 ? "bg-slate-50/50" : ""}>
                                            <td className="py-2 px-3 font-medium text-slate-900">{member.full_name}</td>
                                            <td className="py-2 px-3 text-center text-blue-700 font-semibold">{formatDaysHours(member.totalHours)}</td>
                                            <td className={cn("py-2 px-3 text-center font-semibold", member.remainingHolidays === 0 ? "text-red-600" : member.remainingHolidays <= 3 ? "text-amber-600" : "text-green-600")}>
                                               {formatRemaining(member.totalHours)}
                                            </td>
                                                    <td className="py-2 px-3 text-center text-slate-600">{formatDaysHours(member.byType.sick || 0)}</td>
                                                    <td className="py-2 px-3 text-center text-slate-600">{formatDaysHours(member.byType.appointment || 0)}</td>
                                                    <td className="py-2 px-3 text-center text-slate-600">{formatDaysHours(member.byType.other || 0)}</td>
                                                    <td className="py-2 px-3 text-right font-bold text-slate-900">{formatDaysHours(member.totalHours)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                )}
            </div>

            {/* Add Mechanic Modal */}
            <Dialog open={showAddMechanicModal} onOpenChange={setShowAddMechanicModal}>
                <DialogContent className="max-w-sm">
                    <DialogHeader>
                        <DialogTitle>Add Mechanic</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2">
                        <div className="space-y-2">
                            <Label>Full Name *</Label>
                            <Input
                                value={mechanicForm.full_name}
                                onChange={e => setMechanicForm(f => ({ ...f, full_name: e.target.value }))}
                                placeholder="e.g. John Smith"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Email</Label>
                            <Input
                                type="email"
                                value={mechanicForm.email}
                                onChange={e => setMechanicForm(f => ({ ...f, email: e.target.value }))}
                                placeholder="email@example.com"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Phone</Label>
                            <Input
                                value={mechanicForm.phone}
                                onChange={e => setMechanicForm(f => ({ ...f, phone: e.target.value }))}
                                placeholder="07700 000000"
                            />
                        </div>
                    </div>
                    <div className="flex gap-3 pt-3 border-t border-slate-100 mt-2">
                        <Button variant="outline" className="flex-1" onClick={() => setShowAddMechanicModal(false)}>Cancel</Button>
                        <Button
                            className="flex-1 bg-orange-600 hover:bg-orange-700"
                            onClick={handleAddMechanic}
                            disabled={addMechanicMutation.isPending}
                        >
                            {addMechanicMutation.isPending ? "Adding..." : "Add Mechanic"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>

            {/* Add Leave Modal */}
            <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
                <DialogContent className="max-w-md flex flex-col max-h-[90vh]">
                    <DialogHeader>
                        <DialogTitle>Add Leave Entry</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 pt-2 overflow-y-auto flex-1 pr-1">
                        <div className="space-y-2">
                            <Label>Staff Member *</Label>
                            <Select value={form.user_id} onValueChange={handleStaffSelect}>
                                <SelectTrigger><SelectValue placeholder={calendarMode === "drivers" ? "Select driver..." : calendarMode === "mechanics" ? "Select mechanic..." : "Select staff member..."} /></SelectTrigger>
                                <SelectContent>
                                    {activeGroup.map(s => (
                                        <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Leave Type *</Label>
                            <Select value={form.leave_type} onValueChange={v => setForm(f => ({ ...f, leave_type: v }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {Object.entries(LEAVE_TYPES).map(([k, v]) => (
                                        <SelectItem key={k} value={k}>{v.label}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                                <Label>From Date *</Label>
                                <Input
                                    type="date"
                                    value={form.date}
                                    onChange={e => {
                                        const val = e.target.value;
                                        setForm(f => ({ ...f, date: val }));
                                        buildRangeDays(val, form.date_to);
                                    }}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>To Date <span className="text-slate-400 font-normal">(optional)</span></Label>
                                <Input
                                    type="date"
                                    value={form.date_to}
                                    onChange={e => {
                                        const val = e.target.value;
                                        setForm(f => ({ ...f, date_to: val }));
                                        buildRangeDays(form.date, val);
                                    }}
                                />
                            </div>
                        </div>

                        {/* Day picker for range */}
                        {rangeDays.length > 0 && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label>Days to Include ({rangeDays.filter(d => d.checked).length} selected)</Label>
                                    <div className="flex gap-2">
                                        <button type="button" onClick={() => setRangeDays(d => d.map(x => ({ ...x, checked: !isWeekend(x.date) })))} className="text-xs text-blue-600 hover:underline">Weekdays only</button>
                                        <span className="text-slate-300">|</span>
                                        <button type="button" onClick={() => setRangeDays(d => d.map(x => ({ ...x, checked: true })))} className="text-xs text-blue-600 hover:underline">All</button>
                                        <span className="text-slate-300">|</span>
                                        <button type="button" onClick={() => setRangeDays(d => d.map(x => ({ ...x, checked: false })))} className="text-xs text-slate-500 hover:underline">None</button>
                                    </div>
                                </div>
                                <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-lg p-2 grid grid-cols-2 gap-1">
                                    {rangeDays.map((d, i) => (
                                        <label key={i} className={cn("flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer hover:bg-slate-50 text-sm", isWeekend(d.date) ? "text-slate-400" : "text-slate-700", !d.checked && "opacity-50")}>
                                            <Checkbox
                                                checked={d.checked}
                                                onCheckedChange={v => setRangeDays(prev => prev.map((x, j) => j === i ? { ...x, checked: !!v } : x))}
                                            />
                                            <span>{format(d.date, "EEE dd MMM")}</span>
                                            {isWeekend(d.date) && <span className="text-xs text-slate-400">(weekend)</span>}
                                        </label>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label>Hours *</Label>
                            <Select value={String(form.hours)} onValueChange={v => setForm(f => ({ ...f, hours: parseFloat(v) }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent className="max-h-48 overflow-y-auto">
                                    {HOURS_OPTIONS.map(h => (
                                        <SelectItem key={h} value={String(h)}>
                                            {h}h {h === 8 ? "(Full Day)" : h === 4 ? "(Half Day)" : `(${(h / 8 * 100).toFixed(0)}% of day)`}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-slate-400">8 hours = 1 full working day</p>
                        </div>

                        <div className="space-y-2">
                            <Label>Status</Label>
                            <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="approved">Approved</SelectItem>
                                    <SelectItem value="pending">Pending</SelectItem>
                                    <SelectItem value="rejected">Rejected</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Notes</Label>
                            <Textarea
                                value={form.notes}
                                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                                placeholder="Optional notes..."
                                rows={2}
                                className="resize-none"
                            />
                        </div>

                    </div>
                    <div className="flex gap-3 pt-3 border-t border-slate-100 mt-2">
                        <Button variant="outline" className="flex-1" onClick={() => setShowAddModal(false)}>Cancel</Button>
                        <Button
                            className="flex-1 bg-slate-900 hover:bg-slate-800"
                            onClick={handleSubmit}
                            disabled={createMutation.isPending || bulkCreateMutation.isPending}
                        >
                            {(createMutation.isPending || bulkCreateMutation.isPending) ? "Adding..." : 
                                rangeDays.length > 0 ? `Add ${rangeDays.filter(d => d.checked).length} Day(s)` : "Add Leave"}
                        </Button>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}