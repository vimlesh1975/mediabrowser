module.exports = {
  apps: [
    {
      name: 'mediabrowser-api',
      script: 'server/index.js',
      args: '--port 27001',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: ['server'],
      ignore_watch: ['node_modules', 'dist', '.git'],
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'development',
        PORT: 27001,
      },
    },
    {
      name: 'mediabrowser',
      script: 'node_modules/vite/bin/vite.js',
      cwd: __dirname,
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'development',
      },
    },
  ],
};
