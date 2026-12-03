const PATHS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  heart: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  minus: '<path d="M5 12h14"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3Z"/>',
  list: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  tag: '<path d="M2 12V2h10l10 10-10 10Z"/><circle cx="7" cy="7" r="1.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  sort: '<path d="M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/>',
} as const;

export type IconName = keyof typeof PATHS;

/** Decorative by default; pass a label when the icon is the only content of a control. */
export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg className={`${className} shrink-0`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: PATHS[name] }} />
  );
}

/** The company mark. The towers take the text colour (navy on light, white on dark); the V stays gold. The name beside it is the accessible text. */
export function Logo({ className = "h-8 w-auto" }: { className?: string }) {
  return (
    <svg className={`${className} shrink-0`} viewBox="424 476 1082 980" aria-hidden="true">
      <g fill="currentColor"><path d="M858 572 956 482V1082L925 1120V720Q888 724 858 746Z" /><path d="M771 828 859 753V1209L771 1098Z" /><path d="M1095 770 1165 830V1100L1095 1187Z" /></g>
      <g fill="#C79C57" fillRule="evenodd">
        <path d="M980 494 1075 598V1198L1028 1140 1033 1130V1112L1018 1110 1017 1130 980 1082ZM1018 613 1034 637V730L1031 738 1018 732ZM1018 792 1035 782V815L1018 828ZM1018 900 1034 908V938L1018 948Z" />
        <path d="M428 893H595Q585 905 600 925L968 1383 1330 925Q1345 905 1338 893H1502L1432 932Q1420 940 1395 975L1025 1450H908L520 955Q505 935 497 932Z" />
        <path d="M930 1183h32v32h-32zM973 1183h32v32h-32zM930 1226h32v31h-32zM973 1226h32v31h-32z" />
      </g>
    </svg>
  );
}
