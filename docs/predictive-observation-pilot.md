# Predictive observation pilot

This draft is not production-ready. Existing manual check-ins and journal entries are independent of research participation. Shared research enrollment and export remain unavailable.

## Initial scheduling rule

- Only Premium practices that enabled check-ins and automatic delivery, with clients who separately enabled check-ins and have active portal access.
- Stored birth details must have exact time accuracy; skip unknown/approximate times and fallback houses in this pilot.
- Use Swiss Ephemeris and the practice's saved chart settings. Honor enabled techniques, selected transit bodies and major aspects; use fixed 1-degree directed/transit research orbs. Skip lunations and fast transits other than Mars.
- Scan the next 45 days for at least two distinct techniques hitting the same natal target, with all exact dates within 14 days. The directed and progressed Sun cannot independently establish diversity.
- Schedule one during-activation prompt per candidate, at the constituent exact contact closest to the midpoint of the candidate's date range. This is a scheduling heuristic, not a measured maximum of activation intensity.
- Skip candidates within seven days of existing non-journal prompts, including withdrawn prompts. Canonical trigger keys prevent re-creation of an already recorded episode.
- Preserve the rule version, engine/version/verification status, chart and timeline settings, target and calculated initiating contacts in an encrypted practitioner-only snapshot. No predictive language is included in the client questionnaire or notification.
- Automatically send an in-portal notification when due; no email or push notification in this pilot. The existing cron is authorized using its existing secret. The check-in record and portal notification are claimed atomically.
- The deployment switch is disabled by default. Permission and plan checks are repeated at scheduling, notification and response time. The hourly job processes at most two client scans and 50 due notifications; scale and performance must be measured before wider rollout.

Manual delivery is still manual scheduling; automatic suggestion review, automatic pre/post check-ins, randomized comparison prompts, geometric/midpoint candidates, prediction-exposure tracking, and event-date predictive snapshots remain follow-up work.

## Release gates

1. Typecheck, unit suite, full build, schema/migration verification, and reference chart comparison.
2. Test isolated practice-client access, including a client with two astrologers, cross-practice ID substitution, permission withdrawal, plan downgrade, inactive/archived clients and concurrent cron runs.
3. Test stable deduplication across overlapping horizons, retrograde passes, job retries and notification idempotency.
4. Verify exact time and time-zone handling, and the 14-day limit.
5. Test account/client export/deletion, retention, notification visibility, and private evidence isolation.
6. Profile scans with representative charts before enabling on a staging database. Do not enable the environment switch in production without explicit release approval.
