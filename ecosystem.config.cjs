module.exports = {
  apps: [
    {
      name: "caimif.sharda.ac.in",
      // Resolve from this checked-in file so PM2 never inherits a shell directory.
      cwd: __dirname,
      script: "npm",
      args: "run start -- --hostname 127.0.0.1 --port 5012",
      interpreter: "none",
      env: {
        NODE_ENV: "production",
      },
      max_memory_restart: "750M",
      time: true,
    },
  ],
};
