import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';

async function start() {
  const config = loadConfig();

  try {
    await connectDb(config.mongoUri);
  } catch (err) {
    console.error(`Could not connect to MongoDB: ${err.message}`);
    process.exit(1);
  }

  const app = createApp({ clientOrigin: config.clientOrigin });
  const server = app.listen(config.port, () => {
    console.log(`Mocklab API listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDb();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
