/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: { DEFAULT: "#14532d", 50: "#f0f7f2", 100: "#dcebe0", 600: "#1b6b3a", 700: "#17592f", 800: "#14532d", 900: "#0e3b20" },
        field: { DEFAULT: "#4d9a3a", 50: "#f1f8ee", 100: "#e0efd9", 500: "#4d9a3a", 600: "#3e7f2e" },
        gold: { DEFAULT: "#d9a21b", 50: "#fdf7e6", 100: "#faecc0", 500: "#d9a21b", 600: "#b88413" },
        charcoal: "#1f2933",
        canvas: "#f7f8f5",
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"], display: ["Manrope", "Inter", "sans-serif"] },
      boxShadow: { card: "0 1px 2px rgba(16,24,40,.05), 0 1px 3px rgba(16,24,40,.06)" },
    },
  },
  plugins: [],
};
