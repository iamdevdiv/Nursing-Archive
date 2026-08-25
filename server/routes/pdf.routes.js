import express from "express";
import path from "path";
import fs from "fs";
import { Pdf } from "../models/Pdf.js";
import { upload, uploadDir } from "../middleware/upload.js";
import { requireAdmin, requireStudentOrAdmin } from "../middleware/auth.js";
import { toTitleCase } from "../utils/titleCase.js";
import {
  isR2Configured,
  uploadToR2,
  getR2PresignedUploadUrl,
  getR2PresignedViewUrl,
  getR2PresignedDownloadUrl,
  getR2ObjectStream,
  deleteFromR2,
} from "../services/r2Storage.js";

const router = express.Router();

// 1. Get PDFs list (supports filter by semester, subject, and search query)
router.get("/", requireStudentOrAdmin, async (req, res) => {
  try {
    const { semester, subject, search } = req.query;

    const filter = {};

    if (semester) {
      filter.semester = Number(semester);
    }

    if (subject && subject.trim() !== "") {
      filter.subject = subject.trim();
    }

    if (search && search.trim() !== "") {
      const searchRegex = new RegExp(search.trim(), "i");
      filter.$or = [
        { displayName: searchRegex },
        { subject: searchRegex },
      ];
    }

    const pdfs = await Pdf.find(filter).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: pdfs.length,
      pdfs,
    });
  } catch (error) {
    console.error("Error fetching PDFs:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch PDF documents",
      error: error.message,
    });
  }
});

// 2. Get distinct subjects (optionally filtered by semester)
router.get("/subjects", requireStudentOrAdmin, async (req, res) => {
  try {
    const { semester } = req.query;
    const filter = {};
    if (semester) {
      filter.semester = Number(semester);
    }

    const subjects = await Pdf.distinct("subject", filter);
    subjects.sort();

    return res.json({
      success: true,
      subjects,
    });
  } catch (error) {
    console.error("Error fetching subjects:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subjects",
      error: error.message,
    });
  }
});

// 2b. Get available semesters (semesters that have at least one uploaded PDF)
router.get("/available-semesters", requireStudentOrAdmin, async (req, res) => {
  try {
    const distinctSemesters = await Pdf.distinct("semester");
    // Sort numerically 1-8
    const sorted = distinctSemesters.map(Number).sort((a, b) => a - b);

    return res.json({
      success: true,
      semesters: sorted,
    });
  } catch (error) {
    console.error("Error fetching available semesters:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch available semesters",
      error: error.message,
    });
  }
});

// 3. View PDF inline (Open in new tab without downloading)
router.get("/:id/view", async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).send("PDF document not found");
    }

    // Cloudflare R2 Storage (Direct high-speed presigned stream/redirect)
    if (pdf.storageType === "r2" || pdf.r2Key) {
      const key = pdf.r2Key || pdf.filename;
      try {
        const presignedUrl = await getR2PresignedViewUrl(key, pdf.displayName, pdf.originalName);
        if (presignedUrl) {
          return res.redirect(presignedUrl);
        }
        // Fallback: stream from R2 directly
        const r2Stream = await getR2ObjectStream(key);
        res.setHeader("Content-Type", pdf.mimeType || "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${encodeURIComponent(pdf.displayName)}"`
        );
        return r2Stream.pipe(res);
      } catch (r2Err) {
        console.error("R2 view error:", r2Err);
        return res.status(500).send("Failed to stream document from Cloudflare R2");
      }
    }

    // Local Disk Fallback
    const filePath = path.join(uploadDir, pdf.filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).send("Document file missing from storage");
    }

    const ext = path.extname(pdf.filename) || path.extname(pdf.originalName) || ".pdf";
    const baseName = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
    const safeFilename = encodeURIComponent(`${baseName}${ext}`);

    res.setHeader("Content-Type", pdf.mimeType || "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${safeFilename}"; filename*=UTF-8''${safeFilename}`
    );

    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error("Error viewing document:", error);
    return res.status(500).send("Error streaming document");
  }
});

// 4. Download document directly (Attachment header)
router.get("/:id/download", async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).send("Document not found");
    }

    // Cloudflare R2 Storage (Direct download presigned redirect)
    if (pdf.storageType === "r2" || pdf.r2Key) {
      const key = pdf.r2Key || pdf.filename;
      try {
        const presignedDownloadUrl = await getR2PresignedDownloadUrl(key, pdf.displayName, pdf.originalName);
        if (presignedDownloadUrl) {
          return res.redirect(presignedDownloadUrl);
        }
        // Fallback: stream with attachment headers
        const r2Stream = await getR2ObjectStream(key);
        const ext = path.extname(key) || path.extname(pdf.originalName) || ".pdf";
        const baseName = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
        const safeFilename = `${baseName}${ext}`;

        res.setHeader("Content-Type", pdf.mimeType || "application/octet-stream");
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${encodeURIComponent(safeFilename)}"`
        );
        return r2Stream.pipe(res);
      } catch (r2Err) {
        console.error("R2 download error:", r2Err);
        return res.status(500).send("Failed to download document from Cloudflare R2");
      }
    }

    // Local Disk Fallback
    const filePath = path.join(uploadDir, pdf.filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).send("Document file missing from storage");
    }

    const ext = path.extname(pdf.filename) || path.extname(pdf.originalName) || ".pdf";
    const baseName = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
    const downloadName = `${baseName}${ext}`;

    return res.download(filePath, downloadName, (err) => {
      if (err && !res.headersSent) {
        console.error("Download error:", err);
        return res.status(500).send("Error downloading file");
      }
    });
  } catch (error) {
    console.error("Error initiating download:", error);
    return res.status(500).send("Error downloading document");
  }
});

