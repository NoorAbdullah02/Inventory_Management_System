import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Plus, Search, Undo2 } from "lucide-react";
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
import { useRefunds } from "@/hooks/useQueryHooks";
import { useDebounce } from "@/hooks/useDebounce";
import { money, formatDateTime } from "@/lib/format";

const PAGE_SIZE = 12;

export default function RefundsPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 300);

  const { data, isLoading } = useRefunds({ page, limit: PAGE_SIZE, search: debounced || undefined });
  const totalPages = data?.meta ? Math.max(1, Math.ceil(data.meta.total / data.meta.limit)) : 1;

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Process returns and partial refunds"
        actions={
          <Button asChild>
            <Link to="/refunds/new"><Plus className="h-4 w-4" /> New Refund</Link>
          </Button>
        }
      />

      <div className="relative sm:max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search refund # or invoice…"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <TableSkeleton columns={5} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={Undo2}
          title="No refunds yet"
          description="When you process a return, it will show up here."
          action={<Button asChild><Link to="/refunds/new"><Plus className="h-4 w-4" /> New Refund</Link></Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Refund</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium text-primary">{r.refundNumber}</TableCell>
                  <TableCell className="text-sm">{r.invoiceNumber}</TableCell>
                  <TableCell className="text-sm">{r.customerName || "Walk-in"}</TableCell>
                  <TableCell>
                    <Badge variant={r.refundType === "Full" ? "destructive" : "warning"}>{r.refundType}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.reason}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums text-destructive">- {money(r.refundAmount)}</TableCell>
                  <TableCell className="text-right text-sm text-muted-foreground">{formatDateTime(r.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>{data.meta.total} refunds</span>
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
