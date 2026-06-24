import { useState } from "react";
import { AlertTriangle, Boxes, PackageX, Warehouse } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { StatCard, StatCardSkeleton } from "@/components/StatCard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useInventoryOverview, useInventoryMovements } from "@/hooks/useQueryHooks";
import { money, num, formatDateTime } from "@/lib/format";
import type { InventoryAction } from "@/types";

const actionTone: Record<InventoryAction, "success" | "warning" | "default" | "destructive"> = {
  Added: "success",
  Updated: "default",
  Sold: "warning",
  Refunded: "destructive",
};

export default function InventoryPage() {
  const overview = useInventoryOverview();
  const [action, setAction] = useState<string>("all");
  const movements = useInventoryMovements({ limit: 25, action: action !== "all" ? action : undefined });

  const o = overview.data;

  return (
    <>
      <PageHeader title="Inventory" description="Monitor stock levels and movements" />

      {/* Overview stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overview.isLoading || !o ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label="Total SKUs" value={o.skus} icon={Warehouse} tone="muted" />
            <StatCard label="Current Stock" value={`${o.currentStock} units`} icon={Boxes} tone="primary" />
            <StatCard label="Stock Value" value={money(o.stockValue)} icon={Warehouse} tone="accent" />
            <StatCard label="Low + Out" value={`${o.lowCount + o.outCount}`} icon={AlertTriangle} tone="warning" hint={`${o.lowCount} low · ${o.outCount} out`} />
          </>
        )}
      </div>

      <Tabs defaultValue="movements">
        <TabsList>
          <TabsTrigger value="movements">Stock Movements</TabsTrigger>
          <TabsTrigger value="alerts">Low & Out of Stock</TabsTrigger>
        </TabsList>

        {/* Movements log */}
        <TabsContent value="movements">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle>Stock Movements</CardTitle>
                <CardDescription>Every add, update, sale and refund</CardDescription>
              </div>
              <Tabs value={action} onValueChange={setAction}>
                <TabsList>
                  <TabsTrigger value="all">All</TabsTrigger>
                  <TabsTrigger value="Added">Added</TabsTrigger>
                  <TabsTrigger value="Sold">Sold</TabsTrigger>
                  <TabsTrigger value="Refunded">Refunded</TabsTrigger>
                  <TabsTrigger value="Updated">Updated</TabsTrigger>
                </TabsList>
              </Tabs>
            </CardHeader>
            <CardContent>
              {movements.isLoading ? (
                <div className="space-y-2">
                  {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}
                </div>
              ) : !movements.data || movements.data.data.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No movements recorded yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead>Note</TableHead>
                      <TableHead className="text-right">When</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movements.data.data.map((m) => (
                      <TableRow key={m.id}>
                        <TableCell>
                          <div className="font-medium">{m.productName || "—"}</div>
                          <div className="text-xs text-muted-foreground">{m.productCode}</div>
                        </TableCell>
                        <TableCell><Badge variant={actionTone[m.action]}>{m.action}</Badge></TableCell>
                        <TableCell className={`text-right tabular-nums font-medium ${m.quantity >= 0 ? "text-success" : "text-destructive"}`}>
                          {m.quantity >= 0 ? "+" : ""}{m.quantity}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">{m.note || "—"}</TableCell>
                        <TableCell className="text-right text-sm text-muted-foreground">{formatDateTime(m.createdAt)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Low / out of stock */}
        <TabsContent value="alerts">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-warning" /> Low Stock
                </CardTitle>
                <CardDescription>Below reorder level — restock soon</CardDescription>
              </CardHeader>
              <CardContent>
                {overview.isLoading ? (
                  <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
                ) : !o || o.lowStock.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">No low-stock products. 🎉</p>
                ) : (
                  <div className="space-y-1">
                    {o.lowStock.map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-secondary">
                        <div>
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.code} · reorder at {num(p.reorderLevel)}</p>
                        </div>
                        <Badge variant="warning">{num(p.quantity)} {p.unit}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PackageX className="h-4 w-4 text-destructive" /> Out of Stock
                </CardTitle>
                <CardDescription>No stock available</CardDescription>
              </CardHeader>
              <CardContent>
                {overview.isLoading ? (
                  <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full rounded-md" />)}</div>
                ) : !o || o.outStock.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">Everything's in stock. 🎉</p>
                ) : (
                  <div className="space-y-1">
                    {o.outStock.map((p) => (
                      <div key={p.id} className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-secondary">
                        <div>
                          <p className="text-sm font-medium">{p.name}</p>
                          <p className="text-xs text-muted-foreground">{p.code}</p>
                        </div>
                        <Badge variant="destructive">0 {p.unit}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
}
