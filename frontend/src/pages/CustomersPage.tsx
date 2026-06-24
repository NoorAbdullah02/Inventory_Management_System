import { useState } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronLeft, ChevronRight, Eye, Pencil, Plus, Phone, Trash2, Users } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { TableSkeleton } from "@/components/TableSkeleton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { StatCard } from "@/components/StatCard";
import { useCustomers, useCustomer, useCustomerMutations } from "@/hooks/useQueryHooks";
import { useDebounce } from "@/hooks/useDebounce";
import { money, num, formatDate, formatDateTime } from "@/lib/format";
import type { Customer } from "@/types";
import { Receipt, Undo2, Wallet } from "lucide-react";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  phone: z.string().min(1, "Phone is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  address: z.string().optional(),
  notes: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;
const PAGE_SIZE = 10;

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounce(search, 300);

  const { data, isLoading } = useCustomers({ page, limit: PAGE_SIZE, search: debounced || undefined });
  const mutations = useCustomerMutations();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const totalPages = data?.meta ? Math.max(1, Math.ceil(data.meta.total / data.meta.limit)) : 1;

  const openCreate = () => {
    setEditing(null);
    reset({ name: "", phone: "", email: "", address: "", notes: "" });
    setOpen(true);
  };
  const openEdit = (c: Customer) => {
    setEditing(c);
    reset({
      name: c.name,
      phone: c.phone,
      email: c.email ?? "",
      address: c.address ?? "",
      notes: c.notes ?? "",
    });
    setOpen(true);
  };

  const onSubmit = async (v: FormValues) => {
    const body = {
      name: v.name,
      phone: v.phone,
      email: v.email || null,
      address: v.address || null,
      notes: v.notes || null,
    };
    try {
      if (editing) {
        await mutations.update.mutateAsync({ id: editing.id, body });
        toast.success("Customer updated");
      } else {
        await mutations.create.mutateAsync(body);
        toast.success("Customer added");
      }
      setOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    }
  };

  const confirmDelete = async () => {
    if (deleteId == null) return;
    try {
      await mutations.remove.mutateAsync(deleteId);
      toast.success("Customer deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeleteId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Customers"
        description="Track customer info and purchase history"
        actions={
          <Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Customer</Button>
        }
      />

      <Input
        placeholder="Search by name or phone…"
        value={search}
        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        className="sm:max-w-xs"
      />

      {isLoading ? (
        <TableSkeleton columns={5} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers yet"
          description="Add a customer to start tracking their purchases."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Customer</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Spent</TableHead>
                <TableHead className="w-[110px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <div className="font-medium">{c.name}</div>
                    {c.email && <div className="text-xs text-muted-foreground">{c.email}</div>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{c.phone}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.orders ?? 0}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{money(c.spend)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => setDetailId(c.id)} title="View details">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(c.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>{data.meta.total} customers</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <span className="tabular-nums">Page {page} / {totalPages}</span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Create / edit */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit customer" : "New customer"}</DialogTitle>
            <DialogDescription>Customers don't need accounts — you manage their info.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input id="name" {...register("name")} />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone *</Label>
                <Input id="phone" {...register("phone")} />
                {errors.phone && <p className="text-xs text-destructive">{errors.phone.message}</p>}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email (optional)</Label>
              <Input id="email" type="email" {...register("email")} />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Address (optional)</Label>
              <Textarea id="address" rows={2} {...register("address")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes">Notes (optional)</Label>
              <Textarea id="notes" rows={2} {...register("notes")} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={mutations.create.isPending || mutations.update.isPending}>
                {editing ? "Save changes" : "Add customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CustomerDetail id={detailId} onClose={() => setDetailId(null)} />

      <ConfirmDialog
        title="Delete customer?"
        description="Their sale history will remain, but the customer record is removed."
        confirmText="Delete"
        destructive
        open={deleteId !== null}
        onOpenChange={(o) => !o && setDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}

function CustomerDetail({ id, onClose }: { id: number | null; onClose: () => void }) {
  const { data, isLoading } = useCustomer(id ?? 0);

  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="w-full sm:max-w-md">
        {!data ? (
          <div className="space-y-3 p-6">
            {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-16 w-full rounded-lg" />)}
          </div>
        ) : (
          <div className="space-y-5 p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-lg font-bold text-primary">
                {data.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-lg font-semibold">{data.name}</h2>
                <p className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Phone className="h-3.5 w-3.5" /> {data.phone}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <StatCard label="Orders" value={data.analytics?.orders ?? 0} icon={Receipt} tone="primary" />
              <StatCard label="Spent" value={money(data.analytics?.spend ?? 0)} icon={Wallet} tone="success" />
              <StatCard label="Refunded" value={money(data.analytics?.refunded ?? 0)} icon={Undo2} tone="destructive" />
            </div>

            {data.address && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Address</p>
                <p className="text-sm">{data.address}</p>
              </div>
            )}
            {data.notes && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Notes</p>
                <p className="text-sm">{data.notes}</p>
              </div>
            )}

            <div>
              <p className="mb-2 text-sm font-semibold">Purchase history</p>
              {!data.history || data.history.length === 0 ? (
                <p className="text-sm text-muted-foreground">No purchases yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.history.map((h: any) => (
                    <div key={h.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                      <div>
                        <p className="text-sm font-medium">{h.invoiceNumber}</p>
                        <p className="text-xs text-muted-foreground">{formatDateTime(h.createdAt)} · {h.items} items</p>
                      </div>
                      <p className="text-sm font-semibold">{money(h.totalAmount)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
