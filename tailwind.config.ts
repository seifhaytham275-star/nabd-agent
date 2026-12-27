import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#080d16", panel: "#101a2a", line: "#233149", cyan: "#64e6e0" }, boxShadow: { glow: "0 0 35px rgba(100,230,224,.12)" } } },
  plugins: []
};
export default config;