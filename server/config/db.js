import mongoose from "mongoose";

export const connectDB = async () => {
  try {
    const mongoURI =
      process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/nursing_archive";

    console.log(`[Database] Connecting to MongoDB...`);
    const conn = await mongoose.connect(mongoURI);

    console.log(
      `[Database] MongoDB Connected successfully: ${conn.connection.host}/${conn.connection.name}`
    );
  } catch (error) {
    console.error(`[Database Error] Connection failed:`, error.message);
    // Don't crash immediately in dev to allow debugging, but log clearly
  }
};
