import express from "express";
import path from "path";
import fs from "fs";
import { Pdf } from "../models/Pdf.js";
import { upload, uploadDir } from "../middleware/upload.js";
import { requireAdmin, requireStudentOrAdmin } from "../middleware/auth.js";
import {
  isR2Configured,
  uploadToR2,
  getR2PresignedUploadUrl,
  getR2PresignedViewUrl,
  getR2PresignedDownloadUrl,
  getR2ObjectStream,
  getR2ObjectBuffer,
  uploadBufferWithKeyToR2,
  deleteFromR2,
  getMimeTypeFromExt,
} from "../services/r2Storage.js";
import { isAdobeConfigured, convertDocxToPdf } from "../services/adobePdfService.js";

const router = express.Router();

// Lets search text contain characters such as "(" without being read as regex syntax
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Helper to determine format from extension / mime
const detectFormat = (filename = "", mime = "") => {
  const ext = path.extname(filename).toLowerCase();
  if (ext === ".docx" || mime.includes("openxmlformats") || mime.includes("wordprocessingml")) return "docx";
  if (ext === ".doc" || mime.includes("msword")) return "doc";
  return "pdf";
};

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
      const searchRegex = new RegExp(escapeRegex(search.trim()), "i");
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

// Helper to ensure PDF key exists (converts on-the-fly if needed)
async function ensurePdfKey(pdf) {
  if (pdf.pdfKey) return pdf.pdfKey;
  if (pdf.originalFormat === "pdf") return pdf.r2Key || pdf.filename;

  // If original is DOCX and Adobe is configured, convert on the fly!
  if ((pdf.docxKey || pdf.originalFormat === "docx" || pdf.originalFormat === "doc") && isAdobeConfigured()) {
    try {
      const docxSourceKey = pdf.docxKey || pdf.r2Key || pdf.filename;
      console.log(`On-demand converting DOCX (${docxSourceKey}) to PDF...`);
      const docxBuffer = await getR2ObjectBuffer(docxSourceKey);
      const convertedPdfBuffer = await convertDocxToPdf(
        docxBuffer,
        pdf.mimeType || "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
      const convertedPdfKey = docxSourceKey.replace(/\.(docx|doc)$/i, "") + "-converted.pdf";
      await uploadBufferWithKeyToR2(convertedPdfBuffer, convertedPdfKey, "application/pdf");

      pdf.pdfKey = convertedPdfKey;
      pdf.hasPdf = true;
      pdf.pdfFileSize = convertedPdfBuffer.length;
      await pdf.save();
      console.log(`On-demand conversion saved to PDF key: ${convertedPdfKey}`);
      return convertedPdfKey;
    } catch (err) {
      console.error("On-demand conversion failed:", err.message);
    }
  }
  return null;
}

// 3a. Get direct high-speed presigned view URL for inline browser tab rendering
router.get("/:id/view-url", requireStudentOrAdmin, async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).json({ success: false, message: "Document not found" });
    }

    const targetKey = await ensurePdfKey(pdf);
    if (!targetKey) {
      return res.status(400).json({
        success: false,
        message: "Word (.docx) documents cannot be previewed inline in browser tabs. Please use download.",
      });
    }

    if (pdf.storageType === "r2" || isR2Configured()) {
      try {
        const presignedUrl = await getR2PresignedViewUrl(targetKey, pdf.displayName, ".pdf");
        if (presignedUrl) {
          return res.json({ success: true, url: presignedUrl });
        }
      } catch (r2Err) {
        console.error("R2 view-url error:", r2Err);
      }
    }

    // Local fallback URL
    return res.json({ success: true, url: `/api/pdfs/${pdf._id}/view` });
  } catch (error) {
    console.error("Error getting view URL:", error);
    return res.status(500).json({ success: false, message: "Failed to generate view URL" });
  }
});

