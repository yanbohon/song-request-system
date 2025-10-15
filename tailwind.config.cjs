module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        priority: {
          vip: "#A40F2B",
          pinned: "#E9153C",
          super: "#F87102",
          insert: "#EA9D00",
          regular: "#016FE6"
        },
        status: {
          playing: "#22c55e",
          pending: "#eab308",
          idle: "#d1d5db"
        }
      }
    }
  },
  plugins: []
};
