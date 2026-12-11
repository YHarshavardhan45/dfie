/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        dfie: {
          ink: "#080d16",
          panel: "#101927",
          blue: "#58a6ff",
          violet: "#a78bfa",
        },
      },
    },
  },
  plugins: [],
};
