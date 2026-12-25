"use client";

import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <>
      <PageHeader kicker="Page error" title="We couldn’t load this page">
        Sorry, something went wrong. Try again or return to the Overview to choose another step.
      </PageHeader>
      <Card className="flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={reset}
          className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90"
        >
          Try again
        </button>
        <Link href="/" className="text-sm font-medium text-accent hover:underline">
          Back to Overview
        </Link>
      </Card>
    </>
  );
}
