"use client";

import { useEffect } from "react";
import Link from "next/link";
import PageHeader from "@/components/layout/PageHeader";

/** Route-level error boundary: the shell stays up and the page offers a retry. */
export default function RouteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Error" }]}
        title={<>Something went <span className="acc">off course</span></>}
        sub="This page hit an unexpected error. Your saved progress is untouched."
        actions={
          <>
            <button type="button" className="go" onClick={reset}>Try again</button>
            <Link className="alt" href="/">Back to home</Link>
          </>
        }
      />
      <main id="main" className="wrap" style={{ paddingTop: 36, paddingBottom: 80 }}>
        <p className="lab" role="status" style={{ margin: 0 }}>
          {error.digest ? `Reference ${error.digest}` : "If it keeps happening, reload the page."}
        </p>
      </main>
    </>
  );
}