// 3b. View PDF inline (Open in new tab without downloading)
router.get("/:id/view", requireStudentOrAdmin, async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).send("Document not found");
    }

    // Determine target PDF key (ensure PDF exists or convert on-the-fly)
    const targetKey = await ensurePdfKey(pdf);

    if (!targetKey) {
      return res.status(400).send("Word (.docx) documents cannot be previewed inline in browser tabs. Please use the download button.");
    }

    // Cloudflare R2 Storage (Direct high-speed presigned stream/redirect)
    if (pdf.storageType === "r2" || isR2Configured()) {
      try {
        const presignedUrl = await getR2PresignedViewUrl(targetKey, pdf.displayName, ".pdf");
        if (presignedUrl) {
          return res.redirect(presignedUrl);
        }
        // Fallback: stream from R2 directly
        const r2Stream = await getR2ObjectStream(targetKey);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
          "Content-Disposition",
          `inline; filename="${encodeURIComponent(pdf.displayName)}.pdf"; filename*=UTF-8''${encodeURIComponent(pdf.displayName)}.pdf`
        );
        return r2Stream.pipe(res);
      } catch (r2Err) {
        console.error("R2 view error:", r2Err);
        return res.status(500).send("Failed to stream document from Cloudflare R2");
      }
    }

    // Local Disk Fallback
    const filePath = path.join(uploadDir, targetKey);
    if (!fs.existsSync(filePath)) {
      return res.status(404).send("Document file missing from storage");
    }

    const baseName = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
    const safeFilename = encodeURIComponent(`${baseName}.pdf`);

    res.setHeader("Content-Type", "application/pdf");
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

