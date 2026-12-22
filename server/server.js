require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");

const PORT = Number(process.env.PORT) || 5000;

const start = async () => {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < 16) {
    console.warn(
      "WARNING: JWT_SECRET is missing or shorter than 16 characters in server/.env. Authentication endpoints will reject requests until JWT_SECRET is set."
    );
  }

  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`ReleaseGuard server running on http://localhost:${PORT}`);
    });
  } catch {
    process.exit(1);
  }
};

start();
