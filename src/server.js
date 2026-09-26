const express = require("express");

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "Qaryati API is running successfully"
    });
});

app.listen(PORT, () => {
    console.log(`Qaryati server is running on http://localhost:${PORT}`);
});