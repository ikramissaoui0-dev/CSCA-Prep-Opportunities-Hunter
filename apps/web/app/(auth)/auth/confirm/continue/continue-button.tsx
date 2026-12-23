"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

/** Disabled while pending: the token works once, so a double tap would fail. */
export function ContinueButton() {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Please wait…" : "Continue"}
    </Button>
  );
}
