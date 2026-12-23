import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EMAIL_LINK_COOKIE, deserializeEmailLink } from "@/lib/auth/email-link";
import { confirmEmailLink } from "../../../actions";
import { ContinueButton } from "./continue-button";

export const metadata: Metadata = { title: "Continue — CSCAprepa" };

export default async function ConfirmEmailLinkPage() {
  const link = deserializeEmailLink((await cookies()).get(EMAIL_LINK_COOKIE)?.value);
  if (!link) {
    redirect("/login?error=auth_callback_failed");
  }

  const isRecovery = link.type === "recovery";

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isRecovery ? "Reset your password" : "Confirm your email"}</CardTitle>
        <CardDescription>
          {isRecovery ? "Press the button to choose a new password." : "Press the button to activate your account."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={confirmEmailLink}>
          <ContinueButton />
        </form>
      </CardContent>
    </Card>
  );
}
