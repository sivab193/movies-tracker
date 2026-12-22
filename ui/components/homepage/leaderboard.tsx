"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { SectionHeading } from "@/components/homepage/section-heading"
import { getLeaderboard } from "@/services/api"

type LeaderRow = {
  rank: number
  handle: string
  watches: number
  seconds: number
  hours: string
}

type LeaderboardEntry = {
  customUrl?: string | null
  displayName: string
  totalRuntimeSeconds: number
  totalMoviesWatched: number
}

function formatHours(seconds: number) {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

/** Act 4, the Leaderboard. Live top 4 from the same data as /leaderboard. Seconds tick live, one per second. */
export function Leaderboard() {
  const [elapsed, setElapsed] = useState(0)
  const [rows, setRows] = useState<LeaderRow[] | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setElapsed((value) => value + 1), 1000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let cancelled = false

    getLeaderboard()
      .then((entries: LeaderboardEntry[]) => {
        if (cancelled) return
        setRows(
          entries.slice(0, 4).map((entry, index) => ({
            rank: index + 1,
            handle: entry.customUrl ? `@${entry.customUrl}` : entry.displayName,
            watches: entry.totalMoviesWatched,
            seconds: entry.totalRuntimeSeconds,
            hours: formatHours(entry.totalRuntimeSeconds),
          }))
        )
      })
      .catch(() => {
        if (!cancelled) setRows([])
      })

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8" aria-label="Leaderboard">
      <SectionHeading
        chip="Rank"
        label="Chrono-Standings"
        title="Ranked by seconds, not vibes."
        description="Real-time rankings calculated from exact runtime seconds. An hour of Oppenheimer outranks an hour of anything shorter. Because it is."
      />

      {rows === null ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-[76px] animate-pulse border border-border bg-card sm:h-[84px]" />
          ))}
        </div>
      ) : rows.length > 0 ? (
      <ol className="flex flex-col gap-3">
        {rows.map((row) => (
          <li
            key={row.handle}
            className="flex items-center gap-4 border border-border bg-card p-4 sm:p-5"
          >
            <span
              className={cn(
                "w-10 shrink-0 text-2xl font-bold sm:text-3xl",
                row.rank === 1 ? "text-primary" : "text-muted-foreground"
              )}
              aria-label={`Rank ${row.rank}`}
            >
              #{row.rank}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-lg font-bold sm:text-xl">{row.handle}</span>
              <span className="mt-0.5 block font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                {row.watches === -1 ? "Watch count hidden" : `${row.watches} watches logged`}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-mono text-base font-bold tabular-nums sm:text-lg">
                {(row.seconds + elapsed).toLocaleString()}s
              </span>
              <span className="mt-0.5 block font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                {row.hours}
              </span>
            </span>
          </li>
        ))}
      </ol>
      ) : null}

      <div className="mt-6">
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
        >
          View the full leaderboard
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}
