
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const compression = require("compression");

const app = express();
const PORT = process.env.PORT || 4000;

const userRoutes = require("./routes/user.routes");
const loadRoutes = require("./routes/load.routes");
const picRoutes = require("./routes/pics.routes");
const verifyRoutes = require("./routes/verify.routes");

app.use(express.json());
app.use(compression());

app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  })
);

app.use("/", userRoutes);
app.use("/load", loadRoutes);
app.use("/pic", picRoutes);
app.use("/verify", verifyRoutes);

const run = async () => {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error("MONGODB_URI is missing from .env file");
    }

    await mongoose.connect(process.env.MONGODB_URI);

    console.log("MongoDB connected successfully");

    app.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
};

run();
