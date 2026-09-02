import express from "express";
import bcrypt from "bcryptjs";
import fs from "fs";
import { Config } from "../models/Config.js";
import { User } from "../models/User.js";
import { Pdf } from "../models/Pdf.js";
import { requireAdmin } from "../middleware/auth.js";
import { uploadDir } from "../middleware/upload.js";

const router = express.Router();

// Apply requireAdmin to all admin endpoints
router.use(requireAdmin);

// 1. Dashboard Statistics & Overview
router.get("/stats", async (req, res) => {
  try {
    const totalPdfs = await Pdf.countDocuments();
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const distinctSubjects = await Pdf.distinct("subject");
    const totalSubjects = distinctSubjects.length;

    const config = await Config.findOne({ key: "system_config" });

    // Calculate disk space used by PDFs
    let totalStorageBytes = 0;
    const pdfs = await Pdf.find({}, "fileSize");
    totalPdfs > 0 &&
      pdfs.forEach((p) => {
        totalStorageBytes += p.fileSize || 0;
      });

    return res.json({
      success: true,
      stats: {
        totalPdfs,
        totalSubjects,
        totalUsers,
        activeUsers,
        authMode: config?.authMode || "universal",
        maintenanceMode: !!config?.maintenanceMode,
        maintenanceMessage:
          config?.maintenanceMessage ||
          "Nursing Archive is currently undergoing scheduled maintenance and system optimization. Please check back shortly.",
        storageBytes: totalStorageBytes,
      },
    });
  } catch (error) {
    console.error("Error retrieving admin stats:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard metrics",
      error: error.message,
    });
  }
});

// 2. Change Admin Password
router.put("/change-password", async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long",
      });
    }

    let config = await Config.findOne({ key: "system_config" });
    if (!config) {
      return res.status(404).json({
        success: false,
        message: "System configuration not found",
      });
    }

    const isMatch = await bcrypt.compare(
      currentPassword,
      config.adminPasswordHash
    );
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    config.adminPasswordHash = newHash;
    await config.save();

    return res.json({
      success: true,
      message: "Admin password updated successfully",
    });
  } catch (error) {
    console.error("Error changing admin password:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update admin password",
      error: error.message,
    });
  }
});

// 3. Switch Auth Mode (universal vs user_based) and update universal password
router.put("/auth-mode", async (req, res) => {
  try {
    const { authMode, universalPassword } = req.body;

    if (authMode && !["universal", "user_based"].includes(authMode)) {
      return res.status(400).json({
        success: false,
        message: "Invalid auth mode. Choose either 'universal' or 'user_based'",
      });
    }

    let config = await Config.findOne({ key: "system_config" });
    if (!config) {
      return res.status(404).json({
        success: false,
        message: "System configuration not found",
      });
    }

    if (authMode) {
      config.authMode = authMode;
    }

    if (universalPassword && universalPassword.trim() !== "") {
      config.universalPasswordHash = await bcrypt.hash(
        universalPassword.trim(),
        10
      );
    }

    await config.save();

    return res.json({
      success: true,
      message: "Authentication settings saved successfully",
      authMode: config.authMode,
    });
  } catch (error) {
    console.error("Error updating auth settings:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update auth configuration",
      error: error.message,
    });
  }
});

// 4. Get User Accounts (for user-based system)
router.get("/users", async (req, res) => {
  try {
    const users = await User.find({}, "-passwordHash").sort({ createdAt: -1 });
    return res.json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    console.error("Error fetching users:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user accounts",
      error: error.message,
    });
  }
});

// 5. Add Single User (with YYYXXX format validation)
router.post("/users", async (req, res) => {
  try {
    const { customId, password, name } = req.body;

    if (!customId || !password) {
      return res.status(400).json({
        success: false,
        message: "User ID (YYYXXX format) and Password are required",
      });
    }

    const formattedId = customId.trim().toUpperCase();

    // Validate YYYXXX format: exactly 3 letters followed by 3 digits
    const idRegex = /^[A-Z]{3}[0-9]{3}$/;
    if (!idRegex.test(formattedId)) {
      return res.status(400).json({
        success: false,
        message:
          "User ID must strictly be 3 letters followed by 3 digits (e.g. NUR001, ABC123)",
      });
    }

    // Check if ID already exists
    const existing = await User.findOne({ customId: formattedId });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `User with ID '${formattedId}' already exists`,
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      customId: formattedId,
      passwordHash,
      name: name?.trim() || "",
      isActive: true,
    });

    return res.status(201).json({
      success: true,
      message: `User ${formattedId} created successfully`,
      user: {
        _id: user._id,
        customId: user.customId,
        name: user.name,
        isActive: user.isActive,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.error("Error creating user:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create user account",
      error: error.message,
    });
  }
});

