import { useNavigate } from "react-router-dom";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { useUIStore } from "@/store/uiStore";
import { navItems } from "./navigation";
import { api } from "@/lib/api";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { PlusCircle, Search as SearchIcon, ShoppingCart, Undo2 } from "lucide-react";
import { useEffect } from "react";

export function CommandPalette() {
  const { commandOpen, setCommandOpen } = useUIStore();
  const navigate = useNavigate();

  const go = (to: string) => {
    navigate(to);
    setCommandOpen(false);
  };

  return (
    <Dialog open={commandOpen} onOpenChange={setCommandOpen}>
      <DialogContent className="max-w-xl overflow-hidden p-0">
        <Command
          className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12"
          filter={(value, search) =>
            value.toLowerCase().includes(search.toLowerCase()) ? 1 : 0
          }
        >
          <CommandInput placeholder="Type a command or search…" />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>

            <CommandGroup heading="Quick Actions">
              <CommandItem
                value="new sale pos checkout"
                onSelect={() => go("/pos")}
              >
                <ShoppingCart className="h-4 w-4" />
                New sale (POS)
              </CommandItem>
              <CommandItem value="new refund return" onSelect={() => go("/refunds/new")}>
                <Undo2 className="h-4 w-4" />
                New refund
              </CommandItem>
              <CommandItem value="add product new" onSelect={() => go("/products")}>
                <PlusCircle className="h-4 w-4" />
                Add product
              </CommandItem>
            </CommandGroup>

            <CommandSeparator />

            <CommandGroup heading="Navigate">
              {navItems.map((item) => (
                <CommandItem
                  key={item.to}
                  value={`${item.label} ${item.description}`}
                  onSelect={() => go(item.to)}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                  <span className="ml-auto text-xs text-muted-foreground">{item.description}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}

/** Close the palette on Escape is handled by Dialog; hook kept for future global triggers. */
export function useCommandShortcut() {
  const setCommandOpen = useUIStore((s) => s.setCommandOpen);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "/" && !(e.target as HTMLElement)?.closest("input,textarea")) {
        e.preventDefault();
        setCommandOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [setCommandOpen]);
}
