// Re-mounts on every navigation: a short CSS fade + 8px rise per page.
// Pure CSS (see .page-enter in globals.css) so the server-rendered HTML is
// visible even before hydration or without JavaScript.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
