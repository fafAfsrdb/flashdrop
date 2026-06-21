import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        background: "#000000",
        foreground: "#f5f5f7",
        "card-bg": "rgba(255, 255, 255, 0.05)",
        "card-border": "rgba(255, 255, 255, 0.1)",
        accent: {
          DEFAULT: "#0071e3",
          hover: "#0077ed",
        },
        success: "#30d158",
        error: "#ff453a",
        warning: "#ff9f0a",
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          '"SF Pro Display"',
          '"SF Pro Text"',
          '"Helvetica Neue"',
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
