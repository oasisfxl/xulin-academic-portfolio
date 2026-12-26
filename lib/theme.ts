import defaults from "@/data/theme.json";
export type Theme = typeof defaults;
export const siteTheme = defaults;
export function validTheme(v: Theme) {
  return (
    !!v &&
    ["auto", "light", "dark"].includes(v.mode) &&
    typeof v.color === "string" &&
    /^#[a-f0-9]{6}$/i.test(v.color) &&
    typeof v.tinted === "boolean" &&
    typeof v.black === "boolean"
  );
}

// Runs before first paint and whenever the system appearance changes.
export function paintTheme(theme: Theme) {
  const html = document.documentElement;
  const dark =
    theme.mode === "dark" ||
    (theme.mode === "auto" &&
      matchMedia("(prefers-color-scheme: dark)").matches);
  html.dataset.theme = dark ? (theme.black ? "black" : "dark") : "light";
  html.dataset.tint = String(theme.tinted);
  html.style.colorScheme = dark ? "dark" : "light";
  html.style.setProperty("--seed", theme.color);
  // Preserve contrast for text and primary controls even with custom colors.
  const rgb = [1, 3, 5].map((i) => parseInt(theme.color.slice(i, i + 2), 16));
  const luminance = (v: number[]) =>
    v.reduce(
      (l, c, i) =>
        l +
        [0.2126, 0.7152, 0.0722][i] *
          (c <= 10 ? c / 3294.6 : Math.pow((c / 255 + 0.055) / 1.055, 2.4)),
      0,
    );
  let ink = rgb;
  while (dark ? luminance(ink) < 0.3 : luminance(ink) > 0.165)
    ink = ink.map((c) => (dark ? c * 0.93 + 255 * 0.07 : c * 0.94));
  html.style.setProperty(
    "--accent",
    "rgb(" + ink.map(Math.round).join(",") + ")",
  );
}
export const themeStorage = "xf-appearance-v1";
export const themeScript = `(()=>{let t=${JSON.stringify(defaults)}; try{const custom=JSON.parse(localStorage.getItem('${themeStorage}')); if((${validTheme.toString()})(custom))t=custom}catch{} (${paintTheme.toString()})(t)})()`;
