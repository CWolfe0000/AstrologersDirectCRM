# Your Ideal Partner — research specification

Version 0.1.0-research. Not connected to the production dashboard.

## Product principle
Reverse the compatibility process to explore multiple complementary relationship profiles, not identify a perfect partner or actual people. Both partners' potential needs and contributions matter. Astrology cannot determine behavior, safety, income, generosity or relationship satisfaction. Reported experience takes precedence in guidance.

## Implemented in this increment
- Reuse existing natal geometry, traditional sign rulers, house cusps and compatibility contact rule registry, including provisional v3 boundaries rule evidence.
- Evaluate a single hypothetical Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn or partnership-axis longitude against the full available ten-planet natal network and known angles.
- Preserve all major aspect contacts, their orbs, geometrical character, relevant rule categories, roles and directional planetary functions. A conjunction is context dependent. A flowing geometry is not automatically a healthy dynamic.
- Detect natal oppositions receiving trine/sextile outlets and mixed-chart T-squares. Do not add independent compatibility points for each configuration.
- Return sign-local contiguous degree samples sharing contact evidence, with a representative placement. These are sampled bands, not analytical continuous interval bounds.
- Model all specified optional preference levels and map them to editorial emphasis; do not alter astronomical calculations. No preferences are stored yet.
- No complete hypothetical birth charts, ranking of ideal people, or compatibility score is fabricated. The existing v2 and v3 score engines are unchanged.

## Next increments
1. **Relationship needs and contribution model:** reuse Love Blueprint, chart synthesis, natal aspects, dignity and rulers. Build seven evidence-linked categories and a separate reciprocal contributions model covering nurturing, affection, assistance, companionship, shared resources, encouragement, loyalty, understanding, creativity, initiative, domestic life and independence; describe integrated and defensive possibilities without asserting behavior. Include Moon/IC/4th, Venus/5th/7th, Mars/5th/8th, Mercury and its dispositor, Saturn/4th/7th, Pluto/Mars/Saturn/chart ruler and angular planets.
2. **Preferences:** editable essential/preferred/unimportant priorities for emotional availability, marriage, stability, generosity, provider arrangement, shared finances, ambition, family life, affection, intellectual stimulation, sexual compatibility, intimacy, independence, reliability, adventure and shared values. No defaults that imply marriage, children or gender roles.
3. **Reverse geometry:** improve full-day Moon interval validation, continuous boundaries, T-square outlets, stellium support, grand crosses, supportive pattern completions, midpoints and rulership weighting. Deduplicate correlated evidence; separate geometry from psychological interpretation. Distinguish natal activation from new patterns.
4. **Archetypes:** 3–5 genuinely distinct profiles derived from needs/preferences and complementary networks; Sun, Moon, Mercury, Venus, Mars, Jupiter, Saturn and possible axes. Label illustrative combinations prominently, do not claim reciprocal chart-level needs or computed composites from isolated placements. Include tensions and what each partner may offer the other. Do not rank a configuration as universally desirable.
5. **Provider/shared achievement:** optional, separate ambition, competence, generosity, stability, responsibility, sharing resources, household security and appreciation of a partner's ambitions. Examine luminaries, Venus, Mars, Jupiter, Saturn, 2nd/4th/7th/8th/10th rulers, natal condition, angularity and sect when timed. Never infer actual financial resources, generosity or willingness to provide.
6. **Calculated profiles:** use actual ephemeris dates/times/locations, adult birth-year ranges, planetary cycles, Mercury/Venus elongation and generational context. No synthetic independent longitudes passed to full-chart scoring. If untimed, omit houses and angles and use whole-day Moon validation. Evaluate both directions through the validated shared seven-area compatibility engine and non-compensatory guard. Compute actual midpoint composites only from real calculated charts. Keep current progressed activation separate; exact predictive convergence <=14 days.
7. **Relationship considerations and history:** identify precise challenging configurations without blacklisting signs, suggest behaviors to observe; compare saved people, patterns, past milestones and unmet needs. Keep consented behavioral feedback separate from astrology scores; never treat past attraction as proof of fulfillment.
8. **Dashboard:** Your Ideal Partner immediately after Love Blueprint. Sections: Your Relationship Needs; What You Bring To Love; Your Relationship Priorities; Your Complementary Placements; Your Ideal Partner Profiles; Mutual Fulfillment; Relationship Considerations; Your Ideal Relationship Dynamics; Compare With Your People. Existing design system and Title Case, no new imagery or decorative icons.

## Proposed access (not approved or enforced)
Free: brief needs and contribution summaries, one illustrative archetype, limited Moon/Venus placements.
Premium: complete needs, priorities, 3–5 profiles, degree ranges, reciprocal analysis, configuration outlets, provider analysis, considerations, desirable composite dynamics, comparison with saved people, calculated research search when available. Use centralized server-side entitlements; preserve data on downgrade.

## Validation and release gates
Synthetic regression cases cover outlets, competing hard contacts, T-squares, unknown birth times, directional functions, sampled bands and optional priorities. Before launch: typecheck, unit tests, complete-ephemeris checks, v3 benchmark and diverse consented retrospective evaluation, tests for one-sided attraction/durability bias and unknown-time behavior, server entitlements and mobile/desktop dashboard review. Verify illustrative vs calculated labels throughout. Never use chart-derived scores as evidence of actual behavior or safety.
