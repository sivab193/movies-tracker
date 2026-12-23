"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getMovies } from "@/services/api"
import { bookingHtmlToText, parseBookingText, type BookingDraft } from "@/lib/bookmyshow-import"
import { localToday } from "@/lib/watch-date"

type Movie = { id: string; title: string; year?: number; imdbId?: string; posterUrl?: string }
export type ReviewedBooking = BookingDraft & { movie: Movie }
type ReviewRow = BookingDraft & { key: string; selected: boolean; candidates: Movie[]; movieId: string }

export function BookMyShowImport({ onImport, onBusyChange }: { onImport: (rows: ReviewedBooking[]) => void; onBusyChange: (busy: boolean) => void }) {
  const [source, setSource] = useState("")
  const [rows, setRows] = useState<ReviewRow[]>([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const lock = useRef(false)
  const patch = (key: string, changes: Partial<ReviewRow>) => setRows(current => current.map(row => row.key === key ? { ...row, ...changes } : row))
  const run = async (action: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true; setBusy(true); onBusyChange(true)
    try { await action() } catch { setStatus("Could not read or match this input. Try again, or paste and correct the extracted text below.") }
    finally { lock.current = false; setBusy(false); onBusyChange(false) }
  }
  const candidatesFor = async (title: string): Promise<Movie[]> => title.trim().length >= 2 ? (await getMovies(0, 12, "", title.trim()))?.movies || [] : []
  const review = () => run(async () => {
    if (source.length > 1024 * 1024) { setStatus("Paste up to 1 MB of booking HTML or text at a time."); return }
    const text = /<\/?[a-z][\s\S]*>/i.test(source) ? bookingHtmlToText(source) : source
    const drafts = parseBookingText(text)
    if (!drafts.length) { setStatus("No show dates found. Use booking details containing a title and a date such as Tue, 25 Aug 2026 | 3:30 PM. You can correct the text below."); return }
    if (drafts.length > 100) { setStatus("Import up to 100 bookings at a time."); return }
    const next: ReviewRow[] = []
    for (const draft of drafts) {
      let candidates: Movie[] = []
      try { candidates = await candidatesFor(draft.title) } catch { /* Keep unmatched bookings for manual correction. */ }
      next.push({ ...draft, key: crypto.randomUUID(), selected: draft.date <= localToday(), candidates, movieId: "" })
    }
    setRows(next)
    setStatus(`Found ${next.length} bookings. Choose the correct movie for each. Future bookings are deselected. No watches have been saved.`)
  })
  const upload = (file: File) => run(async () => {
    if (file.size > 10 * 1024 * 1024) { setStatus("Choose a file smaller than 10 MB."); return }
    setRows([])
    setSource("")
    if (/\.(html?|txt)$/i.test(file.name)) { setSource(await file.text()); setStatus("File loaded. Extract bookings to review them."); return }
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { setStatus("Choose PNG, JPEG, WebP, HTML or text."); return }
    setStatus("Loading screenshot reader…")
    const { createWorker } = await import("tesseract.js")
    const worker = await createWorker("eng", 1, { logger: message => {
      if (message.status === "recognizing text") setStatus(`Reading screenshot… ${Math.round(message.progress * 100)}%`)
    } })
    try {
      const result = await worker.recognize(file)
      setSource(result.data.text)
      setStatus("Screenshot read. Correct any text errors, then extract bookings. English text is supported.")
    } finally { await worker.terminate() }
  })
  const selected = rows.filter(row => row.selected)
  const valid = selected.length > 0 && selected.every(row => row.candidates.some(movie => movie.id === row.movieId) && row.date && row.date <= localToday())
  return <div className="space-y-3 rounded-lg border p-4">
    <p className="font-medium">Import BookMyShow bookings</p>
    <p className="text-sm text-muted-foreground">Upload booking screenshots or saved HTML, or paste HTML below. Screenshots are read on your device; the reader downloads OCR files on first use. Only movie search terms are sent to MediaVerse. Booking IDs, seats and payment details are excluded. Costs are left blank because a booking may include several tickets.</p>
    <Label htmlFor="bms-file">Screenshot or HTML file (up to 10 MB)</Label>
    <Input id="bms-file" type="file" accept="image/png,image/jpeg,image/webp,.html,.htm,.txt" disabled={busy} onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file); event.target.value = "" }} />
    <Label htmlFor="bms-source">HTML or extracted screenshot text</Label>
    <textarea id="bms-source" className="w-full rounded-md border bg-background p-3 text-sm" rows={5} value={source} disabled={busy} onChange={event => { setSource(event.target.value); setRows([]) }} />
    <Button type="button" disabled={busy || !source.trim()} onClick={review}>{busy ? "Reading / matching…" : "Extract bookings"}</Button>
    <p role="status" className="text-sm text-muted-foreground">{status}</p>
    {rows.length > 0 && <fieldset disabled={busy} className="space-y-3">
      <legend className="font-medium">Review bookings — uncheck any you didn’t attend</legend>
      <div className="flex gap-2"><Button type="button" size="sm" variant="outline" onClick={() => setRows(current => current.map(row => ({ ...row, selected: row.date <= localToday() })))}>Select past bookings</Button><Button type="button" size="sm" variant="ghost" onClick={() => setRows(current => current.map(row => ({ ...row, selected: false })))}>Deselect all</Button></div>
      {rows.map((row, index) => <div key={row.key} className="space-y-2 rounded-md border p-3">
        <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={row.selected} onChange={event => patch(row.key, { selected: event.target.checked })} />{row.title || `Booking ${index + 1}`}</label>
        <div className="flex gap-2"><Input aria-label={`Search title for booking ${index + 1}`} value={row.title} onChange={event => patch(row.key, { title: event.target.value, movieId: "", candidates: [] })} /><Button type="button" variant="outline" onClick={() => void run(async () => { patch(row.key, { candidates: await candidatesFor(row.title), movieId: "" }) })}>Search</Button></div>
        <select aria-label={`Movie match for booking ${index + 1}`} className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={row.movieId} onChange={event => patch(row.key, { movieId: event.target.value })}><option value="">{row.candidates.length ? "Choose the correct movie…" : "No match — edit the title and search"}</option>{row.candidates.map(movie => <option key={movie.id} value={movie.id}>{movie.title} {movie.year ? `(${movie.year})` : ""}</option>)}</select>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs">Watch date<Input type="date" max={localToday()} value={row.date} onChange={event => patch(row.key, { date: event.target.value })} /></label>
          <label className="text-xs">Show time<Input type="time" value={row.showTime} onChange={event => patch(row.key, { showTime: event.target.value })} /></label>
          <label className="text-xs">Theater<Input value={row.theater} onChange={event => patch(row.key, { theater: event.target.value })} /></label>
          <label className="text-xs">Format<Input value={row.format} onChange={event => patch(row.key, { format: event.target.value })} /></label>
        </div>
      </div>)}
      <Button type="button" disabled={!valid} onClick={() => { onImport(selected.map(row => ({ ...row, movie: row.candidates.find(movie => movie.id === row.movieId)! }))); setRows([]); setSource(""); setStatus("Selected bookings added to the queue below. Review costs and save when ready.") }}>Add {selected.length} selected bookings to queue</Button>
    </fieldset>}
  </div>
}
