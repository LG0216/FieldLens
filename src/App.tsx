import React, { useEffect, useState } from "react";
import { TopBar } from "./components/TopBar";
import { AddressSpaceTree } from "./components/AddressSpaceTree";
import { TrendChartPanel } from "./components/TrendChartPanel";
import { DataAccessTable } from "./components/DataAccessTable";
import { AttributesPanel } from "./components/AttributesPanel";
import { CommandPalette } from "./components/CommandPalette";
import { loadAddressSpace, subscribeTicks } from "./lib/fieldBridge";
import { useFieldStore } from "./store/useFieldStore";

export const App: React.FC = () => {
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    loadAddressSpace(useFieldStore.getState().protocol);
    let unlisten: (() => void) | null = null;
    subscribeTicks().then((fn) => {
      unlisten = fn;
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (unlisten) unlisten();
    };
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar onOpenPalette={() => setPaletteOpen(true)} />
      <main className="flex-1 flex min-h-0 overflow-hidden">
        <AddressSpaceTree />
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <TrendChartPanel />
          <DataAccessTable />
        </div>
        <AttributesPanel />
      </main>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
    </div>
  );
};

export default App;
