const required = ['MONGODB_URI'];

export function loadConfig(env = process.env) {
  const missing = required.filter((key) => !env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    port: Number(env.PORT) || 5000,
    mongoUri: env.MONGODB_URI,
    clientOrigin: env.CLIENT_ORIGIN || 'http://localhost:5173',
  };
}
