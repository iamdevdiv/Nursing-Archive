import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Config } from "../models/Config.js";
import { User } from "../models/User.js";
import { requireAdmin, requireStudentOrAdmin } from "../middleware/auth.js";
import { getOrCreateSystemConfig } from "../services/systemConfig.js";
import {
  isLoginBlocked,
  recordLoginFailure,
  clearLoginFailures,
} from "../utils/loginLimit.js";

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error(
    "JWT_SECRET is not set. Add it to the environment before starting the server."
  );
}

// 1. Get current public auth mode (universal or user_based)
router.get("/mode", async (req, res) => {
  try {
    const config = await getOrCreateSystemConfig();

    return res.json({
      success: true,
      authMode: config.authMode || "universal",
      maintenanceMode: !!config.maintenanceMode,
      maintenanceMessage:
        config.maintenanceMessage ||
        "Nursing Archive is currently undergoing scheduled maintenance and system optimization. Please check back shortly.",
    });
  } catch (error) {
    console.error("Error fetching auth mode:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to retrieve authentication settings",
      error: error.message,
    });
  }
});

// 2. Student / Universal authentication
router.post("/student-login", async (req, res) => {
  try {
    const { password, userId } = req.body;

    if (isLoginBlocked(req, "student")) {
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Try again in 15 minutes.",
      });
    }

    const config = await getOrCreateSystemConfig();

    if (config.maintenanceMode) {
      return res.status(503).json({
        success: false,
        maintenance: true,
        message:
          config.maintenanceMessage ||
          "Nursing Archive is currently undergoing scheduled maintenance. Please check back shortly.",
      });
    }

    const currentMode = config.authMode || "universal";

    if (currentMode === "universal") {
      if (!password) {
        return res.status(400).json({
          success: false,
          message: "Archive universal password is required",
        });
      }

      const isMatch = await bcrypt.compare(
        password,
        config.universalPasswordHash
      );
      if (!isMatch) {
        recordLoginFailure(req, "student");
        return res.status(401).json({
          success: false,
          message: "Incorrect archive access password",
        });
      }
      clearLoginFailures(req, "student");

      const token = jwt.sign(
        { role: "universal", access: "student" },
        JWT_SECRET,
        { expiresIn: "3650d" } // User logged in forever
      );

      return res.json({
        success: true,
        message: "Access granted",
        token,
        user: { role: "universal" },
      });
    } else {
      // User-based authentication
      if (!userId || !password) {
        return res.status(400).json({
          success: false,
          message: "User ID and Password are required",
        });
      }

      const formattedId = userId.trim().toUpperCase();
      const user = await User.findOne({ customId: formattedId });

      if (!user) {
        recordLoginFailure(req, "student");
        return res.status(401).json({
          success: false,
          message: "Invalid User ID or Password",
        });
      }

      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: "This user account has been deactivated by the admin",
        });
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        recordLoginFailure(req, "student");
        return res.status(401).json({
          success: false,
          message: "Invalid User ID or Password",
        });
      }
      clearLoginFailures(req, "student");

      const token = jwt.sign(
        {
          id: user._id,
          role: "student",
          userId: user.customId,
          name: user.name,
        },
        JWT_SECRET,
        { expiresIn: "3650d" } // User logged in forever
      );

      return res.json({
        success: true,
        message: "Login successful",
        token,
        user: {
          role: "student",
          userId: user.customId,
          name: user.name,
        },
      });
    }
  } catch (error) {
    console.error("Student login error:", error);
    return res.status(500).json({
      success: false,
      message: "An error occurred during authentication",
      error: error.message,
    });
  }
});

// 3. Admin login
router.post("/admin-login", async (req, res) => {
  try {
    const { password, rememberMe } = req.body;

    if (!password) {
      return res
        .status(400)
        .json({ success: false, message: "Password is required" });
    }

    if (isLoginBlocked(req, "admin")) {
      return res.status(429).json({
        success: false,
        message: "Too many failed attempts. Try again in 15 minutes.",
      });
    }

    const config = await getOrCreateSystemConfig();

    const isMatch = await bcrypt.compare(password, config.adminPasswordHash);
    if (!isMatch) {
      recordLoginFailure(req, "admin");
      return res
        .status(401)
        .json({ success: false, message: "Invalid admin password" });
    }
    clearLoginFailures(req, "admin");

    // 30 days if rememberMe is checked, otherwise 24 hours (session)
    const expiresIn = rememberMe ? "30d" : "24h";

    const token = jwt.sign(
      { role: "admin", username: "admin" },
      JWT_SECRET,
      { expiresIn }
    );

    return res.json({
      success: true,
      message: "Admin authentication successful",
      token,
      rememberMe: !!rememberMe,
      admin: { role: "admin", username: "admin" },
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({
      success: false,
      message: "Admin login error",
      error: error.message,
    });
  }
});

// 4. Verify student/universal session
router.get("/me", requireStudentOrAdmin, (req, res) => {
  return res.json({
    success: true,
    user: req.user || req.admin,
  });
});

// 5. Verify admin session
router.get("/admin-me", requireAdmin, (req, res) => {
  return res.json({
    success: true,
    admin: req.admin,
  });
});

export default router;
