import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ImageUp, KeyRound, Loader2, Save, Store, Upload } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSettings, useUpdateSettings, useUploadLogo } from "@/hooks/useQueryHooks";
import { useAuthStore } from "@/store/authStore";
import { api } from "@/lib/api";
import { assetUrl } from "@/lib/api";

const schema = z.object({
  shopName: z.string().min(1, "Shop name is required"),
  shopAddress: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  footerText: z.string().optional(),
  currency: z.string().max(8),
  currencyCode: z.string().max(8).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
});
type FormValues = z.infer<typeof schema>;

const CURRENCIES = [
  { code: "৳", label: "৳ Bangladeshi Taka (BDT)" },
  { code: "₹", label: "₹ Indian Rupee (INR)" },
  { code: "$", label: "$ US Dollar (USD)" },
  { code: "€", label: "€ Euro (EUR)" },
  { code: "£", label: "£ British Pound (GBP)" },
  { code: "₦", label: "₦ Nigerian Naira (NGN)" },
];

export default function SettingsPage() {
  const { data, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const uploadLogo = useUploadLogo();

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  useEffect(() => {
    if (data) {
      reset({
        shopName: data.shopName,
        shopAddress: data.shopAddress ?? "",
        phone: data.phone ?? "",
        email: data.email ?? "",
        footerText: data.footerText ?? "",
        currency: data.currency,
        currencyCode: data.currencyCode ?? "",
        taxRate: data.taxRate ? Number(data.taxRate) : 0,
      });
    }
  }, [data, reset]);

  const onSubmit = async (v: FormValues) => {
    try {
      await updateSettings.mutateAsync({
        shopName: v.shopName,
        shopAddress: v.shopAddress || null,
        phone: v.phone || null,
        email: v.email || null,
        footerText: v.footerText || null,
        currency: v.currency,
        currencyCode: v.currencyCode || null,
        taxRate: v.taxRate ?? 0,
      });
      toast.success("Settings saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    }
  };

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await uploadLogo.mutateAsync(file);
      toast.success("Logo uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const currencyValue = watch("currency");

  return (
    <>
      <PageHeader title="Settings" description="Configure your shop profile and preferences" />

      <Tabs defaultValue="shop">
        <TabsList>
          <TabsTrigger value="shop">Shop Profile</TabsTrigger>
          <TabsTrigger value="password">Security</TabsTrigger>
        </TabsList>

        <TabsContent value="shop">
          {isLoading ? (
            <Card>
              <CardContent className="space-y-4 p-6">
                {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-10 w-full rounded-md" />)}
              </CardContent>
            </Card>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Store className="h-4 w-4" /> Shop information</CardTitle>
                  <CardDescription>This appears on invoices and receipts.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Logo */}
                  <div className="flex items-center gap-4">
                    <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-primary/10 text-primary">
                      {data?.shopLogo ? (
                        <img src={assetUrl(data.shopLogo)} alt="logo" className="h-full w-full object-cover" />
                      ) : (
                        <span className="text-xl font-bold">{(data?.shopName || "S").charAt(0)}</span>
                      )}
                    </div>
                    <div>
                      <Label className="mb-1 block text-xs">Shop logo</Label>
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-sm hover:bg-accent/10">
                        <ImageUp className="h-4 w-4" />
                        {uploadLogo.isPending ? "Uploading…" : "Upload"}
                        <input type="file" accept="image/*" className="hidden" onChange={handleLogo} />
                      </label>
                      <p className="mt-1 text-xs text-muted-foreground">PNG, JPG up to 2MB</p>
                    </div>
                  </div>

                  <Separator />

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="shopName">Shop name *</Label>
                      <Input id="shopName" {...register("shopName")} />
                      {errors.shopName && <p className="text-xs text-destructive">{errors.shopName.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Phone</Label>
                      <Input id="phone" {...register("phone")} />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input id="email" type="email" {...register("email")} />
                      {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>Currency</Label>
                      <Select value={currencyValue} onValueChange={(v) => setValue("currency", v)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {CURRENCIES.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="shopAddress">Address</Label>
                    <Textarea id="shopAddress" rows={2} {...register("shopAddress")} />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="footerText">Invoice footer text</Label>
                      <Input id="footerText" {...register("footerText")} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="taxRate">Default tax rate (%)</Label>
                      <Input id="taxRate" type="number" step="0.01" min={0} max={100} {...register("taxRate")} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="flex justify-end">
                <Button type="submit" disabled={updateSettings.isPending}>
                  {updateSettings.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save changes
                </Button>
              </div>
            </form>
          )}
        </TabsContent>

        <TabsContent value="password">
          <ChangePasswordCard />
        </TabsContent>
      </Tabs>
    </>
  );
}

function ChangePasswordCard() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (next.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/change-password", { currentPassword: current, newPassword: next });
      toast.success("Password changed");
      setCurrent("");
      setNext("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><KeyRound className="h-4 w-4" /> Change password</CardTitle>
        <CardDescription>Update your account password.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="max-w-sm space-y-4">
          <div className="space-y-2">
            <Label htmlFor="current">Current password</Label>
            <Input id="current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="next">New password</Label>
            <Input id="next" type="password" value={next} onChange={(e) => setNext(e.target.value)} required />
          </div>
          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