// 6. Auto-generate / Batch Create User Accounts (YYYXXX format)
router.post("/users/auto-generate", async (req, res) => {
  try {
    const { prefix = "NUR", count = 5, defaultPassword = "password123" } =
      req.body;

    const sanitizedPrefix = prefix.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(sanitizedPrefix)) {
      return res.status(400).json({
        success: false,
        message: "Prefix must be exactly 3 uppercase letters (e.g. NUR, MED, DOC)",
      });
    }

    const numCount = Math.min(Math.max(1, Number(count) || 5), 50); // Max 50 per batch
    const createdUsers = [];
    const passwordHash = await bcrypt.hash(defaultPassword, 10);

    // Find latest ID with this prefix to continue sequence
    const existingUsers = await User.find({
      customId: new RegExp(`^${sanitizedPrefix}\\d{3}$`),
    });

    const usedNumbers = new Set(
      existingUsers.map((u) => parseInt(u.customId.substring(3), 10))
    );

    let nextNum = 1;
    for (let i = 0; i < numCount && nextNum <= 999; i++) {
      while (usedNumbers.has(nextNum) && nextNum <= 999) {
        nextNum++;
      }
      if (nextNum > 999) break;

      const generatedId = `${sanitizedPrefix}${String(nextNum).padStart(3, "0")}`;
      usedNumbers.add(nextNum);

      const user = await User.create({
        customId: generatedId,
        passwordHash,
        name: `Student ${generatedId}`,
        isActive: true,
      });

      createdUsers.push({
        _id: user._id,
        customId: user.customId,
        name: user.name,
        initialPassword: defaultPassword,
      });

      nextNum++;
    }

    return res.status(201).json({
      success: true,
      message: `Generated ${createdUsers.length} user accounts with prefix ${sanitizedPrefix}`,
      users: createdUsers,
    });
  } catch (error) {
    console.error("Auto-generate users error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to auto-generate user accounts",
      error: error.message,
    });
  }
});

// 7. Update User (Reset Password or Toggle Active Status)
router.put("/users/:id", async (req, res) => {
  try {
    const { password, isActive, name } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    if (password && password.trim() !== "") {
      user.passwordHash = await bcrypt.hash(password.trim(), 10);
    }

    if (typeof isActive === "boolean") {
      user.isActive = isActive;
    }

    if (name !== undefined) {
      user.name = name.trim();
    }

    await user.save();

    return res.json({
      success: true,
      message: `User ${user.customId} updated successfully`,
      user: {
        _id: user._id,
        customId: user.customId,
        name: user.name,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error("Error updating user:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update user account",
      error: error.message,
    });
  }
});

// 8. Delete User
router.delete("/users/:id", async (req, res) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found",
      });
    }

    return res.json({
      success: true,
      message: `User ${user.customId} deleted successfully`,
    });
  } catch (error) {
    console.error("Error deleting user:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete user account",
      error: error.message,
    });
  }
});

// 9. Toggle & Update Maintenance Mode
router.put("/maintenance", async (req, res) => {
  try {
    const { maintenanceMode, maintenanceMessage } = req.body;
    let config = await Config.findOne({ key: "system_config" });
    if (!config) {
      return res.status(404).json({
        success: false,
        message: "System configuration not found",
      });
    }

    if (typeof maintenanceMode === "boolean") {
      config.maintenanceMode = maintenanceMode;
    }

    if (typeof maintenanceMessage === "string" && maintenanceMessage.trim() !== "") {
      config.maintenanceMessage = maintenanceMessage.trim();
    }

    await config.save();

    return res.json({
      success: true,
      message: config.maintenanceMode
        ? "Maintenance mode activated. Regular users will now see the Under Maintenance screen."
        : "Maintenance mode deactivated. Normal user access restored.",
      maintenanceMode: config.maintenanceMode,
      maintenanceMessage: config.maintenanceMessage,
    });
  } catch (error) {
    console.error("Error updating maintenance settings:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update maintenance settings",
      error: error.message,
    });
  }
});

export default router;
