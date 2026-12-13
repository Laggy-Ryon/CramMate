import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: {
          DEFAULT: "#FFFFEB",
          soft: "#F7F7DE",
          muted: "#EFEFD2",
        },
        teal: {
          deep: "#034F46",
          hover: "#023B34",
        },
        lavender: {
          DEFAULT: "#F0D7FF",
          soft: "#F7EAFF",
        },
        ink: {
          DEFAULT: "#1A1A1A",
          muted: "#4A4A44",
        },
      },
      fontFamily: {
        serif: ["var(--font-eb-garamond)", "Georgia", "serif"],
        sans: ["var(--font-figtree)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        editorial: "3px 3px 0px #1A1A1A",
        "editorial-sm": "2px 2px 0px #1A1A1A",
      },
    },
  },
  plugins: [],
};

export default config;
