"use client";

import {
  Bath,
  BedDouble,
  Calendar,
  Car,
  MoreVertical,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { Property } from "@/lib/types";
import { formatCurrency } from "@/lib/dates";
import { assetPath } from "@/lib/paths";
import { cn } from "@/lib/utils";

interface PropertyCardProps {
  property: Property;
  selected?: boolean;
  onToggle?: (id: string) => void;
  selectable?: boolean;
  compact?: boolean;
  badge?: string;
}

export function PropertyCard({
  property,
  selected = false,
  onToggle,
  selectable = true,
  compact = false,
  badge,
}: PropertyCardProps) {
  return (
    <article
      data-testid={`property-card-${property.id}`}
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-white property-card-shadow transition",
        selected && "property-card-shadow-selected border-hs-teal",
        selectable && "cursor-pointer"
      )}
      onClick={() => selectable && onToggle?.(property.id)}
      onKeyDown={(e) => {
        if (!selectable) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle?.(property.id);
        }
      }}
      role={selectable ? "checkbox" : undefined}
      aria-checked={selectable ? selected : undefined}
      tabIndex={selectable ? 0 : undefined}
    >
      <div className={cn("relative", compact ? "h-36" : "h-48")}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static GH Pages needs explicit basePath */}
        <img
          src={assetPath(property.image)}
          alt={`Photo of ${property.address}`}
          className="absolute inset-0 h-full w-full object-cover"
        />
        {selectable ? (
          <div
            className="absolute left-3 top-3 z-10"
            onClick={(e) => e.stopPropagation()}
          >
            <Checkbox
              checked={selected}
              onCheckedChange={() => onToggle?.(property.id)}
              aria-label={`Select ${property.address}`}
              className="size-5 border-2 border-white bg-white/90 data-[state=checked]:border-hs-teal data-[state=checked]:bg-hs-teal"
            />
          </div>
        ) : null}
        <button
          type="button"
          className="absolute right-3 top-3 rounded-md bg-black/35 p-1.5 text-white"
          aria-label="Listing menu unavailable in prototype"
          title="Listing menu is not available in this prototype"
          onClick={(e) => {
            e.stopPropagation();
          }}
        >
          <MoreVertical className="size-4" aria-hidden />
        </button>
        <div className="absolute bottom-3 left-3 rounded-md bg-[#c5eef2] px-2 py-0.5 text-xs font-semibold text-[#007a84]">
          {property.statusLabel}
        </div>
        {badge ? (
          <div className="absolute bottom-3 right-3 rounded-md bg-hs-teal px-2 py-0.5 text-xs font-semibold text-white">
            {badge}
          </div>
        ) : selected ? (
          <div className="absolute bottom-3 right-3 rounded-md bg-hs-teal px-2 py-0.5 text-xs font-semibold text-white">
            Selected
          </div>
        ) : null}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/40 to-transparent px-3 pb-1.5 pt-8">
          <p className="truncate text-[10px] text-white/85">
            {property.brokerage}
          </p>
        </div>
      </div>

      <div className="space-y-2 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm">
            Listed:{" "}
            <span className="font-bold text-hs-teal">
              {formatCurrency(property.price)}
            </span>
          </p>
          <p className="shrink-0 text-sm text-muted-foreground">
            {property.daysAgo} day{property.daysAgo === 1 ? "" : "s"} ago
          </p>
        </div>

        <h3 className="text-base font-bold leading-snug text-foreground">
          {property.address} , {property.city} - {property.neighbourhood}
        </h3>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-foreground/80">
          <span className="inline-flex items-center gap-1">
            <Calendar className="size-3.5 text-muted-foreground" />
            List: {property.listedDate}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="size-3.5 text-muted-foreground" />
            End:
          </span>
        </div>

        <p className="text-sm">{property.propertyType}</p>

        <div className="flex items-center gap-4 text-sm font-medium">
          <span className="inline-flex items-center gap-1.5">
            <BedDouble className="size-4 text-hs-teal" />
            {property.beds}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Bath className="size-4 text-hs-teal" />
            {property.baths}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Car className="size-4 text-hs-teal" />
            {property.parking}
          </span>
        </div>

        <div className="border-t border-border pt-2 text-[11px] uppercase tracking-wide text-muted-foreground">
          {property.brokerage} · MLS# {property.mls}
        </div>
        <p className="text-[10px] text-muted-foreground">
          {property.fictionalDisclaimer}
        </p>
      </div>
    </article>
  );
}
