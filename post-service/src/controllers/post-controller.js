const Post = require("../models/Post");
const { logger } = require("../utils/logger");
const { publishEvent } = require("../utils/rabbitmq");
const { validateCreatePost } = require("../utils/validation");

const createPost = async (req, res) => {
  logger.info(`Create post endpoint hit...`);
  try {
    const { error } = validateCreatePost(req.body);
    if (error) {
      logger.warn("Validation Error", error.details[0].message);
      return res.status(400).json({
        success: false,
        message: error.details[0].message,
      });
    }
    const { content, mediaIds } = req.body;
    const newlyCreatedPost = new Post({
      user: req.user.userId,
      content: content,
      mediaIds: mediaIds || [],
    });
    logger.info("Create post endpoint hit...");
    await newlyCreatedPost.save();
    await publishEvent("post.created", {
      postId: newlyCreatedPost._id.toString(),
      userId: newlyCreatedPost.user.toString(),
      content: newlyCreatedPost.content,
      createdAt: newlyCreatedPost.createdAt,
    });

    
    await invalidatePostCache(req, newlyCreatedPost._id.toString());
    logger.info(`Post created successfully`, newlyCreatedPost);
    return res.status(201).json({
      success: true,
      message: "Post created successfully",
    });
  } catch (e) {
    logger.error("Error creating post");
    return res.status(500).json({
      success: false,
      message: `Error creating post`,
    });
  }
};
async function invalidatePostCache(req, input) {
  const cachedKey = `post:${input}`;
  await req.redisClient.del(cachedKey);

  const keys = await req.redisClient.keys("posts:*");
  if (keys.length > 0) {
    await req.redisClient.del(keys);
  }
}
const getAllPosts = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const startIndex = (page - 1) * limit;
    const cacheKey = `posts:${page}:${limit}`;
    const cachedPosts = await req.redisClient.get(cacheKey);
    if (cachedPosts) {
      return res.json(JSON.parse(cachedPosts));
    }
    const posts = await Post.find({})
      .sort({ createdAt: -1 })
      .skip(startIndex)
      .limit(limit);
    const totalNoOfPosts = await Post.countDocuments();
    const result = {
      posts,
      currentpage: page,
      totalPages: Math.ceil(totalNoOfPosts / limit),
      totalPosts: totalNoOfPosts,
    };

    // save your posts in redis cache
    await req.redisClient.setex(cacheKey, 300, JSON.stringify(result));
    res.json(result);

    logger.info("Get all post endpoint hit...");
  } catch (e) {
    logger.error("Error getting all post");
    return res.status(500).json({
      success: false,
      message: `Error getting all post`,
    });
  }
};
const getPost = async (req, res) => {
  try {
    logger.info("Get post endpoint hit...");
    const postId = req.params.id;
    const cachekey = `post:${postId}`;
    const cachedPost = await req.redisClient.get(cachekey);
    if (cachedPost) {
      return res.json(JSON.parse(cachedPost));
    }
    const singlePostDetailsById = await Post.findById(postId);
    if (!singlePostDetailsById) {
      return res.status(404).json({
        message: `Post not found`,
        success: false,
      });
    }
    await req.redisClient.setex(
      cachedPost,
      3600,
      JSON.stringify(singlePostDetailsById)
    );
    res.json(singlePostDetailsById);
  } catch (e) {
    logger.error("Error getting post");
    return res.status(500).json({
      success: false,
      message: `Error getting post`,
    });
  }
};
const deletePost = async (req, res) => {
  try {
    logger.info("Delete post endpoint hit...");
    const post = await Post.findOneAndDelete({
      _id: req.params.id,
      user: req.user.userId,
    });
    if (!post) {
      res.status(404).json({
        message: `Post not found`,
        success: false,
      });
    }
    // publish post delete method
    await publishEvent("post.deleted", {
      postId: post._id.toString(),
      userId: req.user.userId,
      mediaIds: post.mediaIds,
    });
    await invalidatePostCache(req, req.params.id);
    res.json({
      message: `Post deleted successfully`,
    });
  } catch (e) {
    logger.error("Error deleting post");
    return res.status(500).json({
      success: false,
      message: `Error deleting post`,
    });
  }
};

module.exports = { deletePost, createPost, getAllPosts, getPost };
