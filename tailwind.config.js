/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ["'Cinzel'", "'Georgia'", "serif"],
        mono:    ["'JetBrains Mono'", "'Fira Code'", "monospace"],
      },
      animation: {
        "fade-in":    "fadeIn 0.5s ease forwards",
        "glow-pulse": "glowPulse 2s ease-in-out infinite",
      },
      keyframes: {
        fadeIn: {
          "0%":   { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        glowPulse: {
          "0%, 100%": { boxShadow: "0 0 20px rgba(251,191,36,0.1)" },
          "50%":      { boxShadow: "0 0 40px rgba(251,191,36,0.25)" },
        },
      },
    },
  },
  plugins: [],
};