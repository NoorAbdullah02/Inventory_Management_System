import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Check, Minus, Plus, Search, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSale, useCreateRefund } from "@/hooks/useQueryHooks";
import { api } from "@/lib/api";
import { useDebounce } from "@/hooks/useDebounce";
import { money, num } from "@/lib/format";
import { REFUND_REASONS, type RefundReason, type SaleItem } from "@/types";

interface SelectedReturn {
  item: SaleItem;
  qty: number;
}

export default function NewRefundPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [invoiceSearch, setInvoiceSearch] = useState(params.get("sale") || "");
  const [saleId, setSaleId] = useState<number | null>(
    params.get("sale") ? Number(params.get("sale")) : null
  );
  const debounced = useDebounce(invoiceSearch, 350);

  const [selected, setSelected] = useState<Record<number, SelectedReturn>>({});
  const [reason, setReason] = useState<RefundReason>("Customer Changed Mind");

  const { data: sale, isLoading } = useSale(saleId ?? 0);
  const createRefund = useCreateRefund();

  // search invoice number → resolve to a sale
  const searchInvoice = async () => {
    const q = debounced.trim();
    if (!q) return;
    try {
      const res = await api.get<{ data: { id: number }[] } & { meta?: unknown }>("/sales", {
        search: q,
        limit: 1,
      });
      if (res.data && res.data.length > 0) {
        setSaleId(res.data[0].id);
        setSelected({});
      } else {
        toast.error("No invoice found");
      }
    } catch {
      toast.error("Search failed");
    }
  };

  const setQty = (item: SaleItem, qty: number) => {
    const max = item.refundableQty ?? item.quantity;
    qty = Math.max(0, Math.min(qty, max));
    setSelected((prev) => {
      const next = { ...prev };
      if (qty === 0) delete next[item.id];
      else next[item.id] = { item, qty };
      return next;
    });
  };

  const refundAmount = Object.values(selected).reduce(
    (s, r) => s + num(r.item.unitPrice) * r.qty,
    0
  );
  const selectedCount = Object.keys(selected).length;

  const handleSubmit = async () => {
    if (!saleId || selectedCount === 0) {
      toast.error("Select at least one item to refund");
      return;
    }
    try {
      const res = await createRefund.mutateAsync({
        saleId,
        reason,
        items: Object.values(selected).map((r) => ({
          saleItemId: r.item.id,
          productId: r.item.productId,
          quantity: r.qty,
        })),
      });
      toast.success(`Refund ${res.refundNumber} created`);
      navigate("/refunds");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to create refund");
    }
  };

  return (
    <>
      <PageHeader
        title="New Refund"
        description="Search the original invoice and select items to return"
        actions={
          <Button variant="outline" asChild>
            <Link to="/refunds"><ArrowLeft className="h-4 w-4" /> Back</Link>
          </Button>
        }
      />

      {/* Find invoice */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Find the original invoice</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Enter invoice number (e.g. INV-2026-00001)"
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchInvoice()}
                className="pl-9"
              />
            </div>
            <Button onClick={searchInvoice}>Find</Button>
          </div>
        </CardContent>
      </Card>

      {/* Items */}
      {saleId ? (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">2. Select items to return</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                Invoice <span className="font-medium text-foreground">{sale?.invoiceNumber}</span> ·{" "}
                {sale?.customerName || "Walk-in"}
              </p>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {isLoading || !sale ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-lg" />)
            ) : (
              sale.items?.map((it) => {
                const max = it.refundableQty ?? it.quantity;
                const sel = selected[it.id]?.qty ?? 0;
                const alreadyRefunded = (it.refundedQty ?? 0) > 0;
                return (
                  <div
                    key={it.id}
                    className={`flex items-center gap-3 rounded-lg border p-3 transition-colors ${
                      sel > 0 ? "border-destructive/40 bg-destructive/5" : "border-border"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{it.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Bought {it.quantity} · {money(it.unitPrice)} each
                      </p>
                    </div>
                    {alreadyRefunded && (
                      <Badge variant="warning">{it.refundedQty} already refunded</Badge>
                    )}
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Refundable</p>
                      <p className="font-medium">{max}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button variant="outline" size="icon" className="h-7 w-7" disabled={sel <= 0} onClick={() => setQty(it, sel - 1)}>
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-8 text-center text-sm font-medium tabular-nums">{sel}</span>
                      <Button variant="outline" size="icon" className="h-7 w-7" disabled={sel >= max} onClick={() => setQty(it, sel + 1)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center text-sm text-muted-foreground">
            <Undo2 className="mb-2 h-8 w-8 opacity-40" />
            Search for an invoice above to begin a refund.
          </CardContent>
        </Card>
      )}

      {/* Reason + submit */}
      {saleId && (
        <Card>
          <CardHeader><CardTitle className="text-base">3. Reason & confirm</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Refund reason</Label>
              <Select value={reason} onValueChange={(v) => setReason(v as RefundReason)}>
                <SelectTrigger className="sm:w-[280px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {REFUND_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <Separator />

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">
                  {selectedCount} item{selectedCount === 1 ? "" : "s"} selected
                </p>
                <p className="text-2xl font-bold text-destructive">- {money(refundAmount)}</p>
              </div>
              <Button
                size="lg"
                variant="destructive"
                disabled={selectedCount === 0 || createRefund.isPending}
                onClick={handleSubmit}
              >
                <Check className="h-4 w-4" />
                {createRefund.isPending ? "Processing…" : "Confirm Refund"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </>
  );
}
