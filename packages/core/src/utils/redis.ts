export interface RedisConnectionConfig {
  host: string;
  port?: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, unknown>;
}

const DEFAULT_HOST = '127.0.0.1';
const DEFAULT_PORT = 6379;

export function buildRedisConnectionConfig(redisUrl: string): RedisConnectionConfig {
  if (!redisUrl) {
    return { host: DEFAULT_HOST, port: DEFAULT_PORT };
  }

  try {
    const parsed = new URL(redisUrl);
    const connection: RedisConnectionConfig = {
      host: parsed.hostname || DEFAULT_HOST,
      port: parsed.port ? Number(parsed.port) : undefined
    };

    if (!connection.port || Number.isNaN(connection.port)) {
      connection.port = DEFAULT_PORT;
    }

    if (parsed.username) {
      connection.username = parsed.username;
    }

    if (parsed.password) {
      connection.password = parsed.password;
    }

    const dbPath = parsed.pathname?.replace('/', '').trim();
    if (dbPath) {
      const db = Number(dbPath);
      if (!Number.isNaN(db)) {
        connection.db = db;
      }
    }

    if (parsed.protocol === 'rediss:') {
      connection.tls = {};
    }

    return connection;
  } catch {
    return { host: redisUrl, port: DEFAULT_PORT };
  }
}
