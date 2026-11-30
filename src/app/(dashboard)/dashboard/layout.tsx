import { getSessionContext, requireUser } from "@/lib/auth/session";
import { isAdminUser } from "@/lib/auth/admin";
import { planLabel } from "@/lib/plans";
import { DashboardShell } from "@/components/dashboard/shell";
import { ImpersonationBanner } from "@/components/admin/impersonation-banner";
import { Callout } from "@/components/ui/callout";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const ctx = await getSessionContext();

  return (
    <>
      {ctx.isImpersonating && ctx.impersonator ? (
        <ImpersonationBanner
          targetName={user.name}
          targetEmail={user.email}
          adminName={ctx.impersonator.name}
        />
      ) : null}
      <DashboardShell
        userName={user.name}
        planLabel={planLabel(user.planId)}
        showAdminLink={isAdminUser(user) && !ctx.isImpersonating}
      >
        <Callout tone="info" title="Holiday release notice">
          Apple Music and YouTube Music need holiday releases earlier than usual,
          and our office is closed from 19 December to 3 January, so reviews pause
          too.
        </Callout>
        {children}
      </DashboardShell>
    </>
  );
}
