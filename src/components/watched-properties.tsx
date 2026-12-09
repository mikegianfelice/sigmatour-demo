"use client";

import { CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PropertyCard } from "@/components/property-card";
import { useTourStore } from "@/hooks/use-tour-store";
import { PROPERTIES } from "@/lib/fixtures";

export function WatchedProperties() {
  const {
    state,
    toggleProperty,
    selectAll,
    clearSelection,
    setBuyerStep,
  } = useTourStore();
  const count = state.selectedPropertyIds.length;

  return (
    <section
      className="relative mx-auto max-w-6xl px-4 pb-28 pt-6"
      data-testid="watched-properties"
    >
      <div className="hs-hero-strip mb-6 rounded-xl px-5 py-6 text-white sm:px-8">
        <h1 className="text-xl font-bold sm:text-2xl">Watched Properties</h1>
        <p className="mt-1 max-w-2xl text-sm text-white/90">
          Select one or more watched homes, then request a single structured
          viewing tour. This improves the consumer-to-brokerage handoff — it
          does not replace Follow Up Boss, BrokerBay, or ShowingTime.
        </p>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            Watched Area &amp; Community
          </h2>
          <p className="text-sm text-muted-foreground">
            London – East G · {PROPERTIES.length} fictional listings
            {state.demoScenario === "all_compatible"
              ? " · Sample: all four fit Saturday 10–4"
              : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={selectAll}
            data-testid="select-all"
          >
            Select all
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearSelection}
            data-testid="clear-selection"
          >
            Clear
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {PROPERTIES.map((property) => (
          <PropertyCard
            key={property.id}
            property={property}
            selected={state.selectedPropertyIds.includes(property.id)}
            onToggle={toggleProperty}
          />
        ))}
      </div>

      {count === 0 ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Select at least one property to continue.
        </p>
      ) : null}

      {/* Fixed CTA with reserved section padding so it does not cover listing cards */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 border-t border-border/60 bg-[#f7f9fa]/95 backdrop-blur-sm">
        <div className="pointer-events-auto mx-auto flex max-w-6xl justify-center px-4 py-3">
          <Button
            type="button"
            size="lg"
            disabled={count === 0}
            onClick={() => setBuyerStep("preferences")}
            data-testid="request-tour-button"
            className="min-w-[240px] bg-hs-teal text-base shadow-lg hover:bg-hs-teal-dark disabled:opacity-50"
          >
            <CalendarRange className="size-5" />
            Request a Tour{count > 0 ? ` (${count})` : ""}
          </Button>
        </div>
      </div>
    </section>
  );
}
