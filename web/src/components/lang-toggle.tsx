/** The client's names for two types; the stored values stay as they are. */
export const TYPE_EN: Record<string, string> = { "Independent bungalow": "Independent house or villa", "Independent villa": "Commercial building" };

/** A property type's name. */
export function TypeName({ t, short }: { t: string; short?: boolean }) {
  return <span>{short && t === "Plots" ? "Plot" : TYPE_EN[t] ?? t}</span>;
}
