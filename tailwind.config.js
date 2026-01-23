/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./popup.html", "./popup.js"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Montserrat",
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "Helvetica",
          "Arial",
          "Apple Color Emoji",
          "Segoe UI Emoji",
        ],
      },
      boxShadow: {
        card: "0 14px 32px rgba(15, 23, 42, 0.12), 0 2px 6px rgba(15, 23, 42, 0.06)",
        logo: "0 6px 16px rgba(0, 0, 0, 0.08)",
        button: "0 10px 22px rgba(17, 24, 39, 0.18)",
      },
      borderRadius: {
        card: "18px",
        pill: "14px",
        logo: "12px",
      },
    },
  },
  plugins: [],
};
