"use client";

import { useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Send,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTourStore } from "@/hooks/use-tour-store";
import {
  CONFLICT_ACTION_LABELS,
  getHouseSigmaAgent,
  getProperty,
  STATUS_LABELS,
  TRAVEL_MINUTES,
  VERIFICATION_LABELS,
} from "@/lib/fixtures";
import {
  formatDisplayDate,
  formatItineraryRange,
  minutesToTimeLabel,
  timeStringToMinutes,
} from "@/lib/dates";
import type { AgentVerification, ItineraryStop, TourRequest } from "@/lib/types";
import {
  canMarkVerifiedAvailable,
  confirmationStatusLabel,
  propertyOverlapsBuyerWindow,
} from "@/lib/confirmation";
import {
  buildMockVerificationMap,
  verificationAllowsItineraryInclusion,
} from "@/lib/demo-path";

function buildDefaultItinerary(
  propertyIds: string[],
  preferredDate: string,
  earliest: string,
  latest: string,
  agentState: Record<string, { verification: AgentVerification }>,
  acceptedOutsideIds: string[] = []
): ItineraryStop[] {
  const buyerStart = timeStringToMinutes(earliest);
  const buyerEnd = timeStringToMinutes(latest);
  const preferences = {
    preferredDate,
    earliestTime: earliest,
    latestTime: latest,
    alternativeDate: "",
    flexible: false,
    priorityPropertyId: null,
    instructions: "",
    contactMethod: "email" as const,
    workingWithAgent: false,
    agentIsHouseSigma: null,
    houseSigmaAgentId: null,
  };

  const include = propertyIds.filter((id) => {
    const v = agentState[id]?.verification;
    if (
      !verificationAllowsItineraryInclusion(
        id,
        v,
        preferences,
        acceptedOutsideIds
      )
    ) {
      return false;
    }
    const p = getProperty(id);
    if (!p) return false;
    if (
      p.showingWindow &&
      !propertyOverlapsBuyerWindow(p, preferences) &&
      !acceptedOutsideIds.includes(id)
    ) {
      return false;
    }
    return true;
  });

  const order = [...include].sort((a, b) => {
    const rank = (id: string) => {
      const p = getProperty(id);
      if (!p?.showingWindow) return 9000;
      return p.showingWindow.startMinutes;
    };
    return rank(a) - rank(b);
  });

  let cursor = buyerStart;
  if (Number.isNaN(cursor)) cursor = 10 * 60;
  const stops: ItineraryStop[] = [];
  let lastIncludedId: string | null = null;

  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    const p = getProperty(id);
    if (!p) continue;

    let start = cursor;
    if (p.showingWindow) {
      start = Math.max(start, p.showingWindow.startMinutes);
      if (
        p.showingWindow.endMinutes != null &&
        start + p.estimatedViewingMinutes > p.showingWindow.endMinutes
      ) {
        start = p.showingWindow.startMinutes;
      }
    }

    const end = start + p.estimatedViewingMinutes;

    if (
      !Number.isNaN(buyerEnd) &&
      (start < buyerStart || end > buyerEnd || start >= buyerEnd)
    ) {
      continue;
    }

    const travel =
      lastIncludedId == null
        ? null
        : (TRAVEL_MINUTES[lastIncludedId]?.[id] ?? 15);

    stops.push({
      propertyId: id,
      proposedStart: `${preferredDate} ${minutesToTimeLabel(start)}`,
      proposedEnd: `${preferredDate} ${minutesToTimeLabel(end)}`,
      travelFromPreviousMinutes: travel,
      notes: p.showingWindow
        ? `Fits ${p.showingWindow.label}`
        : "Availability confirmed for this proposal",
    });

    lastIncludedId = id;
    const nextId = order.slice(i + 1).find((candidate) =>
      include.includes(candidate)
    );
    cursor = end + (nextId ? (TRAVEL_MINUTES[id]?.[nextId] ?? 10) : 10);
  }

  return stops;
}

function nextAgentStep(req: TourRequest): { title: string; body: string } {
  if (req.status === "confirmed") {
    return {
      title: "Done for this demo",
      body: "This request is confirmed. Use Reset in the demo bar to start over.",
    };
  }
  if (req.status === "changes_proposed" && req.proposedItinerary?.length) {
    return {
      title: "Next: switch to Buyer",
      body: "An itinerary was sent. Open Buyer view so the customer can accept or request changes.",
    };
  }
  return {
    title: "Next: check availability & send itinerary",
    body: "Use the primary button below. It checks which homes fit the buyer’s hours, builds a proposal, and sends it to Buyer view.",
  };
}