// 4. Download document directly (Supports ?format=pdf and ?format=docx for admins)
router.get("/:id/download", requireStudentOrAdmin, async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).send("Document not found");
    }

    const requestedFormat = (req.query.format || "").toString().toLowerCase();

    // Determine target format & target key
    let targetFormat = "pdf";
    let targetKey = null;

    if (requestedFormat === "docx") {
      targetFormat = "docx";
      targetKey = pdf.docxKey || (pdf.originalFormat === "docx" || pdf.originalFormat === "doc" ? (pdf.r2Key || pdf.filename) : null);
    } else if (requestedFormat === "pdf") {
      targetFormat = "pdf";
      targetKey = await ensurePdfKey(pdf);
      if (!targetKey) {
        // PDF could not be generated, fallback to docx
        targetFormat = "docx";
        targetKey = pdf.docxKey || pdf.r2Key || pdf.filename;
      }
    } else if (pdf.activeFormat === "docx") {
      targetFormat = "docx";
      targetKey = pdf.docxKey || (pdf.originalFormat === "docx" || pdf.originalFormat === "doc" ? (pdf.r2Key || pdf.filename) : null);
    } else {
      // PDF is active
      targetKey = await ensurePdfKey(pdf);
      if (targetKey) {
        targetFormat = "pdf";
      } else {
        // Fallback to DOCX
        targetFormat = "docx";
        targetKey = pdf.docxKey || pdf.r2Key || pdf.filename;
      }
    }

    // Safety fallback
    if (!targetKey) {
      targetKey = pdf.pdfKey || pdf.docxKey || pdf.r2Key || pdf.filename;
    }

    const ext = targetFormat === "docx" ? ".docx" : ".pdf";
    const baseName = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
    const downloadName = `${baseName}${ext}`;

    // Cloudflare R2 Storage (Direct download presigned redirect)
    if (pdf.storageType === "r2" || isR2Configured()) {
      try {
        const presignedDownloadUrl = await getR2PresignedDownloadUrl(targetKey, baseName, ext);
        if (presignedDownloadUrl) {
          return res.redirect(presignedDownloadUrl);
        }
        // Fallback: stream with attachment headers
        const r2Stream = await getR2ObjectStream(targetKey);
        const mimeType = targetFormat === "docx"
          ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          : "application/pdf";

        res.setHeader("Content-Type", mimeType);
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${encodeURIComponent(downloadName)}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`
        );
        return r2Stream.pipe(res);
      } catch (r2Err) {
        console.error("R2 download error:", r2Err);
        return res.status(500).send("Failed to download document from Cloudflare R2");
      }
    }

    // Local Disk Fallback
    const filePath = path.join(uploadDir, targetKey);
    if (!fs.existsSync(filePath)) {
      return res.status(404).send("Document file missing from storage");
    }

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

// 5a. Request Presigned Upload URL for direct Browser-to-Cloudflare-R2 upload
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

// 5b. Save document metadata after direct browser-to-R2 upload (Handles Adobe PDF auto-conversion)
router.post("/save-metadata", requireAdmin, async (req, res) => {
  try {
    const {
      semester,
      subject,
      displayName,
      r2Key,
      fileSize,
      originalName,
      mimeType,
      autoConvert = true,
    } = req.body;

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

    const format = detectFormat(originalName, mimeType);
    let docxKey = null;
    let pdfKey = null;
    let hasDocx = false;
    let hasPdf = true;
    let activeFormat = "pdf";
    let finalKey = r2Key;
    let finalFileSize = Number(fileSize) || 0;
    let docxFileSize = 0;
    let pdfFileSize = 0;
    let finalMimeType = "application/pdf";

    if (format === "docx" || format === "doc") {
      docxKey = r2Key;
      hasDocx = true;
      docxFileSize = Number(fileSize) || 0;

      const shouldConvert = autoConvert === true || autoConvert === "true";

      if (shouldConvert) {
        if (isAdobeConfigured()) {
          try {
            console.log(`Converting DOCX "${originalName}" to PDF with Adobe PDF Services API...`);
            // Download the uploaded DOCX buffer from R2
            const docxBuffer = await getR2ObjectBuffer(r2Key);
            // Convert using Adobe REST API
            const convertedPdfBuffer = await convertDocxToPdf(docxBuffer, mimeType);

            // Upload the converted PDF to R2
            const convertedPdfKey = r2Key.replace(/\.(docx|doc)$/i, "") + "-converted.pdf";
            await uploadBufferWithKeyToR2(convertedPdfBuffer, convertedPdfKey, "application/pdf");

            pdfKey = convertedPdfKey;
            hasPdf = true;
            pdfFileSize = convertedPdfBuffer.length;
            activeFormat = "pdf"; // Default to PDF for students
            finalKey = convertedPdfKey;
            finalFileSize = convertedPdfBuffer.length;
            finalMimeType = "application/pdf";
            console.log(`Auto-conversion succeeded. Saved PDF key: ${convertedPdfKey}`);
          } catch (adobeErr) {
            console.error("Adobe conversion failed during save-metadata:", adobeErr.message);
            // Fallback: keep DOCX as active
            hasPdf = false;
            activeFormat = "docx";
            finalKey = r2Key;
            finalMimeType = mimeType || "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
          }
        } else {
          console.warn("Adobe PDF Services not configured in environment. Storing as DOCX.");
          hasPdf = false;
          activeFormat = "docx";
          finalKey = r2Key;
          finalMimeType = mimeType || "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        }
      } else {
        // Auto convert was turned off by admin
        hasPdf = false;
        activeFormat = "docx";
        finalKey = r2Key;
        finalMimeType = mimeType || "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      }
    } else {
      // Direct PDF upload
      pdfKey = r2Key;
      hasPdf = true;
      hasDocx = false;
      activeFormat = "pdf";
      pdfFileSize = Number(fileSize) || 0;
      finalKey = r2Key;
      finalMimeType = "application/pdf";
    }

    const newPdf = await Pdf.create({
      displayName: displayName.trim(),
      subject: subject.trim(),
      semester: parsedSemester,
      filename: finalKey,
      r2Key: finalKey,
      storageType: "r2",
      originalName: originalName || "document.pdf",
      fileSize: finalFileSize,
      mimeType: finalMimeType,
      originalFormat: format,
      hasPdf,
      hasDocx,
      pdfKey,
      docxKey,
      pdfFileSize,
      docxFileSize,
      activeFormat,
    });

    return res.status(201).json({
      success: true,
      message: hasDocx && hasPdf
        ? `Uploaded and auto-converted to PDF successfully`
        : `Document registered successfully`,
      pdf: newPdf,
    });
  } catch (err) {
    console.error("Save metadata error:", err);
    return res.status(500).json({
      success: false,
      message: "Failed to save document metadata",
      error: err.message,
    });
  }
});

// 5c. Upload new document via server (Fallback for local dev or small files)
router.post(
  "/upload",
  requireAdmin,
  upload.single("file"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid document to upload",
        });
      }

      const { semester, subject, displayName, autoConvert = true } = req.body;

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

      const format = detectFormat(req.file.originalname, req.file.mimetype);
      let docxKey = null;
      let pdfKey = null;
      let hasDocx = false;
      let hasPdf = true;
      let activeFormat = "pdf";
      let docxFileSize = 0;
      let pdfFileSize = 0;
      let filename = "";
      let r2Key = null;
      let storageType = "local";

      const shouldConvert = (autoConvert === true || autoConvert === "true") && (format === "docx" || format === "doc");

      if (isR2Configured()) {
        storageType = "r2";
        // Upload original file to R2
        const r2Result = await uploadToR2(
          req.file.buffer,
          req.file.originalname,
          req.file.mimetype || "application/pdf"
        );
        r2Key = r2Result.key;
        filename = r2Result.key;

        if (format === "docx" || format === "doc") {
          docxKey = r2Key;
          hasDocx = true;
          docxFileSize = req.file.size;

          if (shouldConvert && isAdobeConfigured()) {
            try {
              const convertedPdfBuffer = await convertDocxToPdf(req.file.buffer, req.file.mimetype);
              const convertedPdfKey = r2Key.replace(/\.(docx|doc)$/i, "") + "-converted.pdf";
              await uploadBufferWithKeyToR2(convertedPdfBuffer, convertedPdfKey, "application/pdf");

              pdfKey = convertedPdfKey;
              hasPdf = true;
              pdfFileSize = convertedPdfBuffer.length;
              activeFormat = "pdf";
              r2Key = convertedPdfKey;
              filename = convertedPdfKey;
            } catch (convErr) {
              console.error("Conversion error in server fallback:", convErr);
              hasPdf = false;
              activeFormat = "docx";
            }
          } else {
            hasPdf = false;
            activeFormat = "docx";
          }
        } else {
          pdfKey = r2Key;
          hasPdf = true;
          hasDocx = false;
          activeFormat = "pdf";
          pdfFileSize = req.file.size;
        }
      } else {
        // Local Disk Fallback
        const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
        const ext = path.extname(req.file.originalname).toLowerCase() || ".pdf";
        filename = `doc-${uniqueSuffix}${ext}`;
        const filePath = path.join(uploadDir, filename);
        fs.writeFileSync(filePath, req.file.buffer);
        storageType = "local";

        if (format === "docx" || format === "doc") {
          docxKey = filename;
          hasDocx = true;
          docxFileSize = req.file.size;

          if (shouldConvert && isAdobeConfigured()) {
            try {
              const convertedPdfBuffer = await convertDocxToPdf(req.file.buffer, req.file.mimetype);
              const pdfFilename = `doc-${uniqueSuffix}-converted.pdf`;
              fs.writeFileSync(path.join(uploadDir, pdfFilename), convertedPdfBuffer);
              pdfKey = pdfFilename;
              hasPdf = true;
              pdfFileSize = convertedPdfBuffer.length;
              activeFormat = "pdf";
              filename = pdfFilename;
            } catch (err) {
              hasPdf = false;
              activeFormat = "docx";
            }
          } else {
            hasPdf = false;
            activeFormat = "docx";
          }
        } else {
          pdfKey = filename;
          hasPdf = true;
          hasDocx = false;
          activeFormat = "pdf";
          pdfFileSize = req.file.size;
        }
      }

      const newPdf = await Pdf.create({
        displayName: displayName.trim(),
        subject: subject.trim(),
        semester: parsedSemester,
        filename,
        r2Key,
        storageType,
        originalName: req.file.originalname,
        fileSize: activeFormat === "pdf" && pdfFileSize ? pdfFileSize : req.file.size,
        mimeType: activeFormat === "pdf" ? "application/pdf" : req.file.mimetype,
        originalFormat: format,
        hasPdf,
        hasDocx,
        pdfKey,
        docxKey,
        pdfFileSize,
        docxFileSize,
        activeFormat,
      });

      return res.status(201).json({
        success: true,
        message: "Document uploaded successfully",
        pdf: newPdf,
      });
    } catch (error) {
      console.error("Document upload error:", error);
      return res.status(500).json({
        success: false,
        message: "Failed to upload document",
        error: error.message,
      });
    }
  }
);

// 6. Update document metadata and toggle active student view format (PDF / DOCX)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const { semester, subject, displayName, activeFormat } = req.body;
    const pdf = await Pdf.findById(req.params.id);

    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: "Document not found",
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
      pdf.subject = subject.trim();
    }

    if (displayName && displayName.trim()) {
      pdf.displayName = displayName.trim();
    }

    // Toggle activeFormat for student view
    if (activeFormat) {
      if (activeFormat === "pdf") {
        // If document doesn't have pdfKey yet but was uploaded as DOCX, attempt conversion on demand
        if (
          !pdf.pdfKey &&
          (pdf.docxKey || pdf.originalFormat === "docx" || pdf.originalFormat === "doc") &&
          isAdobeConfigured()
        ) {
          try {
            const docxSourceKey = pdf.docxKey || pdf.r2Key || pdf.filename;
            const docxBuffer = await getR2ObjectBuffer(docxSourceKey);
            const convertedPdfBuffer = await convertDocxToPdf(
              docxBuffer,
              pdf.mimeType || "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            );
            const convertedPdfKey = docxSourceKey.replace(/\.(docx|doc)$/i, "") + "-converted.pdf";
            await uploadBufferWithKeyToR2(convertedPdfBuffer, convertedPdfKey, "application/pdf");
            pdf.pdfKey = convertedPdfKey;
            pdf.hasPdf = true;
            pdf.pdfFileSize = convertedPdfBuffer.length;
            console.log(`On-demand Adobe conversion succeeded for ${pdf._id}. Saved PDF: ${convertedPdfKey}`);
          } catch (convertErr) {
            console.error("On-demand conversion during edit failed:", convertErr.message);
          }
        }

        if (pdf.pdfKey || pdf.originalFormat === "pdf") {
          pdf.activeFormat = "pdf";
          pdf.hasPdf = true;
          pdf.r2Key = pdf.pdfKey || pdf.r2Key;
          pdf.filename = pdf.pdfKey || pdf.filename;
          if (pdf.pdfFileSize) pdf.fileSize = pdf.pdfFileSize;
          pdf.mimeType = "application/pdf";
        }
      } else if (activeFormat === "docx") {
        pdf.activeFormat = "docx";
        pdf.r2Key = pdf.docxKey || pdf.r2Key;
        pdf.filename = pdf.docxKey || pdf.filename;
        if (pdf.docxFileSize) pdf.fileSize = pdf.docxFileSize;
        pdf.mimeType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      }
    }

    await pdf.save();

    return res.json({
      success: true,
      message: "Document updated successfully",
      pdf,
    });
  } catch (error) {
    console.error("Error updating document:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update document",
      error: error.message,
    });
  }
});

// 7. Delete document (Deletes both PDF and DOCX files from Cloudflare R2)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const pdf = await Pdf.findById(req.params.id);
    if (!pdf) {
      return res.status(404).json({
        success: false,
        message: "Document record not found",
      });
    }

    // Delete from Cloudflare R2
    if (pdf.storageType === "r2" || pdf.r2Key) {
      const keysToDelete = new Set();
      if (pdf.r2Key) keysToDelete.add(pdf.r2Key);
      if (pdf.filename) keysToDelete.add(pdf.filename);
      if (pdf.pdfKey) keysToDelete.add(pdf.pdfKey);
      if (pdf.docxKey) keysToDelete.add(pdf.docxKey);

      for (const key of keysToDelete) {
        await deleteFromR2(key);
      }
    } else {
      // Remove file(s) from local disk
      const filesToDelete = new Set([pdf.filename, pdf.pdfKey, pdf.docxKey].filter(Boolean));
      for (const fname of filesToDelete) {
        const filePath = path.join(uploadDir, fname);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (fileErr) {
            console.warn("Could not delete file from disk:", fileErr.message);
          }
        }
      }
    }

    await Pdf.findByIdAndDelete(req.params.id);

    return res.json({
      success: true,
      message: "Document removed from archive successfully",
    });
  } catch (error) {
    console.error("Error deleting document:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete document",
      error: error.message,
    });
  }
});

export default router;
