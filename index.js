require('dotenv').config();
const express = require("express");
const axios = require("axios");
const mysql = require("mysql2/promise");
const path = require("path");
const cors = require("cors");
const multer = require("multer"); // MPYA: Kwa ajili ya upload

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- CONFIGURATION YA MULTER (STORAGE) ---
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'public/uploads/'); // Hakikisha folder hili lipo
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "AIzaSyDFHpu_pb8BaG68izAXP-v89SgPkFPXzK8";

// --- ADMIN CREDENTIALS (IN-MEMORY) ---
let adminCredentials = {
    username: "Admin",
    password: "123456789"
};

// Database Connection
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASS || '',
    database: process.env.DB_NAME || 'mbeya_directory',
    waitForConnections: true,
    connectionLimit: 10
});

// 🔍 DATABASE INITIALIZER
(async () => {
    try {
        const [rows] = await pool.query("SELECT COUNT(*) as total FROM businesses");
        console.log(`📊 STATUS: Database ipo sawa. Biashara zilizopo: ${rows[0].total}`);
    } catch (err) {
        console.error("❌ ERROR: Database haipatikani.");
    }
})();

// Helper function to extract text safely
function extractText(obj) {
    if (!obj) return "";
    if (typeof obj === "string") return obj;
    if (Array.isArray(obj)) return obj.map(extractText).join("\n");
    if (typeof obj === "object") return Object.values(obj).map(extractText).join("\n");
    return "";
}

// ==========================================
// 1. USER & AI ROUTES
// ==========================================

app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.post("/api/register", async (req, res) => {
    const { name, location, email, phone, password } = req.body;
    try {
        await pool.query(
            "INSERT INTO users (full_name, location, email, phone_number, password) VALUES (?, ?, ?, ?, ?)",
            [name, location, email, phone, password]
        );
        res.json({ success: true, message: "Umejiunga kikamilifu!" });
    } catch (err) {
        console.error("Registration Error:", err.message);
        res.status(500).json({ error: "Email imekwishatumika au kosa la server." });
    }
});

