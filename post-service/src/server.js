require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const Redis = require("ioredis");
const cors = require("cors");
const helmet = require("helmet");
const postRoutes = require("./routes/post-routes");
const errorHandler = require("./middleware/errorHandler");
const { logger } = require("./utils/logger");
const { connectToRabbitMQ } = require("./utils/rabbitmq");
// const { RateLimiterRedis } = require("rate-limiter-flexible");
// const { rateLimit } = require("express-rate-limit");

const app = express();

const PORT = process.env.PORT || 3002;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    logger.info("Connected to mongodb");
  })
  .catch((e) => logger.error("Mongodb connection error", e));

const redisClient = new Redis(process.env.REDIS_URL);
//   middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  logger.info(`Recieved ${req.method} request to ${req.url}`);
  logger.info(`request body ${req.body}`);
  next();
});

// app.use((req, res, next) => {
//   rateLimiter
//     .consume(req.ip)
//     .then(() => next())
//     .catch(() => {
//       logger.warn(`Rate limit exceeded for IP : ${req.ip}`);
//       res.status(429).json({
//         success: false,
//         message: "Too many requests",
//       });
//     });
// });

// routes -> pass redis client here to routes
app.use(
  "/api/posts",
  (req, res, next) => {
    req.redisClient = redisClient;
    next();
  },
  postRoutes
);

app.use(errorHandler);

async function startServer() {
  try {
    await connectToRabbitMQ();
    app.listen(PORT, () => {
      logger.info(`Post service running on port : ${PORT}`);
    });
  } catch (error) {
    logger.error(`Failed to connect to server : `, error);
    process.exit(1);
  }
}
startServer();

// app.listen(PORT, () => {
//   logger.info(`Post service running on port : ${PORT}`);
// });

process.on("unhandledRejection", (reason, promise) => {
  logger.error(`Unhandled rejection at : ${promise}, reason : ${reason}`);
});
