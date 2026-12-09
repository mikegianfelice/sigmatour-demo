"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type {
  AppState,
  AppView,
  BuyerStep,
  ConflictResolution,
  ItineraryStop,
  PropertyAgentState,
  TourPreferences,
  TourRequest,
} from "@/lib/types";
import {
  clearState,
  createGuidedDemoState,
  createTourRequestDraft,
  loadState,
  makeSubmissionKey,
  saveState,
} from "@/lib/storage";
import { DEMO_SCENARIOS } from "@/lib/scenarios";
import { evaluateFeasibility } from "@/lib/validation";
import {
  coerceAvailabilityPatch,
  evaluateCanConfirm,
  isPartialConfirmation,
  outsideWindowStops,
} from "@/lib/confirmation";
import { setShowingOverrides } from "@/lib/fixtures";
import { preferencesAfterSelectionChange } from "@/lib/selection-sync";

interface TourStoreValue {
  state: AppState;
  hydrated: boolean;
  setView: (view: AppView) => void;
  setBuyerStep: (step: BuyerStep) => void;
  toggleProperty: (id: string) => void;
  selectAll: () => void;
  clearSelection: () => void;
  setPreferences: (patch: Partial<TourPreferences>) => void;
  setConflictResolution: (resolution: ConflictResolution) => void;
  clearConflictResolutions: () => void;
  submitRequest: () => { ok: boolean; reason?: string };
  cancelRequest: () => void;
  buyerRespondToProposal: (
    response: "accept" | "request_changes",
    options?: {
      note?: string;
      acceptOutsideWindowIds?: string[];
    }
  ) => { ok: boolean; reason?: string };
  agentUpdateStatus: (status: TourRequest["status"]) => void;
  agentSetPropertyState: (
    propertyId: string,
    patch: Partial<PropertyAgentState>
  ) => void;
  agentSetNotes: (notes: string) => void;
  agentProposeItinerary: (stops: ItineraryStop[]) => void;
  resetDemo: () => void;
  applyScenario: (scenarioId: string) => void;
  canConfirm: boolean;
}

const TourStoreContext = createContext<TourStoreValue | null>(null);

const ALL_IDS = ["salisbury", "piccadilly", "princess", "strand"];

/**
 * Stable SSR/SSG snapshot — no "today"-dependent dates — so static export
 * HTML hydrates without mismatches against the visitor's local weekend.
 */
const SERVER_SNAPSHOT: AppState = {
  view: "buyer",
  buyerStep: "watchlist",
  selectedPropertyIds: [],
  preferences: {
    preferredDate: "",
    earliestTime: "10:00",
    latestTime: "16:00",
    alternativeDate: "",
    flexible: false,
    priorityPropertyId: null,
    instructions: "",
    contactMethod: "email",
    workingWithAgent: false,
    agentIsHouseSigma: null,
    houseSigmaAgentId: null,
  },
  conflictResolutions: [],
  tourRequest: null,
  demoScenario: null,
  showingOverrides: null,
};

let memoryState: AppState | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function readState(): AppState {
  if (memoryState) return memoryState;
  memoryState = loadState();
  return memoryState;
}

