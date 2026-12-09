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
import { verificationDisplayLabel } from "@/lib/confirmation";
import {
  formatDisplayDate,
  formatItineraryRange,
  minutesToTimeLabel,
  timeStringToMinutes,
} from "@/lib/dates";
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
      (v.verification === "pending" ||
        (v.verification === "available" && v.proposedStartMinutes == null))
  );
  const statusKey = confirmationStatusLabel(req);
  const partial = req.status === "confirmed" && isPartialConfirmation(req);
  const includedAddresses =
    req.proposedItinerary
      ?.map((s) => getProperty(s.propertyId)?.shortName)
      .filter(Boolean) ?? [];

  const leftOut = req.selectedPropertyIds.filter(
    (id) =>
      !req.excludedPropertyIds.includes(id) &&
      !req.separatelyScheduledIds.includes(id) &&
      !itineraryIds.has(id) &&
      req.agentPropertyState[id]?.verification !== "unavailable"
  );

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
      "Change request saved. Open Agent view so they can revise the proposal."
    );
    setChangeNote("");
  };

  let nextStepTitle = "Next step";
  let nextStepBody = "";
  if (req.status === "confirmed") {
    nextStepTitle = "Tour confirmed";
    nextStepBody = partial
      ? "This is a partial confirmation for the homes in the accepted itinerary."
      : "You’re done for this demo path. Use Reset in the demo bar to try again.";
  } else if (!hasProposal) {
    nextStepTitle = "Next: open Agent view";
    nextStepBody =
      "Your request is waiting for an itinerary. Click Open Agent workspace, then Check availability & send itinerary.";
  } else if (!acceptEnabled) {
    nextStepTitle = "Next: finish agent checks";
    nextStepBody =
      unresolved.length > 0
        ? `Accept is paused because ${unresolved.length} stop${unresolved.length === 1 ? " still needs" : "s still need"} approval. Open Agent view, mark those homes Available (or send a revised proposal), then return here.`
        : "Accept is paused until outside-hours exceptions are accepted or the agent revises the proposal.";
  } else {
    nextStepTitle = "Next: accept the proposal";
    nextStepBody =
      leftOut.length > 0
        ? `You can accept now. Homes not in this itinerary (${leftOut
            .map((id) => getProperty(id)?.shortName)
            .join(", ")}) stay for a separate decision — confirmation will be marked partial.`
        : "Review the times below, then Accept proposed itinerary.";
  }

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
          Open Agent workspace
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
        Updated {new Date(req.updatedAt).toLocaleString()}
      </p>

      <Alert
        className="mt-4 border-hs-teal/40 bg-hs-teal-soft"
        data-testid="buyer-next-step"
      >
        <AlertTitle>{nextStepTitle}</AlertTitle>
        <AlertDescription>{nextStepBody}</AlertDescription>
      </Alert>

      {req.status === "confirmed" ? (
        <Alert
          className="mt-4 border-emerald-300 bg-emerald-50"
          data-testid="confirmed-banner"
        >
          <AlertTitle>
            {partial ? "Confirmed (partial)" : "Confirmed"}
          </AlertTitle>
          <AlertDescription>
            {partial
              ? `Confirmed for ${
                  includedAddresses.length
                    ? includedAddresses.join(", ")
                    : "the homes in the accepted itinerary"
                }. Other selected homes were left for a separate decision.`
              : "You accepted the proposed itinerary."}{" "}
            Nothing was sent outside this browser.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert className="mt-4 border-border" data-testid="request-pending-banner">
          <AlertTitle>Not confirmed yet</AlertTitle>
          <AlertDescription>
            This stays a request until you accept a proposal. Updates are shared
            with Agent view in this browser only.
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
              const row = req.agentPropertyState[id];
              return (
                <li key={id} className="flex flex-wrap items-center gap-2">
                  <span>{p?.address}</span>
                  <Badge
                    variant="secondary"
                    className="text-[10px]"
                    data-testid={`buyer-verify-${id}`}
                  >
                    {verificationDisplayLabel(row)}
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
          <h2 className="font-semibold">Proposed itinerary</h2>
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
                      Outside your hours
                    </Badge>
                  ) : null}
                  <br />
                  {formatItineraryRange(stop.proposedStart, stop.proposedEnd)}
                  {stop.notes ? ` · ${stop.notes}` : ""}
                </li>
              );
            })}
          </ol>

          {unresolved.length > 0 && req.status !== "confirmed" ? (
            <p className="mt-3 text-xs text-amber-900" data-testid="pending-approval-hint">
              Accept is paused until required approvals are finished (
              {unresolved
                .map(([id]) => getProperty(id)?.shortName)
                .join(", ")}
              ). Open Agent workspace to update those homes, then return here.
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
                  placeholder="What should change? e.g. Drop Princess, or try Sunday instead."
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
        <Alert className="mt-4 border-amber-200 bg-amber-50" data-testid="waiting-for-agent">
          <AlertTitle>Waiting for an itinerary</AlertTitle>
          <AlertDescription>
            Open Agent workspace (button above), then press{" "}
            <span className="font-medium">Check availability &amp; send itinerary</span>.
          </AlertDescription>
        </Alert>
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
            This request was cancelled. Use Reset in the demo bar to start over.
          </AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}
