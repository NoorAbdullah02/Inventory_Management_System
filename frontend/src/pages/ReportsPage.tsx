import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  TrendingUp,
  Wallet,
  Receipt,
  Undo2,
  Package,
  Users,
  AlertTriangle,
  Trophy,
  PackageX,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StatCard, StatCardSkeleton } from "@/components/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useReportSummary,
  useReportBreakdown,
  useProductsReport,
  useCustomersReport,
  useFinancialReport,
} from "@/hooks/useQueryHooks";
import { money, compactMoney, num } from "@/lib/format";

type Period = "daily" | "weekly" | "monthly" | "yearly";

export default function ReportsPage() {
  const [period, setPeriod] = useState<Period>("monthly");

  return (
    <>
      <PageHeader title="Reports" description="Sales, products, customers & financial insights" />

      <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
        <TabsList>
          <TabsTrigger value="daily">Daily</TabsTrigger>
          <TabsTrigger value="weekly">Weekly</TabsTrigger>
          <TabsTrigger value="monthly">Monthly</TabsTrigger>
          <TabsTrigger value="yearly">Yearly</TabsTrigger>
        </TabsList>

        <TabsContent value={period}>
          <SummarySection period={period} />
        </TabsContent>
      </Tabs>

      {/* Product & customer reports are period-independent */}
      <ProductReportsSection />
      <CustomerReportsSection />
    </>
  );
}

