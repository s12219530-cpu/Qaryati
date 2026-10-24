import express from "express";
import { Village_router } from "./modules/villages/village.routes.js";

const app = express();

app.use(express.json());
app.use("/v1/villages", Village_router);

app.get("/", (req, res) => {
  res.json({ message: "Qaryati API is running successfully" });
});



export default app;
