import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#2B2118",
        muted: "#7A6654",
        line: "#E8D8B8",
        brand: "#F6B800",
        brandDark: "#A16207",
        cream: "#FFF8E7",
        paper: "#FFFDF7",
        warn: "#A64700"
      }
    }
  },
  plugins: []
};

export default config;
