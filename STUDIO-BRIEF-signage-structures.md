# STUDIO BRIEF — Signage Structures: shelters, metro poster walls, billboards
## ARCHIVE — Kaluga, 2059 · signage-lab · one job, one run

Kaluga's advertisements already exist. The art is made, the rotation runs, the posters are printed. What the city is missing is the furniture real advertising lives on — and the places that furniture belongs.

A bus stop in Kaluga is a place: a steel shelter you can stand inside, a bench, a glowing bilingual signboard with the stop's name and routes, and tall Citylight poster cabinets lit from inside, the way real stops glow at night on real streets. A metro station carries posters on its platform walls, framed and lit, because every metro on earth does. Billboards stand on their own steel masts over the corners they were sited for. And at the big plaza and metro-transfer stops, a pedestrian poster pillar stands at eye level where the crowds actually walk.

Build those structures at the dimensions the art was already made in, plug every new surface into the ad rotation that already exists, and the whole city — buses, shelters, metro, billboards — advertises as one system.

---

## Builder's Notes

### Verified context (island main @ 61871b2 — do not re-derive, build on it)
- `mapData.ts` exports `BUS_STOPS` (18 stops; `BusStopSpec { id, name, cyrillic, routes, x, z, rotY }`), `BILLBOARD_SITES` (built by `buildBillboardSites()`), and `METRO_STATIONS`.
- `trafficSystem.ts` already builds a shelter group per stop: back panel, posts, bench, glowing signboard (3.6 × 0.9 m, `createBusStopSignTex`), and ONE illuminated Citylight poster cabinet (1.20 w × 2.38 h) on the shelter's right wing, fed by `POSTER_AD_FILES` (15 posters, all present in `public/assets/ads/posters/`) through `getOrCreateAdSignMaterial(...)` with day/night tracked intensities (`trackedAdMaterials`). `POSTER_2_3_SET` marks the 2:3-class posters.
- `cityBuilder.ts` already builds billboard structures per `BILLBOARD_SITES`: steel mast + frame, front/back faces `bb.width × 5.0` m, materials from `createAdBillboardMaterials()` (`adAssets.ts`) mixed with its illustrated set.
- `metroSystem.ts` builds full station geometry (lobbies, platforms, stairs) but has NO poster/ad surfaces anywhere. This is the main gap.

### Job 1 — shelters complete (trafficSystem.ts)
- Ensure the full shelter (roof, back, posts, bench, signboard, poster cabinet) is built at ALL 18 `BUS_STOPS`, correct `rotY`, on the sidewalk side of the road, collision unchanged.
- Add a SECOND poster cabinet mirroring the existing one on the shelter's left wing — same dimensions (1.20 × 2.38), same plinth/header-light construction, fed by the same `POSTER_AD_FILES` rotation offset by +7 so paired cabinets never show the same poster.

### Job 2 — metro poster walls (metroSystem.ts)
- Every station in `METRO_STATIONS` gets a poster wall run: framed, internally lit panels in the same cabinet family (1.20 × 2.38 vertical class) mounted on platform/lobby walls, clear of doorways, stairs and the track edge.
- Feed them from `POSTER_AD_FILES` with a per-station offset, using the same day/night tracked-intensity material pattern as trafficSystem's cabinets (reuse its helper if it can be imported without changing its API; otherwise implement the identical pattern locally in metroSystem.ts). Noon must not look like midnight: panels follow the same day/night intensity law as the shelters.

### Job 3 — billboards verified + poster pillars (mapData.ts additive, trafficSystem.ts or cityBuilder.ts placement)
- Keep the existing billboard mast/frame build exactly as is; verify every `BILLBOARD_SITES` entry produces its structure with both faces textured.
- New structure: a pedestrian poster pillar (totem) — steel column ≈3.2 m tall carrying two back-to-back lit poster faces in the 1.20 × 2.38 class, same tracked material pattern. Place pillars at the plaza / metro-transfer stops bs_5, bs_10, bs_11, bs_13 via a NEW additive list in mapData.ts: `POSTER_PILLARS` with its own spec interface (id, x, z, rotY). Nothing else in mapData.ts changes.

### Dimension law (do not resize, do not invent new classes)
- Billboard face: `bb.width × 5.0` m (~2.4:1) — existing.
- Poster cabinet / metro panel / pillar face: 1.20 × 2.38 m vertical (the Citylight class; 2:3 posters handled by the existing `POSTER_2_3_SET` logic).
- Stop signboard: 3.6 × 0.9 m — existing.
Every new ad surface uses one of these classes only, so all existing and future art fits without rework.

### Files back = 3
`trafficSystem.ts`, `metroSystem.ts`, `mapData.ts` (additive only).
`adAssets.ts` and `cityBuilder.ts` are REFERENCE ONLY — do not modify them.
All existing export names and signatures in the returned files stay intact. Existing behavior is frozen: bus arrival flags, shelter collision, pedestrian waiting at stops, metro train/station logic, billboard placement.

### Materials & performance
- Procedural / existing shared materials only. No new image files, no new dependencies.
- Every lit surface joins the existing day/night tracked-intensity system — no new always-on emissive materials.
- Structures share geometry/material instances across stops and stations the way the current shelter build does; report the added draw calls in the proof report.

### Lab scene
The app preview shows one street corner with a finished shelter (both cabinets lit), one metro platform poster wall, one billboard, and one poster pillar — day and night.

### Proof (required)
- Stills: shelter front by day; shelter at night with both cabinets glowing; metro poster wall; billboard + pillar corner.
- A 3-line report: (1) surfaces added, by class; (2) total lit ad surfaces in the city after this build; (3) any stop or station that could not take a surface, and why.
