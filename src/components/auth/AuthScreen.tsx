import { Fragment } from "react";
import Film from "@/components/media/Film";
import { CURRICULUM } from "@/lib/curriculum";
import { AuthCard, AuthThemeButton } from "./AuthChrome";
import AuthForm, { type AuthMode } from "./AuthForm";
import "./auth.css";

export type { AuthMode } from "./AuthForm";

/** The film panel's copy; the "sent" state of /forgot-password keeps the forgot copy. */
const FILM_COPY: Record<AuthMode, { tag: string; head: string; quote: string }> = {
  login: {
    tag: "Your DSA journey",
    head: "Master\nevery\nalgorithm",
    quote: "AI-powered tutoring for Data Structures & Algorithms. Visualize, practice, and conquer every topic at your own pace.",
  },
  signup: {
    tag: "Join the platform",
    head: "Start your\nDSA\njourney",
    quote: "Join learners mastering Data Structures & Algorithms with AI-powered guidance tailored to your pace.",
  },
  forgot: {
    tag: "Password reset",
    head: "Regain\nyour\naccess",
    quote: "Don't worry — it happens. Enter your email and we'll send a secure link to reset your password.",
  },
};

// The boarding pass reads the real curriculum: first topic, the last gate's opening topic, the gate range.
const FIRST_GATE = CURRICULUM[0];
const LAST_GATE = CURRICULUM[CURRICULUM.length - 1];
const PASS = [
  { label: "From", value: FIRST_GATE.topics[0].name },
  { label: "To", value: LAST_GATE.topics[0].name },
  { label: "Gates", value: `${FIRST_GATE.gate}–${LAST_GATE.gate}` },
];

/**
 * The one auth layout for /login, /signup and /forgot-password: a boarding-pass
 * card with the runway film on one side and the form on the other. Each mode is
 * its own route, so switching modes is a navigation and the back button works.
 * The shell is a server component; only the form, the card entrance and the
 * theme button run on the client.
 */
export default function AuthScreen({ mode }: { mode: AuthMode }) {
  const copy = FILM_COPY[mode];
  return (
    <div className="au">
      <AuthThemeButton />
      <main id="main" className="au-main">
        <AuthCard>
          <div className="au-film" data-theme="dark">
            <Film name="runway-night" eager className="film au-film-vid" />
            <div className="au-scrim" />
            <div className="au-tags m">
              <span>{copy.tag}</span>
              <span className="mut">Boarding pass</span>
            </div>
            <div>
              {/* A paragraph, not a heading: the page's h1 is the form title that follows */}
              <p className="d au-head">{copy.head}</p>
              <p className="au-quote">{copy.quote}</p>
            </div>
            <div className="au-film-foot">
              <div className="au-pass m">
                {PASS.map((p, i) => (
                  <Fragment key={p.label}>
                    {i === 1 && <span className="au-route" aria-hidden="true">— — — →</span>}
                    <span>
                      <span className="mut">{p.label}</span>
                      <b>{p.value}</b>
                    </span>
                  </Fragment>
                ))}
              </div>
              <div className="au-bars" aria-hidden="true" />
            </div>
          </div>
          <AuthForm mode={mode} />
        </AuthCard>
      </main>
    </div>
  );
}
