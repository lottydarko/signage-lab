# STUDIO SESSION PROMPT — Signage Structures (full-app session, island engine)
# Paste verbatim into a FRESH Studio import of lottydarko/full-island-engine (main).

You are working in the full ARCHIVE island engine, imported fresh from GitHub main. This session has ONE job: Signage Structures.

Kaluga's advertisements already exist — the art is made, the rotation runs, the posters are printed. What the city is missing is the furniture real advertising lives on, and poster surfaces in the metro. A bus stop in Kaluga is a place: a steel shelter you can stand inside, a bench, a glowing bilingual signboard, and tall Citylight poster cabinets lit from inside. A metro station carries framed, lit posters on its platform walls, like every real metro. Billboards stand on their own steel. At the big plaza and metro-transfer stops, a pedestrian poster pillar stands at eye level. Build those structures at the dimensions the art was already made in, plug every new surface into the existing ad rotation, and finish with proof.

RULES OF THE SESSION
- You may edit ONLY these files: src/sim/trafficSystem.ts, src/sim/metroSystem.ts, src/sim/mapData.ts (additive changes only in mapData.ts). Every other file is read-only reference — do not modify it.
- Do not rename, remove, or change the signature of any existing export in any file.
- Do NOT sync or commit anything to GitHub when you finish. Just complete the work in this app and give the report described at the end.

VERIFIED CONTEXT (build on it, do not re-derive)
- mapData.ts exports BUS_STOPS (18 stops; BusStopSpec { id, name, cyrillic, routes, x, z, rotY }), BILLBOARD_SITES (from buildBillboardSites()), and METRO_STATIONS.
- trafficSystem.ts already builds a shelter group per stop: back panel, posts, bench, glowing signboard (3.6 x 0.9 m, createBusStopSignTex), and ONE illuminated Citylight poster cabinet (1.20 w x 2.38 h) on the shelter's right wing, fed by POSTER_AD_FILES (15 posters, all present in public/assets/ads/posters/) via getOrCreateAdSignMaterial(...) with day/night tracked intensities (trackedAdMaterials). POSTER_2_3_SET marks the 2:3-class posters.
- cityBuilder.ts already builds billboard structures per BILLBOARD_SITES: steel mast + frame, front/back faces bb.width x 5.0 m, materials from createAdBillboardMaterials() in adAssets.ts.
- metroSystem.ts builds full station geometry but has NO poster/ad surfaces anywhere. That is the main gap.

JOB 1 — SHELTERS COMPLETE (trafficSystem.ts)
- Ensure the full shelter (roof, back, posts, bench, signboard, poster cabinet) is built at ALL 18 BUS_STOPS, correct rotY, sidewalk side, collision unchanged.
- Add a SECOND poster cabinet mirroring the existing one on the shelter's left wing: same dimensions (1.20 x 2.38), same plinth/header-light construction, same POSTER_AD_FILES rotation offset by +7 so paired cabinets never show the same poster.

JOB 2 — METRO POSTER WALLS (metroSystem.ts)
- Every station in METRO_STATIONS gets a poster wall run: framed, internally lit panels in the same cabinet family (1.20 x 2.38 vertical class) on platform/lobby walls, clear of doorways, stairs and the track edge.
- Feed them from POSTER_AD_FILES with a per-station offset, using the same day/night tracked-intensity material pattern as the shelter cabinets (reuse trafficSystem's helper if importable without changing its API; otherwise implement the identical pattern locally in metroSystem.ts).

JOB 3 — BILLBOARDS VERIFIED + POSTER PILLARS (mapData.ts additive; placement in trafficSystem.ts)
- Keep the existing billboard mast/frame build exactly as is; verify every BILLBOARD_SITES entry produces its structure with both faces textured.
- New structure: a pedestrian poster pillar (totem) — steel column about 3.2 m tall, two back-to-back lit poster faces in the 1.20 x 2.38 class, same tracked material pattern. Place pillars at stops bs_5, bs_10, bs_11, bs_13 via a NEW additive list in mapData.ts named POSTER_PILLARS with its own spec interface (id, x, z, rotY). Nothing else in mapData.ts changes.

DIMENSION LAW (do not resize, do not invent new classes)
- Billboard face: bb.width x 5.0 m (~2.4:1). Poster cabinet / metro panel / pillar face: 1.20 x 2.38 m vertical. Stop signboard: 3.6 x 0.9 m. Every new ad surface uses one of these classes only.

MATERIALS & PERFORMANCE
- Procedural / existing shared materials only. No new image files, no new dependencies. Every lit surface joins the day/night tracked-intensity pattern. Share geometry/material instances across stops and stations the way the current shelter build does.

PROOF (required at the end)
- Set the preview scene to show: one finished shelter (both cabinets lit), one metro platform poster wall, one billboard, one poster pillar — and capture day + night stills.
- End with a 3-line report: (1) surfaces added, by class; (2) total lit ad surfaces in the city after this build; (3) any stop or station that could not take a surface, and why. Plus the added draw-call count.
