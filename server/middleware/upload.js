import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadDir = path.join(__dirname, "../uploads");

// Ensure local uploads directory exists for local disk fallback
if (!fs.existsSync(uploadDir)) {
  try {
    fs.mkdirSync(uploadDir, { recursive: true });
  } catch (_) {}
}

const fileFilter = (req, file, cb) => {
  const allowedMime = file.mimetype === "application/pdf";
  const allowedExt = path.extname(file.originalname).toLowerCase() === ".pdf";

  if (allowedMime || allowedExt) {
    cb(null, true);
  } else {
    cb(new Error("Only PDF documents (.pdf) are allowed!"), false);
  }
};

// Memory storage keeps file buffer in memory for instant Cloudflare R2 upload
export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: fileFilter,
});

export { uploadDir };
