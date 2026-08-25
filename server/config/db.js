import mongoose from "mongoose";

// Serverless-safe cached database connection
let cached = global.mongoose;

if (!cached) {
  cached = global.mongoose = { conn: null, promise: null };
}

export const connectDB = async () => {
  const mongoURI =
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/nursing_archive";

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    console.log(`[Database] Connecting to MongoDB...`);
    cached.promise = mongoose.connect(mongoURI, opts).then((mongooseInstance) => {
      console.log(
        `[Database] MongoDB Connected successfully: ${mongooseInstance.connection.host}/${mongooseInstance.connection.name}`
      );
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    console.error(`[Database Error] Connection failed:`, e.message);
    throw e;
  }

  return cached.conn;
};
