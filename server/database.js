import { DatabaseSync } from "node:sqlite";

export function openDatabase(filename) {
    const db = new DatabaseSync(filename);
    // create the tables if they do not exist
    db.exec(`
        PRAGMA foreign_keys = ON;
        CREATE TABLE IF NOT EXISTS categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE COLLATE NOCASE
        );
        CREATE TABLE IF NOT EXISTS assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            course TEXT NOT NULL,
            due_date TEXT NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('Pending', 'Completed')),
            priority TEXT NOT NULL CHECK(priority IN ('Low', 'Medium', 'High')),
            category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
        );
    `);

    // include the category name when reading assignments
    const selectAssignments = `
        SELECT assignments.*, categories.name AS category_name
        FROM assignments
        LEFT JOIN categories ON assignments.category_id = categories.id
    `;

    // check the form data before saving it
    function validateAssignment(data = {}) {
        const title = typeof data.title === "string" ? data.title.trim() : "";
        const course = typeof data.course === "string" ? data.course.trim() : "";
        const due_date = data.due_date;
        const status = data.status;
        const priority = data.priority;
        const category_id = data.category_id === "" || data.category_id == null
            ? null : Number(data.category_id);
        if (!title || !course || title.length > 120 || course.length > 60) {
            throw new Error("Enter a valid assignment title and course.");
        }
        const date = new Date(`${due_date}T00:00:00Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(due_date) ||
            Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== due_date) {
            throw new Error("Enter a valid due date.");
        }
        if (!["Pending", "Completed"].includes(status)) {
            throw new Error("Choose a valid status.");
        }
        if (!["Low", "Medium", "High"].includes(priority)) {
            throw new Error("Choose a valid priority.");
        }
        if (category_id !== null && (!Number.isInteger(category_id) ||
            !db.prepare("SELECT id FROM categories WHERE id = ?").get(category_id))) {
            throw new Error("Choose an existing category.");
        }
        return [title, course, due_date, status, priority, category_id];
    }

    function getAssignment(id) {
        return db.prepare(`${selectAssignments} WHERE assignments.id = ?`).get(id);
    }

    return {
        close: () => db.close(),
        // assignment database functions
        getAssignments() {
            return db.prepare(`${selectAssignments} ORDER BY assignments.id DESC`).all();
        },
        addAssignment(data) {
            const values = validateAssignment(data);
            const result = db.prepare(`INSERT INTO assignments
                (title, course, due_date, status, priority, category_id)
                VALUES (?, ?, ?, ?, ?, ?)`).run(...values);
            return getAssignment(result.lastInsertRowid);
        },
        updateAssignment(id, data) {
            if (!getAssignment(id)) return null;
            const values = validateAssignment(data);
            db.prepare(`UPDATE assignments SET title = ?, course = ?, due_date = ?,
                status = ?, priority = ?, category_id = ? WHERE id = ?`).run(...values, id);
            return getAssignment(id);
        },
        deleteAssignment(id) {
            return db.prepare("DELETE FROM assignments WHERE id = ?").run(id).changes > 0;
        },
        // category database functions
        getCategories() {
            return db.prepare("SELECT * FROM categories ORDER BY name COLLATE NOCASE").all();
        },
        addCategory(name) {
            name = typeof name === "string" ? name.trim() : "";
            if (!name || name.length > 40) throw new Error("Enter a category name (1–40 characters).");
            if (db.prepare("SELECT id FROM categories WHERE name = ? COLLATE NOCASE").get(name)) {
                throw new Error("That category already exists.");
            }
            const result = db.prepare("INSERT INTO categories (name) VALUES (?)").run(name);
            return db.prepare("SELECT * FROM categories WHERE id = ?").get(result.lastInsertRowid);
        },
        deleteCategory(id) {
            // deleting a category keeps its assignments
            return db.prepare("DELETE FROM categories WHERE id = ?").run(id).changes > 0;
        }
    };
}
