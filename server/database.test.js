import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase } from "./database.js";

const example = { title: "Lab report", course: "BIO 205", due_date: "2027-01-15", status: "Pending", priority: "High", category_id: null };

test("create, read, update, complete and delete an assignment", () => {
    const db = openDatabase(":memory:");
    const item = db.addAssignment(example);
    assert.equal(item.title, example.title);
    assert.equal(db.getAssignments().length, 1);
    const edited = db.updateAssignment(item.id, { ...example, title: "Updated lab report", status: "Completed" });
    assert.equal(edited.title, "Updated lab report");
    assert.equal(edited.status, "Completed");
    assert.equal(db.deleteAssignment(item.id), true);
    assert.equal(db.getAssignments().length, 0);
    assert.equal(db.updateAssignment(item.id, example), null);
    assert.equal(db.deleteAssignment(item.id), false);
    db.close();
});

test("custom categories and safe category deletion", () => {
    const db = openDatabase(":memory:");
    const category = db.addCategory("Homework");
    assert.throws(() => db.addCategory("homework"));
    const item = db.addAssignment({ ...example, category_id: category.id });
    assert.equal(item.category_name, "Homework");
    assert.equal(db.getCategories().length, 1);
    assert.equal(db.deleteCategory(category.id), true);
    assert.equal(db.getAssignments()[0].category_id, null);
    assert.equal(db.getAssignments().length, 1);
    db.close();
});

test("input validation", () => {
    const db = openDatabase(":memory:");
    assert.throws(() => db.addAssignment({ ...example, title: " " }));
    assert.throws(() => db.addAssignment({ ...example, due_date: "2027-02-30" }));
    assert.throws(() => db.addAssignment({ ...example, priority: "Other" }));
    assert.throws(() => db.addAssignment({ ...example, category_id: 999 }));
    assert.equal(db.getAssignments().length, 0);
    db.close();
});

test("assignments persist after closing the database", () => {
    const folder = mkdtempSync(join(tmpdir(), "studytrack-"));
    try {
        const filename = join(folder, "test.db");
        let db = openDatabase(filename);
        db.addAssignment(example);
        db.close();
        db = openDatabase(filename);
        assert.equal(db.getAssignments()[0].title, example.title);
        db.close();
    } finally {
        rmSync(folder, { recursive: true, force: true });
    }
});
