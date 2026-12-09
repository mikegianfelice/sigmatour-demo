"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Ban, Check, MessageSquareWarning } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useTourStore } from "@/hooks/use-tour-store";
import { getProperty, STATUS_LABELS } from "@/lib/fixtures";
import { formatDisplayDate, minutesToTimeLabel, timeStringToMinutes } from "@/lib/dates";
import {
  confirmationStatusLabel,
  evaluateCanConfirm,
  isPartialConfirmation,
  outsideWindowStops,
} from "@/lib/confirmation";

export function RequestStatus() {
  const {
    state,
    setBuyerStep,
    setView,
    cancelRequest,
    buyerRespondToProposal,
  } = useTourStore();

  const req = state.tourRequest;
  const [changeNote, setChangeNote] = useState("");
  const [changeError, setChangeError] = useState<string | null>(null);
  const [changeAck, setChangeAck] = useState<string | null>(null);
  const [acceptOutside, setAcceptOutside] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);

  const outsideStops = useMemo(() => {
    if (!req?.proposedItinerary) return [];
    return outsideWindowStops(req.proposedItinerary, req.preferences);
  }, [req]);

  const acceptEnabled = useMemo(() => {
    if (!req) return false;
    return evaluateCanConfirm(req, {
      acceptOutsideWindowIds: acceptOutside
        ? outsideStops.map((s) => s.propertyId)
        : [],
    }).ok;
  }, [req, acceptOutside, outsideStops]);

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
  const itineraryIds = new Set(
    (req.proposedItinerary ?? []).map((s) => s.propertyId)
  );
  const unresolved = Object.entries(req.agentPropertyState).filter(
    ([id, v]) =>
      itineraryIds.has(id) &&
      ["pending", "seller_approval_needed"].includes(v.verification)
  );
  const statusKey = confirmationStatusLabel(req);
  const partial = req.status === "confirmed" && isPartialConfirmation(req);
  const includedAddresses =
    req.proposedItinerary
      ?.map((s) => getProperty(s.propertyId)?.shortName)
      .filter(Boolean) ?? [];

  const onAccept = () => {
    setAcceptError(null);
    const outsideIds = outsideStops.map((s) => s.propertyId);
    if (outsideIds.length > 0 && !acceptOutside) {
      setAcceptError(
        "This proposal includes times outside your requested window. Check the exception box to accept them, or request changes."
      );
      return;
    }
    const result = buyerRespondToProposal("accept", {
      acceptOutsideWindowIds: acceptOutside ? outsideIds : [],
    });
    if (!result.ok) {
      setAcceptError(result.reason ?? "Could not confirm.");
    }
  };

  const onRequestChanges = () => {
    setChangeError(null);
    setChangeAck(null);
    const result = buyerRespondToProposal("request_changes", {
      note: changeNote,
    });
    if (!result.ok) {
      setChangeError(result.reason ?? "Could not record change request.");
      return;
    }
    setChangeAck(
      "Your change request was recorded. The agent can see your note in the workspace."
    );
    setChangeNote("");
  };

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
          {STATUS_LABELS[statusKey] ?? STATUS_LABELS[req.status]}
        </Badge>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Request ID {req.id} · Updated {new Date(req.updatedAt).toLocaleString()}
      </p>

      {req.status === "confirmed" ? (
        <Alert
          className="mt-4 border-emerald-300 bg-emerald-50"
          data-testid="confirmed-banner"
        >
          <AlertTitle>
            {partial
              ? "Confirmed (partial) — simulated"
              : "Confirmed — simulated"}
          </AlertTitle>
          <AlertDescription>
            {partial
              ? `Confirmed for the homes included in the accepted itinerary${
                  includedAddresses.length
                    ? ` (${includedAddresses.join(", ")})`
                    : ""
                }. Some selected homes were excluded, unavailable, or left for a separate decision.`
              : "Buyer accepted the proposed itinerary."}{" "}
            Status updates stay in this browser only — no real notifications are
            sent.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert className="mt-4 border-border" data-testid="request-pending-banner">
          <AlertTitle>Still a request until confirmed</AlertTitle>
          <AlertDescription>
            Status updates are simulated in this browser and shared with the Agent
            view. No real notifications are sent.
          </AlertDescription>
        </Alert>
      )}

      <div className="mt-4 space-y-3 rounded-xl border border-border bg-white p-4 property-card-shadow">
        <div>
          <h2 className="font-semibold">Availability</h2>
          <p className="text-sm">
            {formatDisplayDate(req.preferences.preferredDate)} ·{" "}
            {!Number.isNaN(start) ? minutesToTimeLabel(start) : "?"} –{" "}
            {!Number.isNaN(end) ? minutesToTimeLabel(end) : "?"}
          </p>
          {req.preferences.alternativeDate ? (
            <p className="text-sm text-muted-foreground">
              Alternative: {formatDisplayDate(req.preferences.alternativeDate)}
            </p>
          ) : null}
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
        {req.buyerChangeRequestNote ? (
          <div data-testid="buyer-change-note-echo">
            <h2 className="font-semibold">Your latest change request</h2>
            <p className="text-sm whitespace-pre-wrap">
              {req.buyerChangeRequestNote}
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
              const outside = outsideStops.some(
                (s) => s.propertyId === stop.propertyId
              );
              return (
                <li key={`${stop.propertyId}-${stop.proposedStart}`}>
                  <span className="font-medium">{p?.address}</span>
                  {outside ? (
                    <Badge variant="secondary" className="ml-2 text-[10px]">
                      Outside your window
                    </Badge>
                  ) : null}
                  <br />
                  {stop.proposedStart} – {stop.proposedEnd}
                  {stop.notes ? ` · ${stop.notes}` : ""}
                </li>
              );
            })}
          </ol>

          {unresolved.length > 0 && req.status !== "confirmed" ? (
            <p className="mt-3 text-xs text-amber-800">
              Final confirmation is disabled until required showing approvals are
              resolved ({unresolved.length} pending).
            </p>
          ) : null}

          {req.status !== "confirmed" && req.status !== "cancelled" ? (
            <div className="mt-4 space-y-3">
              {outsideStops.length > 0 ? (
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={acceptOutside}
                    onCheckedChange={(v) => setAcceptOutside(Boolean(v))}
                    data-testid="accept-outside-window"
                    className="mt-0.5"
                  />
                  <span>
                    I accept showings outside my requested window for:{" "}
                    {outsideStops
                      .map((s) => getProperty(s.propertyId)?.shortName)
                      .join(", ")}
                    .
                  </span>
                </label>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={!acceptEnabled}
                  onClick={onAccept}
                  data-testid="accept-itinerary"
                  className="bg-hs-teal hover:bg-hs-teal-dark"
                >
                  <Check className="size-4" />
                  Accept proposed itinerary
                </Button>
              </div>

              {acceptError ? (
                <p className="text-sm text-red-700" data-testid="accept-error">
                  {acceptError}
                </p>
              ) : null}

              <div className="space-y-2 rounded-lg border border-border bg-white/70 p-3">
                <label
                  className="text-sm font-medium"
                  htmlFor="change-request-note"
                >
                  Request changes
                </label>
                <Textarea
                  id="change-request-note"
                  data-testid="change-request-note"
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                  placeholder="What should change? e.g. Drop Princess, or propose Sunday instead."
                  rows={2}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={onRequestChanges}
                  data-testid="request-changes"
                >
                  <MessageSquareWarning className="size-4" />
                  Submit change request
                </Button>
                {changeError ? (
                  <p className="text-sm text-red-700" data-testid="change-error">
                    {changeError}
                  </p>
                ) : null}
                {changeAck ? (
                  <p
                    className="text-sm text-hs-teal-dark"
                    data-testid="change-ack"
                  >
                    {changeAck}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Waiting for the agent to review and propose an itinerary. Switch to
          Agent view to continue the demo.
        </p>
      )}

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
