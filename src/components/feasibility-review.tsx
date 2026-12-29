"use client";

import { useMemo } from "react";
import { ArrowLeft, AlertTriangle, CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { VisitOrderMap } from "@/components/visit-order-map";
import { useTourStore } from "@/hooks/use-tour-store";
import { getProperty } from "@/lib/fixtures";
import { formatDisplayDate, minutesToTimeLabel, timeStringToMinutes } from "@/lib/dates";
import { evaluateFeasibility } from "@/lib/validation";
import type { ConflictAction, PropertyFeasibility } from "@/lib/types";

function feasibilityIcon(f: PropertyFeasibility) {
  switch (f) {
    case "compatible":
      return <CheckCircle2 className="size-4 text-emerald-600" />;
    case "conflict":
      return <XCircle className="size-4 text-red-600" />;
    case "unknown_showing":
    case "unknown_agent":
      return <HelpCircle className="size-4 text-amber-600" />;
    default:
      return <AlertTriangle className="size-4 text-red-600" />;
  }
}

function feasibilityLabel(f: PropertyFeasibility) {
  switch (f) {
    case "compatible":
      return "Known compatible window";
    case "conflict":
      return "Known scheduling conflict";
    case "unknown_showing":
      return "Unverified showing availability";
    case "unknown_agent":
      return "Unverified agent availability";
    case "unavailable":
    case "inactive":
      return "Inactive / unavailable";
    default:
      return f;
  }
}

export function FeasibilityReview() {
  const {
    state,
    setBuyerStep,
    setConflictResolution,
    setPreferences,
  } = useTourStore();

  const result = useMemo(
    () =>
      evaluateFeasibility(
        state.selectedPropertyIds,
        state.preferences,
        state.conflictResolutions
      ),
    [state.selectedPropertyIds, state.preferences, state.conflictResolutions]
  );

  const start = timeStringToMinutes(state.preferences.earliestTime);
  const end = timeStringToMinutes(state.preferences.latestTime);

  return (
    <section className="mx-auto max-w-3xl px-4 py-6" data-testid="feasibility-review">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mb-3"
        onClick={() => setBuyerStep("preferences")}
      >
        <ArrowLeft className="size-4" />
        Back to preferences
      </Button>

      <h1 className="text-2xl font-bold">Tour feasibility review</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Quick fit check against known showing windows. Nothing here invents new
        openings.
      </p>

      <div className="mt-4 rounded-xl border border-border bg-white p-4 property-card-shadow">
        <p className="text-sm">
          <span className="font-semibold">Your window:</span>{" "}
          {formatDisplayDate(state.preferences.preferredDate)} ·{" "}
          {!Number.isNaN(start) ? minutesToTimeLabel(start) : "?"} –{" "}
          {!Number.isNaN(end) ? minutesToTimeLabel(end) : "?"}
        </p>
      </div>

      <ul className="mt-4 space-y-3">
        {result.assessments.map((a) => {
          const p = getProperty(a.propertyId);
          const resolution = state.conflictResolutions.find(
            (r) => r.propertyId === a.propertyId
          );
          return (
            <li
              key={a.propertyId}
              data-testid={`assessment-${a.propertyId}`}
              className="rounded-xl border border-border bg-white p-4 property-card-shadow"
            >
              <div className="flex items-start gap-2">
                {feasibilityIcon(a.feasibility)}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{p?.address}</h3>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                      {feasibilityLabel(a.feasibility)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{a.message}</p>
                  {p?.showingWindow ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Showing window: {p.showingWindow.label}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Showing window unknown — seller approval usually required
                    </p>
                  )}

                  {(a.feasibility === "conflict" ||
                    a.feasibility === "unknown_showing") && (
                    <div className="mt-3 space-y-2">
                      <p className="text-xs font-medium">Resolve without silent changes:</p>
                      <Select
                        value={resolution?.action ?? "keep_for_agent"}
                        onValueChange={(v) => {
                          if (!v) return;
                          setConflictResolution({
                            propertyId: a.propertyId,
                            action: v as ConflictAction,
                          });
                        }}
                      >
                        <SelectTrigger
                          data-testid={`resolve-${a.propertyId}`}
                          className="max-w-md"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="keep_for_agent">
                            Keep in request — ask agent to resolve
                          </SelectItem>
                          <SelectItem value="request_separately">
                            Request this property separately
                          </SelectItem>
                          <SelectItem value="remove">
                            Remove from this tour request
                          </SelectItem>
                          <SelectItem value="change_availability">
                            I&apos;ll change my availability
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      {resolution?.action === "change_availability" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setBuyerStep("preferences")}
                        >
                          Edit availability
                        </Button>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {result.provisionalOrder.length > 0 ? (
        <div
          className="mt-4 overflow-x-hidden rounded-xl border border-border bg-white p-4 property-card-shadow"
          data-testid="provisional-visit-order"
        >
          <h2 className="font-semibold">Provisional visit order</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Ordered by showing times
          </p>
          <p className="mt-2 text-sm" data-testid="provisional-order-sequence">
            {result.provisionalOrder
              .map((id) => getProperty(id)?.shortName)
              .join(" → ")}
          </p>
          <VisitOrderMap order={result.provisionalOrder} />
        </div>
      ) : null}

      {result.issues
        .filter((i) => i.code === "insufficient_time" || i.code === "outside_typical_hours" || i.code === "itinerary_not_guaranteed")
        .map((i) => (
          <Alert
            key={i.code}
            className={`mt-3 ${
              i.severity === "warning"
                ? "border-amber-300 bg-amber-50"
                : "border-border"
            }`}
          >
            <AlertTitle>
              {i.severity === "warning" ? "Feasibility note" : "Info"}
            </AlertTitle>
            <AlertDescription>
              {i.message}
              {i.suggestion ? ` ${i.suggestion}` : ""}
            </AlertDescription>
          </Alert>
        ))}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={!result.canProceed}
          onClick={() => setBuyerStep("review")}
          data-testid="continue-review"
          className="bg-hs-teal hover:bg-hs-teal-dark"
        >
          Continue to review
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setPreferences({});
            setBuyerStep("preferences");
          }}
        >
          Change availability
        </Button>
      </div>
    </section>
  );
}
