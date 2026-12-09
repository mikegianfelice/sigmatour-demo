"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTourStore } from "@/hooks/use-tour-store";
import { CONFLICT_ACTION_LABELS, getProperty } from "@/lib/fixtures";
import { formatDisplayDate, minutesToTimeLabel, timeStringToMinutes } from "@/lib/dates";
import { evaluateFeasibility } from "@/lib/validation";

export function SubmitReview() {
  const { state, setBuyerStep, submitRequest } = useTourStore();
  const [message, setMessage] = useState<string | null>(null);

  const result = useMemo(
    () =>
      evaluateFeasibility(
        state.selectedPropertyIds,
        state.preferences,
        state.conflictResolutions
      ),
    [state.selectedPropertyIds, state.preferences, state.conflictResolutions]
  );

  const removed = new Set(
    state.conflictResolutions
      .filter((r) => r.action === "remove")
      .map((r) => r.propertyId)
  );
  const separate = new Set(
    state.conflictResolutions
      .filter((r) => r.action === "request_separately")
      .map((r) => r.propertyId)
  );

  const included = state.selectedPropertyIds.filter((id) => !removed.has(id));
  const start = timeStringToMinutes(state.preferences.earliestTime);
  const end = timeStringToMinutes(state.preferences.latestTime);
  const conflicts = result.assessments.filter((a) => a.feasibility === "conflict");
  const unverified = result.assessments.filter(
    (a) =>
      a.feasibility === "unknown_showing" || a.feasibility === "unknown_agent"
  );
  const priority = state.preferences.priorityPropertyId
    ? getProperty(state.preferences.priorityPropertyId)
    : null;
  const choiceAssessments = result.assessments.filter(
    (a) =>
      a.feasibility === "conflict" ||
      a.feasibility === "unknown_showing" ||
      a.feasibility === "unknown_agent"
  );
  const conflictChoices = choiceAssessments.map((c) => {
    const explicit = state.conflictResolutions.find(
      (r) => r.propertyId === c.propertyId
    );
    return {
      propertyId: c.propertyId,
      action: explicit?.action ?? ("keep_for_agent" as const),
      feasibility: c.feasibility,
    };
  });

  const onSubmit = () => {
    const res = submitRequest();
    if (!res.ok) {
      setMessage(res.reason ?? "Could not submit.");
      return;
    }
    setMessage(null);
  };

  return (
    <section className="mx-auto max-w-3xl px-4 py-6" data-testid="submit-review">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mb-3"
        onClick={() => setBuyerStep("feasibility")}
      >
        <ArrowLeft className="size-4" />
        Back to feasibility
      </Button>

      <h1 className="text-2xl font-bold">Review &amp; submit</h1>
      <Alert className="mt-3 border-hs-teal/30 bg-hs-teal-soft">
        <AlertTitle>This is a viewing request — not a confirmed appointment</AlertTitle>
        <AlertDescription>
          Submitting creates one structured tour request in this browser. Next
          you&apos;ll open Agent view to propose times, then return here to accept.
        </AlertDescription>
      </Alert>

      <div className="mt-4 space-y-4 rounded-xl border border-border bg-white p-4 property-card-shadow sm:p-5">
        <div>
          <h2 className="font-semibold">Selected properties</h2>
          <ul className="mt-1 list-inside list-disc text-sm">
            {included.map((id) => (
              <li key={id}>
                {getProperty(id)?.address}
                {separate.has(id) ? " (request separately)" : ""}
              </li>
            ))}
          </ul>
          {removed.size > 0 ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Removed from tour:{" "}
              {[...removed].map((id) => getProperty(id)?.shortName).join(", ")}
            </p>
          ) : null}
        </div>

        <div>
          <h2 className="font-semibold">Preferred availability</h2>
          <p className="text-sm">
            {formatDisplayDate(state.preferences.preferredDate)} ·{" "}
            {!Number.isNaN(start) ? minutesToTimeLabel(start) : "?"} –{" "}
            {!Number.isNaN(end) ? minutesToTimeLabel(end) : "?"}
            {state.preferences.flexible ? " · Flexible" : ""}
          </p>
          {state.preferences.alternativeDate ? (
            <p className="text-sm text-muted-foreground" data-testid="review-alternative-date">
              Alternative: {formatDisplayDate(state.preferences.alternativeDate)}
            </p>
          ) : null}
        </div>

        <div>
          <h2 className="font-semibold">Property priorities</h2>
          <p className="text-sm">
            {priority ? priority.address : "No priority specified"}
          </p>
        </div>

        <div data-testid="review-provisional-order">
          <h2 className="font-semibold">Provisional visit order</h2>
          {result.provisionalOrder.length === 0 ? (
            <p className="text-sm text-muted-foreground">None</p>
          ) : (
            <p className="text-sm">
              {result.provisionalOrder
                .map((id) => getProperty(id)?.shortName)
                .join(" → ")}
              <span className="text-muted-foreground">
                {" "}
                (discussion only — not optimized)
              </span>
            </p>
          )}
        </div>

        <div>
          <h2 className="font-semibold">Known conflicts</h2>
          {conflicts.length === 0 ? (
            <p className="text-sm text-muted-foreground">None flagged</p>
          ) : (
            <ul className="mt-1 list-inside list-disc text-sm">
              {conflicts.map((c) => (
                <li key={c.propertyId}>{c.message}</li>
              ))}
            </ul>
          )}
        </div>

        <div data-testid="review-conflict-choices">
          <h2 className="font-semibold">
            Your conflict &amp; unverified choices
          </h2>
          {conflictChoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">None flagged</p>
          ) : (
            <ul className="mt-1 list-inside list-disc text-sm">
              {conflictChoices.map((r) => (
                <li key={r.propertyId}>
                  {getProperty(r.propertyId)?.shortName}:{" "}
                  {CONFLICT_ACTION_LABELS[r.action]}
                  {r.feasibility === "unknown_showing" ||
                  r.feasibility === "unknown_agent"
                    ? " (unverified availability)"
                    : ""}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-semibold">Unverified availability</h2>
          {unverified.length === 0 ? (
            <p className="text-sm text-muted-foreground">None flagged</p>
          ) : (
            <ul className="mt-1 list-inside list-disc text-sm">
              {unverified.map((c) => (
                <li key={c.propertyId}>{c.message}</li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-semibold">Contact preference</h2>
          <p className="text-sm capitalize">{state.preferences.contactMethod}</p>
        </div>

        <div>
          <h2 className="font-semibold">Additional instructions</h2>
          <p className="text-sm whitespace-pre-wrap">
            {state.preferences.instructions || "—"}
          </p>
        </div>
      </div>

      {message ? (
        <Alert className="mt-4 border-amber-300 bg-amber-50">
          <AlertTitle>Submission note</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={onSubmit}
          data-testid="submit-request"
          className="bg-hs-teal hover:bg-hs-teal-dark"
        >
          <Send className="size-4" />
          Submit tour request
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setBuyerStep("feasibility")}
        >
          Back
        </Button>
      </div>
    </section>
  );
}