function SummarySection({ period }: { period: Period }) {
  const summary = useReportSummary(period);
  const breakdown = useReportBreakdown(period);
  const financial = useFinancialReport(period);
  const s = summary.data;
  const f = financial.data;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.isLoading || !s ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label="Revenue" value={money(s.revenue)} icon={TrendingUp} tone="primary" hint={`${s.orders} orders`} />
            <StatCard label="Gross Profit" value={money(s.grossProfit)} icon={Wallet} tone="accent" />
            <StatCard label="Refunds" value={money(s.refunds)} icon={Undo2} tone="destructive" hint={`${s.refundCount} refunds`} />
            <StatCard label="Net Profit" value={money(s.netProfit)} icon={Receipt} tone="success" />
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Sales & Refunds</CardTitle>
          <CardDescription className="capitalize">{period} breakdown</CardDescription>
        </CardHeader>
        <CardContent className="h-[300px]">
          {!breakdown.data ? (
            <div className="skeleton h-full w-full rounded-lg" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={mergeSeries(breakdown.data.series, breakdown.data.refunds)}>
                <defs>
                  <linearGradient id="rSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(d) => String(d).slice(5)} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} tickFormatter={(v) => compactMoney(v).replace("৳", "")} axisLine={false} tickLine={false} width={42} />
                <RTooltip contentStyle={tooltipStyle} formatter={(v: number, n) => [money(v), n === "sales" ? "Sales" : "Refunds"]} />
                <Area type="monotone" dataKey="sales" stroke="#4f46e5" strokeWidth={2} fill="url(#rSales)" />
                <Area type="monotone" dataKey="refunds" stroke="#ef4444" strokeWidth={2} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Financial breakdown table */}
      <Card>
        <CardHeader>
          <CardTitle>Financial Summary</CardTitle>
          <CardDescription className="capitalize">{period}</CardDescription>
        </CardHeader>
        <CardContent>
          {financial.isLoading || !f ? (
            <Skeleton className="h-32 w-full rounded-lg" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Metric</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <FinRow label="Revenue (sales)" value={money(f.revenue)} icon={<TrendingUp className="h-4 w-4 text-primary" />} />
                <FinRow label="Cost of goods (expenses)" value={money(f.expenses)} icon={<Package className="h-4 w-4 text-muted-foreground" />} />
                <FinRow label="Refunds" value={money(f.refunds)} icon={<Undo2 className="h-4 w-4 text-destructive" />} />
                <TableRow>
                  <TableCell className="font-semibold">Net Profit</TableCell>
                  <TableCell className={`text-right text-lg font-bold ${f.netProfit >= 0 ? "text-success" : "text-destructive"}`}>
                    {money(f.netProfit)}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function ProductReportsSection() {
  const best = useProductsReport("best");
  const worst = useProductsReport("worst");
  const [tab, setTab] = useState("best");

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle className="flex items-center gap-2"><Package className="h-4 w-4" /> Product Reports</CardTitle>
          <CardDescription>Best & worst performers</CardDescription>
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="best">Best selling</TabsTrigger>
            <TabsTrigger value="worst">Worst selling</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent>
        {tab === "best" ? (
          <RankedTable data={best.data?.ranked} loading={best.isLoading} />
        ) : (
          <RankedTable data={worst.data?.ranked} loading={worst.isLoading} />
        )}

        {/* Low + out */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold"><AlertTriangle className="h-4 w-4 text-warning" /> Low stock</h4>
            {best.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : (best.data?.low ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">None.</p>
            ) : (
              <div className="space-y-1">
                {(best.data?.low ?? []).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between rounded-md border border-border px-2 py-1.5">
                    <span className="text-sm">{p.name}</span>
                    <Badge variant="warning">{num(p.quantity)} {p.unit}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div>
            <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold"><PackageX className="h-4 w-4 text-destructive" /> Out of stock</h4>
            {best.isLoading ? (
              <Skeleton className="h-24 w-full rounded-lg" />
            ) : (best.data?.out ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">None.</p>
            ) : (
              <div className="space-y-1">
                {(best.data?.out ?? []).map((p: any) => (
                  <div key={p.id} className="flex items-center justify-between rounded-md border border-border px-2 py-1.5">
                    <span className="text-sm">{p.name}</span>
                    <Badge variant="destructive">0 {p.unit}</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RankedTable({ data, loading }: { data?: any[]; loading: boolean }) {
  if (loading) return <Skeleton className="h-48 w-full rounded-lg" />;
  if (!data || data.length === 0) return <p className="py-8 text-center text-sm text-muted-foreground">No data yet.</p>;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">#</TableHead>
          <TableHead>Product</TableHead>
          <TableHead className="text-right">Units sold</TableHead>
          <TableHead className="text-right">Revenue</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {data.map((p, i) => (
          <TableRow key={p.id}>
            <TableCell>
              {i === 0 ? <Trophy className="h-4 w-4 text-warning" /> : <span className="text-muted-foreground">{i + 1}</span>}
            </TableCell>
            <TableCell className="font-medium">{p.name}</TableCell>
            <TableCell className="text-right tabular-nums">{num(p.units)}</TableCell>
            <TableCell className="text-right tabular-nums">{money(p.revenue)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function CustomerReportsSection() {
  const { data, isLoading } = useCustomersReport();
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> Top Customers</CardTitle>
        <CardDescription>By total spending</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48 w-full rounded-lg" />
        ) : !data || data.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No customer data yet.</p>
        ) : (
          <>
            <div className="mb-4 h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={data.slice(0, 6)} margin={{ left: 10 }}>
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                  <RTooltip contentStyle={tooltipStyle} formatter={(v: number) => [money(v), "Spent"]} />
                  <Bar dataKey="spend" fill="#10b981" radius={[0, 6, 6, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead className="text-right">Orders</TableHead>
                  <TableHead className="text-right">Spent</TableHead>
                  <TableHead className="text-right">Refunded</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-medium">{c.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{num(c.orders)}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(c.spend)}</TableCell>
                    <TableCell className="text-right tabular-nums text-destructive">{money(c.refunded)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function FinRow({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <TableRow>
      <TableCell className="flex items-center gap-2">{icon} {label}</TableCell>
      <TableCell className="text-right tabular-nums">{value}</TableCell>
    </TableRow>
  );
}

function mergeSeries(sales: any[], refunds: any[]) {
  const map = new Map<string, { date: string; sales: number; refunds: number }>();
  sales.forEach((s) => map.set(s.date, { date: s.date, sales: Number(s.sales), refunds: 0 }));
  refunds.forEach((r) => {
    const e = map.get(r.date);
    if (e) e.refunds = Number(r.refunds);
    else map.set(r.date, { date: r.date, sales: 0, refunds: Number(r.refunds) });
  });
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  color: "hsl(var(--popover-foreground))",
  fontSize: "12px",
};
