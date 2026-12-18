import express from "express";
import { mkdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { openDatabase } from "./database.js";

const app = express();
const dataFolder = fileURLToPath(new URL("./data/", import.meta.url));
const distFolder = fileURLToPath(new URL("../dist/", import.meta.url));
// make the database folder if needed
mkdirSync(dataFolder, { recursive: true });
const db = openDatabase(join(dataFolder, "studytrack.db"));

app.use(express.json());

// routes for assignments
app.get("/api/assignments", (req, res) => {
    res.json(db.getAssignments());
});

app.post("/api/assignments", (req, res) => {
    try {
        res.status(201).json(db.addAssignment(req.body));
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.put("/api/assignments/:id", (req, res) => {
    try {
        const assignment = db.updateAssignment(Number(req.params.id), req.body);
        if (!assignment) return res.status(404).json({ error: "Assignment not found." });
        res.json(assignment);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.delete("/api/assignments/:id", (req, res) => {
    if (!db.deleteAssignment(Number(req.params.id))) {
        return res.status(404).json({ error: "Assignment not found." });
    }
    res.json({ success: true });
});

// routes for categories
app.get("/api/categories", (req, res) => {
    res.json(db.getCategories());
});

app.post("/api/categories", (req, res) => {
    try {
        res.status(201).json(db.addCategory(req.body?.name));
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
});

app.delete("/api/categories/:id", (req, res) => {
    if (!db.deleteCategory(Number(req.params.id))) {
        return res.status(404).json({ error: "Category not found." });
    }
    res.json({ success: true });
});

// serve the built frontend when running without vite
if (existsSync(distFolder)) app.use(express.static(distFolder));

app.listen(3001, "localhost", () => {
    console.log("StudyTrack server running at http://localhost:3001");
});
