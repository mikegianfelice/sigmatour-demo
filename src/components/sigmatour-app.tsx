"use client";

import { PrototypeBanner } from "@/components/prototype-banner";
import { AppHeader } from "@/components/app-header";
import { WatchedProperties } from "@/components/watched-properties";
import { TourPreferences } from "@/components/tour-preferences";
import { FeasibilityReview } from "@/components/feasibility-review";
import { SubmitReview } from "@/components/submit-review";
import { RequestStatus } from "@/components/request-status";
import { AgentWorkspace } from "@/components/agent-workspace";
import { TourStoreProvider, useTourStore } from "@/hooks/use-tour-store";

function BuyerFlow() {
  const { state } = useTourStore();

  switch (state.buyerStep) {
    case "preferences":
      return <TourPreferences />;
    case "feasibility":
      return <FeasibilityReview />;
    case "review":
      return <SubmitReview />;
    case "status":
      return <RequestStatus />;
    case "watchlist":
    default:
      return <WatchedProperties />;
  }
}

function AppShell() {
  const { state } = useTourStore();

  return (
    <div className="min-h-screen bg-[#f7f9fa]">
      <PrototypeBanner />
      <AppHeader />
      <main>
        {state.view === "buyer" ? <BuyerFlow /> : <AgentWorkspace />}
      </main>
      <footer className="border-t border-border px-4 py-6 text-center text-xs text-muted-foreground">
        SigmaTour interview prototype · Fictional property data · Photos via
        Unsplash (locally stored) · No MLS / auth / live booking
      </footer>
    </div>
  );
}

export function SigmaTourApp() {
  return (
    <TourStoreProvider>
      <AppShell />
    </TourStoreProvider>
  );
}
