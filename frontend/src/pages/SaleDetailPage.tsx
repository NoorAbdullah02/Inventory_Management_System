import { useParams, Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, Download, Printer, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSale } from "@/hooks/useQueryHooks";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { money, num, formatDateTime } from "@/lib/format";

export default function SaleDetailPage() {
  const { id } = useParams();
  const { data, isLoading } = useSale(id ?? "0");
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);

  const downloadPdf = async () => {
    try {
      const res = await api.blob(`/sales/${id}/invoice.pdf`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${data?.invoiceNumber ?? "invoice"}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Failed to generate PDF");
    }
  };

  const printPdf = () => {
    // open PDF in a new tab via authenticated fetch → blob URL
    api
      .blob(`/sales/${id}/invoice.pdf`)
      .then((res) => res.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
      })
      .catch(() => toast.error("Failed to open PDF"));
  };

  if (isLoading) {
    return (
      <>
        <PageHeader title="Sale" />
        <div className="space-y-4">
          <Skeleton className="h-48 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </>
    );
  }

  if (!data) {
    return (
      <>
        <PageHeader title="Sale not found" />
        <Button asChild variant="outline"><Link to="/sales"><ArrowLeft className="h-4 w-4" /> Back to sales</Link></Button>
      </>
    );
  }

  const refundedTotal = data.refundedTotal ?? 0;

  return (
    <>
      <PageHeader
        title={data.invoiceNumber}
        description={formatDateTime(data.createdAt)}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/sales"><ArrowLeft className="h-4 w-4" /> Back</Link>
            </Button>
            <Button variant="outline" onClick={printPdf}>
              <Printer className="h-4 w-4" /> Print
            </Button>
            <Button onClick={downloadPdf}>
              <Download className="h-4 w-4" /> Invoice PDF
            </Button>
            {refundedTotal < num(data.totalAmount) && (
              <Button variant="destructive" onClick={() => navigate(`/refunds/new?sale=${data.id}`)}>
                <Undo2 className="h-4 w-4" /> Refund
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Items */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Items</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Price</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items?.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell className="font-medium">{it.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(it.unitPrice)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{money(it.subtotal)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Summary + customer */}
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Row label="Subtotal" value={money(data.subtotal)} />
              {num(data.discount) > 0 && <Row label="Discount" value={`- ${money(data.discount)}`} />}
              {num(data.tax) > 0 && <Row label="Tax" value={money(data.tax)} />}
              <Separator />
              <Row label="Total" value={money(data.totalAmount)} bold />
              <Row label="Paid" value={money(data.paidAmount)} />
              {num(data.changeAmount) > 0 && <Row label="Change" value={money(data.changeAmount)} />}
              <div className="flex items-center justify-between pt-2">
                <span className="text-muted-foreground">Payment</span>
                <Badge variant="secondary">{data.paymentMethod}</Badge>
              </div>
              {refundedTotal > 0 && (
                <div className="flex items-center justify-between rounded-md bg-destructive/10 px-2 py-1.5">
                  <span className="text-destructive">Refunded</span>
                  <span className="font-medium text-destructive">{money(refundedTotal)}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{data.customerName || "Walk-in customer"}</p>
              {data.customerPhone && <p className="text-muted-foreground">{data.customerPhone}</p>}
            </CardContent>
          </Card>

          {data.refunds && data.refunds.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Refunds on this sale</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {data.refunds.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-md border border-border p-2">
                    <div>
                      <p className="text-sm font-medium">{r.refundNumber}</p>
                      <p className="text-xs text-muted-foreground">{r.reason}</p>
                    </div>
                    <Badge variant="destructive">{money(r.refundAmount)}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={bold ? "font-semibold" : "text-muted-foreground"}>{label}</span>
      <span className={`tabular-nums ${bold ? "text-lg font-bold text-primary" : ""}`}>{value}</span>
    </div>
  );
}
