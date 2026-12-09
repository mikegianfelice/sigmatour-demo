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
  createInitialState,
  createTourRequestDraft,
  loadState,
  makeSubmissionKey,
  saveState,
} from "@/lib/storage";
import { DEMO_SCENARIOS } from "@/lib/scenarios";
import { evaluateFeasibility } from "@/lib/validation";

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
  buyerRespondToProposal: (response: "accept" | "request_changes") => void;
  agentUpdateStatus: (status: TourRequest["status"]) => void;
  agentSetPropertyState: (
    propertyId: string,
    patch: Partial<PropertyAgentState>
  ) => void;
  agentSetNotes: (notes: string) => void;
  agentProposeItinerary: (stops: ItineraryStop[]) => void;
  agentMarkUnavailable: (propertyId: string) => void;
  resetDemo: () => void;
  applyScenario: (scenarioId: string) => void;
  canConfirm: boolean;
}

const TourStoreContext = createContext<TourStoreValue | null>(null);

const ALL_IDS = ["salisbury", "piccadilly", "princess", "strand"];
const EMPTY = createInitialState();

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
  memoryState = next;
  saveState(next);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getServerSnapshot() {
  return EMPTY;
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
        return {
          ...s,
          selectedPropertyIds: exists
            ? s.selectedPropertyIds.filter((x) => x !== id)
            : [...s.selectedPropertyIds, id],
        };
      }),
    [update]
  );

  const selectAll = useCallback(
    () => update((s) => ({ ...s, selectedPropertyIds: [...ALL_IDS] })),
    [update]
  );

  const clearSelection = useCallback(
    () => update((s) => ({ ...s, selectedPropertyIds: [] })),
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

      const now = new Date().toISOString();
      const tourRequest = createTourRequestDraft({
        selectedPropertyIds: s.selectedPropertyIds.filter(
          (id) => !removed.includes(id)
        ),
        preferences: s.preferences,
        conflictResolutions: s.conflictResolutions,
        excludedPropertyIds: removed,
        separatelyScheduledIds: separate,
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
    (response: "accept" | "request_changes") => {
      update((s) => {
        if (!s.tourRequest) return s;
        if (response === "request_changes") {
          return {
            ...s,
            tourRequest: {
              ...s.tourRequest,
              status: "under_review",
              updatedAt: new Date().toISOString(),
              agentNotes:
                (s.tourRequest.agentNotes
                  ? s.tourRequest.agentNotes + "\n"
                  : "") +
                "Buyer declined the proposed alternative and requested changes.",
            },
          };
        }

        const unresolvedApprovals = Object.entries(
          s.tourRequest.agentPropertyState
        ).filter(([, v]) =>
          ["pending", "seller_approval_needed"].includes(v.verification)
        );
        const unavailable = Object.entries(
          s.tourRequest.agentPropertyState
        ).filter(([, v]) =>
          ["unavailable", "agent_unavailable"].includes(v.verification)
        );
        const included = s.tourRequest.selectedPropertyIds.filter(
          (id) =>
            !s.tourRequest!.excludedPropertyIds.includes(id) &&
            !s.tourRequest!.separatelyScheduledIds.includes(id) &&
            !unavailable.some(([pid]) => pid === id)
        );

        if (unresolvedApprovals.some(([id]) => included.includes(id))) {
          return s;
        }

        return {
          ...s,
          tourRequest: {
            ...s.tourRequest,
            status: "confirmed",
            buyerAcceptedPartial:
              unavailable.length > 0 ||
              s.tourRequest.excludedPropertyIds.length > 0 ||
              s.tourRequest.separatelyScheduledIds.length > 0,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [update]
  );

  const agentUpdateStatus = useCallback(
    (status: TourRequest["status"]) => {
      update((s) => {
        if (!s.tourRequest) return s;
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
              [propertyId]: { ...current, ...patch },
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

  const agentMarkUnavailable = useCallback(
    (propertyId: string) => {
      agentSetPropertyState(propertyId, {
        verification: "unavailable",
        notes: "Marked unavailable by agent (simulated).",
      });
    },
    [agentSetPropertyState]
  );

  const resetDemo = useCallback(() => {
    clearState();
    memoryState = createInitialState();
    emit();
  }, []);

  const applyScenario = useCallback((scenarioId: string) => {
    const scenario = DEMO_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) return;
    writeState(scenario.apply());
  }, []);

  const canConfirm = useMemo(() => {
    const req = state.tourRequest;
    if (!req || !req.proposedItinerary?.length) return false;
    const itineraryIds = new Set(
      req.proposedItinerary.map((s) => s.propertyId)
    );
    for (const id of itineraryIds) {
      const v = req.agentPropertyState[id]?.verification;
      if (
        !v ||
        v === "pending" ||
        v === "seller_approval_needed" ||
        v === "unavailable" ||
        v === "agent_unavailable"
      ) {
        return false;
      }
    }
    return true;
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
    agentMarkUnavailable,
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
