"use client";

import { CheckCircle, MusicNote } from "@phosphor-icons/react";
import { AreaChart } from "@/components/charts/area-chart";
import { Area } from "@/components/charts/area";
import { Grid } from "@/components/charts/grid";
import { cn } from "@/lib/utils";

/* Deterministic stream data for the analytics chart */
const streamData = [
  4200, 5100, 4800, 6400, 7200, 6900, 8600, 9800, 9200, 11400, 12800, 12100,
  14600, 16200, 15400, 18800,
].map((value, index) => ({
  date: new Date(2026, 0, index * 7 + 1),
  streams: value,
}));

const releaseCovers = [
  { from: "oklch(0.65 0.2 300)", to: "oklch(0.5 0.22 260)", title: "Midnight Run", artist: "KIYO" },
  { from: "oklch(0.75 0.16 60)", to: "oklch(0.6 0.2 25)", title: "Golden Hour", artist: "Ayla Reyes" },
  { from: "oklch(0.7 0.15 180)", to: "oklch(0.5 0.18 230)", title: "Deep Water", artist: "North Ave" },
];

function ReleaseCover({
  from,
  to,
  className,
}: {
  from: string;
  to: string;
  className?: string;
}) {
  return (
    <div
      className={cn("relative shrink-0 overflow-hidden rounded-lg", className)}
      style={{ background: `linear-gradient(135deg, ${from}, ${to})` }}
    >
      <MusicNote
        className="absolute right-1.5 bottom-1.5 size-3.5 text-white/70"
        weight="fill"
      />
    </div>
  );
}

/** Illustrative product preview. All figures and catalog rows below are examples. */
export function HeroIllustration({ className }: { className?: string }) {
  return (
    <figure className={cn("min-w-0", className)}>
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium">Example dashboard</span>
        <span>Illustrative data</span>
      </figcaption>
      <div className="overflow-hidden rounded-2xl border border-border bg-card" aria-hidden="true">
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
          <span className="text-sm font-semibold">Your catalog</span>
          <span className="text-xs text-muted-foreground">Streams & releases</span>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs text-muted-foreground">Streams in this example</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">
            {streamData.reduce((total, point) => total + point.streams, 0).toLocaleString("en-US")}
          </p>
          <div className="mt-4">
            <AreaChart data={streamData} aspectRatio="5 / 2" animationDuration={0}>
              <Grid horizontal />
              <Area dataKey="streams" fill="var(--primary)" stroke="var(--primary)" fillOpacity={0.1} strokeWidth={2} />
            </AreaChart>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Illustrative weekly streams</p>
          <div className="mt-6 divide-y divide-border border-t border-border">
            {releaseCovers.slice(0, 2).map((release) => (
              <div key={release.title} className="flex items-center gap-3 py-4 last:pb-0">
                <ReleaseCover from={release.from} to={release.to} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{release.title}</p>
                  <p className="truncate text-xs text-muted-foreground">{release.artist}</p>
                </div>
                <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                  <CheckCircle className="size-4" weight="fill" />Live
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

/** Analytics panel: chart in a dashboard frame */
export function AnalyticsIllustration({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-border bg-card p-6",
        className
      )}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Streams by week</p>
        <span className="text-xs text-muted-foreground">Example data</span>
      </div>
      <div className="mt-4">
        <AreaChart data={streamData} aspectRatio="2 / 1" animationDuration={0}>
          <Grid horizontal />
          <Area
            dataKey="streams"
            fill="var(--primary)"
            stroke="var(--primary)"
            fillOpacity={0.14}
            strokeWidth={2}
          />
        </AreaChart>
      </div>
    </div>
  );
}

/** Release queue rows animating in */
export function ReleaseQueueIllustration({ className }: { className?: string }) {
  const statuses = [
    { label: "Live", tone: "text-emerald-700 bg-emerald-600/10" },
    { label: "In review", tone: "text-amber-600 bg-amber-500/10" },
    { label: "Scheduled", tone: "text-primary bg-primary/10" },
  ];

  return (
    <div
      className={cn(
        "grid gap-3 rounded-2xl border border-border bg-card p-6",
        className
      )}
      aria-hidden="true"
    >
      {releaseCovers.map((release, index) => (
        <div
          key={release.title}
          className="flex items-center gap-3.5 rounded-xl border border-border bg-background px-4 py-3"
        >
          <ReleaseCover
            from={release.from}
            to={release.to}
            className="size-11"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{release.title}</p>
            <p className="truncate text-xs text-muted-foreground">
              {release.artist}
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-xs font-semibold",
              statuses[index].tone
            )}
          >
            {statuses[index].label}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Royalty split bars */
export function RoyaltySplitIllustration({ className }: { className?: string }) {
  const splits = [
    { name: "You", pct: 70, bar: "bg-emerald-600", label: "text-emerald-700" },
    { name: "Producer", pct: 20, bar: "bg-primary", label: "text-primary" },
    { name: "Feature", pct: 10, bar: "bg-primary", label: "text-primary" },
  ];

  return (
    <div
      className={cn(
        "grid gap-5 rounded-2xl border border-border bg-card p-6",
        className
      )}
      aria-hidden="true"
    >
      <p className="text-sm font-semibold">Royalty splits</p>
      {splits.map((split) => (
        <div key={split.name} className="grid gap-2">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-medium">{split.name}</span>
            <span className={cn("font-semibold", split.label)}>{split.pct}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className={cn("h-full rounded-full", split.bar)}
              style={{ width: `${split.pct}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Store delivery grid */
export function StoreGridIllustration({ className }: { className?: string }) {
  const tiles = [
    "Spotify",
    "Apple Music",
    "YouTube",
    "Amazon",
    "Tidal",
    "Deezer",
    "TikTok",
    "Instagram",
    "More stores",
  ];

  return (
    <div
      className={cn(
        "grid grid-cols-3 gap-2.5 rounded-2xl border border-border bg-card p-6",
        className
      )}
      aria-hidden="true"
    >
      {tiles.map((tile, index) => (
        <div
          key={tile}
          className={cn(
            "grid min-h-16 place-items-center rounded-xl border border-border bg-background px-2 py-3 text-center text-xs font-semibold",
            index === tiles.length - 1 && "bg-primary/5 text-primary"
          )}
        >
          {tile}
        </div>
      ))}
    </div>
  );
}

export function FeatureArt({
  kind,
  className,
}: {
  kind: "analytics" | "queue" | "royalty" | "stores";
  className?: string;
}) {
  if (kind === "queue") return <ReleaseQueueIllustration className={className} />;
  if (kind === "royalty") return <RoyaltySplitIllustration className={className} />;
  if (kind === "stores") return <StoreGridIllustration className={className} />;
  return <AnalyticsIllustration className={className} />;
}
