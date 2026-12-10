"use client";

import { ChevronDown, Home, Map, RotateCcw, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTourStore } from "@/hooks/use-tour-store";
import { DEMO_SCENARIOS } from "@/lib/scenarios";
import { STATUS_LABELS } from "@/lib/fixtures";
import { confirmationStatusLabel } from "@/lib/confirmation";

const SCENARIO_MENU_IDS = [
  "default_all_fit",
  "conflict_default",
  "early_morning",
  "requested",
];

export function AppHeader() {
  const { state, setView, resetDemo, applyScenario } = useTourStore();
  const headerStatusKey = state.tourRequest
    ? confirmationStatusLabel(state.tourRequest)
    : null;

  return (
    <header className="hs-header text-white shadow-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex items-center gap-2">
            <Home className="size-5 shrink-0" aria-hidden />
            <div className="leading-tight">
              <div className="text-lg font-bold tracking-tight">
                HouseSigma
                <span className="ml-1 text-sm font-semibold text-white/80">
                  + SigmaTour
                </span>
              </div>
              <div className="text-[10px] uppercase tracking-wide text-white/70">
                Prototype demo
              </div>
            </div>
          </div>
          <button
            type="button"
            className="hidden items-center gap-1 rounded-full border border-white/40 bg-white/10 px-2.5 py-0.5 text-xs font-medium sm:inline-flex"
            aria-label="Location Ontario"
          >
            ON <ChevronDown className="size-3" />
          </button>
        </div>

        <nav className="hidden items-center gap-4 text-sm font-medium lg:flex">
          <span
            className="inline-flex cursor-default items-center gap-1 opacity-60"
            title="Not available in this prototype"
          >
            <Map className="size-3.5" /> Map Search
          </span>
          <span
            className="cursor-default opacity-60"
            title="Not available in this prototype"
          >
            Market Trends
          </span>
          <span
            className="cursor-default opacity-60"
            title="Not available in this prototype"
          >
            Agents
          </span>
          <span className="font-semibold underline underline-offset-4">
            Watched
          </span>
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden items-center gap-1.5 sm:flex">
            <span className="text-[10px] uppercase tracking-wide text-white/70">
              View
            </span>
            <div className="flex items-center rounded-full bg-white/15 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setView("buyer")}
                className={`rounded-full px-3 py-1 font-medium transition ${
                  state.view === "buyer"
                    ? "bg-white text-hs-teal-dark"
                    : "text-white/90 hover:bg-white/10"
                }`}
              >
                Buyer
              </button>
              <button
                type="button"
                onClick={() => setView("agent")}
                data-testid="view-agent"
                className={`rounded-full px-3 py-1 font-medium transition ${
                  state.view === "agent"
                    ? "bg-white text-hs-teal-dark"
                    : "text-white/90 hover:bg-white/10"
                }`}
              >
                Agent
              </button>
            </div>
          </div>

          <div className="hidden items-center gap-1.5 text-xs md:flex">
            <User className="size-3.5" />
            <span className="max-w-[110px] truncate">Alex Rivera</span>
            {headerStatusKey ? (
              <span
                className="rounded bg-white/20 px-1.5 py-0.5 text-[10px]"
                data-testid="header-status-chip"
              >
                {STATUS_LABELS[headerStatusKey] ?? headerStatusKey}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Demo-only controls — visually secondary */}
      <div
        className="border-t border-white/15 bg-black/10"
        data-testid="demo-controls"
      >
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[11px] leading-snug text-white/80 sm:text-xs">
            <span className="font-semibold text-white/95">Try first:</span>{" "}
            Request a Tour → continue → open Agent → send itinerary → return to
            Buyer to accept.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              onValueChange={(v) => {
                if (v) applyScenario(v);
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-7 w-[170px] border-white/50 bg-white text-[11px] font-medium text-hs-teal-dark shadow-sm hover:bg-white/95 [&_[data-slot=select-value]]:text-hs-teal-dark [&_[data-placeholder]]:text-hs-teal-dark/80"
                aria-label="Load sample scenario"
                data-testid="sample-scenario"
              >
                <SelectValue placeholder="More sample paths" />
              </SelectTrigger>
              <SelectContent>
                {DEMO_SCENARIOS.filter((s) =>
                  SCENARIO_MENU_IDS.includes(s.id)
                ).map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={resetDemo}
              aria-label="Reset Demo"
              data-testid="reset-demo"
              className="h-7 border-white/50 bg-white/15 px-2 text-[11px] font-medium text-white hover:bg-white hover:text-hs-teal-dark"
            >
              <RotateCcw className="size-3" />
              Reset
            </Button>
          </div>
        </div>
      </div>

      {/* Mobile view switcher */}
      <div className="flex gap-2 border-t border-white/20 px-4 py-2 sm:hidden">
        <button
          type="button"
          onClick={() => setView("buyer")}
          className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
            state.view === "buyer" ? "bg-white text-hs-teal-dark" : "bg-white/15"
          }`}
        >
          Buyer
        </button>
        <button
          type="button"
          onClick={() => setView("agent")}
          data-testid="view-agent-mobile"
          className={`flex-1 rounded-md py-1.5 text-sm font-medium ${
            state.view === "agent" ? "bg-white text-hs-teal-dark" : "bg-white/15"
          }`}
        >
          Agent
        </button>
      </div>
    </header>
  );
}
