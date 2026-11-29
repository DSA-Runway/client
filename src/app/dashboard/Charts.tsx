import SampleTag from "./SampleTag";
import { ACTIVITY, SOLVED } from "./data";

/* The activity chart: a 560 x 186 drawing, plotted between X0..X1 and Y_TOP..Y_BASE */
const W = 560, H = 186, X0 = 30, X1 = 550, Y_BASE = 177, Y_TOP = 20;
const pct = (n: number, of: number) => `${(n / of) * 100}%`;

/** "Monthly learning activity": one series as a filled area, drawn with tokens so it works in both themes. */
export function ActivityChart() {
  const { months, values } = ACTIVITY;
  const perMonth = values.length / months.length;
  const x = (i: number) => X0 + (i * (X1 - X0)) / (values.length - 1);
  const y = (v: number) => Y_BASE - (v / 100) * (Y_BASE - Y_TOP);
  const pts = values.map((v, i) => ({ x: +x(i).toFixed(1), y: +y(v).toFixed(1), v, month: months[Math.floor(i / perMonth)] }));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  const end = pts[pts.length - 1];
  const byMonth = months.map((m, j) => `${m} ${values.slice(j * perMonth, (j + 1) * perMonth).join(" and ")}`).join(", ");

  return (
    <section className="box" data-reveal style={{ padding: 22 }}>
      <div className="db-box-head">
        <div className="db-title"><h2 className="d" style={{ fontSize: 24 }}>Monthly learning activity</h2><SampleTag what="Monthly activity" /></div>
        <span className="lab">Last {months.length} months</span>
      </div>
      {/* Labels are HTML over the plot, so they stay 12px when the chart scales down on a phone */}
      <div className="db-area">
        <svg
          role="img"
          aria-label={`Learning activity on a scale of 0 to 100, ${months[0]} to ${months[months.length - 1]}, ${perMonth} readings a month: ${byMonth}. It ends at ${end.v}.`}
          viewBox={`0 0 ${W} ${H}`}
        >
          <path d={`M${X0} 20H${X1}M${X0} 70H${X1}M${X0} 120H${X1}`} style={{ stroke: "var(--hair)" }} strokeWidth="1" fill="none" />
          <path d={`${line} L${X1} ${Y_BASE} L${X0} ${Y_BASE} Z`} style={{ fill: "var(--amb)" }} />
          <path d={line} fill="none" style={{ stroke: "var(--ink)" }} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={`M${X0} ${Y_BASE}H${X1}`} style={{ stroke: "var(--ink)" }} strokeWidth="2" />
          <rect x={end.x - 6} y={end.y - 6} width="12" height="12" style={{ fill: "var(--ink)" }} />
          {/* Hover targets larger than the marks: each reading names itself */}
          {pts.map((p, i) => (
            <circle key={i} className="db-pt" cx={p.x} cy={p.y} r="12"><title>{`${p.month}: ${p.v}`}</title></circle>
          ))}
        </svg>
        <div className="m db-area-labels" aria-hidden="true">
          {/* The end value sits inside the fill under its marker: clear of the line at any scale */}
          <span className="db-area-end" style={{ right: pct(W - end.x, W), top: pct(end.y + 6, H) }}>{end.v}</span>
          {months.map((m, j) => (
            j === months.length - 1
              ? <span key={m} style={{ right: pct(W - X1, W), top: "100%" }}>{m}</span>
              : <span key={m} style={{ left: pct(pts[j * perMonth].x, W), top: "100%" }}>{m}</span>
          ))}
        </div>
      </div>
    </section>
  );
}

/** "Problems by difficulty": one segmented bar; the legend tells the bands apart by pips and the word. */
export function DifficultyBar() {
  const total = SOLVED.reduce((n, s) => n + s.n, 0);
  const share = (n: number) => `${(n / total) * 100}%`;
  const biggest = SOLVED.reduce((a, b) => (b.n > a.n ? b : a));
  const hard = SOLVED.find(s => s.label === "Hard")?.n ?? 0;

  return (
    <section className="box" data-reveal style={{ padding: 22, "--d": ".1s" } as React.CSSProperties}>
      <div className="db-box-head">
        <div className="db-title"><h2 className="d" style={{ fontSize: 24 }}>Problems by difficulty</h2><SampleTag what="Problems by difficulty" /></div>
        <span className="lab">{total} solved</span>
      </div>
      <div className="db-split" role="img" aria-label={`${total} problems solved: ${SOLVED.map(s => `${s.n} ${s.label.toLowerCase()}`).join(", ")}.`}>
        {SOLVED.map(s => <div key={s.label} className="m" data-level={s.label} title={`${s.label}: ${s.n} of ${total}`} style={{ width: share(s.n) }}>{s.n}</div>)}
      </div>
      <div className="lab db-split-key" aria-hidden="true">
        {SOLVED.map(s => <span key={s.label} style={{ width: share(s.n) }}><i className={`pip ${s.pip}`} />{s.label}</span>)}
      </div>
      <p className="mut" style={{ margin: "22px 0 0", fontSize: 15 }}>
        {biggest.label} problems are your biggest share.{hard > 0 && ` Hard ones are 1 in ${Math.round(total / hard)}.`}
      </p>
    </section>
  );
}
