import Link from "next/link";

/** The one DSARunway logo: "DSA" + "Runway" in Playfair Display 700, "Runway" in amber. */
export default function Wordmark({
  href = "/",
  className,
  style,
}: {
  href?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <Link href={href} className={className ? `wordmark ${className}` : "wordmark"} style={style} aria-label="DSARunway home">
      DSA<span>Runway</span>
    </Link>
  );
}
