import assert from "node:assert/strict"
import test from "node:test"
import { parseBookingText } from "./bookmyshow-import.ts"

const booking = (title, date = "Tue, 25 Aug 2026 | 3:30 PM") => `${title}\nM-Ticket\n2D\n${date}\nBroadway Cinemas: Tirupur\nQuantity: 2\nELITE - E13, E14\nTicket price\n₹480.00\nBOOKING DATE & TIME\nAug 25 2026 02:32PM\nBOOKING ID\nPRIVATE123`

test("extracts show details without personal booking or payment details", () => {
  assert.deepEqual(parseBookingText(booking("DC")), [{ title: "DC", date: "2026-08-25", showTime: "15:30", theater: "Broadway Cinemas: Tirupur", format: "2D" }])
})

test("keeps separate bookings of the same movie for review as rewatches", () => {
  const result = parseBookingText(`${booking("DC")}\n${booking("DC", "Wed, 26 Aug 2026 | 12:00 AM")}`)
  assert.equal(result.length, 2)
  assert.equal(result[1].showTime, "00:00")
  assert.equal(result[1].date, "2026-08-26")
})

test("handles noon, single-line title and ticket badge, and custom formats", () => {
  assert.deepEqual(parseBookingText("Example M-Ticket\nIMAX 3D\nFri, 28 Aug 2026 | 12:00 PM\nCinema"), [{ title: "Example", date: "2026-08-28", showTime: "12:00", theater: "Cinema", format: "IMAX 3D" }])
})

test("rejects impossible dates and leaves invalid OCR times empty", () => {
  assert.deepEqual(parseBookingText(booking("DC", "Tue, 31 Feb 2026 | 3:30 PM")), [])
  assert.equal(parseBookingText(booking("DC", "Tue, 25 Aug 2026 | 13:99 PM"))[0].showTime, "")
  assert.deepEqual(parseBookingText("Booking date Aug 25 2026 02:32PM"), [])
})

test("does not silently replace missing titles or dates with defaults", () => {
  assert.equal(parseBookingText("2D\nTue, 25 Aug 2026 | 3:30 PM")[0].title, "")
  assert.deepEqual(parseBookingText("Unreadable screenshot"), [])
})

test("handles BookMyShow pickup badges and format suffixes from booking HTML", () => {
  const result = parseBookingText("Spider-Man: Brand New Day (3D SCREEN X)\nM-Ticket\n3D SCREEN X\nThu, 30 Jul 2026 | 10:00 AM\nCinema\nJana Nayagan\nPick Up\n2D\nSun, 26 Jul 2026 | 12:35 PM\nCinema")
  assert.equal(result[0].title, "Spider-Man: Brand New Day")
  assert.equal(result[0].format, "3D SCREEN X")
  assert.equal(result[1].title, "Jana Nayagan")
})
