import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    customId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      validate: {
        validator: function (v) {
          return /^[A-Z]{3}[0-9]{3}$/.test(v);
        },
        message: (props) =>
          `${props.value} is not a valid User ID format! Must be 3 uppercase letters followed by 3 digits (e.g. NUR001).`,
      },
    },
    passwordHash: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      trim: true,
      default: "",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);


export const User = mongoose.model("User", userSchema);
