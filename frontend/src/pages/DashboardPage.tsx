import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowUpRight,
  Banknote,
  DollarSign,
  Package,
  Undo2,
  Users,
  Receipt,
  TrendingDown,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StatCard, StatCardSkeleton } from "@/components/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useDashboardStats,
  useDashboardCharts,
  useDashboardWidgets,
} from "@/hooks/useQueryHooks";
import { money, compactMoney, num, formatDateTime, timeAgo } from "@/lib/format";

const PIE_COLORS = ["#4f46e5", "#10b981", "#f59e0b", "#ef4444", "#06b6d4", "#8b5cf6"];

export default function DashboardPage() {
  const stats = useDashboardStats();
  const charts = useDashboardCharts();
  const widgets = useDashboardWidgets();

  const s = stats.data;
  const c = charts.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Overview of your shop's performance"
        actions={
          <Button asChild>
            <Link to="/pos">
              New Sale <ArrowUpRight className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.isLoading || !s ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label="Today's Sales" value={money(s.todaySales)} icon={Banknote} tone="primary" hint={`${s.todayCount} orders`} />
            <StatCard label="Monthly Sales" value={money(s.monthlySales)} icon={DollarSign} tone="accent" hint={`${s.monthlyCount} orders`} />
            <StatCard label="Net Revenue" value={money(s.netRevenue)} icon={TrendingDown} tone="success" hint={`of ${money(s.totalRevenue)} gross`} />
            <StatCard label="Total Refunds" value={money(s.totalRefunds)} icon={Undo2} tone="destructive" hint={`${s.refundCount} refunds`} />
          </>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.isLoading || !s ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label="Total Products" value={s.totalProducts} icon={Package} tone="muted" />
            <StatCard label="Low Stock" value={s.lowStock} icon={AlertTriangle} tone="warning" />
            <StatCard label="Out of Stock" value={s.outOfStock} icon={AlertTriangle} tone="destructive" />
            <StatCard label="Total Customers" value={s.totalCustomers} icon={Users} tone="muted" />
          </>
        )}
      </div>

      {/* Charts row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily Sales</CardTitle>
            <CardDescription>Last 14 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            {!c ? (
              <div className="skeleton h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={c.dailySales}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(d) => d.slice(5)}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => compactMoney(v).replace("৳", "")}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <RTooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => [money(v), "Sales"]}
                  />
                  <Area type="monotone" dataKey="sales" stroke="#4f46e5" strokeWidth={2} fill="url(#salesGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue</CardTitle>
            <CardDescription>Last 6 months</CardDescription>
          </CardHeader>
          <CardContent className="h-[280px]">
            {!c ? (
              <div className="skeleton h-full w-full rounded-lg" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={c.monthlyRevenue}>
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => compactMoney(v).replace("৳", "")}
                    axisLine={false}
                    tickLine={false}
                    width={42}
                  />
                  <RTooltip contentStyle={tooltipStyle} formatter={(v: number) => [money(v), "Revenue"]} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Distribution + top products */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Product Sales Distribution</CardTitle>
            <CardDescription>Units sold · last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {!c ? (
              <div className="skeleton h-full w-full rounded-lg" />
            ) : c.distribution.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">No sales data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={c.distribution}
                    dataKey="units"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                  >
                    {c.distribution.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RTooltip contentStyle={tooltipStyle} formatter={(v: number, n) => [`${v} units`, n as string]} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Selling Products</CardTitle>
            <CardDescription>By revenue · last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {!c ? (
              <div className="skeleton h-full w-full rounded-lg" />
            ) : c.topProducts.length === 0 ? (
              <p className="flex h-full items-center justify-center text-sm text-muted-foreground">No sales data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart layout="vertical" data={c.topProducts} margin={{ left: 10 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={110}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RTooltip contentStyle={tooltipStyle} formatter={(v: number) => [money(v), "Revenue"]} />
                  <Bar dataKey="revenue" fill="#4f46e5" radius={[0, 6, 6, 0]} barSize={18} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Widgets */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Sales</CardTitle>
              <CardDescription>Latest transactions</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/sales">View all</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-1">
            {widgets.isLoading || !widgets.data ? (
              Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-12 w-full rounded-md" />)
            ) : widgets.data.recentSales.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No sales yet.</p>
            ) : (
              widgets.data.recentSales.map((sale) => (
                <Link
                  key={sale.id}
                  to={`/sales/${sale.id}`}
                  className="flex items-center justify-between rounded-lg px-2 py-2 transition-colors hover:bg-secondary"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Receipt className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{sale.customerName || "Walk-in customer"}</p>
                      <p className="text-xs text-muted-foreground">
                        {sale.invoiceNumber} · {timeAgo(sale.createdAt)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{money(sale.totalAmount)}</p>
                    <Badge variant="secondary" className="mt-0.5">{sale.paymentMethod}</Badge>
                  </div>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Low Stock Alerts</CardTitle>
            <CardDescription>Needs restocking soon</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {widgets.isLoading || !widgets.data ? (
              Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-12 w-full rounded-md" />)
            ) : widgets.data.lowStock.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">All products are well stocked. 🎉</p>
            ) : (
              widgets.data.lowStock.map((p) => {
                const out = num(p.quantity) <= 0;
                return (
                  <div key={p.id} className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-secondary">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.code}</p>
                    </div>
                    <Badge variant={out ? "destructive" : "warning"}>
                      {num(p.quantity)} {p.unit}
                    </Badge>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent refunds */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent Refunds</CardTitle>
            <CardDescription>Latest returns</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/refunds">View all</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {widgets.isLoading || !widgets.data ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-12 w-full rounded-md" />)}
            </div>
          ) : widgets.data.recentRefunds.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No refunds recorded.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {widgets.data.recentRefunds.map((r) => (
                <div key={r.id} className="flex items-center gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2">
                  <Undo2 className="h-4 w-4 text-destructive" />
                  <div>
                    <p className="text-sm font-medium">{r.refundNumber}</p>
                    <p className="text-xs text-muted-foreground">{r.invoiceNumber} · {formatDateTime(r.createdAt)}</p>
                  </div>
                  <Badge variant="destructive" className="ml-2">{money(r.refundAmount)}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: "hsl(var(--popover))",
  border: "1px solid hsl(var(--border))",
  borderRadius: "8px",
  color: "hsl(var(--popover-foreground))",
  fontSize: "12px",
};
