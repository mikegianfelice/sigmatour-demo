"use client";

import { ArrowLeft, Ban, Check, MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useTourStore } from "@/hooks/use-tour-store";
import { getProperty, STATUS_LABELS } from "@/lib/fixtures";
import { formatDisplayDate, minutesToTimeLabel, timeStringToMinutes } from "@/lib/dates";

export function RequestStatus() {
  const {
    state,
    setBuyerStep,
    setView,
    cancelRequest,
    buyerRespondToProposal,
    canConfirm,
  } = useTourStore();

  const req = state.tourRequest;

  if (!req) {
    return (
      <section className="mx-auto max-w-3xl px-4 py-6" data-testid="request-status">
        <h1 className="text-2xl font-bold">Request status</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          No tour request yet. Select watched properties to get started.
        </p>
        <Button
          type="button"
          className="mt-4 bg-hs-teal hover:bg-hs-teal-dark"
          onClick={() => setBuyerStep("watchlist")}
        >
          Go to watched properties
        </Button>
      </section>
    );
  }

  const start = timeStringToMinutes(req.preferences.earliestTime);
  const end = timeStringToMinutes(req.preferences.latestTime);
  const hasProposal = Boolean(req.proposedItinerary?.length);
  const unresolved = Object.entries(req.agentPropertyState).filter(([, v]) =>
    ["pending", "seller_approval_needed"].includes(v.verification)
  );

  return (
    <section className="mx-auto max-w-3xl px-4 py-6" data-testid="request-status">
      <div className="mb-3 flex flex-wrap gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setBuyerStep("watchlist")}
        >
          <ArrowLeft className="size-4" />
          Watched list
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setView("agent")}
          data-testid="switch-to-agent"
        >
          Open agent workspace
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold">Request status</h1>
        <Badge
          data-testid="request-status-badge"
          className="bg-hs-teal text-white"
        >
          {STATUS_LABELS[req.status]}
        </Badge>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Request ID {req.id} · Updated {new Date(req.updatedAt).toLocaleString()}
      </p>

      <Alert className="mt-4 border-border">
        <AlertTitle>Still a request until confirmed</AlertTitle>
        <AlertDescription>
          Status updates are simulated in this browser and shared with the Agent
          view. No real notifications are sent.
        </AlertDescription>
      </Alert>

      <div className="mt-4 space-y-3 rounded-xl border border-border bg-white p-4 property-card-shadow">
        <div>
          <h2 className="font-semibold">Availability</h2>
          <p className="text-sm">
            {formatDisplayDate(req.preferences.preferredDate)} ·{" "}
            {!Number.isNaN(start) ? minutesToTimeLabel(start) : "?"} –{" "}
            {!Number.isNaN(end) ? minutesToTimeLabel(end) : "?"}
          </p>
        </div>
        <div>
          <h2 className="font-semibold">Properties</h2>
          <ul className="mt-1 space-y-1 text-sm">
            {req.selectedPropertyIds.map((id) => {
              const p = getProperty(id);
              const v = req.agentPropertyState[id]?.verification ?? "pending";
              return (
                <li key={id} className="flex flex-wrap items-center gap-2">
                  <span>{p?.address}</span>
                  <Badge variant="secondary" className="text-[10px]">
                    {v.replaceAll("_", " ")}
                  </Badge>
                </li>
              );
            })}
          </ul>
        </div>
        {req.preferences.instructions ? (
          <div>
            <h2 className="font-semibold">Instructions</h2>
            <p className="text-sm whitespace-pre-wrap">
              {req.preferences.instructions}
            </p>
          </div>
        ) : null}
      </div>

      {hasProposal ? (
        <div
          className="mt-4 rounded-xl border border-hs-teal/30 bg-hs-teal-soft p-4"
          data-testid="proposed-itinerary"
        >
          <h2 className="font-semibold">Proposed itinerary from agent</h2>
          <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm">
            {req.proposedItinerary!.map((stop) => {
              const p = getProperty(stop.propertyId);
              return (
                <li key={`${stop.propertyId}-${stop.proposedStart}`}>
                  <span className="font-medium">{p?.address}</span>
                  <br />
                  {stop.proposedStart} – {stop.proposedEnd}
                  {stop.notes ? ` · ${stop.notes}` : ""}
                </li>
              );
            })}
          </ol>

          {unresolved.length > 0 ? (
            <p className="mt-3 text-xs text-amber-800">
              Final confirmation is disabled until required showing approvals are
              resolved ({unresolved.length} pending).
            </p>
          ) : null}

          {req.status !== "confirmed" && req.status !== "cancelled" ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={!canConfirm}
                onClick={() => buyerRespondToProposal("accept")}
                data-testid="accept-itinerary"
                className="bg-hs-teal hover:bg-hs-teal-dark"
              >
                <Check className="size-4" />
                Accept proposed itinerary
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => buyerRespondToProposal("request_changes")}
                data-testid="request-changes"
              >
                <MessageSquareWarning className="size-4" />
                Request changes
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Waiting for the agent to review and propose an itinerary. Switch to
          Agent view to continue the demo.
        </p>
      )}

      {req.status === "confirmed" ? (
        <Alert className="mt-4 border-emerald-300 bg-emerald-50">
          <AlertTitle>Confirmed (simulated)</AlertTitle>
          <AlertDescription>
            Buyer accepted the proposed itinerary
            {req.buyerAcceptedPartial
              ? " as a partial tour (some homes excluded or separate)."
              : "."}
          </AlertDescription>
        </Alert>
      ) : null}

      {req.status !== "cancelled" && req.status !== "confirmed" ? (
        <Button
          type="button"
          variant="destructive"
          className="mt-4"
          onClick={cancelRequest}
          data-testid="cancel-request"
        >
          <Ban className="size-4" />
          Cancel request
        </Button>
      ) : null}

      {req.status === "cancelled" ? (
        <Alert className="mt-4" variant="destructive">
          <AlertTitle>Cancelled</AlertTitle>
          <AlertDescription>
            This simulated request was cancelled. Use Reset Demo to start over.
          </AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}
