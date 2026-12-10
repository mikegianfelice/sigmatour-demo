"use client";

import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTourStore } from "@/hooks/use-tour-store";
import { getProperty, HOUSE_SIGMA_AGENTS } from "@/lib/fixtures";
import { validatePreferences } from "@/lib/validation";
import type { ContactMethod } from "@/lib/types";

export function TourPreferences() {
  const { state, setBuyerStep, setPreferences } = useTourStore();
  const issues = validatePreferences(state.preferences);
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  const prefs = state.preferences;

  return (
    <section className="mx-auto max-w-3xl px-4 py-6" data-testid="tour-preferences">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="mb-3"
        onClick={() => setBuyerStep("watchlist")}
      >
        <ArrowLeft className="size-4" />
        Back to watched
      </Button>

      <h1 className="text-2xl font-bold">Tour preferences</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {state.selectedPropertyIds.length} propert
        {state.selectedPropertyIds.length === 1 ? "y" : "ies"} selected.
        Defaults are prefilled for a quick demo.
      </p>

      <div className="mt-5 space-y-4 rounded-xl border border-border bg-white p-4 property-card-shadow sm:p-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="preferred-date">Preferred date</Label>
            <Input
              id="preferred-date"
              type="date"
              data-testid="preferred-date"
              value={prefs.preferredDate}
              onChange={(e) =>
                setPreferences({ preferredDate: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="alt-date">Alternative date (optional)</Label>
            <Input
              id="alt-date"
              type="date"
              value={prefs.alternativeDate}
              onChange={(e) =>
                setPreferences({ alternativeDate: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="earliest">Earliest available</Label>
            <Input
              id="earliest"
              type="time"
              data-testid="earliest-time"
              value={prefs.earliestTime}
              onChange={(e) =>
                setPreferences({ earliestTime: e.target.value })
              }
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="latest">Latest available</Label>
            <Input
              id="latest"
              type="time"
              data-testid="latest-time"
              value={prefs.latestTime}
              onChange={(e) => setPreferences({ latestTime: e.target.value })}
            />
          </div>
        </div>

        <div
          className="space-y-3 border-t border-border pt-4"
          data-testid="working-with-agent"
        >
          <Label>Are you currently working with a real estate agent?</Label>
          <RadioGroup
            value={prefs.workingWithAgent ? "yes" : "no"}
            onValueChange={(v) => {
              if (v === "yes") {
                setPreferences({
                  workingWithAgent: true,
                  agentIsHouseSigma: null,
                  houseSigmaAgentId: null,
                });
              } else {
                setPreferences({
                  workingWithAgent: false,
                  agentIsHouseSigma: null,
                  houseSigmaAgentId: null,
                });
              }
            }}
            className="flex flex-wrap gap-4"
            data-testid="working-with-agent-group"
          >
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="yes" data-testid="working-with-agent-yes" />
              Yes
            </label>
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="no" data-testid="working-with-agent-no" />
              No
            </label>
          </RadioGroup>

          {prefs.workingWithAgent ? (
            <div className="space-y-3 rounded-lg bg-muted/40 p-3">
              <Label>Is your agent with HouseSigma?</Label>
              <RadioGroup
                value={
                  prefs.agentIsHouseSigma === null
                    ? ""
                    : prefs.agentIsHouseSigma
                      ? "yes"
                      : "no"
                }
                onValueChange={(v) => {
                  if (v === "yes") {
                    setPreferences({
                      agentIsHouseSigma: true,
                      houseSigmaAgentId: null,
                    });
                  } else {
                    setPreferences({
                      agentIsHouseSigma: false,
                      houseSigmaAgentId: null,
                    });
                  }
                }}
                className="flex flex-wrap gap-4"
                data-testid="agent-housesigma-group"
              >
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem
                    value="yes"
                    data-testid="agent-housesigma-yes"
                  />
                  Yes
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <RadioGroupItem
                    value="no"
                    data-testid="agent-housesigma-no"
                  />
                  No
                </label>
              </RadioGroup>

              {prefs.agentIsHouseSigma === true ? (
                <div className="space-y-2">
                  <Label>Select your HouseSigma agent</Label>
                  <Select
                    value={prefs.houseSigmaAgentId ?? "unset"}
                    onValueChange={(v) =>
                      setPreferences({
                        houseSigmaAgentId: !v || v === "unset" ? null : v,
                      })
                    }
                  >
                    <SelectTrigger data-testid="housesigma-agent">
                      <SelectValue placeholder="Choose an agent" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unset" disabled>
                        Choose an agent
                      </SelectItem>
                      {HOUSE_SIGMA_AGENTS.map((agent) => (
                        <SelectItem key={agent.id} value={agent.id}>
                          {agent.name} · {agent.serviceArea}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              {prefs.agentIsHouseSigma === false ? (
                <p
                  className="text-sm text-muted-foreground"
                  data-testid="outside-agent-hint"
                >
                  We won&apos;t send this as a HouseSigma lead. You can still
                  build a tour plan to share with your agent.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={prefs.flexible}
            onCheckedChange={(v) => setPreferences({ flexible: Boolean(v) })}
          />
          Flexible on timing if the agent proposes alternatives
        </label>

        <div className="space-y-2">
          <Label>Highest-priority property (optional)</Label>
          <Select
            value={prefs.priorityPropertyId ?? "none"}
            onValueChange={(v) =>
              setPreferences({
                priorityPropertyId: !v || v === "none" ? null : v,
              })
            }
          >
            <SelectTrigger data-testid="priority-property">
              <SelectValue placeholder="No priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No priority</SelectItem>
              {state.selectedPropertyIds.map((id) => {
                const p = getProperty(id);
                return (
                  <SelectItem key={id} value={id}>
                    {p?.address ?? id}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Preferred contact method</Label>
          <Select
            value={prefs.contactMethod}
            onValueChange={(v) =>
              setPreferences({ contactMethod: v as ContactMethod })
            }
          >
            <SelectTrigger data-testid="contact-method">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="phone">Phone</SelectItem>
              <SelectItem value="text">Text</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="instructions">Additional instructions</Label>
          <Textarea
            id="instructions"
            data-testid="instructions"
            value={prefs.instructions}
            onChange={(e) => setPreferences({ instructions: e.target.value })}
            rows={3}
          />
        </div>

        {warnings.map((w) => (
          <Alert key={w.code} className="border-amber-300 bg-amber-50">
            <AlertTitle>Soft guardrail</AlertTitle>
            <AlertDescription>
              {w.message}
              {w.suggestion ? ` ${w.suggestion}` : ""}
            </AlertDescription>
          </Alert>
        ))}
        {errors.map((e) => (
          <Alert key={e.code} variant="destructive">
            <AlertTitle>Needs attention</AlertTitle>
            <AlertDescription>{e.message}</AlertDescription>
          </Alert>
        ))}

        <div className="flex flex-wrap gap-2 pt-2">
          <Button
            type="button"
            onClick={() => setBuyerStep("feasibility")}
            disabled={errors.length > 0 || state.selectedPropertyIds.length === 0}
            data-testid="continue-feasibility"
            className="bg-hs-teal hover:bg-hs-teal-dark"
          >
            Review feasibility
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setBuyerStep("watchlist")}
          >
            Change selection
          </Button>
        </div>
      </div>
    </section>
  );
}