export function AgentWorkspace() {
  const {
    state,
    setView,
    agentUpdateStatus,
    agentSetPropertyState,
    agentSetNotes,
    agentProposeItinerary,
    agentMarkUnavailable,
    canConfirm,
  } = useTourStore();

  const req = state.tourRequest;
  const [localNotes, setLocalNotes] = useState(req?.agentNotes ?? "");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const conflicts = useMemo(() => {
    if (!req) return [];
    return req.selectedPropertyIds
      .map((id) => getProperty(id))
      .filter(Boolean)
      .filter((p) => {
        if (!p!.showingWindow) return false;
        return !propertyOverlapsBuyerWindow(p!, req.preferences);
      });
  }, [req]);

  const unknown = useMemo(() => {
    if (!req) return [];
    return req.selectedPropertyIds.filter((id) => {
      const p = getProperty(id);
      if (p?.showingWindow) return false;
      const v = req.agentPropertyState[id]?.verification;
      return (
        v !== "verified_available" &&
        v !== "unavailable" &&
        v !== "agent_unavailable"
      );
    });
  }, [req]);

  if (!req) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-6" data-testid="agent-workspace">
        <Alert>
          <AlertTitle>No tour request yet</AlertTitle>
          <AlertDescription>
            Switch to Buyer view, submit a tour request, then return here to
            propose times.
          </AlertDescription>
        </Alert>
        <Button
          type="button"
          className="mt-4"
          variant="outline"
          onClick={() => setView("buyer")}
        >
          Go to buyer view
        </Button>
      </section>
    );
  }

  const statusKey = confirmationStatusLabel(req);
  const alreadyConfirmed = req.status === "confirmed";
  const guidance = nextAgentStep(req);
  const requestedAgent = getHouseSigmaAgent(req.preferences.houseSigmaAgentId);

  const applyVerifications = (target: TourRequest) => {
    const map = buildMockVerificationMap(target);
    for (const id of target.selectedPropertyIds) {
      const row = map[id];
      if (!row) continue;
      agentSetPropertyState(id, row);
    }
    return map;
  };

  const verifyAllKnown = () => {
    applyVerifications(req);
    agentUpdateStatus("under_review");
    setActionMessage(
      "Availability updated. Homes outside the buyer’s hours stay flagged — not marked available."
    );
  };

  const checkAndSend = () => {
    const map = applyVerifications(req);
    agentUpdateStatus("under_review");

    const candidateIds = req.selectedPropertyIds.filter(
      (id) =>
        !req.excludedPropertyIds.includes(id) &&
        !req.separatelyScheduledIds.includes(id)
    );

    const stops = buildDefaultItinerary(
      candidateIds,
      req.preferences.preferredDate,
      req.preferences.earliestTime,
      req.preferences.latestTime,
      map,
      req.buyerAcceptedOutsideWindowIds ?? []
    );

    if (stops.length === 0) {
      setActionMessage(
        "No homes are ready to propose yet. Resolve conflicts or seller approvals first."
      );
      return;
    }

    const omitted = candidateIds
      .filter((id) => !stops.some((s) => s.propertyId === id))
      .map((id) => getProperty(id)?.shortName ?? id);

    agentSetNotes(localNotes);
    agentProposeItinerary(stops);

    const omissionNote = omitted.length
      ? ` Left for a separate decision: ${omitted.join(", ")}.`
      : "";
    setActionMessage(
      `Proposal sent to Buyer (${stops.length} home${stops.length === 1 ? "" : "s"}).${omissionNote} Next: switch to Buyer to accept.`
    );
  };

  const provisionalOrder =
    req.provisionalOrder?.length > 0
      ? req.provisionalOrder
      : req.selectedPropertyIds;

  return (
    <section className="mx-auto max-w-5xl px-4 py-6" data-testid="agent-workspace">
      <Alert
        className="mb-4 border-hs-teal/40 bg-hs-teal-soft"
        data-testid="agent-next-step"
      >
        <AlertTitle>{guidance.title}</AlertTitle>
        <AlertDescription>{guidance.body}</AlertDescription>
      </Alert>

      <Alert className="mb-4 border-border bg-muted/40">
        <ShieldAlert className="size-4" />
        <AlertTitle>Agent handoff (conceptual)</AlertTitle>
        <AlertDescription>
          Represents a handoff into existing brokerage tools — not a rebuild of
          Follow Up Boss, BrokerBay, or ShowingTime.
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Tour request</h1>
          <p className="text-sm text-muted-foreground">
            One structured request instead of separate leads
          </p>
        </div>
        <Badge className="bg-hs-teal text-white" data-testid="agent-status-badge">
          {STATUS_LABELS[statusKey] ?? STATUS_LABELS[req.status]}
        </Badge>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-white p-4 property-card-shadow lg:col-span-1">
          <h2 className="flex items-center gap-2 font-semibold">
            <Building2 className="size-4 text-hs-teal" />
            Customer
          </h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Name</dt>
              <dd className="font-medium">{req.customer.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Email</dt>
              <dd>{req.customer.email}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{req.customer.phone}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Preferred contact</dt>
              <dd className="capitalize">{req.preferences.contactMethod}</dd>
            </div>
            {requestedAgent ? (
              <div data-testid="agent-requested-agent">
                <dt className="text-muted-foreground">Requested agent</dt>
                <dd className="font-medium">
                  Requested agent: {requestedAgent.name}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>

        <div className="rounded-xl border border-border bg-white p-4 property-card-shadow lg:col-span-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <Clock className="size-4 text-hs-teal" />
            Availability &amp; priorities
          </h2>
          <p className="mt-2 text-sm">
            {formatDisplayDate(req.preferences.preferredDate)} ·{" "}
            {minutesToTimeLabel(
              timeStringToMinutes(req.preferences.earliestTime)
            )}{" "}
            –{" "}
            {minutesToTimeLabel(
              timeStringToMinutes(req.preferences.latestTime)
            )}
            {req.preferences.flexible ? " · Flexible" : ""}
          </p>
          {req.preferences.alternativeDate ? (
            <p className="mt-1 text-sm" data-testid="agent-alternative-date">
              Alternative: {formatDisplayDate(req.preferences.alternativeDate)}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              No alternative date provided
            </p>
          )}
          {req.preferences.priorityPropertyId ? (
            <p className="mt-1 text-sm">
              Priority:{" "}
              {getProperty(req.preferences.priorityPropertyId)?.address}
            </p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">No priority set</p>
          )}
          <p className="mt-3 text-sm" data-testid="agent-provisional-order">
            <span className="font-medium">Buyer suggested order: </span>
            {provisionalOrder
              .map((id) => getProperty(id)?.shortName ?? id)
              .join(" → ")}
          </p>
          {req.conflictResolutions.length > 0 ? (
            <div className="mt-3 text-sm" data-testid="agent-conflict-choices">
              <p className="font-medium">Buyer choices on conflicts</p>
              <ul className="mt-1 list-inside list-disc">
                {req.conflictResolutions.map((r) => (
                  <li key={r.propertyId}>
                    {getProperty(r.propertyId)?.shortName}:{" "}
                    {CONFLICT_ACTION_LABELS[r.action]}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-3 text-sm whitespace-pre-wrap">
            <span className="font-medium">Instructions: </span>
            {req.preferences.instructions || "—"}
          </p>
          {req.buyerChangeRequestNote ? (
            <Alert
              className="mt-3 border-amber-300 bg-amber-50"
              data-testid="agent-buyer-change-note"
            >
              <AlertTitle>Buyer requested changes</AlertTitle>
              <AlertDescription>{req.buyerChangeRequestNote}</AlertDescription>
            </Alert>
          ) : null}
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-border bg-white p-4 property-card-shadow">
        <h2 className="font-semibold">Selected properties</h2>
        <ul className="mt-3 space-y-3">
          {req.selectedPropertyIds.map((id) => {
            const p = getProperty(id);
            const stateRow = req.agentPropertyState[id] ?? {
              verification: "pending" as const,
            };
            const allowVerified = canMarkVerifiedAvailable(
              id,
              req.preferences,
              req.buyerAcceptedOutsideWindowIds ?? []
            );
            return (
              <li
                key={id}
                className="flex flex-col gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                data-testid={`agent-property-${id}`}
              >
                <div>
                  <p className="font-medium">{p?.address}</p>
                  <p className="text-xs text-muted-foreground">
                    {p?.mls ? `MLS# ${p.mls}` : "MLS# unknown"}
                    {p?.showingWindow
                      ? ` · Showing window: ${p.showingWindow.label}`
                      : " · Showing window unknown"}
                    {req.separatelyScheduledIds.includes(id)
                      ? " · Buyer asked to schedule separately"
                      : ""}
                  </p>
                  {stateRow.notes ? (
                    <p className="text-xs text-muted-foreground">{stateRow.notes}</p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Select
                    value={stateRow.verification}
                    onValueChange={(v) => {
                      if (!v) return;
                      agentSetPropertyState(id, {
                        verification: v as AgentVerification,
                        notes:
                          v === "verified_available"
                            ? p?.showingWindow
                              ? `Available within your window (${p.showingWindow.label}).`
                              : "Availability confirmed for this proposal."
                            : undefined,
                      });
                    }}
                    disabled={alreadyConfirmed}
                  >
                    <SelectTrigger
                      className="w-[210px]"
                      data-testid={`verify-${id}`}
                    >
                      <SelectValue>
                        {VERIFICATION_LABELS[stateRow.verification] ??
                          stateRow.verification}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">
                        {VERIFICATION_LABELS.pending}
                      </SelectItem>
                      {allowVerified ? (
                        <SelectItem value="verified_available">
                          {VERIFICATION_LABELS.verified_available}
                        </SelectItem>
                      ) : null}
                      <SelectItem value="outside_buyer_window">
                        {VERIFICATION_LABELS.outside_buyer_window}
                      </SelectItem>
                      <SelectItem value="seller_approval_needed">
                        {VERIFICATION_LABELS.seller_approval_needed}
                      </SelectItem>
                      <SelectItem value="agent_unavailable">
                        {VERIFICATION_LABELS.agent_unavailable}
                      </SelectItem>
                      <SelectItem value="unavailable">
                        {VERIFICATION_LABELS.unavailable}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={alreadyConfirmed}
                    onClick={() => agentMarkUnavailable(id)}
                  >
                    Mark unavailable
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Alert className="border-amber-300 bg-amber-50">
          <AlertTitle>Scheduling conflicts</AlertTitle>
          <AlertDescription>
            {conflicts.length === 0 ? (
              "None against the buyer’s hours."
            ) : (
              <ul className="list-inside list-disc">
                {conflicts.map((p) => (
                  <li key={p!.id}>
                    {p!.shortName}: {p!.showingWindow?.label}
                  </li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
        <Alert className="border-border">
          <AlertTitle>Still needs seller approval</AlertTitle>
          <AlertDescription>
            {unknown.length === 0 ? (
              "None."
            ) : (
              <ul className="list-inside list-disc">
                {unknown.map((id) => (
                  <li key={id}>{getProperty(id)?.shortName}</li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      </div>

      {req.proposedItinerary?.length ? (
        <div className="mt-4 rounded-xl border border-border bg-white p-4 property-card-shadow">
          <h2 className="font-semibold">Current proposal</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
            {req.proposedItinerary.map((stop) => (
              <li key={`${stop.propertyId}-${stop.proposedStart}`}>
                {getProperty(stop.propertyId)?.address} ·{" "}
                {formatItineraryRange(stop.proposedStart, stop.proposedEnd)}
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className="mt-4 rounded-xl border border-border bg-white p-4 property-card-shadow">
        <h2 className="font-semibold">Actions</h2>
        <div className="mt-4 space-y-2">
          <label className="text-sm font-medium" htmlFor="agent-notes">
            Notes for the buyer (optional)
          </label>
          <Textarea
            id="agent-notes"
            data-testid="agent-notes"
            value={localNotes}
            onChange={(e) => setLocalNotes(e.target.value)}
            placeholder="e.g. Princess may need a separate evening visit."
            rows={3}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={checkAndSend}
            disabled={alreadyConfirmed}
            data-testid="send-itinerary"
            className="bg-hs-teal hover:bg-hs-teal-dark"
          >
            <Send className="size-4" />
            Check availability &amp; send itinerary
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={verifyAllKnown}
            disabled={alreadyConfirmed}
            data-testid="verify-fixtures"
          >
            <CheckCircle2 className="size-4" />
            Update availability only
          </Button>
          {!alreadyConfirmed ? (
            <Button
              type="button"
              variant="secondary"
              disabled={!canConfirm}
              onClick={() => agentUpdateStatus("confirmed")}
              title={
                canConfirm
                  ? "Mark confirmed"
                  : "Blocked until the buyer accepts, or approvals are resolved"
              }
              data-testid="agent-confirm"
            >
              Mark confirmed
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled
              data-testid="agent-confirm"
              title="Already confirmed"
            >
              Already confirmed
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            onClick={() => setView("buyer")}
            data-testid="agent-view-buyer"
          >
            Open Buyer view
          </Button>
        </div>

        {!canConfirm && !alreadyConfirmed ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Only homes marked available for the buyer’s hours are included in the
            proposal. Outside-hours homes stay as exceptions.
          </p>
        ) : null}

        {actionMessage ? (
          <p
            className="mt-3 text-sm text-hs-teal-dark"
            data-testid="agent-action-message"
          >
            {actionMessage}
          </p>
        ) : null}
      </div>
    </section>
  );
}
