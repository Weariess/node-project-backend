const express = require("express");
const cors = require("cors");
const { connectDB } = require("./db");

const laureatesRoutes = require("./routes/laureates");

require("dotenv").config();

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/laureates", laureatesRoutes);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {

  app.listen(PORT, () => {
    console.log(`Server działa na porcie ${PORT}`);
  });

});