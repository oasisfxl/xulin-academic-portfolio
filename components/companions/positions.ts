export const names = ["Gemini", "Claude", "DeepSeek", "GPT"] as const;
export type Companion = (typeof names)[number];
export type Seat =
  | "studio"
  | "s0"
  | "s1"
  | "s2"
  | "s3"
  | "recent"
  | "library"
  | "reading";
export type Area = "home" | "library" | "reading" | "studio";
export type Point = { x: number; y: number };
export type Position = { seat: Seat; x: number } | ({ seat: "free" } & Point);
type Loose = Partial<Record<Companion, Point>>;
export function areaFor(path: string): Area {
  if (path.startsWith("/studio")) return "studio";
  if (path === "/") return "home";
  return /^\/(notes|projects)\//.test(path) ? "reading" : "library";
}
export function areaOf(seat: Seat): Area {
  return seat === "library" || seat === "reading" || seat === "studio"
    ? seat
    : "home";
}

export type Preferences = {
  visible: boolean;
  enabled: Companion[];
  size: number;
  activity: number;
  home: Partial<Record<Companion, { seat: Seat; x: number }>>;
  free: Partial<Record<Area, Loose>>;
  studio: Partial<Record<Companion, number>>;
  reader: Companion | "auto";
  library: Partial<Record<Companion, number>>;
  reading: number;
};

export const defaults: Preferences = {
  visible: true,
  enabled: [...names],
  size: 1,
  activity: 1,
  home: {},
  free: {},
  studio: {},
  reader: "auto",
  library: {},
  reading: 0.3,
};
export const preferenceKey = "xf.companions.v1";
export const seats: Seat[] = ["s0", "s1", "s2", "s3"];

function validX(x: unknown): x is number {
  return typeof x === "number" && x >= 0 && x <= 1;
}

export function readPreferences(): Preferences {
  try {
    const p = JSON.parse(
      localStorage.getItem(preferenceKey) || "null",
    ) as Preferences;
    if (!p || !Array.isArray(p.enabled)) return defaults;
    const enabled = names.filter((name) => p.enabled.includes(name));
    const home: Preferences["home"] = {};
    const library: Preferences["library"] = {};
    const studio: Preferences["studio"] = {};
    const free: Preferences["free"] = {};
    for (const area of ["home", "library", "reading", "studio"] as const) {
      const group: Loose = {};
      for (const name of names) {
        const pt = p.free?.[area]?.[name];
        if (pt && validX(pt.x) && validX(pt.y)) group[name] = pt;
      }
      free[area] = group;
    }
    for (const name of names) {
      const pos = p.home?.[name];
      if (
        pos &&
        (seats.includes(pos.seat) || pos.seat === "recent") &&
        validX(pos.x)
      )
        home[name] = pos;
      const x = p.library?.[name];
      if (validX(x)) library[name] = x;
      const sx = p.studio?.[name];
      if (validX(sx)) studio[name] = sx;
    }
    return {
      visible: p.visible !== false,
      enabled: enabled.length ? enabled : [...names],
      activity: [0, 1, 2].includes(p.activity) ? p.activity : defaults.activity,
      size: [0, 1, 2].includes(p.size) ? p.size : defaults.size,
      reading: validX(p.reading) ? p.reading : defaults.reading,
      home,
      library,
      studio,
      free,
      reader: names.some((n) => n === p.reader) ? p.reader : "auto",
    };
  } catch {
    return defaults;
  }
}

// Stable for a document, with an explicit override from the reader or appearance menu.
export function readerFor(p: Preferences, path: string) {
  if (p.reader !== "auto" && p.enabled.includes(p.reader)) return p.reader;
  const index = Array.from(path).reduce(
    (n, c) => (n * 31 + c.charCodeAt(0)) >>> 0,
    0,
  );
  return p.enabled[index % p.enabled.length];
}

export function occupants(p: Preferences, seat: Seat, reader: Companion) {
  if (!p.visible) return [];
  const seated = p.enabled.filter((name) => !p.free[areaOf(seat)]?.[name]);
  if (seat === "reading") {
    return seated.includes(reader) ? [{ name: reader, x: p.reading }] : [];
  }
  if (seat === "library" || seat === "studio")
    return seated.map((name, i) => ({
      name,
      x: p[seat][name] ?? (i + 0.5) / seated.length,
    }));
  return seated.flatMap((name) => {
    const i = names.indexOf(name);
    const pos = p.home[name] ?? {
      seat: seats[i],
      x: [0.66, 0.42, 0.63, 0.44][i],
    };
    return pos.seat === seat ? [{ name, x: pos.x }] : [];
  });
}

// Positions are saved as ratios. Repack on resize without overwriting the desktop layout.
export function arrange(
  group: ReturnType<typeof occupants>,
  width: number,
  size: number,
) {
  const span = Math.min(size, (width - 4) / group.length);
  let min = 2 + span / 2;
  return group
    .sort((a, b) => a.x - b.x)
    .map(({ name, x }, i) => {
      const max = width - 2 - (group.length - i - 0.5) * span;
      const center = Math.max(min, Math.min(x * width, max));
      min = center + span;
      return { name, center, span };
    });
}
