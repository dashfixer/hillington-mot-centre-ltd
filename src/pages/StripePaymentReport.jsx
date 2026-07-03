import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PoundSterling, CheckCircle2, AlertCircle, RefreshCw, Users, TrendingDown } from "lucide-react";

export default function StripePaymentReport() {
  const { data: report, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['stripe-payment-report'],
    queryFn: async () => {
      const res = await base44.functions.invoke('generateStripePaymentReport', {});
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <RefreshCw className="w-8 h-8 animate-spin text-slate-400" />
      </div>
    );
  }

  const summary = report?.summary || {};
  const paid = report?.paid_via_stripe || [];
  const outstanding = report?.outstanding_balances || [];
  const noRecord = report?.no_rental_record || [];

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Stripe Payment Report</h1>
          <p className="text-sm text-slate-500 mt-1">Week of {report?.week_start_date}</p>
        </div>
        <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-green-50 border-green-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-green-700 font-medium">Collected (Stripe)</p>
                <p className="text-2xl font-bold text-green-900 mt-1">£{(summary.total_collected || 0).toFixed(2)}</p>
              </div>
              <div className="p-2 bg-green-100 rounded-lg">
                <PoundSterling className="w-5 h-5 text-green-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-red-50 border-red-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-red-700 font-medium">Outstanding</p>
                <p className="text-2xl font-bold text-red-900 mt-1">£{(summary.total_outstanding || 0).toFixed(2)}</p>
              </div>
              <div className="p-2 bg-red-100 rounded-lg">
                <TrendingDown className="w-5 h-5 text-red-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">Drivers Paid</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{summary.drivers_paid || 0}</p>
              </div>
              <div className="p-2 bg-blue-100 rounded-lg">
                <CheckCircle2 className="w-5 h-5 text-blue-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500 font-medium">Outstanding</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{summary.drivers_outstanding || 0}</p>
              </div>
              <div className="p-2 bg-amber-100 rounded-lg">
                <AlertCircle className="w-5 h-5 text-amber-600" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-green-600" />
            Paid via Stripe ({paid.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {paid.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">No Stripe payments received yet this week.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Driver</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Vehicle</th>
                    <th className="text-right py-2 px-3 font-medium text-slate-500">Amount Paid</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Paid Date</th>
                  </tr>
                </thead>
                <tbody>
                  {paid.map((p, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-medium text-slate-900">{p.driver_name || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">{p.vehicle_registration || '—'}</td>
                      <td className="py-2 px-3 text-right font-medium text-green-600">£{(p.amount_paid || 0).toFixed(2)}</td>
                      <td className="py-2 px-3 text-slate-600">{p.paid_date || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600" />
            Outstanding Balances ({outstanding.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {outstanding.length === 0 ? (
            <p className="text-sm text-green-600 py-4">All drivers have paid this week!</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Driver</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Vehicle</th>
                    <th className="text-right py-2 px-3 font-medium text-slate-500">Amount Due</th>
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Status</th>
                    <th className="text-center py-2 px-3 font-medium text-slate-500">Stripe</th>
                  </tr>
                </thead>
                <tbody>
                  {outstanding.map((o, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-medium text-slate-900">{o.driver_name || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">{o.vehicle_registration || '—'}</td>
                      <td className="py-2 px-3 text-right font-medium text-red-600">£{(o.amount_due || 0).toFixed(2)}</td>
                      <td className="py-2 px-3">
                        <Badge variant={o.status === 'late' ? 'destructive' : 'secondary'}>{o.status}</Badge>
                      </td>
                      <td className="py-2 px-3 text-center">
                        {o.stripe_enabled ? (
                          <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100">Enabled</Badge>
                        ) : (
                          <Badge variant="outline">Bank</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {noRecord.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-slate-500" />
              Stripe-enabled Drivers — No Rental Record ({noRecord.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="text-left py-2 px-3 font-medium text-slate-500">Driver</th>
                    <th className="text-right py-2 px-3 font-medium text-slate-500">Weekly Rent</th>
                  </tr>
                </thead>
                <tbody>
                  {noRecord.map((d, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="py-2 px-3 font-medium text-slate-900">{d.driver_name}</td>
                      <td className="py-2 px-3 text-right text-slate-600">£{(d.weekly_rent_amount || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}