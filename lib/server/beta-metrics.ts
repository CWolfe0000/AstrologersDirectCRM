import "server-only";
import { sql } from "drizzle-orm";
import { db } from "./db";

/**
 * Admin: how the beta is going (the launch plan's measures). Sample-data
 * records are left out: real records have ids with an underscore.
 */
export async function betaMetrics() {
  const one = async <T>(q: ReturnType<typeof sql>) => ((await db().execute(q)).rows[0] ?? {}) as T;
  const astrologers = await one<{ total: number; week: number; month: number; active: number; verified: number }>(sql`
    select count(*)::int as total,
      count(*) filter (where created_at > now() - interval '7 days')::int as week,
      count(*) filter (where created_at > now() - interval '30 days')::int as month,
      count(*) filter (where last_seen_at > now() - interval '7 days')::int as active,
      count(*) filter (where email_verified_at is not null)::int as verified
    from users where role = 'owner'`);
  const funnel = await one<{ setup: number; client: number; chart: number; page: number; booking: number; payments: number; delivered: number; invited: number }>(sql`
    with owners as (select distinct practice_id from users where role = 'owner')
    select
      count(*) filter (where (s.practitioner->'onboarding'->>'done')::boolean)::int as setup,
      count(*) filter (where exists (select 1 from clients c where c.practice_id = o.practice_id and c.id like '%\\_%'))::int as client,
      count(*) filter (where exists (select 1 from charts c where c.practice_id = o.practice_id and c.id like '%\\_%'))::int as chart,
      count(*) filter (where exists (select 1 from booking_profiles b where b.practice_id = o.practice_id and b.enabled = 1))::int as page,
      count(*) filter (where exists (select 1 from booking_tokens t where t.practice_id = o.practice_id))::int as booking,
      count(*) filter (where exists (select 1 from payment_accounts p where p.practice_id = o.practice_id and p.charges_enabled = 1))::int as payments,
      count(*) filter (where exists (select 1 from readings r where r.practice_id = o.practice_id and r.id like '%\\_%' and r.data->>'status' = 'delivered'))::int as delivered,
      count(*) filter (where exists (select 1 from users u where u.practice_id = o.practice_id and u.role = 'client'))::int as invited
    from owners o left join practice_settings s on s.practice_id = o.practice_id`);
  const clients = await one<{ portal: number; signedIn: number }>(sql`
    select count(*)::int as portal, count(*) filter (where last_seen_at is not null)::int as "signedIn" from users where role = 'client'`);
  const surveys = await one<{ signup: number; pulse: number; final: number; veryDisappointed: number; recommendAvg: number | null; easeAvg: number | null }>(sql`
    select
      count(*) filter (where survey = 'signup' and skipped = 0)::int as signup,
      count(*) filter (where survey = 'pulse' and skipped = 0)::int as pulse,
      count(*) filter (where survey = 'final' and skipped = 0)::int as final,
      count(*) filter (where survey = 'final' and answers->>'disappointed' = 'Very disappointed')::int as "veryDisappointed",
      round(avg((answers->>'recommend')::numeric) filter (where survey = 'final'), 1)::float as "recommendAvg",
      round(avg((answers->>'ease')::numeric) filter (where survey = 'pulse'), 1)::float as "easeAvg"
    from survey_responses`);
  return { astrologers, funnel, clients, surveys };
}
