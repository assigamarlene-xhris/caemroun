import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#C30B44", dark: "#9E0736", soft: "#FBE0E9" },
        ink: "#222426",
        mute: "#6B7280",
        tab: "#E8EAEE",
        soldout: "#8E8F94",
        limited: "#F29A33",
        soon: "#F5D249",
      },
      fontFamily: {
        sans: ["Raleway", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        admin: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 2px 12px rgba(0,0,0,.10)",
        sheet: "0 -10px 40px rgba(0,0,0,.18)",
        pop: "0 8px 30px rgba(15,23,42,.12)",
      },
    },
  },
  plugins: [],
};
export default config;
