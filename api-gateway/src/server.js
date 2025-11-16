require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Redis = require("ioredis");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { logger } = require("./utils/logger");
const proxy = require("express-http-proxy");
const { RedisStore } = require("rate-limit-redis");
const errorHandler = require("./middleware/errorHandler");
const validateToken = require("./middleware/authMiddleware");

const app = express();

const PORT = process.env.PORT || 3000;
const redisClient = new Redis(process.env.REDIS_URL);

app.use(helmet());
app.use(cors());
app.use(express.json());
app.use((req, res, next) => {
  logger.info(`Recieved ${req.method} request to ${req.url}`);
  logger.info(`request body ${req.body}`);
  next();
});

// rate limiting
const rateLimitOptions = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    logger.warn(`Sensitive endpoint rate limit exceeded for IP : ${req.ip}`);
    res.status(429).json({
      success: false,
      message: `Too many request`,
    });
  },
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args),
  }),
});

app.use(rateLimitOptions);

const proxyOptions = {
  proxyReqPathResolver: (req) => {
    return req.originalUrl.replace(/^\/v1/, "/api");
  },
  proxyErrorHandler: (err, res, next) => {
    logger.error(`Proxy error : ${err.message}`);
    res.status(500).json({
      message: `Internal server error `,
      error: err,
    });
  },
};

// setting up proxy for our identity service
app.use(
  "/v1/auth",
  proxy(process.env.IDENTITY_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers["content-type"] = "application/json";
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response recieved from identity service : ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);
// setting up proxy for our Post service
app.use(
  "/v1/posts",
  validateToken,
  proxy(process.env.POST_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers[`content-type`] = "application/json";
      proxyReqOpts.headers[`x-user-id`] = srcReq.user.userId;
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response recieved from Post service : ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

// setting up proxy for our media service
app.use(
  "/v1/media",
  validateToken,
  proxy(process.env.MEDIA_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers[`x-user-id`] = srcReq.user.userId;
      if (!srcReq.headers[`content-type`].startsWith(`multipart/form-data`)) {
        proxyReqOpts.headers[`content-type`] = "application/json";
      }
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response recieved from Media service : ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
    parseReqBody: false,
  })
);

// proxy for search handler
app.use(
  "/v1/search",
  validateToken,
  proxy(process.env.SEARCH_SERVICE_URL, {
    ...proxyOptions,
    proxyReqOptDecorator: (proxyReqOpts, srcReq) => {
      proxyReqOpts.headers[`content-type`] = "application/json";
      proxyReqOpts.headers[`x-user-id`] = srcReq.user.userId;
      return proxyReqOpts;
    },
    userResDecorator: (proxyRes, proxyResData, userReq, userRes) => {
      logger.info(
        `Response recieved from Search service : ${proxyRes.statusCode}`
      );
      return proxyResData;
    },
  })
);

app.use(errorHandler);
// redirect using proxy
// api-gateway -> /v1/auth/register -> 3000
// identity -> /api/auth/register -> 3001

app.listen(PORT, () => {
  logger.info(`API gateway is running on port : ${PORT}`);
  logger.info(
    `Identity service is running on port : ${process.env.IDENTITY_SERVICE_URL}`
  );
  logger.info(
    `Post service is running on port : ${process.env.POST_SERVICE_URL}`
  );
  logger.info(
    `Media service is running on port : ${process.env.MEDIA_SERVICE_URL}`
  );
  logger.info(
    `Search service is running on port : ${process.env.SEARCH_SERVICE_URL}`
  );
  logger.info(`Redis URL is running on port : ${process.env.REDIS_URL}`);
});
