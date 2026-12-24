import bcrypt from "bcryptjs";
import { Config } from "../models/Config.js";

/**
 * Returns the system config document, creating it on first run. There is no
 * hardcoded fallback for either seed password: both environment variables
 * must be set, or the server refuses to seed a new config.
 */
export async function getOrCreateSystemConfig() {
  let config = await Config.findOne({ key: "system_config" });
  if (config) return config;

  const adminPassword = process.env.ADMIN_DEFAULT_PASSWORD;
  const universalPassword = process.env.STUDENT_DEFAULT_PASSWORD;
  if (!adminPassword || !universalPassword) {
    throw new Error(
      "System configuration has not been created yet, and ADMIN_DEFAULT_PASSWORD / STUDENT_DEFAULT_PASSWORD are not both set to seed it."
    );
  }

  return Config.create({
    key: "system_config",
    authMode: "universal",
    universalPasswordHash: await bcrypt.hash(universalPassword, 10),
    adminPasswordHash: await bcrypt.hash(adminPassword, 10),
  });
}
