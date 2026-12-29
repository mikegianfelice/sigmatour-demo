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
      className="mx-auto max-w-6xl px-4 py-6"
      data-testid="watched-properties"
    >
      <div className="hs-hero-strip mb-6 rounded-xl px-5 py-6 text-white sm:px-8">
        <h1 className="text-xl font-bold sm:text-2xl">Watched Properties</h1>
        <p className="mt-1 max-w-2xl text-sm text-white/90">
          Turn several watched homes into one tour request for your agent — not
          four separate leads.
        </p>
        <div
          className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
          data-testid="start-cta-row"
        >
          <p className="text-sm text-white/95" data-testid="start-hint">
            {count > 0
              ? `${count} home${count === 1 ? "" : "s"} selected — start with Request a Tour.`
              : "Select homes below, or use Select all, then Request a Tour."}
          </p>
          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Button
              type="button"
              size="lg"
              disabled={count === 0}
              onClick={() => setBuyerStep("preferences")}
              data-testid="request-tour-button"
              className="bg-white text-base font-semibold text-hs-teal-dark shadow-md hover:bg-white/90 disabled:opacity-50"
            >
              <CalendarRange className="size-5" />
              Request a Tour{count > 0 ? ` (${count})` : ""}
            </Button>
            {state.tourRequest ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setBuyerStep("status")}
                data-testid="view-request-status"
                className="self-start text-white/95 underline-offset-4 hover:bg-white/10 hover:text-white hover:underline sm:self-end"
              >
                View request status
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            Watched Area &amp; Community
          </h2>
          <p className="text-sm text-muted-foreground">
            London – East G · {PROPERTIES.length} sample listings
            {state.demoScenario === "conflict_default" ||
            state.demoScenario === "happy_path"
              ? " · Conflict sample loaded"
              : " · Default: all four fit Saturday 10–4"}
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
    </section>
  );
}
