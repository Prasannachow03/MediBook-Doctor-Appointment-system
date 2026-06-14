/**
 * Cloudinary Configuration — Disabled (no API keys configured)
 * Image upload feature is disabled until Cloudinary credentials are added to .env
 */

const multer = require("multer");

// Use memory storage instead of Cloudinary
const storage = multer.memoryStorage();

const uploadProfileImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"), false);
    }
  },
});

const uploadDocument = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function deleteImage(publicId) {
  console.log("Cloudinary not configured — skipping delete for:", publicId);
}

module.exports = {
  cloudinary: null,
  uploadProfileImage,
  uploadDocument,
  deleteImage,
};