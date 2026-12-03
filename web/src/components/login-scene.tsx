// The login page background (styles: .scene in globals.css). Decorative only, so it is hidden from assistive tech.
const H = [34, 46, 40, 58, 50, 72, 62, 86, 70, 96, 80, 64, 54, 44, 36];
const LINE = H.map((h, i) => `${i ? "L" : "M"}${(((i + 0.5) / H.length) * 1000).toFixed(1)} ${(400 - (h / 100) * 400 - 14).toFixed(1)}`).join(" ");
const BIDS: [string, string, string][] = [["9%", "0s", "New bid ₹68,50,000"], ["27%", "2.4s", "Outbid +₹50,000"], ["46%", "4.8s", "Reserve met ✓"], ["63%", "1.2s", "11 bidders live"], ["80%", "3.6s", "New bid ₹1,05,00,000"]];

export function LoginScene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="towers">{H.map((h, i) => <div key={i} className={i === 5 || i === 9 ? "tw hi" : "tw"} style={{ height: `${h}%`, animationDelay: `${i * 70}ms`, "--d": `${(i * 370) % 2300}ms` } as React.CSSProperties} />)}</div>
      <svg className="line" viewBox="0 0 1000 400" preserveAspectRatio="none"><path pathLength={1} d={LINE} /></svg>
      {BIDS.map(([left, d, text]) => <span key={text} className="bid" style={{ left, "--d": d } as React.CSSProperties}>{text}</span>)}
    </div>
  );
}
