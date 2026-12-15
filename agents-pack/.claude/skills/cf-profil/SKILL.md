---
name: cf-profil
description: Content factory own-profile analysis - separate medians for reels and carousels, x-score per post, young-post filter, retention buckets, patterns by hook/series/format/length/weekday/hour with confidence, exactly 3 evidence-backed recommendations (to script, to idea bank, to plan). No invented numbers. Used by cf-analyst (and the learn module).
---

# Own-profile analysis (cf-profil)

The trend method watches others; this one watches **the brand's own profile**. Output feeds the insight (`own_results`) and the idea bank. The owner sees only short conclusions, never the raw table.

## Hard rules
- Instagram read-only. Numbers only from `params.metrics` / `params.learn` (platform ContentMetric, entered by hand or via API later) or the brand's audience-activity file. Missing metric → `null` and listed in `data_gaps`. Never invent.
- Reels and carousels are **never** in one median.

## Compute
- Median per type (reels / carousel / post) over the last ~24 items. Posts younger than 2 days are not judged (`young`).
- `x` = item metric / median of its type. ≥3 great, ≥10 mega, <0.3 sank. Primary metric order: shares/reach → average watch % → saves → views → likes.
- Retention (if watch time and duration exist): avg_watch / duration <35% "hook did not hold", 35–60% "dropped in the middle", >60% "watched to the end".
- Patterns: mean `x` by hook type, series/rubric, format, length (`short/medium/long`), weekday, hour. A pattern based on one post = low confidence, write "(1 post)".

## Why (one sentence per top and bottom item)
hook type · first 3 s visual · style · series · length · posting hour · share/save rate.

## Exactly 3 recommendations, each with evidence numbers
1. → **script** (hook / length / rhythm instruction)
2. → **idea bank** (continue what worked, or a competitor outlier angle)
3. → **plan** (posting hour, style to drop, reel/carousel ratio, what to stop)

## Best times
Suggest reel/carousel posting times only with ≥10 judged posts; otherwise mark "taxminiy" and fall back to the brand's audience-activity file.
