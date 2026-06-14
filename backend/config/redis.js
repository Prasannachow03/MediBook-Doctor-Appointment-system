const { createClient } = require("redis");

let redisClient = null;
let isRedisAvailable = false;

async function initRedis() {
  if (!process.env.REDIS_URL) return null;
  try {
    redisClient = createClient({
      url: process.env.REDIS_URL,
      password: process.env.REDIS_PASSWORD || undefined,
      socket: {
        connectTimeout: 5000,
        lazyConnect: true,
        reconnectStrategy: false,
      },
    });
    redisClient.on("error", () => { isRedisAvailable = false; });
    redisClient.on("connect", () => { isRedisAvailable = true; });
    await redisClient.connect();
    await redisClient.ping();
    isRedisAvailable = true;
    return redisClient;
  } catch (err) {
    isRedisAvailable = false;
    redisClient = null;
    throw err;
  }
}

async function getCache(key) {
  if (!isRedisAvailable || !redisClient) return null;
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch { return null; }
}

async function setCache(key, value, ttlSeconds = 300) {
  if (!isRedisAvailable || !redisClient) return false;
  try {
    await redisClient.setEx(key, ttlSeconds, JSON.stringify(value));
    return true;
  } catch { return false; }
}

async function deleteCache(...keys) {
  if (!isRedisAvailable || !redisClient) return false;
  try {
    await redisClient.del(...keys);
    return true;
  } catch { return false; }
}

async function deleteCachePattern(pattern) {
  if (!isRedisAvailable || !redisClient) return false;
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) await redisClient.del(...keys);
    return true;
  } catch { return false; }
}

module.exports = {
  initRedis,
  getCache,
  setCache,
  deleteCache,
  deleteCachePattern,
  getRedisClient: () => redisClient,
  isRedisAvailable: () => isRedisAvailable,
};