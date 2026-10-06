import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ProfileView from "@/components/profile/ProfileView";
import { getSession } from "@/lib/profile";

export const metadata: Metadata = {
  title: "Your Standing · The OpenBoard",
};

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/profile");

  const { profile } = session;
  if (!profile) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-5 py-16">
        <p className="eyebrow">Your standing</p>
        <h1 className="mt-4 font-serif text-5xl font-medium text-bone">No profile on record</h1>
        <p className="mt-4 text-ash">
          You are signed in, but this account has no player profile. Run{" "}
          <code className="rounded-sm bg-panel-raised px-1.5 py-0.5 text-sm text-bone">supabase/schema.sql</code> in the
          Supabase SQL editor, then register a new account.
        </p>
      </main>
    );
  }

  return <ProfileView profile={profile} />;
}
