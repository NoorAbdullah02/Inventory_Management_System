import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ChevronLeft, ChevronRight, Pencil, Plus, Package, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { TableSkeleton } from "@/components/TableSkeleton";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useProducts, useProductMutations, useCategories } from "@/hooks/useQueryHooks";
import { useDebounce } from "@/hooks/useDebounce";
import { money, num } from "@/lib/format";
import { UNITS, type Product, type Unit } from "@/types";

const schema = z.object({
  name: z.string().min(1, "Name is required"),
  categoryId: z.string().optional(),
  purchasePrice: z.coerce.number().min(0, "Must be 0 or more"),
  sellingPrice: z.coerce.number().min(0, "Must be 0 or more"),
  quantity: z.coerce.number().int().min(0, "Must be 0 or more"),
  unit: z.enum(UNITS as [Unit, ...Unit[]]),
  reorderLevel: z.coerce.number().int().min(0),
  description: z.string().optional(),
});
type FormValues = z.infer<typeof schema>;

const PAGE_SIZE = 10;

export default function ProductsPage() {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, isFetching } = useProducts({
    page,
    limit: PAGE_SIZE,
    search: debouncedSearch || undefined,
    categoryId: categoryFilter !== "all" ? Number(categoryFilter) : undefined,
    status: statusFilter !== "all" ? (statusFilter as "low" | "out") : undefined,
  });
  const { data: categories } = useCategories();
  const mutations = useProductMutations();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { unit: "Piece", quantity: 0, reorderLevel: 5, purchasePrice: 0, sellingPrice: 0 },
  });
  const unitValue = watch("unit");

  const totalPages = data?.meta ? Math.max(1, Math.ceil(data.meta.total / data.meta.limit)) : 1;

  const openCreate = () => {
    setEditing(null);
    reset({
      name: "",
      categoryId: undefined,
      purchasePrice: 0,
      sellingPrice: 0,
      quantity: 0,
      unit: "Piece",
      reorderLevel: 5,
      description: "",
    });
    setOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    reset({
      name: p.name,
      categoryId: p.categoryId ? String(p.categoryId) : undefined,
      purchasePrice: num(p.purchasePrice),
      sellingPrice: num(p.sellingPrice),
      quantity: p.quantity,
      unit: p.unit,
      reorderLevel: p.reorderLevel,
      description: p.description ?? "",
    });
    setOpen(true);
  };

  const onSubmit = async (values: FormValues) => {
    const body = {
      name: values.name,
      categoryId: values.categoryId ? Number(values.categoryId) : null,
      purchasePrice: values.purchasePrice,
      sellingPrice: values.sellingPrice,
      quantity: values.quantity,
      unit: values.unit,
      reorderLevel: values.reorderLevel,
      description: values.description ?? null,
    };
    try {
      if (editing) {
        await mutations.update.mutateAsync({ id: editing.id, body });
        toast.success("Product updated");
      } else {
        await mutations.create.mutateAsync(body);
        toast.success("Product created");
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
      toast.success("Product deleted");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeleteId(null);
    }
  };

  const stockBadge = (p: Product) => {
    const qty = num(p.quantity);
    if (qty <= 0) return <Badge variant="destructive">Out of stock</Badge>;
    if (qty <= num(p.reorderLevel)) return <Badge variant="warning">Low · {qty} {p.unit}</Badge>;
    return <Badge variant="success">{qty} {p.unit}</Badge>;
  };

  return (
    <>
      <PageHeader
        title="Products"
        description="Manage your product catalog and stock"
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" /> Add Product
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          placeholder="Search by name or code…"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="sm:max-w-xs"
        />
        <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setPage(1); }}>
          <SelectTrigger className="sm:w-[180px]">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories?.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="sm:w-[160px]">
            <SelectValue placeholder="All stock" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All stock</SelectItem>
            <SelectItem value="low">Low stock</SelectItem>
            <SelectItem value="out">Out of stock</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <TableSkeleton columns={6} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products found"
          description="Add your first product or adjust your filters."
          action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add Product</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Category</TableHead>
                <TableHead className="text-right">Buy</TableHead>
                <TableHead className="text-right">Sell</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.data.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-muted-foreground">{p.code}</div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{p.categoryName || "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(p.purchasePrice)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{money(p.sellingPrice)}</TableCell>
                  <TableCell>{stockBadge(p)}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => setDeleteId(p.id)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm text-muted-foreground">
            <span>
              {isFetching ? "Loading…" : `${data.meta.total} product${data.meta.total === 1 ? "" : "s"}`}
            </span>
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
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${editing.name}` : "New product"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 gap-4">
            <div className="col-span-2 space-y-2">
              <Label htmlFor="name">Product name</Label>
              <Input id="name" placeholder="e.g. Coca Cola 1.5L" {...register("name")} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={watch("categoryId")}
                onValueChange={(v) => setValue("categoryId", v)}
              >
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Unit</Label>
              <Select value={unitValue} onValueChange={(v) => setValue("unit", v as Unit)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNITS.map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="purchasePrice">Purchase price</Label>
              <Input id="purchasePrice" type="number" step="0.01" {...register("purchasePrice")} />
              {errors.purchasePrice && <p className="text-xs text-destructive">{errors.purchasePrice.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sellingPrice">Selling price</Label>
              <Input id="sellingPrice" type="number" step="0.01" {...register("sellingPrice")} />
              {errors.sellingPrice && <p className="text-xs text-destructive">{errors.sellingPrice.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="quantity">Quantity</Label>
              <Input id="quantity" type="number" {...register("quantity")} />
              {errors.quantity && <p className="text-xs text-destructive">{errors.quantity.message}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="reorderLevel">Reorder level</Label>
              <Input id="reorderLevel" type="number" {...register("reorderLevel")} />
            </div>

            <div className="col-span-2 space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea id="description" rows={2} {...register("description")} />
            </div>

            <DialogFooter className="col-span-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={mutations.create.isPending || mutations.update.isPending}>
                {editing ? "Save changes" : "Create product"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        title="Delete product?"
        description="This will permanently remove the product. Existing sales keep their records."
        confirmText="Delete"
        destructive
        open={deleteId !== null}
        onOpenChange={(o) => !o && setDeleteId(null)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
