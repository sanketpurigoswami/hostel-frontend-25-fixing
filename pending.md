# Pending Fixes & Known Bugs

Issues identified during the hostel booking flow and seat-data audit that still need to be fixed.

---

## 1. Critical Booking-Flow Bugs

- [ ] **Missing redirect after successful booking:** [`ProceedButton.jsx`](src/components/ProceedButton/ProceedButton.jsx) calls `updateSession({ stepIndex: 6 })` without setting `step: 6` or calling `navigate("/confirmationPage")`. Because [`SessionContext.jsx`](src/components/ProtectedPath/SessionContext.jsx) routes based on `session.step`, students stay on `/Allotment` until refreshing.
- [ ] **Duplicate / mismatched `roomId`s that book the wrong room:**
  - [`Bh4.js`](src/components/HostelSeats/Bh4.js): Rooms `208` and `206` reuse `roomId: "bh4_209"` and `"bh4_207"` (duplicates of rooms `209` and `207`).
  - [`Bh2.js`](src/components/HostelSeats/Bh2.js): Rooms `306`, `304`, `302` reuse `roomId: "bh2_307"`, `"bh2_305"`, `"bh2_303"` (duplicates of rooms `307`, `305`, `303`).
  - [`MghPhase2B.js`](src/components/HostelSeats/MghPhase2B.js): Room `412` on the 3rd floor reuses `roomId: "mgh_p2_b_312"` (duplicate of room `312`).
- [ ] **`BH-1` broken availability matching and booking payload:** [`Bh1.js`](src/components/HostelSeats/Bh1.js) has no `bh1_` prefix on all 73 rooms (`"101"`, etc.) and 41 duplicate `roomId`s across A/B/C blocks. `separateString()` in [`ProceedButton.jsx`](src/components/ProceedButton/ProceedButton.jsx) splits on `_`, sending `hostel_name: ""` to `/book_room.php`.
- [ ] **Static imports instead of React state in [`Allotmentlayout.jsx`](src/Pages/Allotment%20Layout/Allotmentlayout.jsx):**
  - `MBH-A` Ground Floor passes `mbhA.gf` instead of `mbhAState.gf`.
  - `BH-1` passes `bh1.gf`, `bh1.ff`, and `bh1.sf` instead of `bh1State.*`.
  - `BH-2` and `BH-5` have no `useState` hooks at all and are excluded from `updateRoomData()` and `patchHostelState()`, so their rooms never reflect backend or live SSE updates.
- [ ] **Unprotected `/Allotment` route:** In [`App.jsx`](src/App.jsx), the student `<ProtectedRoute role={["user"]} />` wrapper is commented out. Visiting `/Allotment` while logged out throws on `session.code` inside `getRoomData()`.

---

## 2. Hostel Seat Data & State Bugs

- [ ] **Duplicate 5th/6th floor rooms in [`Mbha.js`](src/components/HostelSeats/Mbha.js) and [`Mbhf.js`](src/components/HostelSeats/Mbhf.js):** Both files share 46 duplicate `roomId`s (`601`–`646`) between `fif` and `sif`.
- [ ] **In-place mutation of imported seat objects in `updateRoomData()`:** In [`Allotmentlayout.jsx`](src/Pages/Allotment%20Layout/Allotmentlayout.jsx), `const newState = { ...state }` only shallow-copies the top level and mutates `newState[floor][wing]` in place, mutating imported module objects and keeping the same floor object reference.
- [ ] **Copy-paste wrong `hname` values in `setSelectedRoom`:** In [`Allotmentlayout.jsx`](src/Pages/Allotment%20Layout/Allotmentlayout.jsx):
  - `MBH-B` sets `hname: "MBH-A"`.
  - `GH-1`, `GH-2`, and `MGH-PHASE-1` set `hname: "BH-7E"`.
  - `MGH-P-2 A Block` and `MGH-P-2 B Block` both set `hname: "BH-7EMGH-P-2 A Block"`.

---

## 3. UI / UX & Submission Bugs

- [ ] **`AvailabilityTab` prop mismatch:** [`Allotmentlayout.jsx`](src/Pages/Allotment%20Layout/Allotmentlayout.jsx) passes `hname={selectedHostel}`, while [`Availability.jsx`](src/components/AvailabilityTab/Availability.jsx) destructures `hostelName`, rendering `"Selected Room No : ... in undefined"`.
- [ ] **"Partially Booked" (yellow) color unimplemented:** Listed in the [`Availability.jsx`](src/components/AvailabilityTab/Availability.jsx) legend, but none of the components under [`src/components/HostelView/`](src/components/HostelView) render yellow when `0 < no_of_vacant < no_of_available_seats`.
- [ ] **Typo & swapped `extraThings` labels in [`BH1view1.jsx`](src/components/HostelView/BH1view1.jsx):** Checks `extraThings.is_1 != " "` (typo for `in_1`) while rendering `extraThings.os_1`, and swaps `os_*` / `in_*` between the top and bottom rows.
- [ ] **[`ProceedButton.jsx`](src/components/ProceedButton/ProceedButton.jsx) & [`Captcha.jsx`](src/components/CAPTACH/Captcha.jsx) edge cases:**
  - No `isSubmitting` lock to prevent double-clicking Proceed and firing duplicate `/book_room.php` requests.
  - Unreachable CAPTCHA reset calls after `return` inside `toast.promise`'s error callback.
  - HTTP `200` responses with `{ status: "error" }` leave CAPTCHA verified.
  - Dummy field `bhacheed: "chatGptSeExtractKraLiyo"` is still sent in `separateString()`.
  - Client-only CAPTCHA uses `Math.random().toString(36).slice(8)`, which can occasionally generate a very short or empty string and is never verified server-side.
- [ ] **`Tabs` `defaultActiveKey=""` on mount:** In [`Allotmentlayout.jsx`](src/Pages/Allotment%20Layout/Allotmentlayout.jsx), `selectedHostel` starts as `""` and is not auto-synced to the first eligible tab once `hostelEligibility` loads asynchronously.
