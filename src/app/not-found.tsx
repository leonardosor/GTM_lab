import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { FLOW } from "@/data/flow";

export default function NotFound() {
  return (
    <>
      <PageHeader kicker="404" title="Page not found">
        Check the address, go back to the Overview or pick up at one of the steps below.
      </PageHeader>
      <Card>
        <Link href="/" className="inline-block rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90">
          Back to Overview
        </Link>
        <ol className="mt-5 grid gap-3 md:grid-cols-2">
          {FLOW.map((stage) => (
            <li key={stage.id}>
              <Link href={stage.pages[0].href} className="block h-full rounded-lg border border-line bg-bg p-4 hover:border-accent">
                <span className="text-xs font-semibold uppercase tracking-wide text-accent">
                  Step {stage.n} · {stage.label}
                </span>
                <span className="mt-1 block text-sm font-medium">{stage.question}</span>
              </Link>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
