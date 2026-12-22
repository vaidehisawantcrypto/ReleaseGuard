const mongoose = require("mongoose");

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (!uri) {
    throw new Error(
      "MONGO_URI is not set in server/.env. Copy server/.env.example to server/.env and configure your MongoDB connection string."
    );
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    const sanitizedMessage = error.message.replace(/\/\/[^@]+@/, "//<credentials>@");
    console.error("MongoDB connection failed:", sanitizedMessage);

    if (error.name === "MongoParseError") {
      console.error(
        "Hint: Check MONGO_URI format in server/.env. Remove angle brackets (< >), avoid port numbers on mongodb+srv:// URIs, and URL-encode special characters in the password."
      );
    } else if (/bad auth|Authentication failed/i.test(error.message)) {
      console.error(
        "Hint: Verify your MongoDB Atlas database username and password in server/.env."
      );
    } else if (/ECONNREFUSED|Server selection timed out/i.test(error.message)) {
      console.error(
        "Hint: Check that MongoDB is running or that your current IP address is allowlisted in MongoDB Atlas Network Access."
      );
    }

    throw error;
  }
};

module.exports = connectDB;
