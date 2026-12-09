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
  getProperty,
  STATUS_LABELS,
} from "@/lib/fixtures";
import {
  formatDisplayDate,
  minutesToTimeLabel,
  timeStringToMinutes,
} from "@/lib/dates";
import type { AgentVerification, ItineraryStop } from "@/lib/types";
import { TRAVEL_MINUTES } from "@/lib/fixtures";
import {
  canMarkVerifiedAvailable,
  confirmationStatusLabel,
  propertyOverlapsBuyerWindow,
} from "@/lib/confirmation";

function buildDefaultItinerary(
  propertyIds: string[],
  preferredDate: string,
  earliest: string,
  latest: string,
  agentState: Record<string, { verification: AgentVerification }>
): ItineraryStop[] {
  const buyerStart = timeStringToMinutes(earliest);
  const buyerEnd = timeStringToMinutes(latest);
  const excluded = new Set(
    Object.entries(agentState)
      .filter(([, v]) =>
        [
          "unavailable",
          "agent_unavailable",
          "outside_buyer_window",
        ].includes(v.verification)
      )
      .map(([id]) => id)
  );

  const include = propertyIds.filter((id) => {
    if (excluded.has(id)) return false;
    const p = getProperty(id);
    if (!p) return false;
    // Do not auto-schedule homes whose known window misses the buyer window
    if (p.showingWindow && !propertyOverlapsBuyerWindow(p, {
      preferredDate,
      earliestTime: earliest,
      latestTime: latest,
      alternativeDate: "",
      flexible: false,
      priorityPropertyId: null,
      instructions: "",
      contactMethod: "email",
      naturalLanguageInput: "",
    })) {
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

    // Skip stops that would fall outside the buyer's requested window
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
      notes:
        agentState[id]?.verification === "pending"
          ? "Provisional — verification still pending"
          : p.showingWindow
            ? `Aligned to mock window ${p.showingWindow.label}`
            : "Subject to seller approval",
    });

    lastIncludedId = id;
    const nextId = order.slice(i + 1).find((candidate) =>
      include.includes(candidate)
    );
    cursor = end + (nextId ? (TRAVEL_MINUTES[id]?.[nextId] ?? 10) : 10);
  }

  return stops;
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
    return req.selectedPropertyIds.filter((id) => !getProperty(id)?.showingWindow);
  }, [req]);

  if (!req) {
    return (
      <section className="mx-auto max-w-5xl px-4 py-6" data-testid="agent-workspace">
        <Alert>
          <AlertTitle>No consolidated tour request yet</AlertTitle>
          <AlertDescription>
            Switch to Buyer view, select properties, and submit a tour request.
            The agent workspace shows one structured request — not four separate
            leads.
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

  const sendItinerary = () => {
    const pendingApprovals = Object.entries(req.agentPropertyState).filter(
      ([id, v]) =>
        req.selectedPropertyIds.includes(id) &&
        !req.excludedPropertyIds.includes(id) &&
        (v.verification === "pending" ||
          v.verification === "seller_approval_needed")
    );

    const stops = buildDefaultItinerary(
      req.selectedPropertyIds.filter(
        (id) =>
          !req.excludedPropertyIds.includes(id) &&
          !req.separatelyScheduledIds.includes(id)
      ),
      req.preferences.preferredDate,
      req.preferences.earliestTime,
      req.preferences.latestTime,
      req.agentPropertyState
    );

    if (stops.length === 0) {
      setActionMessage("No properties available to include in an itinerary.");
      return;
    }

    const omittedConflicts = conflicts
      .filter(
        (p) =>
          p &&
          !stops.some((s) => s.propertyId === p.id) &&
          !req.separatelyScheduledIds.includes(p.id)
      )
      .map((p) => p!.shortName);

    agentSetNotes(localNotes);
    agentProposeItinerary(stops);
    const omissionNote = omittedConflicts.length
      ? ` Left outside-window conflict(s) as alternatives needing a decision: ${omittedConflicts.join(", ")}.`
      : "";
    setActionMessage(
      pendingApprovals.length
        ? `Itinerary sent as proposal. Confirmation remains blocked until ${pendingApprovals.length} approval(s) are resolved.${omissionNote}`
        : `Itinerary sent to buyer for review.${omissionNote}`
    );
  };

  const verifyAllKnown = () => {
    for (const id of req.selectedPropertyIds) {
      const p = getProperty(id);
      if (!p) continue;
      if (!p.showingWindow) {
        agentSetPropertyState(id, {
          verification: "seller_approval_needed",
          notes: "Seller approval still required (simulated).",
        });
        continue;
      }
      if (propertyOverlapsBuyerWindow(p, req.preferences)) {
        agentSetPropertyState(id, {
          verification: "verified_available",
          notes: `Verified against mock window ${p.showingWindow.label} within buyer availability`,
        });
      } else {
        agentSetPropertyState(id, {
          verification: "outside_buyer_window",
          notes: `Not verified for buyer window — mock showing ${p.showingWindow.label} is outside ${req.preferences.earliestTime}–${req.preferences.latestTime}. Keep as conflict or propose an alternative the buyer must accept.`,
        });
      }
    }
    agentUpdateStatus("under_review");
    setActionMessage(
      "Updated property verification states from mock fixtures. Outside-window homes were not marked verified available."
    );
  };

  const provisionalOrder =
    req.provisionalOrder?.length > 0
      ? req.provisionalOrder
      : req.selectedPropertyIds;

  return (
    <section className="mx-auto max-w-5xl px-4 py-6" data-testid="agent-workspace">
      <Alert className="mb-4 border-border bg-muted/40">
        <ShieldAlert className="size-4" />
        <AlertTitle>Conceptual operational handoff</AlertTitle>
        <AlertDescription>
          This agent workspace represents a conceptual integration into
          HouseSigma&apos;s existing operational systems (e.g. Follow Up Boss /
          BrokerBay / ShowingTime) — not a recreation of those products.
        </AlertDescription>
      </Alert>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Consolidated tour request</h1>
          <p className="text-sm text-muted-foreground">
            One structured request instead of four separate leads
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
            <span className="font-medium">Buyer provisional order: </span>
            {provisionalOrder
              .map((id) => getProperty(id)?.shortName ?? id)
              .join(" → ")}
          </p>
          {req.conflictResolutions.length > 0 ? (
            <div className="mt-3 text-sm" data-testid="agent-conflict-choices">
              <p className="font-medium">Buyer conflict choices</p>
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
            <Alert className="mt-3 border-amber-300 bg-amber-50" data-testid="agent-buyer-change-note">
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
                    {p?.showingWindow
                      ? `Mock showing: ${p.showingWindow.label}`
                      : "Showing unknown — seller approval"}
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
                      });
                    }}
                    disabled={alreadyConfirmed}
                  >
                    <SelectTrigger
                      className="w-[210px]"
                      data-testid={`verify-${id}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pending">Pending</SelectItem>
                      {allowVerified ? (
                        <SelectItem value="verified_available">
                          Verified available
                        </SelectItem>
                      ) : null}
                      <SelectItem value="outside_buyer_window">
                        Outside buyer window
                      </SelectItem>
                      <SelectItem value="seller_approval_needed">
                        Seller approval needed
                      </SelectItem>
                      <SelectItem value="agent_unavailable">
                        Agent unavailable
                      </SelectItem>
                      <SelectItem value="unavailable">Unavailable</SelectItem>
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
          <AlertTitle>Known scheduling conflicts</AlertTitle>
          <AlertDescription>
            {conflicts.length === 0 ? (
              "None against the buyer window from mock fixtures."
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
          <AlertTitle>Unknown availability</AlertTitle>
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

      <div className="mt-4 rounded-xl border border-border bg-white p-4 property-card-shadow">
        <h2 className="font-semibold">Suggested next actions</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm">
          <li>Verify known windows that overlap the buyer availability.</li>
          <li>
            Keep outside-window homes as conflicts or propose alternatives the
            buyer must explicitly accept.
          </li>
          <li>Request seller approval for unverified showings before confirmation.</li>
          <li>Send a provisional itinerary back to the buyer.</li>
        </ol>

        <div className="mt-4 space-y-2">
          <label className="text-sm font-medium" htmlFor="agent-notes">
            Agent notes / alternative times
          </label>
          <Textarea
            id="agent-notes"
            data-testid="agent-notes"
            value={localNotes}
            onChange={(e) => setLocalNotes(e.target.value)}
            placeholder="e.g. Propose Princess Sunday after 5 PM; Strand pending seller."
            rows={3}
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={verifyAllKnown}
            disabled={alreadyConfirmed}
            data-testid="verify-fixtures"
          >
            <CheckCircle2 className="size-4" />
            Apply mock verifications
          </Button>
          <Button
            type="button"
            onClick={sendItinerary}
            disabled={alreadyConfirmed}
            data-testid="send-itinerary"
            className="bg-hs-teal hover:bg-hs-teal-dark"
          >
            <Send className="size-4" />
            Send itinerary to buyer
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
                  : "Blocked until required approvals are resolved"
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
          >
            View as buyer
          </Button>
        </div>

        {!canConfirm && !alreadyConfirmed ? (
          <p className="mt-2 text-xs text-amber-800">
            Final confirmation stays disabled while required showing approvals
            are unresolved, or while proposed times sit outside the buyer window
            without an explicit exception. Partial itineraries require the buyer
            to accept exclusions.
          </p>
        ) : null}

        {actionMessage ? (
          <p className="mt-3 text-sm text-hs-teal-dark" data-testid="agent-action-message">
            {actionMessage}
          </p>
        ) : null}
      </div>
    </section>
  );
}
