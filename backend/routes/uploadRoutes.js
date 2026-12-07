const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");
const multer = require("multer");
const uploadDirectory = process.env.VERCEL
  ? path.join("/tmp", "fieldfare", "uploads")
  : path.join(__dirname, "..", "uploads");
require("node:fs").mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadDirectory,
  filename(req, file, done) {
    const extension = file.mimetype === "image/png" ? ".png" : file.mimetype === "image/webp" ? ".webp" : ".jpg";
    done(null, `${crypto.randomUUID()}${extension}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, done) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      const error = new Error("Only JPG, PNG, and WebP images are accepted.");
      error.status = 400;
      return done(error);
    }
    done(null, true);
  },
});

const router = express.Router();
router.post("/", upload.single("image"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Choose an image to upload." });
  const prefix = process.env.VERCEL ? "/api/uploads" : "/uploads";
  res.status(201).json({ imageUrl: `${prefix}/${req.file.filename}` });
});

module.exports = router;
