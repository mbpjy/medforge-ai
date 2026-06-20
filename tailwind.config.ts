import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./data/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        background: "#071014",
        foreground: "#E9FBF7",
        muted: "#78909C",
        card: "rgba(13, 31, 38, 0.72)",
        border: "rgba(148, 210, 203, 0.18)",
        primary: "#27D3B7",
        secondary: "#2AA7FF",
        accent: "#F2C94C",
        danger: "#FF6B7A"
      },
      boxShadow: {
        glass: "0 18px 60px rgba(0, 0, 0, 0.28)"
      },
      backgroundImage: {
        "med-radial":
          "radial-gradient(circle at 25% 10%, rgba(39, 211, 183, 0.18), transparent 32%), radial-gradient(circle at 75% 0%, rgba(42, 167, 255, 0.18), transparent 30%)"
      }
    }
  },
  plugins: []
};

export default config;
