import { Fragment } from "react";
import Film from "@/components/media/Film";
import { CURRICULUM } from "@/lib/curriculum";
import { AuthCard, AuthThemeButton } from "./AuthChrome";
import AuthPanel from "./AuthPanel";
import "./auth.css";

// The boarding pass reads the real curriculum: first topic, the last gate's opening topic, the gate range.
const FIRST_GATE = CURRICULUM[0];
const LAST_GATE = CURRICULUM[CURRICULUM.length - 1];
const PASS = [
  { label: "From", value: FIRST_GATE.topics[0].name },
  { label: "To", value: LAST_GATE.topics[0].name },
  { label: "Gates", value: `${FIRST_GATE.gate}–${LAST_GATE.gate}` },
];

/**
 * The auth layout for /login: a boarding-pass card with the runway film on one
 * side and the Google sign-in on the other. The shell is a server component;
 * only the sign-in panel, the card entrance and the theme button run on the client.
 */
export default function AuthScreen() {
  return (
    <div className="au">
      <AuthThemeButton />
      <main id="main" className="au-main">
        <AuthCard>
          <div className="au-film">
            <Film name="runway-night" eager className="film au-film-vid" />
            <div className="au-scrim" />
            <div className="au-tags m">
              <span>Your DSA journey</span>
              <span className="mut">Boarding pass</span>
            </div>
            <div>
              {/* A paragraph, not a heading: the page's h1 is the panel title that follows */}
              <p className="d au-head">{"Master\nevery\nalgorithm"}</p>
              <p className="au-quote">AI-powered tutoring for Data Structures &amp; Algorithms. Visualize, practice, and conquer every topic at your own pace.</p>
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
          <AuthPanel />
        </AuthCard>
      </main>
    </div>
  );
}
