export default function GarageBookings() {
    return (
        <div className="min-h-screen bg-slate-50">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div className="mb-6">
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Garage Bookings</h1>
                    <p className="text-slate-500 mt-1">Online booking system — customers can book available slots below</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <iframe
                        src="https://garage-booking-live.com/start.php?uid=BB72A297B46034E50ECFOLBS"
                        style={{ height: "600px", width: "100%", border: "none", display: "block" }}
                        title="Garage Booking System"
                    />
                </div>
            </div>
        </div>
    );
}