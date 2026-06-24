import {
  LayoutDashboard,
  Package,
  Tags,
  Users,
  Boxes,
  ShoppingCart,
  ReceiptText,
  Undo2,
  BarChart3,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  description: string;
}

export const navItems: NavItem[] = [
  { label: "Dashboard", to: "/", icon: LayoutDashboard, description: "Overview & analytics" },
  { label: "POS", to: "/pos", icon: ShoppingCart, description: "New sale / checkout" },
  { label: "Products", to: "/products", icon: Package, description: "Catalog & pricing" },
  { label: "Categories", to: "/categories", icon: Tags, description: "Group your products" },
  { label: "Customers", to: "/customers", icon: Users, description: "Customer ledger & history" },
  { label: "Inventory", to: "/inventory", icon: Boxes, description: "Stock & movements" },
  { label: "Sales", to: "/sales", icon: ReceiptText, description: "Invoices & receipts" },
  { label: "Refunds", to: "/refunds", icon: Undo2, description: "Returns & partial refunds" },
  { label: "Reports", to: "/reports", icon: BarChart3, description: "Sales, products, finance" },
  { label: "Settings", to: "/settings", icon: Settings, description: "Shop profile & currency" },
];
