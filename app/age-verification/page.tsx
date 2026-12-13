import { Suspense } from "react";
import AgeGateOverlay from "@/components/AgeGateOverlay";
import { sanitizeRedirectPath } from "@/lib/age-gate";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Age Verification",
  description: "Confirm you are 18 or older to enter.",
  robots: { index: false, follow: true },
};

async function AgeGateInlineWithReturn({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params?.next === "string" ? params.next : "/";
  return <AgeGateOverlay inline redirectTo={sanitizeRedirectPath(rawNext)} />;
}

export default function AgeVerificationPage(
  props: PageProps<"/age-verification">,
) {
  return (
    <div className="max-w-md mx-auto px-4 min-h-[70vh] flex items-center justify-center">
      <div className="w-full">
        <h1 className="sr-only">18+ Age Verification</h1>
        <Suspense fallback={<AgeGateOverlay inline />}>
          <AgeGateInlineWithReturn searchParams={props.searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
