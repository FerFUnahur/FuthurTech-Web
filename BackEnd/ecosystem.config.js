module.exports = {
  apps: [{
    name: 'futhurtech',
    cwd: __dirname,
    script: 'server.js',
    env: { NODE_ENV: 'production' },
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    out_file: './logs/futhurtech-salida.log',
    error_file: './logs/futhurtech-errores.log',
    merge_logs: true,
    max_memory_restart: '400M',
  }],
};