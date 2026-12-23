import { NextResponse } from "next/server";
import { EMAIL_LINK_COOKIE, parseEmailLink, serializeEmailLink } from "@/lib/auth/email-link";

/**
 * Where the links in Supabase's email templates point:
 *   {{ .SiteURL }}/auth/confirm?type=recovery&token_hash={{ .TokenHash }}
 *   {{ .SiteURL }}/auth/confirm?type=email&token_hash={{ .TokenHash }}
 *
 * The token is deliberately not used here. Mail scanners open links on
 * their own, which would spend the one-time token before the student
 * ever sees the page, so it is only verified when the button on the next
 * page is pressed. Moving it into a cookie also keeps it out of the
 * address bar, the history and page analytics.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const link = parseEmailLink(searchParams.get("type"), searchParams.get("token_hash"));

  if (!link) {
    return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
  }

  const response = NextResponse.redirect(`${origin}/auth/confirm/continue`);
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(EMAIL_LINK_COOKIE, serializeEmailLink(link), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/auth/confirm",
    maxAge: 60 * 60,
  });
  return response;
}
