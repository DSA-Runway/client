/** Marks a figure or section whose numbers are illustrative until the backend supplies real progress. */
export default function SampleTag({ what = "This section", short = false }: { what?: string; short?: boolean }) {
  const note = `${what} shows sample data: illustrative only until your real progress syncs.`;
  return (
    <span className="db-sample" title={note}>
      <span aria-hidden="true">{short ? "Sample" : "Sample data"}</span>
      <span className="sr-only">{note}</span>
    </span>
  );
}
