import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        pitch: {
          50: "#e8f5e9",
          100: "#c8e6c9",
          200: "#a5d6a7",
          300: "#81c784",
          400: "#66bb6a",
          500: "#1b5e20",
          600: "#145218",
          700: "#0d3d12",
          800: "#0a2e0e",
          900: "#061f09",
          950: "#031206",
        },
        gold: {
          300: "#ffe082",
          400: "#ffd54f",
          500: "#ffc107",
          600: "#ffb300",
          700: "#ffa000",
        },
        stadium: {
          night: "#0a1a0f",
          dark: "#0d1f14",
          mid: "#122a1a",
          light: "#1a3d28",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "system-ui", "sans-serif"],
        body: ["var(--font-body)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glass: "0 8px 32px rgba(0, 0, 0, 0.37)",
        gold: "0 0 20px rgba(255, 193, 7, 0.35)",
        glow: "0 0 40px rgba(27, 94, 32, 0.5)",
      },
      backgroundImage: {
        "stadium-gradient":
          "radial-gradient(ellipse at top, #1a3d28 0%, #0a1a0f 55%, #031206 100%)",
        "pitch-lines":
          "linear-gradient(90deg, transparent 49%, rgba(255,255,255,0.04) 50%, transparent 51%)",
      },
      animation: {
        float: "float 6s ease-in-out infinite",
        "pulse-gold": "pulseGold 2s ease-in-out infinite",
        "stadium-lights": "stadiumLights 4s ease-in-out infinite",
        "scroll-stats": "scrollStats 30s linear infinite",
      },
      keyframes: {
        float: {
          "0%, 100%": { transform: "translateY(0px) rotate(-5deg)" },
          "50%": { transform: "translateY(-20px) rotate(5deg)" },
        },
        pulseGold: {
          "0%, 100%": { boxShadow: "0 0 10px rgba(255,193,7,0.3)" },
          "50%": { boxShadow: "0 0 25px rgba(255,193,7,0.6)" },
        },
        stadiumLights: {
          "0%, 100%": { opacity: "0.4" },
          "50%": { opacity: "0.9" },
        },
        scrollStats: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
