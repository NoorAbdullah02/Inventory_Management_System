import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, ReceiptText, Search } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { TableSkeleton } from "@/components/TableSkeleton";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSales } from "@/hooks/useQueryHooks";
import { useDebounce } from "@/hooks/useDebounce";
import { money, num, formatDateTime } from "@/lib/format";
import { PAYMENT_METHODS, type PaymentMethod } from "@/types";

const PAGE_SIZE = 12;

export default function SalesPage() {
  const [search, setSearch] = useState("");
  const [method, setMethod] = useState<string>("all");
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 300);

  const { data, isLoading } = useSales({
    page,
    limit: PAGE_SIZE,
    search: debounced || undefined,
    paymentMethod: method !== "all" ? (method as PaymentMethod) : undefined,
  });

  const totalPages = data?.meta ? Math.max(1, Math.ceil(data.meta.total / data.meta.limit)) : 1;

  return (
    <>
      <PageHeader title="Sales" description="Browse and reprint invoices" />

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative sm:max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search invoice # or customer…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <Select value={method} onValueChange={(v) => { setMethod(v); setPage(1); }}>
          <SelectTrigger className="sm:w-[170px]"><SelectValue placeholder="All methods" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All methods</SelectItem>
            {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <TableSkeleton columns={5} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No sales found"
          description="Sales you make in POS will appear here."
          action={<Button asChild><Link to="/pos">Go to POS</Link></Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Method</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <Link to={`/sales/${s.id}`} className="font-medium text-primary hover:underline">
                      {s.invoiceNumber}
                    </Link>
                    {num(s.refunded) > 0 && <Badge variant="destructive" className="ml-2">Refunded</Badge>}
                  </TableCell>
                  <TableCell className="text-sm">{s.customerName || "Walk-in"}</TableCell>
                  <TableCell><Badge variant="secondary">{s.paymentMethod}</Badge></TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{money(s.totalAmount)}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{formatDateTime(s.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>{data.meta.total} sales</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <span className="tabular-nums">{page} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