// 5a. Request Presigned Upload URL for direct Browser-to-Cloudflare-R2 upload (Bypasses Vercel 4.5MB limit)
router.post("/upload-url", requireAdmin, async (req, res) => {
  try {
    if (!isR2Configured()) {
      return res.json({
        success: true,
        useDirectUpload: false,
      });
    }

    const { originalName, mimeType } = req.body;
    const { uploadUrl, key } = await getR2PresignedUploadUrl(
      originalName || "document.pdf",
      mimeType || "application/pdf"
    );

    return res.json({
      success: true,
      useDirectUpload: true,
      uploadUrl,
      key,
    });
  } catch (err) {
    console.error("Presigned upload URL generation failed:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to generate direct upload URL",
      error: err.message,
    });
  }
});

// 5b. Save PDF metadata after direct browser-to-R2 upload
router.post("/save-metadata", requireAdmin, async (req, res) => {
  try {
    const { semester, subject, displayName, r2Key, fileSize, originalName, mimeType } = req.body;

    if (!semester || !subject || !displayName || !r2Key) {
      return res.status(400).json({
        success: false,
        message: "Semester, subject, display name, and upload key are required",
      });
    }

    const parsedSemester = Number(semester);
    if (isNaN(parsedSemester) || parsedSemester < 1 || parsedSemester > 8) {
      return res.status(400).json({
        success: false,
        message: "Semester must be a number between 1 and 8",
      });
    }

    const newPdf = await Pdf.create({
      displayName: toTitleCase(displayName),
      subject: toTitleCase(subject),
      semester: parsedSemester,
      filename: r2Key,
      r2Key,
      storageType: "r2",
      originalName: originalName || "document.pdf",
      fileSize: Number(fileSize) || 0,
      mimeType: mimeType || "application/pdf",
    });

    return res.status(201).json({
      success: true,
      message: "PDF uploaded and registered successfully",
      pdf: newPdf,
    });
  } catch (err) {
    console.error("Save metadata error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to save PDF metadata",
      error: err.message,
    });
  }
});

// 5c. Upload new PDF via server (Fallback for local dev or small files)
router.post(
  "/upload",
  requireAdmin,
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid PDF file to upload",
        });
      }

      const { semester, subject, displayName } = req.body;

      if (!semester || !subject || !displayName) {
        return res.status(400).json({
          success: false,
          message: "Semester (1-8), Subject Name, and Display Name are required",
        });
      }

      const parsedSemester = Number(semester);
      if (isNaN(parsedSemester) || parsedSemester < 1 || parsedSemester > 8) {
        return res.status(400).json({
          success: false,
          message: "Semester must be a number between 1 and 8",
        });
      }

      // Titlecase subject and display name
      const titlecasedSubject = toTitleCase(subject);
      const titlecasedDisplayName = toTitleCase(displayName);

      let filename = "";
      let r2Key = null;
      let storageType = "local";

      // Check if Cloudflare R2 is configured
      if (isR2Configured()) {
        const r2Result = await uploadToR2(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype || "application/pdf"
        );
        r2Key = r2Result.key;
        filename = r2Result.key;
        storageType = "r2";
      } else {
        // Local Disk Fallback
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const ext = path.extname(req.file.originalname).toLowerCase() || ".pdf";
        filename = `pdf-${uniqueSuffix}${ext}`;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, req.file.buffer);
        storageType = "local";
      }

      const newPdf = await Pdf.create({
        displayName: titlecasedDisplayName,
        subject: titlecasedSubject,
        semester: parsedSemester,
        filename,
        r2Key,
        storageType,
        originalName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype || "application/pdf",
      });

      return res.status(201).json({
        success: true,
        message: "PDF uploaded successfully",
        pdf: newPdf,
      });
    } catch (error) {
      console.error("PDF upload error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to upload PDF",
        error: error.message,
      });
    }
  }
);

// 6. Update PDF metadata (Admin only)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const { semester, subject, displayName } = req.body;
    const pdf = await Pdf.findById(req.params.id);

    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: "PDF not found",
      });
    }

    if (semester !== undefined) {
      const sem = Number(semester);
      if (isNaN(sem) || sem < 1 || sem > 8) {
        return res.status(400).json({
          success: false,
          message: "Semester must be between 1 and 8",
        });
      }
      pdf.semester = sem;
    }

    if (subject && subject.trim()) {
      pdf.subject = toTitleCase(subject);
    }

    if (displayName && displayName.trim()) {
      pdf.displayName = toTitleCase(displayName);
    }

    await pdf.save();

    return res.json({
      success: true,
      message: "PDF updated successfully",
      pdf,
    });
  } catch (error) {
    console.error("Error updating PDF:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update PDF",
      error: error.message,
    });
  }
});

// 7. Delete PDF (Admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: "PDF record not found",
      });
    }

    // Delete from Cloudflare R2
    if (pdf.storageType === "r2" || pdf.r2Key) {
      const key = pdf.r2Key || pdf.filename;
      await deleteFromR2(key);
    } else {
      // Remove file from disk
      const filePath = path.join(uploadDir, pdf.filename);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (fileErr) {
          console.warn("Could not delete file from disk:", fileErr.message);
        }
      }
    }

    await Pdf.findByIdAndDelete(req.params.id);

    return res.json({
      success: true,
      message: "PDF removed from archive successfully",
    });
  } catch (error) {
    console.error("Error deleting PDF:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete PDF",
      error: error.message,
    });
  }
});

export default router;
