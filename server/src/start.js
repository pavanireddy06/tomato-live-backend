import "dotenv/config";
import { connectDB } from "./config/db.js";
import app from "./index.js";

const port = process.env.PORT || 5000;

try {
  if (process.env.TOMATO_DEMO !== "true") await connectDB();
  app.listen(port, () => console.log(`Server running on port ${port}`));
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
