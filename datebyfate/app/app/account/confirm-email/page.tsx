import type { Metadata } from "next";
import Link from "next/link";
import { confirmEmailChange } from "@/app/actions";
import { AuthForm } from "@/components/forms";
import { unpackEmail } from "@/lib/email-token";
import { requireUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Confirm Your New Email", robots: { index: false } };

export default async function ConfirmEmail({ searchParams }: { searchParams: Promise<{ token?: string; to?: string }> }) {
  const [{ token, to }] = await Promise.all([searchParams, requireUser()]);
  const email = to ? unpackEmail(to) : null;
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[28px]">Confirm Your New Email</h1>
      {token && email ? (
        <>
          <p className="mb-5 mt-2 text-ink-2">Make {email} the email address on your account. You will use it to sign in from now on.</p>
          <AuthForm action={confirmEmailChange} submit="Confirm New Email" hidden={{ token, to: to! }} fields={[]} />
        </>
      ) : (
        <p className="card mt-4 text-ink-2">This link is not complete. <Link className="link" href="/app/account">Ask for a new one from your account page.</Link></p>
      )}
    </div>
  );
}