app.post("/ask", async (req, res) => {
    let dbResults = [];
    try {
        const userQuestion = req.body.question;
        const [rows] = await pool.query(
            "SELECT * FROM businesses WHERE business_name LIKE ? OR description LIKE ? OR location LIKE ? OR category LIKE ?",
            [`%${userQuestion}%`, `%${userQuestion}%`, `%${userQuestion}%`, `%${userQuestion}%`]
        );
        dbResults = rows;
        let contextData = rows.length > 0 
            ? rows.map(b => `Fundi: ${b.business_name}, Eneo: ${b.location}, No: ${b.phone_number}, Maelezo: ${b.description}`).join("\n")
            : "HAKUNA BIASHARA INAYOLINGANA.";
        const promptText = `Wewe ni Msaidizi wa Mbeya Directory App. Jibu kwa Kiswahili cha kirafiki sana.\nUKWELI (DATA):\n${contextData}\nMAAGIZO:\n1. Kama data ipo, tumia format hii:\nFundi: [Jina]\nEneo: [Mahali]\nNo: [Namba]\n2. Kama hakuna, sema huduma haijaandikishwa kwa sasa Mbeya.\n3. Mwishoni mwa jibu mkaribishe mteja kupiga simu kwa kitufe hapo chini.\nSwali: ${userQuestion}`;
        try {
            const geminiResponse = await axios.post(
                `https://generativelanguage.googleapis.com/v1/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
                { contents: [{ parts: [{ text: promptText }] }] },
                { headers: { "Content-Type": "application/json" } }
            );
            const aiText = extractText(geminiResponse.data.candidates?.[0]?.content?.parts || geminiResponse.data);
            if (aiText) return res.json({ answer: aiText });
            throw new Error("Gemini response was empty");
        } catch (geminiError) {
            if (dbResults.length > 0) {
                const firstMatch = dbResults[0];
                return res.json({ answer: `Habari! Nimefanikiwa kupata mtoa huduma anayeweza kukusaidia Mbeya:\n\nFundi: ${firstMatch.business_name}\nEneo: ${firstMatch.location}\nNo: ${firstMatch.phone_number}\n\nMaelezo: ${firstMatch.description}` });
            } else {
                return res.json({ answer: "Samahani, kwa sasa huduma hiyo haijaandikishwa katika mkoa wa Mbeya." });
            }
        }
    } catch (error) {
        res.status(500).json({ error: "Server Error" });
    }
});

// ==========================================
// 2. ADMIN ROUTES (CRUDE & AUTH)
// ==========================================

app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    if (username === adminCredentials.username && password === adminCredentials.password) {
        res.json({ success: true });
    } else {
        res.status(401).json({ success: false, message: "Invalid credentials" });
    }
});

app.post("/api/admin/update-auth", (req, res) => {
    const { newUsername, newPassword } = req.body;
    if (newUsername && newPassword) {
        adminCredentials.username = newUsername;
        adminCredentials.password = newPassword;
        res.json({ success: true, message: "Admin details updated!" });
    } else {
        res.status(400).json({ error: "Missing data" });
    }
});

app.get("/admin", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "admin.html"));
});

app.get("/api/users", async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT id, full_name, location, email, phone_number, created_at FROM users ORDER BY created_at DESC");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// MPYA: Futa Mtumiaji
app.delete("/api/users/:id", async (req, res) => {
    try {
        await pool.query("DELETE FROM users WHERE id = ?", [req.params.id]);
        res.json({ message: "Mtumiaji amefutwa!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get("/api/businesses", async (req, res) => {
    const [rows] = await pool.query("SELECT * FROM businesses ORDER BY id DESC");
    res.json(rows);
});

app.post("/api/businesses", async (req, res) => {
    const { name, phone, location, category, description } = req.body;
    try {
        await pool.query(
            "INSERT INTO businesses (business_name, phone_number, location, category, description) VALUES (?, ?, ?, ?, ?)",
            [name, phone, location, category, description]
        );
        res.json({ message: "Biashara imeongezwa!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put("/api/businesses/:id", async (req, res) => {
    const { id } = req.params;
    const { name, phone, location, category, description } = req.body;
    try {
        await pool.query(
            "UPDATE businesses SET business_name = ?, phone_number = ?, location = ?, category = ?, description = ? WHERE id = ?",
            [name, phone, location, category, description, id]
        );
        res.json({ message: "Biashara imesasishwa!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete("/api/businesses/:id", async (req, res) => {
    const { id } = req.params;
    await pool.query("DELETE FROM businesses WHERE id = ?", [id]);
    res.json({ message: "Biashara imefutwa!" });
});

// ==========================================
// 3. MPYA: ADS & POSTERS ROUTES
// ==========================================

// Pata matangazo yote
app.get("/api/ads", async (req, res) => {
    try {
        const [rows] = await pool.query("SELECT * FROM ads ORDER BY created_at DESC");
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Admin kupakia tangazo (Image/Video)
app.post("/api/ads", upload.single('file'), async (req, res) => {
    const { title, description, file_type, link } = req.body;
    const filePath = `/uploads/${req.file.filename}`;
    try {
        await pool.query(
            "INSERT INTO ads (title, description, file_path, file_type, link) VALUES (?, ?, ?, ?, ?)",
            [title, description, filePath, file_type, link]
        );
        res.json({ success: true, message: "Tangazo limepakiwa!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Futa Tangazo
app.delete("/api/ads/:id", async (req, res) => {
    try {
        await pool.query("DELETE FROM ads WHERE id = ?", [req.params.id]);
        res.json({ message: "Tangazo limefutwa!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 MBEYA DIRECTORY AI LIVE: http://localhost:${PORT}`);
});