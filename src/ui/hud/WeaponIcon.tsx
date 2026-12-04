/** Compact silhouettes for the weapon belt; the playable models are real Three.js meshes. */
export function WeaponIcon({ kind }: { kind: string }) {
  const shapes: Record<string, string> = {
    rifle: "M6 17h31v-4h18v3h30v5H58v5H42l-3 12h-8l2-14H20v8H8z",
    smg: "M8 18h30v-5h13v4h24v7H50l-1 18h-8l-2-18H26l-2 11h-8l2-12H8z",
    shotgun: "M5 19h23v-4h26v3h35v4H49v6H31l-6 10h-7l4-14H8z",
    dmr: "M4 21h30v-5h4v-5h21v5h5v4h27v3H61l-4 6H42l-2 10h-9l2-13H18v7H6z",
    pistol: "M20 14h44v9H48l-1 5H37l-1 15H24l3-21h-7zm18 12h7v-3h-7z",
    energy:
      "M6 17h30v-4h19v3h27v3h7v8h-8v-4H56v6H43l-3 10h-8l1-14H20v8H8zm50 1v9h3v-9zm6 0v9h3v-9zm6 0v9h3v-9z",
  };
  return (
    <svg viewBox="0 0 96 48" fill="currentColor" aria-hidden="true">
      <path d={shapes[kind] || shapes.rifle} />
    </svg>
  );
}
