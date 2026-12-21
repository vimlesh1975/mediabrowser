module.exports = {
  apps: [
    {
      name: 'mediabrowser',
      script: 'server/index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 27000,
      },
    },
  ],
};

