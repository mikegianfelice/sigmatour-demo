"use client";

import { useMemo } from "react";
import { getProperty } from "@/lib/fixtures";
import { assetPath } from "@/lib/paths";
import {
  estimateTourTimeBreakdown,
  formatVisitLeg,
  projectToVisitMap,
  VISIT_MAP,
} from "@/lib/visit-map";

interface VisitOrderMapProps {
  order: string[];
}

export function VisitOrderMap({ order }: VisitOrderMapProps) {
  const breakdown = useMemo(() => estimateTourTimeBreakdown(order), [order]);

  const pins = useMemo(
    () =>
      order.map((id, index) => {
        const property = getProperty(id);
        if (!property) return null;
        const point = projectToVisitMap(property.latitude, property.longitude);
        return {
          id,
          index: index + 1,
          name: property.shortName,
          x: point.x,
          y: point.y,
        };
      }).filter((p): p is NonNullable<typeof p> => p != null),
    [order]
  );

  const linePoints = pins.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <div className="mt-3 space-y-3" data-testid="visit-order-map">
      <div className="overflow-hidden rounded-lg border border-border bg-[#f2efe9]">
        <div
          className="relative w-full max-w-full"
          style={{ aspectRatio: `${VISIT_MAP.width} / ${VISIT_MAP.height}` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- static offline basemap */}
          <img
            src={assetPath(VISIT_MAP.imagePath)}
            alt="Street map of the selected East G homes"
            className="absolute inset-0 h-full w-full object-cover"
            width={VISIT_MAP.width}
            height={VISIT_MAP.height}
            draggable={false}
          />
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox={`0 0 ${VISIT_MAP.width} ${VISIT_MAP.height}`}
            role="img"
            aria-label="Provisional visit order on the map"
          >
            {pins.length > 1 ? (
              <polyline
                points={linePoints}
                fill="none"
                stroke="#0f766e"
                strokeWidth={6}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.9}
              />
            ) : null}
            {pins.map((pin) => (
              <g key={pin.id} transform={`translate(${pin.x} ${pin.y})`}>
                <title>{`Stop ${pin.index}: ${pin.name}`}</title>
                <circle
                  r={18}
                  fill="#0f766e"
                  stroke="#ffffff"
                  strokeWidth={4}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#ffffff"
                  fontSize={16}
                  fontWeight={700}
                  fontFamily="system-ui, sans-serif"
                >
                  {pin.index}
                </text>
              </g>
            ))}
          </svg>
          {/* Accessible pin labels mirrored for screen readers / test hooks */}
          <ul className="sr-only">
            {pins.map((pin) => (
              <li key={`a11y-${pin.id}`}>
                Stop {pin.index}: {pin.name}
              </li>
            ))}
          </ul>
          {pins.map((pin) => (
            <span
              key={`pin-${pin.id}`}
              data-testid={`visit-pin-${pin.id}`}
              data-stop={pin.index}
              className="pointer-events-none absolute size-0 overflow-hidden"
              style={{
                left: `${(pin.x / VISIT_MAP.width) * 100}%`,
                top: `${(pin.y / VISIT_MAP.height) * 100}%`,
              }}
              aria-label={`Stop ${pin.index}: ${pin.name}`}
            />
          ))}
        </div>
        <p className="border-t border-border/60 px-3 py-1.5 text-[11px] text-muted-foreground">
          ©{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-foreground"
          >
            OpenStreetMap contributors
          </a>
        </p>
      </div>

      {breakdown.legs.length > 0 ? (
        <ul className="space-y-1 text-sm" data-testid="visit-order-legs">
          {breakdown.legs.map((leg) => (
            <li key={`${leg.fromId}-${leg.toId}`}>{formatVisitLeg(leg)}</li>
          ))}
        </ul>
      ) : null}

      <p className="text-sm" data-testid="visit-order-totals">
        Total: {breakdown.drivingMinutes} min driving +{" "}
        {breakdown.viewingMinutes} min viewing = {breakdown.totalMinutes} min
      </p>

      <p className="text-xs text-muted-foreground" data-testid="visit-order-caption">
        Lines show visit order, not the driving route. Drive times are estimates
        without traffic.
      </p>
    </div>
  );
}
