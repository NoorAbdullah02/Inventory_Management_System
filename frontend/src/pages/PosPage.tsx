import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import {
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  UserPlus,
  X,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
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
import { useActiveProducts, useCustomers, useCustomerMutations, useCheckout } from "@/hooks/useQueryHooks";
import { useDebounce } from "@/hooks/useDebounce";
import { money, num } from "@/lib/format";
import { PAYMENT_METHODS, type PaymentMethod, type Product } from "@/types";

interface CartLine {
  product: Product;
  qty: number;
}

export default function PosPage() {
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search, 200);
  const { data: products } = useActiveProducts();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerId, setCustomerId] = useState<string>("walkin");
  const [payment, setPayment] = useState<PaymentMethod>("Cash");
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [paid, setPaid] = useState<string>("");
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const checkout = useCheckout();
  const navigate = useNavigate();

  // Quick-add customer
  const [qName, setQName] = useState("");
  const [qPhone, setQPhone] = useState("");
  const customerMutations = useCustomerMutations();

  const filtered = useMemo(() => {
    if (!products) return [];
    const q = debounced.toLowerCase();
    return q ? products.filter((p) => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)) : products;
  }, [products, debounced]);

  const addToCart = (p: Product) => {
    setCart((prev) => {
      const ex = prev.find((l) => l.product.id === p.id);
      if (ex) {
        if (ex.qty >= num(p.quantity)) {
          toast.error(`Only ${p.quantity} ${p.unit} in stock`);
          return prev;
        }
        return prev.map((l) => (l.product.id === p.id ? { ...l, qty: l.qty + 1 } : l));
      }
      return [...prev, { product: p, qty: 1 }];
    });
  };

  const changeQty = (id: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== id) return l;
          const next = l.qty + delta;
          if (next > num(l.product.quantity)) {
            toast.error(`Only ${l.product.quantity} in stock`);
            return l;
          }
          return { ...l, qty: next };
        })
        .filter((l) => l.qty > 0)
    );
  };

  const removeLine = (id: number) => setCart((prev) => prev.filter((l) => l.product.id !== id));
  const clearCart = () => {
    setCart([]);
    setDiscount(0);
    setTax(0);
    setPaid("");
  };

  const subtotal = useMemo(
    () => cart.reduce((s, l) => s + num(l.product.sellingPrice) * l.qty, 0),
    [cart]
  );
  const total = Math.max(0, subtotal - discount + tax);
  const change = Math.max(0, num(paid) - total);

  const submitQuickAdd = async () => {
    if (!qName.trim() || !qPhone.trim()) {
      toast.error("Name and phone are required");
      return;
    }
    try {
      const res = await customerMutations.create.mutateAsync({ name: qName, phone: qPhone });
      setCustomerId(String(res.id));
      setQuickAddOpen(false);
      setQName("");
      setQPhone("");
      toast.success("Customer added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }
    try {
      const res = await checkout.mutateAsync({
        customerId: customerId !== "walkin" ? Number(customerId) : null,
        items: cart.map((l) => ({
          productId: l.product.id,
          quantity: l.qty,
          unitPrice: num(l.product.sellingPrice),
        })),
        discount,
        tax,
        paymentMethod: payment,
        paidAmount: num(paid) || total,
      });
      toast.success(`Sale ${res.invoiceNumber} completed`);
      clearCart();
      navigate(`/sales/${res.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Checkout failed");
    }
  };

  return (
    <>
      <PageHeader
        title="Point of Sale"
        description="Build a cart and check out"
        actions={
          cart.length > 0 && (
            <Button variant="outline" onClick={clearCart}>
              <Trash2 className="h-4 w-4" /> Clear
            </Button>
          )
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_400px]">
        {/* Product grid */}
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              placeholder="Search products by name or code…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="grid max-h-[calc(100vh-260px)] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
            {!products
              ? Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} />)
              : filtered.length === 0 ? (
                <p className="col-span-full py-12 text-center text-sm text-muted-foreground">No products match.</p>
              ) : (
                filtered.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className="group flex flex-col rounded-xl border border-border bg-card p-3 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                  >
                    <div className="mb-2 flex aspect-square items-center justify-center rounded-lg bg-secondary text-2xl font-bold text-muted-foreground/50">
                      {p.name.charAt(0)}
                    </div>
                    <p className="line-clamp-2 text-sm font-medium leading-tight">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{p.code}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-sm font-bold text-primary">{money(p.sellingPrice)}</span>
                      <Badge variant="secondary" className="text-[10px]">{num(p.quantity)} {p.unit}</Badge>
                    </div>
                  </button>
                ))
              )}
          </div>
        </div>

        {/* Cart */}
        <Card className="flex h-[calc(100vh-200px)] flex-col lg:sticky lg:top-20">
          <CardContent className="flex flex-1 flex-col overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-border p-4">
              <h3 className="flex items-center gap-2 font-semibold">
                <ShoppingCart className="h-4 w-4" /> Cart
                {cart.length > 0 && <Badge variant="secondary">{cart.length}</Badge>}
              </h3>
            </div>

            {/* Cart lines */}
            <div className="flex-1 overflow-y-auto p-3">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground">
                  <ShoppingCart className="mb-2 h-8 w-8 opacity-40" />
                  Cart is empty.
                  <p className="text-xs">Tap a product to add it.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {cart.map((l) => (
                    <div key={l.product.id} className="flex items-center gap-2 rounded-lg border border-border p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{l.product.name}</p>
                        <p className="text-xs text-muted-foreground">{money(l.product.sellingPrice)} × {l.qty}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => changeQty(l.product.id, -1)}>
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-6 text-center text-sm font-medium tabular-nums">{l.qty}</span>
                        <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => changeQty(l.product.id, 1)}>
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeLine(l.product.id)}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Summary */}
            <div className="border-t border-border p-4">
              {/* Customer */}
              <div className="mb-3 space-y-1.5">
                <Label className="text-xs">Customer</Label>
                <div className="flex gap-2">
                  <Select value={customerId} onValueChange={setCustomerId}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="Walk-in customer" />
                    </SelectTrigger>
                    <CustomerOptions />
                  </Select>
                  <Button variant="outline" size="icon" onClick={() => setQuickAddOpen(true)} title="Quick add customer">
                    <UserPlus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Payment */}
              <div className="mb-3 space-y-1.5">
                <Label className="text-xs">Payment method</Label>
                <Select value={payment} onValueChange={(v) => setPayment(v as PaymentMethod)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Discount</Label>
                  <Input type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(num(e.target.value))} placeholder="0" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Tax</Label>
                  <Input type="number" min={0} value={tax || ""} onChange={(e) => setTax(num(e.target.value))} placeholder="0" />
                </div>
              </div>

              <Separator className="my-3" />

              <div className="space-y-1 text-sm">
                <Row label="Subtotal" value={money(subtotal)} />
                {discount > 0 && <Row label="Discount" value={`- ${money(discount)}`} className="text-success" />}
                {tax > 0 && <Row label="Tax" value={money(tax)} />}
                <div className="flex items-center justify-between pt-1 text-base font-bold">
                  <span>Total</span>
                  <span className="text-primary">{money(total)}</span>
                </div>
              </div>

              <div className="mt-3 space-y-1">
                <Label className="text-xs">Amount paid (optional)</Label>
                <Input type="number" min={0} value={paid} onChange={(e) => setPaid(e.target.value)} placeholder={total.toFixed(2)} />
                {num(paid) > 0 && <p className="text-xs text-muted-foreground">Change: <span className="font-medium text-foreground">{money(change)}</span></p>}
              </div>

              <Button
                className="mt-4 w-full"
                size="lg"
                disabled={cart.length === 0 || checkout.isPending}
                onClick={handleCheckout}
              >
                {checkout.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                Checkout · {money(total)}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick add customer */}
      <Dialog open={quickAddOpen} onOpenChange={setQuickAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quick add customer</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="qname">Name *</Label>
              <Input id="qname" value={qName} onChange={(e) => setQName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="qphone">Phone *</Label>
              <Input id="qphone" value={qPhone} onChange={(e) => setQPhone(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQuickAddOpen(false)}>Cancel</Button>
            <Button onClick={submitQuickAdd} disabled={customerMutations.create.isPending}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CustomerOptions() {
  const { data } = useCustomers({ limit: 100 });
  return (
    <SelectContent>
      <SelectItem value="walkin">Walk-in customer</SelectItem>
      {data?.data.map((c) => (
        <SelectItem key={c.id} value={String(c.id)}>{c.name} · {c.phone}</SelectItem>
      ))}
    </SelectContent>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={`flex items-center justify-between ${className || ""}`}>
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="rounded-xl border border-border p-3">
      <div className="skeleton mb-2 aspect-square w-full rounded-lg" />
      <div className="skeleton h-4 w-3/4 rounded" />
      <div className="skeleton mt-1 h-3 w-1/2 rounded" />
    </div>
  );
}
