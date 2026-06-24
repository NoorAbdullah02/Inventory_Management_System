import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useUIStore } from "@/store/uiStore";

/** Global keyboard shortcuts + Cmd/Ctrl+K command palette. */
export function useKeyboardShortcuts() {
  const toggleCommand = useUIStore((s) => s.toggleCommand);
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);
  const navigate = useNavigate();

  useEffect(() => {
    let sequence: string[] = [];
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable ||
        target.tagName === "SELECT";

      // Cmd/Ctrl+K → command palette (always)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleCommand();
        return;
      }
      // Esc → close command palette
      if (e.key === "Escape") {
        setCommandOpen(false);
        return;
      }

      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;

      // Sequence shortcuts (g then letter)
      sequence.push(e.key.toLowerCase());
      if (timeout) clearTimeout(timeout);
      timeout = setTimeout(() => (sequence = []), 700);

      const seq = sequence.join(" ");
      const go = (path: string) => navigate(path);

      const map: Record<string, () => void> = {
        "g d": () => go("/"),
        "g p": () => go("/products"),
        "g c": () => go("/customers"),
        "g i": () => go("/inventory"),
        "g o": () => go("/pos"),
        "g s": () => go("/sales"),
        "g r": () => go("/refunds"),
        "g t": () => go("/settings"),
      };
      if (map[seq]) {
        map[seq]();
        sequence = [];
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate, toggleCommand, setCommandOpen]);
}

export const SHORTCUTS: { keys: string; label: string; path?: string }[] = [
  { keys: "⌘K", label: "Open command palette" },
  { keys: "G D", label: "Dashboard", path: "/" },
  { keys: "G P", label: "Products", path: "/products" },
  { keys: "G C", label: "Customers", path: "/customers" },
  { keys: "G I", label: "Inventory", path: "/inventory" },
  { keys: "G O", label: "POS (checkout)", path: "/pos" },
  { keys: "G S", label: "Sales", path: "/sales" },
  { keys: "G R", label: "Refunds", path: "/refunds" },
  { keys: "G T", label: "Settings", path: "/settings" },
];
