import type { Metadata } from "next";
import Image from "next/image";
import PageHeader from "@/components/layout/PageHeader";
import "./team.css";

export const metadata: Metadata = {
  title: "Team",
  description: "The people behind DSARunway: a capstone project at Thapar Institute of Engineering & Technology, under the TIET–UQ Centre of Excellence in Data Science and AI.",
};

type Person = {
  name: string;
  role: string;
  /** A square photo under public/team. */
  photo: string;
  /** Full profile URL. The LinkedIn button shows only when this is set. */
  linkedin?: string;
};

const MENTOR: Person = {
  name: "Dr. Inderveer Chana",
  role: "Project mentor",
  photo: "/team/inderveer-mam-cap.jpg",
  linkedin: "https://www.linkedin.com/in/dr-inderveer-chana-b0102023/",
};
const MENTOR_POST = "Director, Centre of Excellence in Data Science and AI (TIET)";

const TEAM: Person[] = [
  { name: "Sachin Goyal", role: "Backend & Agents", photo: "/team/Sachin-cap.jpg", linkedin: "https://www.linkedin.com/in/sachingoyal27/" },
  { name: "Aksh Khurana", role: "Frontend & Integration", photo: "/team/aksh-cap.jpg", linkedin: "https://www.linkedin.com/in/akshkhurana/" },
  { name: "Prachi", role: "Literature Review & Research", photo: "/team/prachi-cap.png", linkedin: "https://www.linkedin.com/in/prachi-98109a2aa/" },
  { name: "Raghav Chhabra", role: "Data Curation & Documentation", photo: "/team/raghav-cap.png", linkedin: "https://www.linkedin.com/in/raghav-chhabra-32218729b/" },
];

const LINK = "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2";

function LinkedIn({ person, small }: { person: Person; small?: boolean }) {
  if (!person.linkedin) return null;
  return (
    <a
      className={small ? "alt sm tm-li" : "alt tm-li"}
      href={person.linkedin}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${person.name} on LinkedIn (opens in a new tab)`}
    >
      <svg aria-hidden="true" width={small ? 16 : 18} height={small ? 16 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={LINK} />
      </svg>
      LinkedIn <span aria-hidden="true">↗</span>
    </a>
  );
}

export default function TeamPage() {
  // "Dr. Inderveer" in the heading face, the surname as the accent.
  const cut = MENTOR.name.lastIndexOf(" ");

  return (
    <>
      <PageHeader
        crumbs={[{ label: "Home", href: "/" }, { label: "Team" }]}
        title={<>The people behind <span className="acc">DSARunway</span></>}
        sub="A capstone project at Thapar Institute of Engineering & Technology, under the TIET–UQ Centre of Excellence in Data Science and AI."
      />
      <main id="main" className="wrap tm">
        <div className="tm-beam in">
          <i aria-hidden="true" />
          <section className="tm-mentor" aria-labelledby="tm-mentor">
            <div aria-hidden="true" className="tm-glow" />
            <div className="tm-ring tm-ring-lg">
              <Image src={MENTOR.photo} alt={`Photo of ${MENTOR.name}`} width={136} height={136} preload />
            </div>
            <div className="tm-mentor-text">
              <span className="sign">Mentor</span>
              <h2 className="d" id="tm-mentor">{MENTOR.name.slice(0, cut)} <span className="acc">{MENTOR.name.slice(cut + 1)}</span></h2>
              <p className="tm-mentor-role">{MENTOR.role}</p>
              <p className="mut">{MENTOR_POST}</p>
              <LinkedIn person={MENTOR} />
            </div>
          </section>
        </div>

        <h2 className="lab in tm-rule" style={{ animationDelay: ".1s" }}>
          <span>Team</span>
          <span aria-hidden="true" />
          <span>{TEAM.length} members</span>
        </h2>
        <ul className="tm-grid">
          {TEAM.map((p, i) => (
            <li key={p.name} className="box hov in tm-card" style={{ animationDelay: `${(0.15 + i * 0.08).toFixed(2)}s` }}>
              <div className="tm-ring">
                <Image src={p.photo} alt={`Photo of ${p.name}`} width={104} height={104} />
              </div>
              <div className="tm-who">
                <h3 className="d">{p.name}</h3>
                <p className="m">{p.role}</p>
                <LinkedIn person={p} small />
              </div>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
