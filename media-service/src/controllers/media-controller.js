const { uploadMediaToCloudinary } = require("../utils/cloudinary");
const { logger } = require("../utils/logger");
const Media = require("../models/Media");

const uploadMedia = async (req, res) => {
  logger.info("Starting media upload");
  try {
    console.log(req.file, "req.filereq.file");
    if (!req.file) {
      logger.error(`No file found. Please try adding a file and try again.`);
      return res.status(400).json({
        message: "No file found. Please try adding a file and try again.",
        success: false,
      });
    }
    const { originalname, mimetype, buffer } = req.file;
    const userId = req.user.userId;
    logger.info(`File details : name = ${originalname}, type = ${mimetype}`);
    logger.info(`Uploading to cloudinary starting...`);
    const cloudinaryUploadResult = await uploadMediaToCloudinary(req.file);
    logger.info(
      `Cloudinary upload successful. Public id : ${cloudinaryUploadResult.public_id}`
    );
    const newlyCreatedMedia = new Media({
      publicId: cloudinaryUploadResult.public_id,
      originalName: originalname,
      mimeType: mimetype,
      url: cloudinaryUploadResult.secure_url,
      userId: userId,
    });
    await newlyCreatedMedia.save();
    res.status(201).json({
      success: true,
      mediaId: newlyCreatedMedia._id,
      url: newlyCreatedMedia.url,
      message: "Media upload is successful",
    });
  } catch (error) {
    logger.error("Error uploading media", error);
    return res.status(500).json({
      success: false,
      message: `Error uploading media`,
    });
  }
};

const getAllMedia = async (req, res) => {
  try {
    const results = await Media.find({});
    res.json({ results });
  } catch (e) {
    logger.error("Error getting media", error);
    return res.status(500).json({
      success: false,
      message: `Error getting media`,
    });
  }
};

module.exports = { uploadMedia, getAllMedia };
