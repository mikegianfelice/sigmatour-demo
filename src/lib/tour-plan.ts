import type { ConflictResolution, FeasibilityResult, TourPreferences } from "./types";
import {
  CONFLICT_ACTION_LABELS,
  getHouseSigmaAgent,
  getProperty,
} from "./fixtures";
import {
  formatDisplayDate,
  minutesToTimeLabel,
  timeStringToMinutes,
} from "./dates";

/** Plain-text tour plan for buyers working with an outside agent. */
export function buildTourPlanText(input: {
  selectedPropertyIds: string[];
  preferences: TourPreferences;
  conflictResolutions: ConflictResolution[];
  feasibility: FeasibilityResult;
}): string {
  const { selectedPropertyIds, preferences, conflictResolutions, feasibility } =
    input;

  const removed = new Set(
    conflictResolutions
      .filter((r) => r.action === "remove")
      .map((r) => r.propertyId)
  );
  const separate = new Set(
    conflictResolutions
      .filter((r) => r.action === "request_separately")
      .map((r) => r.propertyId)
  );
  const included = selectedPropertyIds.filter((id) => !removed.has(id));

  const start = timeStringToMinutes(preferences.earliestTime);
  const end = timeStringToMinutes(preferences.latestTime);
  const windowLabel = `${!Number.isNaN(start) ? minutesToTimeLabel(start) : "?"} – ${
    !Number.isNaN(end) ? minutesToTimeLabel(end) : "?"
  }`;

  const homes = included.flatMap((id) => {
    const p = getProperty(id);
    const address = p ? `${p.address}, ${p.city}` : id;
    const mls = p?.mls ? `MLS ${p.mls}` : "MLS unknown";
    const tag = separate.has(id) ? " (request separately)" : "";
    const link = p?.listingUrl ?? "";
    const head = `- ${address} — ${mls}${tag}`;
    return link ? [head, `  ${link}`] : [head];
  });

  const order =
    feasibility.provisionalOrder.length > 0
      ? feasibility.provisionalOrder
          .map((id) => getProperty(id)?.shortName ?? id)
          .join(" → ")
      : "None";

  const conflicts = feasibility.assessments.filter(
    (a) =>
      a.feasibility === "conflict" ||
      a.feasibility === "unknown_showing" ||
      a.feasibility === "unknown_agent"
  );

  const conflictLines =
    conflicts.length === 0
      ? ["- None flagged"]
      : conflicts.map((c) => {
          const choice = conflictResolutions.find(
            (r) => r.propertyId === c.propertyId
          );
          const choiceLabel = choice
            ? ` — ${CONFLICT_ACTION_LABELS[choice.action]}`
            : "";
          return `- ${c.message}${choiceLabel}`;
        });

  const lines = [
    "SigmaTour — tour plan (for your agent)",
    "Fictional prototype data — nothing was sent to HouseSigma.",
    "",
    "Homes",
    ...homes,
    "",
    "Preferred date",
    `- ${formatDisplayDate(preferences.preferredDate)}`,
    preferences.alternativeDate
      ? `- Alternative: ${formatDisplayDate(preferences.alternativeDate)}`
      : "- Alternative: none",
    "",
    "Time window",
    `- ${windowLabel}${preferences.flexible ? " (flexible)" : ""}`,
    "",
    "Provisional visit order (discussion only)",
    `- ${order}`,
    "",
    "Conflicts & unverified availability",
    ...conflictLines,
  ];

  if (preferences.instructions.trim()) {
    lines.push("", "Notes", preferences.instructions.trim());
  }

  const agent = getHouseSigmaAgent(preferences.houseSigmaAgentId);
  if (preferences.workingWithAgent && preferences.agentIsHouseSigma && agent) {
    lines.push("", "HouseSigma agent", `- ${agent.name} (${agent.serviceArea})`);
  }

  return lines.join("\n");
}

export function isOutsideHouseSigmaAgentPath(
  preferences: TourPreferences
): boolean {
  return (
    preferences.workingWithAgent === true &&
    preferences.agentIsHouseSigma === false
  );
}

export function isHouseSigmaAgentPath(
  preferences: TourPreferences
): boolean {
  return (
    preferences.workingWithAgent === true &&
    preferences.agentIsHouseSigma === true &&
    Boolean(preferences.houseSigmaAgentId)
  );
}
