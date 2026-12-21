module.exports = {
  apps: [
    {
      name: 'mediabrowser',
      script: 'server/index.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: ['server'],
      ignore_watch: ['node_modules', 'dist', '.git'],
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'development',
        PORT: 27000,
      },
    },
  ],
};
