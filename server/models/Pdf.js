import mongoose from "mongoose";

const pdfSchema = new mongoose.Schema(
  {
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
      index: true,
    },
    filename: {
      type: String,
      required: true,
    },
    r2Key: {
      type: String,
      default: null,
    },
    storageType: {
      type: String,
      enum: ["r2", "local"],
      default: "local",
    },
    originalName: {
      type: String,
      required: true,
    },
    fileSize: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      default: "application/pdf",
    },
    // Multi-format support & Auto-conversion fields
    originalFormat: {
      type: String,
      enum: ["pdf", "docx", "doc"],
      default: "pdf",
    },
    hasPdf: {
      type: Boolean,
      default: false,
    },
    hasDocx: {
      type: Boolean,
      default: false,
    },
    pdfKey: {
      type: String,
      default: null,
    },
    docxKey: {
      type: String,
      default: null,
    },
    pdfFileSize: {
      type: Number,
      default: 0,
    },
    docxFileSize: {
      type: Number,
      default: 0,
    },
    activeFormat: {
      type: String,
      enum: ["pdf", "docx"],
      default: "pdf",
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for querying by semester & subject quickly
pdfSchema.index({ semester: 1, subject: 1 });

export const Pdf = mongoose.model("Pdf", pdfSchema);
