import mongoose from "mongoose";

const configSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "system_config",
    },
    // 'universal' or 'user_based'
    authMode: {
      type: String,
      enum: ["universal", "user_based"],
      default: "universal",
    },
    universalPasswordHash: {
      type: String,
      required: true,
    },
    adminPasswordHash: {
      type: String,
      required: true,
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    maintenanceMessage: {
      type: String,
      default: "Nursing Archive is currently undergoing scheduled maintenance and system optimization. Please check back shortly.",
    },
  },
  {
    timestamps: true,
  }
);

export const Config = mongoose.model("Config", configSchema);
