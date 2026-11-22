import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          red: "#C43531",
          redDark: "#A62A26",
          brown: "#8A5810",
          tan: "#B5845A",
          sand: "#CBB08A",
          beige: "#E2D1BC",
          linen: "#E8DCCB",
          cream: "#FAF7F2",
          wheat: "#F4EBD9",
          ink: "#1A1A1A",
          slate: "#2C3A47",
          coffee: "#4A2E1B",
          muted: "#5C5C5C",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
        script: ["var(--font-script)", "cursive"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(74,46,27,0.06), 0 4px 16px -6px rgba(74,46,27,0.12)",
      },
    },
  },
  plugins: [],
};
export default config;
