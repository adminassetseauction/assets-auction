/** Property details and features as icon tiles (99acres "Top facilities" style). Plain markup, so server pages can use it too. */
const AREA = '<path d="M3 3h18v18H3z"/><path d="M7 17 17 7M13 7h4v4M11 17H7v-4"/>';
const DOC = '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M9 15l2 2 4-4"/>';
const SHIELD = '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>';
const KEY = '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3M17 6l3 3M15 8l2 2"/>';
const CLOCK = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
const LAYERS = '<path d="m12 2 10 5-10 5L2 7Z"/><path d="m2 12 10 5 10-5M2 17l10 5 10-5"/>';
const HOME = '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3Z"/>';
const LEAF = '<path d="M11 20A7 7 0 0 1 4 13c0-6 7-10 16-10 0 9-4 16-10 16"/><path d="M4 21c3-6 7-9 11-11"/>';
const CHECK = '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>';

const ICONS: Record<string, string> = {
  Area: AREA, "Plot area": AREA, "Land area": AREA, UDS: AREA,
  Furnishing: '<path d="M4 18v-5a2 2 0 0 1 4 0v2h8v-2a2 2 0 0 1 4 0v5ZM6 11V8a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3M6 18v2M18 18v2"/>', "Carpet area": AREA, "Built-up area": '<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M8 8h2M14 8h2M8 12h2M14 12h2"/>',
  Dimensions: '<path d="M3 17 17 3l4 4L7 21Z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
  Floors: LAYERS, Floor: LAYERS, Configuration: '<path d="M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8M2 16h20M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4"/>',
  Facing: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
  Shastra: '<path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
  Age: CLOCK, "Building age": CLOCK, Availability: KEY, Possession: KEY,
  Legal: DOC, "Legal documents": DOC, Patta: DOC, "RERA no.": DOC, Approval: SHIELD,
  "Land type": '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  Lift: '<rect x="4" y="2" width="16" height="20" rx="1"/><path d="M12 2v20M7 9l1.5-2L10 9M14 7l1.5 2L17 7"/>',
  Parking: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 0 1 0 6H9"/>',
  "Road width": '<path d="M5 21 9 3M19 21 15 3M12 4v3M12 11v3M12 18v3"/>',
  Water: '<path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5Z"/>',
  Community: '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-9M11 21v-9M13 21v-9M17 21v-9M5 12h14"/>',
  // features
  "Gated community": '<path d="M3 21V9l9-6 9 6v12"/><path d="M7 21v-9M11 21v-9M13 21v-9M17 21v-9M5 12h14"/>',
  "Children's park": '<path d="M4 21V5h4v16M4 9h4M8 5l12 16"/><circle cx="14" cy="5" r="2"/>',
  "Swimming pool": '<path d="M2 18c2 0 2-1.5 4-1.5s2 1.5 4 1.5 2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 15V5a2 2 0 0 1 4 0M16 15V5a2 2 0 0 1 4 0M8 9h8"/>',
  "Gym / sports hall": '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>',
  "Community hall": '<circle cx="9" cy="7" r="4"/><path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M22 21v-2a4 4 0 0 0-3-3.9"/>',
  "Street light": '<path d="M6 21V5a2 2 0 0 1 2-2h6M14 3l4 4h-8M14 10v1M18 10l1 1M10 10l-1 1"/>',
  "Convenience store": '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4ZM3 6h18M16 10a4 4 0 0 1-8 0"/>',
  "24×7 RO water": '<path d="M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5Z"/>',
  "24×7 security": SHIELD, "Power backup": '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
  Garden: LEAF, "Housing site": HOME, "Agri land": LEAF,
  "Commercial land": '<path d="M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6"/>',
  "Industrial land": '<path d="M2 21V10l6 4V10l6 4V6h4l2 15ZM2 21h20"/>',
};

const Glyph = ({ k }: { k: string }) => (
  <span className="grid size-11 shrink-0 place-items-center rounded-m bg-leaf-soft text-live">
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ICONS[k] ?? CHECK }} />
  </span>
);

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5";

export function FactTiles({ facts, className = "" }: { facts: Record<string, string>; className?: string }) {
  const rows = Object.entries(facts);
  if (!rows.length) return null;
  return (
    <dl className={`${GRID} ${className}`}>
      {rows.map(([k, v]) => (
        <div key={k} className="flex min-w-0 items-center gap-2.5 rounded-m border border-line p-2.5">
          <Glyph k={k} />
          <div className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="break-words text-sm font-semibold [overflow-wrap:anywhere]">{v}</dd></div>
        </div>
      ))}
    </dl>
  );
}

export function FeatureTiles({ items, className = "" }: { items: string[]; className?: string }) {
  if (!items.length) return null;
  return (
    <ul className={`${GRID} ${className}`}>
      {items.map((a) => <li key={a} className="flex min-w-0 items-center gap-2.5 rounded-m border border-line p-2.5 text-sm font-medium"><Glyph k={a} />{a}</li>)}
    </ul>
  );
}
