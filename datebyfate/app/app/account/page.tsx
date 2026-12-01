import type { Metadata } from "next";
import Link from "next/link";
import { changePassword, logout, openBillingPortal, requestEmailChange } from "@/app/actions";
import { AuthForm } from "@/components/forms";
import { formatDate } from "@/lib/format";
import { AlertsForm } from "@/components/alerts-form";
import { alertsEnabled } from "@/lib/server/alerts";
import { requireUser } from "@/lib/server/auth";
import { DeleteAccountForm } from "./delete-form";

export const metadata: Metadata = { title: "Account" };

export default async function Account({ searchParams }: { searchParams: Promise<{ checkout?: string; billing?: string; email?: string }> }) {
  const [{ checkout, billing, email }, user] = await Promise.all([searchParams, requireUser()]);
  const alertsOn = user.premium && (await alertsEnabled(user.id));
  const until = user.currentPeriodEnd ? formatDate(user.currentPeriodEnd.toISOString().slice(0, 10)) : null;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-[28px]">Account</h1>
      {checkout === "success" && (
        <p role="status" className="rounded-xl bg-gold-soft px-4 py-3">
          {user.premium ? "Thank you. Your subscription is active." : "Thank you. Your payment went through and your subscription is being confirmed. Refresh this page in a moment."}
        </p>
      )}
      {email === "changed" && <p role="status" className="rounded-xl bg-gold-soft px-4 py-3">Your email address is changed. It is {user.email}.</p>}
      {billing === "error" && <p role="alert" className="rounded-xl bg-rose-soft px-4 py-3 text-rose-hover">We couldn’t open the billing page. Please try again.</p>}

      <section className="card">
        <h2 className="text-xl font-semibold">You</h2>
        <p className="mt-2 text-ink-2">{user.name} · {user.email}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/app/you" className="btn-ghost">Change Birth Details</Link>
          <form action={logout}><button type="submit" className="btn-ghost">Sign Out</button></form>
        </div>
      </section>

      <section className="card">
        <h2 className="text-xl font-semibold">Change Your Password</h2>
        <p className="mb-4 mt-1.5 text-ink-2">Enter your current password and choose a new one. Every other device is signed out when it changes.</p>
        <AuthForm action={changePassword} submit="Save New Password" fields={[
          { name: "current", label: "Current Password", type: "password", autoComplete: "current-password" },
          { name: "next", label: "New Password", type: "password", autoComplete: "new-password", hint: "At least 10 characters." },
          { name: "again", label: "New Password Again", type: "password", autoComplete: "new-password" },
        ]} />
      </section>

      <section className="card">
        <h2 className="text-xl font-semibold">Change Your Email</h2>
        <p className="mb-4 mt-1.5 text-ink-2">We send a confirmation link to the new address. Your email stays {user.email} until that link is opened.</p>
        <AuthForm action={requestEmailChange} submit="Send Confirmation Link" fields={[
          { name: "email", label: "New Email", type: "email", autoComplete: "email" },
          { name: "current", label: "Current Password", type: "password", autoComplete: "current-password" },
        ]} />
      </section>

      <section className="card">
        <h2 className="text-xl font-semibold">Subscription</h2>
        {user.comp ? (
          <p className="mt-2 text-ink-2">You have complimentary access to everything.</p>
        ) : user.premium ? (
          <>
            <p className="mt-2 text-ink-2">
              {user.subscriptionStatus === "past_due"
                ? "Your last payment failed. Update your card to keep your subscription."
                : user.cancelAtPeriodEnd
                  ? `Your subscription is cancelled and ends on ${until}. You have full access until then.`
                  : `Your subscription is active${until ? ` and renews on ${until}` : ""}.`}
            </p>
            <form action={openBillingPortal} className="mt-4"><button type="submit" className="btn-dark">Manage Billing</button></form>
          </>
        ) : (
          <>
            <p className="mt-2 text-ink-2">You are on the free plan: your own pattern and your next relationship period.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/pricing" className="btn-primary">See Plans</Link>
              {user.hasStripeCustomer && <form action={openBillingPortal}><button type="submit" className="btn-ghost">Billing History</button></form>}
            </div>
          </>
        )}
      </section>

      <section className="card">
        <h2 className="text-xl font-semibold">Email Alerts</h2>
        <p className="mt-2 text-ink-2">
          An email when a romance window is about to open in your chart, or when a major transit is about to be exact: one to your Sun, Moon or Ascendant, or one that counts toward romance. Each email lists what is coming in the next seven days, with its date. We send at most one a week, and only when something is coming.
        </p>
        {user.premium ? (
          <>
            <p className="mt-2 font-medium">{alertsOn ? `Alerts are on. They go to ${user.email}.` : "Alerts are off."}</p>
            <AlertsForm on={alertsOn} />
          </>
        ) : (
          <p className="mt-2 text-ink-2">Email alerts come with a subscription.</p>
        )}
      </section>

      <section className="card">
        <h2 className="text-xl font-semibold">Delete Account</h2>
        <p className="mt-2 text-ink-2">This removes your details and everyone you have added, and cancels your subscription. It can’t be undone.</p>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
