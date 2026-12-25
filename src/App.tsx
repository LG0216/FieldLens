import React, { useEffect } from "react";
import { TopBar } from "./components/TopBar";
import { AddressSpaceTree } from "./components/AddressSpaceTree";
import { TrendChartPanel } from "./components/TrendChartPanel";
import { DataAccessTable } from "./components/DataAccessTable";
import { AttributesPanel } from "./components/AttributesPanel";
import { loadAddressSpace, subscribeTicks } from "./lib/fieldBridge";
import { useFieldStore } from "./store/useFieldStore";

export const App: React.FC = () => {
  useEffect(() => {
    loadAddressSpace(useFieldStore.getState().protocol);
    let unlisten: (() => void) | null = null;
    subscribeTicks().then((fn) => {
      unlisten = fn;
    });
    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <TopBar />
      <main className="flex-1 flex min-h-0 overflow-hidden">
        <AddressSpaceTree />
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <TrendChartPanel />
          <DataAccessTable />
        </div>
        <AttributesPanel />
      </main>
    </div>
  );
};

export default App;
