"use client";

import { useState } from "react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useTourStore } from "@/hooks/use-tour-store";
import { getProperty } from "@/lib/fixtures";
import { parseNaturalLanguage } from "@/lib/nl-parser";
import { validatePreferences } from "@/lib/validation";
import type { ContactMethod } from "@/lib/types";

export function TourPreferences() {
  const { state, setBuyerStep, setPreferences } = useTourStore();
  const [parseMessage, setParseMessage] = useState<string | null>(null);
  const [parseOk, setParseOk] = useState(false);
  const issues = validatePreferences(state.preferences);
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");

  const applyParse = () => {
    const result = parseNaturalLanguage(state.preferences.naturalLanguageInput);
    setParseOk(result.understood);
    setParseMessage(result.message);
    if (!result.understood) return;
    setPreferences({
      ...(result.preferredDate ? { preferredDate: result.preferredDate } : {}),
      ...(result.earliestTime ? { earliestTime: result.earliestTime } : {}),
      ...(result.latestTime ? { latestTime: result.latestTime } : {}),
      ...(result.flexible != null ? { flexible: result.flexible } : {}),
      ...(result.priorityPropertyId !== undefined
        ? { priorityPropertyId: result.priorityPropertyId }
        : {}),
      ...(result.instructions
        ? { instructions: result.instructions }
        : {}),
    });
  };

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
        <div className="space-y-2">
          <Label htmlFor="nl-input" className="flex items-center gap-1.5">
            <Sparkles className="size-4 text-hs-teal" />
            Optional natural-language input
          </Label>
          <Textarea
            id="nl-input"
            data-testid="nl-input"
            placeholder='e.g. "I can see these homes Saturday between 10 and 4, but Salisbury is my favourite."'
            value={state.preferences.naturalLanguageInput}
            onChange={(e) =>
              setPreferences({ naturalLanguageInput: e.target.value })
            }
            rows={3}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={applyParse}
              data-testid="parse-nl"
            >
              Parse expression
            </Button>
            <p className="text-xs text-muted-foreground">
              Optional shortcut that fills the form from a short phrase (not AI).
            </p>
          </div>
          {parseMessage ? (
            <Alert
              className={
                parseOk
                  ? "border-hs-teal/40 bg-hs-teal-soft"
                  : "border-amber-300 bg-amber-50"
              }
            >
              <AlertTitle>
                {parseOk ? "Extracted for review" : "Could not parse"}
              </AlertTitle>
              <AlertDescription>{parseMessage}</AlertDescription>
            </Alert>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="preferred-date">Preferred date</Label>
            <Input
              id="preferred-date"
              type="date"
              data-testid="preferred-date"
              value={state.preferences.preferredDate}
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
              value={state.preferences.alternativeDate}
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
              value={state.preferences.earliestTime}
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
              value={state.preferences.latestTime}
              onChange={(e) => setPreferences({ latestTime: e.target.value })}
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={state.preferences.flexible}
            onCheckedChange={(v) => setPreferences({ flexible: Boolean(v) })}
          />
          Flexible on timing if the agent proposes alternatives
        </label>

        <div className="space-y-2">
          <Label>Highest-priority property (optional)</Label>
          <Select
            value={state.preferences.priorityPropertyId ?? "none"}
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
            value={state.preferences.contactMethod}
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
            value={state.preferences.instructions}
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