function writeState(next: AppState) {
  setShowingOverrides(next.showingOverrides);
  memoryState = next;
  saveState(next);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getServerSnapshot() {
  return SERVER_SNAPSHOT;
}

export function TourStoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, readState, getServerSnapshot);
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  const update = useCallback((updater: (prev: AppState) => AppState) => {
    writeState(updater(readState()));
  }, []);

  const setView = useCallback(
    (view: AppView) => update((s) => ({ ...s, view })),
    [update]
  );

  const setBuyerStep = useCallback(
    (buyerStep: BuyerStep) => update((s) => ({ ...s, buyerStep })),
    [update]
  );

  const toggleProperty = useCallback(
    (id: string) =>
      update((s) => {
        const exists = s.selectedPropertyIds.includes(id);
        const selectedPropertyIds = exists
          ? s.selectedPropertyIds.filter((x) => x !== id)
          : [...s.selectedPropertyIds, id];
        const preferences = exists
          ? preferencesAfterSelectionChange(s.preferences, selectedPropertyIds, [
              id,
            ])
          : s.preferences;
        return {
          ...s,
          selectedPropertyIds,
          preferences,
        };
      }),
    [update]
  );

  const selectAll = useCallback(
    () => update((s) => ({ ...s, selectedPropertyIds: [...ALL_IDS] })),
    [update]
  );

  const clearSelection = useCallback(
    () =>
      update((s) => ({
        ...s,
        selectedPropertyIds: [],
        preferences: preferencesAfterSelectionChange(
          s.preferences,
          [],
          s.selectedPropertyIds
        ),
      })),
    [update]
  );

  const setPreferences = useCallback(
    (patch: Partial<TourPreferences>) =>
      update((s) => ({
        ...s,
        preferences: { ...s.preferences, ...patch },
      })),
    [update]
  );

  const setConflictResolution = useCallback(
    (resolution: ConflictResolution) =>
      update((s) => {
        const others = s.conflictResolutions.filter(
          (r) => r.propertyId !== resolution.propertyId
        );
        return {
          ...s,
          conflictResolutions: [...others, resolution],
        };
      }),
    [update]
  );

  const clearConflictResolutions = useCallback(
    () => update((s) => ({ ...s, conflictResolutions: [] })),
    [update]
  );

  const submitRequest = useCallback((): { ok: boolean; reason?: string } => {
    let result: { ok: boolean; reason?: string } = { ok: true };
    update((s) => {
      if (
        s.preferences.workingWithAgent &&
        s.preferences.agentIsHouseSigma === false
      ) {
        result = {
          ok: false,
          reason:
            "This plan is for your outside agent — HouseSigma will not send a request.",
        };
        return s;
      }

      const feasibility = evaluateFeasibility(
        s.selectedPropertyIds,
        s.preferences,
        s.conflictResolutions
      );
      if (!feasibility.canProceed) {
        result = {
          ok: false,
          reason: "Fix validation errors before submitting.",
        };
        return s;
      }

      const key = makeSubmissionKey(s.selectedPropertyIds, s.preferences);
      if (
        s.tourRequest &&
        s.tourRequest.submissionKey === key &&
        s.tourRequest.status !== "cancelled" &&
        s.tourRequest.status !== "draft"
      ) {
        result = {
          ok: false,
          reason:
            "An identical request was already submitted. Change preferences or selection to submit again, or continue in Request status.",
        };
        return s;
      }

      const removed = s.conflictResolutions
        .filter((r) => r.action === "remove")
        .map((r) => r.propertyId);
      const separate = s.conflictResolutions
        .filter((r) => r.action === "request_separately")
        .map((r) => r.propertyId);

      // Persist implicit keep_for_agent choices for flagged conflicts / unknowns
      const conflictResolutions = [...s.conflictResolutions];
      for (const a of feasibility.assessments) {
        if (
          a.feasibility !== "conflict" &&
          a.feasibility !== "unknown_showing"
        ) {
          continue;
        }
        if (conflictResolutions.some((r) => r.propertyId === a.propertyId)) {
          continue;
        }
        conflictResolutions.push({
          propertyId: a.propertyId,
          action: "keep_for_agent",
        });
      }

      const now = new Date().toISOString();
      const tourRequest = createTourRequestDraft({
        selectedPropertyIds: s.selectedPropertyIds.filter(
          (id) => !removed.includes(id)
        ),
        preferences: s.preferences,
        conflictResolutions,
        excludedPropertyIds: removed,
        separatelyScheduledIds: separate,
        provisionalOrder: feasibility.provisionalOrder,
        status: "requested",
        submissionKey: key,
        lastSubmittedAt: now,
      });

      result = { ok: true };
      return {
        ...s,
        tourRequest,
        buyerStep: "status",
      };
    });
    return result;
  }, [update]);

  const cancelRequest = useCallback(() => {
    update((s) => {
      if (!s.tourRequest) return s;
      return {
        ...s,
        tourRequest: {
          ...s.tourRequest,
          status: "cancelled",
          updatedAt: new Date().toISOString(),
        },
      };
    });
  }, [update]);

  const buyerRespondToProposal = useCallback(
    (
      response: "accept" | "request_changes",
      options?: {
        note?: string;
        acceptOutsideWindowIds?: string[];
      }
    ): { ok: boolean; reason?: string } => {
      let result: { ok: boolean; reason?: string } = { ok: true };
      update((s) => {
        if (!s.tourRequest) {
          result = { ok: false, reason: "No request" };
          return s;
        }
        if (response === "request_changes") {
          const note = (options?.note ?? "").trim();
          if (!note) {
            result = {
              ok: false,
              reason: "Add a short note describing what should change.",
            };
            return s;
          }
          const stamped = `Buyer change request: ${note}`;
          result = { ok: true };
          return {
            ...s,
            tourRequest: {
              ...s.tourRequest,
              status: "under_review",
              updatedAt: new Date().toISOString(),
              buyerChangeRequestNote: note,
              agentNotes:
                (s.tourRequest.agentNotes
                  ? s.tourRequest.agentNotes + "\n"
                  : "") + stamped,
            },
          };
        }

        const acceptOutside = options?.acceptOutsideWindowIds ?? [];
        const confirmCheck = evaluateCanConfirm(s.tourRequest, {
          acceptOutsideWindowIds: acceptOutside,
        });
        if (!confirmCheck.ok) {
          result = confirmCheck;
          return s;
        }

        const outside = outsideWindowStops(
          s.tourRequest.proposedItinerary,
          s.tourRequest.preferences
        );
        const outsideIds = outside.map((s) => s.propertyId);
        const missingAcceptance = outsideIds.filter(
          (id) => !acceptOutside.includes(id)
        );
        if (missingAcceptance.length > 0) {
          result = {
            ok: false,
            reason:
              "Accept the outside-window exception for proposed times beyond your availability, or ask the agent to revise.",
          };
          return s;
        }

        const nextRequest: TourRequest = {
          ...s.tourRequest,
          status: "confirmed",
          buyerAcceptedOutsideWindowIds: [
            ...new Set([
              ...(s.tourRequest.buyerAcceptedOutsideWindowIds ?? []),
              ...acceptOutside,
            ]),
          ],
          buyerAcceptedPartial: false,
          updatedAt: new Date().toISOString(),
        };
        nextRequest.buyerAcceptedPartial = isPartialConfirmation(nextRequest);

        result = { ok: true };
        return {
          ...s,
          tourRequest: nextRequest,
        };
      });
      return result;
    },
    [update]
  );

  const agentUpdateStatus = useCallback(
    (status: TourRequest["status"]) => {
      update((s) => {
        if (!s.tourRequest) return s;
        if (s.tourRequest.status === "confirmed" && status === "confirmed") {
          return s;
        }
        if (status === "confirmed") {
          const check = evaluateCanConfirm(s.tourRequest);
          if (!check.ok) return s;
          const next: TourRequest = {
            ...s.tourRequest,
            status: "confirmed",
            buyerAcceptedPartial: isPartialConfirmation(s.tourRequest),
            updatedAt: new Date().toISOString(),
          };
          next.buyerAcceptedPartial = isPartialConfirmation(next);
          return { ...s, tourRequest: next };
        }
        return {
          ...s,
          tourRequest: {
            ...s.tourRequest,
            status,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [update]
  );

  const agentSetPropertyState = useCallback(
    (propertyId: string, patch: Partial<PropertyAgentState>) => {
      update((s) => {
        if (!s.tourRequest) return s;
        const current = s.tourRequest.agentPropertyState[propertyId] ?? {
          verification: "pending" as const,
        };
        const coerced = coerceAvailabilityPatch(
          propertyId,
          patch,
          s.tourRequest.preferences,
          current,
          s.tourRequest.agentPropertyState
        );
        return {
          ...s,
          tourRequest: {
            ...s.tourRequest,
            status:
              s.tourRequest.status === "requested"
                ? "under_review"
                : s.tourRequest.status,
            agentPropertyState: {
              ...s.tourRequest.agentPropertyState,
              [propertyId]: { ...current, ...coerced },
            },
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [update]
  );

  const agentSetNotes = useCallback(
    (agentNotes: string) => {
      update((s) => {
        if (!s.tourRequest) return s;
        return {
          ...s,
          tourRequest: {
            ...s.tourRequest,
            agentNotes,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [update]
  );

  const agentProposeItinerary = useCallback(
    (stops: ItineraryStop[]) => {
      update((s) => {
        if (!s.tourRequest) return s;
        return {
          ...s,
          tourRequest: {
            ...s.tourRequest,
            proposedItinerary: stops,
            status: "changes_proposed",
            updatedAt: new Date().toISOString(),
          },
          buyerStep: "status",
        };
      });
    },
    [update]
  );

  const resetDemo = useCallback(() => {
    clearState();
    memoryState = createGuidedDemoState();
    saveState(memoryState);
    emit();
  }, []);

  const applyScenario = useCallback((scenarioId: string) => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    writeState(scenario.apply());
  }, []);

  const canConfirm = useMemo(() => {
    return evaluateCanConfirm(state.tourRequest).ok;
  }, [state.tourRequest]);

  const value: TourStoreValue = {
    state,
    hydrated,
    setView,
    setBuyerStep,
    toggleProperty,
    selectAll,
    clearSelection,
    setPreferences,
    setConflictResolution,
    clearConflictResolutions,
    submitRequest,
    cancelRequest,
    buyerRespondToProposal,
    agentUpdateStatus,
    agentSetPropertyState,
    agentSetNotes,
    agentProposeItinerary,
    resetDemo,
    applyScenario,
    canConfirm,
  };

  return (
    <TourStoreContext.Provider value={value}>
      {children}
    </TourStoreContext.Provider>
  );
}

export function useTourStore() {
  const ctx = useContext(TourStoreContext);
  if (!ctx) throw new Error("useTourStore must be used within TourStoreProvider");
  return ctx;
}
