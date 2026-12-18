import { useEffect, useState } from "react";
import { request } from "./api";

// default values for a new assignment
const emptyForm = {
    title: "", course: "", due_date: "", status: "Pending",
    priority: "Medium", category_id: ""
};

function localDate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function displayDate(value) {
    return new Date(`${value}T00:00:00`).toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric"
    });
}

// use the same color for a course even when its assignments change
function courseColor(course) {
    let number = 0;
    for (const letter of course.toLowerCase()) number += letter.charCodeAt(0);
    return number % 4;
}

export default function App() {
    // remember the selected theme
    const [theme, setTheme] = useState(() => localStorage.getItem("studytrack-theme") === "dark" ? "dark" : "light");

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("studytrack-theme", theme);
    }, [theme]);
    const [assignments, setAssignments] = useState([]);
    const [categories, setCategories] = useState([]);
    const [form, setForm] = useState(emptyForm);
    const [editingId, setEditingId] = useState(null);
    const [categoryName, setCategoryName] = useState("");
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("All");
    const [course, setCourse] = useState("");
    const [category, setCategory] = useState("All");
    const [priority, setPriority] = useState("All");
    const [sort, setSort] = useState("due");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    // load assignments and categories when the page opens
    useEffect(() => {
        async function load() {
            try {
                const [items, groups] = await Promise.all([
                    request("/assignments"), request("/categories")
                ]);
                setAssignments(items);
                setCategories(groups);
            } catch {
                setError("Could not load StudyTrack. Make sure the backend is running, then refresh.");
            } finally {
                setLoading(false);
            }
        }
        load();
    }, []);

    // get the course list and dashboard counts
    const courses = [...new Set(assignments.map(item => item.course))].sort();
    const today = localDate(new Date());
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const pending = assignments.filter(item => item.status === "Pending");
    const dueSoon = pending.filter(item => item.due_date >= today && item.due_date <= localDate(nextWeek)).length;
    const completed = assignments.length - pending.length;
    const overdue = pending.filter(item => item.due_date < today).length;

    // filter the displayed assignments without changing the original list
    const shown = assignments.filter(item => {
        const matchesSearch = `${item.title} ${item.course}`.toLowerCase().includes(search.trim().toLowerCase());
        return matchesSearch && (status === "All" || item.status === status) &&
            (course === "" || item.course === course) &&
            (category === "All" || String(item.category_id ?? "none") === category) &&
            (priority === "All" || item.priority === priority);
    });
    // sort the filtered list
    const priorityOrder = { High: 0, Medium: 1, Low: 2 };
    shown.sort((a, b) => {
        if (sort === "newest") return b.id - a.id;
        if (sort === "priority") return priorityOrder[a.priority] - priorityOrder[b.priority] || a.due_date.localeCompare(b.due_date);
        if (sort === "course") return a.course.localeCompare(b.course) || a.due_date.localeCompare(b.due_date);
        if (sort === "title") return a.title.localeCompare(b.title);
        return a.due_date.localeCompare(b.due_date);
    });

    function changeForm(e) {
        setForm({ ...form, [e.target.name]: e.target.value });
    }

    function resetForm() {
        setForm(emptyForm);
        setEditingId(null);
    }

    // add a new assignment or save an edit
    async function saveAssignment(e) {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            const saved = await request(editingId === null ? "/assignments" : `/assignments/${editingId}`,
                editingId === null ? "POST" : "PUT", form);
            setAssignments(old => editingId === null ? [saved, ...old] : old.map(item => item.id === saved.id ? saved : item));
            // make the saved assignment visible even if filters were active
            clearFilters();
            resetForm();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    // fill the form with the selected assignment
    function editAssignment(item) {
        setEditingId(item.id);
        setForm({
            title: item.title, course: item.course, due_date: item.due_date,
            status: item.status, priority: item.priority, category_id: item.category_id ?? ""
        });
        document.getElementById("assignment-form").scrollIntoView({ behavior: "smooth", block: "start" });
        document.getElementById("assignment-title").focus({ preventScroll: true });
    }

    // change the status when the checkbox is clicked
    async function toggleComplete(item) {
        setBusy(true);
        setError("");
        try {
            const updated = await request(`/assignments/${item.id}`, "PUT", {
                ...item, status: item.status === "Completed" ? "Pending" : "Completed"
            });
            setAssignments(old => old.map(a => a.id === updated.id ? updated : a));
            if (editingId === item.id) setForm(old => ({ ...old, status: updated.status }));
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function deleteAssignment(item) {
        if (!window.confirm(`Delete "${item.title}"?`)) return;
        setBusy(true);
        setError("");
        try {
            await request(`/assignments/${item.id}`, "DELETE");
            setAssignments(old => old.filter(a => a.id !== item.id));
            if (editingId === item.id) resetForm();
            if (course === item.course && !assignments.some(a => a.id !== item.id && a.course === course)) setCourse("");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    // save a new category to the database
    async function addCategory(e) {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            const saved = await request("/categories", "POST", { name: categoryName });
            setCategories(old => [...old, saved].sort((a, b) => a.name.localeCompare(b.name)));
            setCategoryName("");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    async function deleteCategory(group) {
        if (!window.confirm(`Remove the ${group.name} category? Its assignments will be kept.`)) return;
        setBusy(true);
        setError("");
        try {
            await request(`/categories/${group.id}`, "DELETE");
            setCategories(old => old.filter(c => c.id !== group.id));
            setAssignments(old => old.map(a => a.category_id === group.id ? { ...a, category_id: null, category_name: null } : a));
            if (Number(form.category_id) === group.id) setForm(old => ({ ...old, category_id: "" }));
            if (category === String(group.id)) setCategory("All");
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    // reset the search and filters
    function clearFilters() {
        setSearch("");
        setStatus("All");
        setCourse("");
        setCategory("All");
        setPriority("All");
    }

    return (
        <>
            <header className="site-header">
                <div className="page-width flex flex-wrap items-center justify-between gap-2">
                    <h1>StudyTrack</h1>
                    <div className="header-right">
                        <span className="header-subtitle">Assignment planner</span>
                        <button className="theme-button" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
                            {theme === "light" ? "Dark mode" : "Light mode"}
                        </button>
                    </div>
                </div>
            </header>
            <main className="page-width py-6">
                <div className="mb-5">
                    <h2 className="page-title">My assignments</h2>
                    <p className="muted">Keep track of coursework and upcoming deadlines.</p>
                </div>
                <div className="summary-grid mb-5">
                    <div className="summary">
                        <span>Pending</span>
                        <strong>{pending.length}</strong>
                        <small>Still to do</small>
                    </div>
                    <div className="summary upcoming">
                        <span>Due in 7 days</span>
                        <strong>{dueSoon}</strong>
                        <small>Including today</small>
                    </div>
                    <div className="summary late">
                        <span>Overdue</span>
                        <strong>{overdue}</strong>
                        <small>Past due date</small>
                    </div>
                    <div className="summary finished">
                        <span>Completed</span>
                        <strong>{completed}</strong>
                        <small>Finished assignments</small>
                    </div>
                </div>
                {error && <p className="error" role="alert">{error}</p>}
                <div className="workspace">
                    <aside className="sidebar">
                        <section className="panel" id="assignment-form">
                            <h2>{editingId === null ? "Add assignment" : "Edit assignment"}</h2>
                            <form className="assignment-form" onSubmit={saveAssignment}>
                                <label htmlFor="assignment-title">Assignment title</label>
                                <input id="assignment-title" name="title" value={form.title} onChange={changeForm} placeholder="e.g. Chapter 4 homework" maxLength={120} required />
                                <label htmlFor="course">Course</label>
                                <input id="course" name="course" list="course-list" value={form.course} onChange={changeForm} placeholder="e.g. CSC 430" maxLength={60} required />
                                <datalist id="course-list">{courses.map(c => <option key={c} value={c} />)}</datalist>
                                <label htmlFor="due-date">Due date</label>
                                <input id="due-date" type="date" name="due_date" value={form.due_date} onChange={changeForm} required />
                                <label htmlFor="form-category">Category</label>
                                <select id="form-category" name="category_id" value={form.category_id} onChange={changeForm}>
                                    <option value="">None</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label htmlFor="form-priority">Priority</label>
                                        <select id="form-priority" name="priority" value={form.priority} onChange={changeForm}>
                                            <option>Low</option>
                                            <option>Medium</option>
                                            <option>High</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="form-status">Status</label>
                                        <select id="form-status" name="status" value={form.status} onChange={changeForm}>
                                            <option>Pending</option>
                                            <option>Completed</option>
                                        </select>
                                    </div>
                                </div>
                                <button className="primary w-full mt-2" disabled={busy || loading} type="submit">{editingId === null ? "Add assignment" : "Save changes"}</button>
                                {editingId !== null && <button className="secondary w-full" disabled={busy} type="button" onClick={resetForm}>Cancel</button>}
                            </form>
                        </section>
                        <section className="panel mt-4">
                            <h2>Categories</h2>
                            <p className="muted small mb-3">Create your own, like Homework or Exam.</p>
                            <form className="flex gap-2" onSubmit={addCategory}>
                                <input aria-label="New category" value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="New category" maxLength={40} required />
                                <button className="secondary" disabled={busy || loading}>Add</button>
                            </form>
                            {categories.length === 0 && <p className="muted small mt-3">No categories yet.</p>}
                            <ul className="category-list">
                                {categories.map(c =>
                                    <li key={c.id}>
                                        <span>{c.name}</span>
                                        <button className="text-button" disabled={busy} onClick={() => deleteCategory(c)}>Remove</button>
                                    </li>
                                )}
                            </ul>
                        </section>
                    </aside>
                    <section className="panel assignment-panel">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                            <h2>Assignment list</h2>
                            <span className="muted small">{shown.length} of {assignments.length} assignments</span>
                        </div>
                        <input className="mb-3" aria-label="Search assignments" placeholder="Search by title or course" value={search} onChange={e => setSearch(e.target.value)} />
                        <div className="filters">
                            <div>
                                <label htmlFor="status-filter">Status</label>
                                <select id="status-filter" value={status} onChange={e => setStatus(e.target.value)}>
                                    <option>All</option>
                                    <option>Pending</option>
                                    <option>Completed</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="course-filter">Course</label>
                                <select id="course-filter" value={course} onChange={e => setCourse(e.target.value)}>
                                    <option value="">All</option>
                                    {courses.map(c => <option key={c}>{c}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="category-filter">Category</label>
                                <select id="category-filter" value={category} onChange={e => setCategory(e.target.value)}>
                                    <option>All</option>
                                    <option value="none">Uncategorized</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="priority-filter">Priority</label>
                                <select id="priority-filter" value={priority} onChange={e => setPriority(e.target.value)}>
                                    <option>All</option>
                                    <option>High</option>
                                    <option>Medium</option>
                                    <option>Low</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="sort">Sort by</label>
                                <select id="sort" value={sort} onChange={e => setSort(e.target.value)}>
                                    <option value="due">Due date</option>
                                    <option value="newest">Newest added</option>
                                    <option value="priority">Priority</option>
                                    <option value="course">Course</option>
                                    <option value="title">Title</option>
                                </select>
                            </div>
                        </div>
                        <button className="text-button clear-filters" onClick={clearFilters}>Clear filters</button>
                        {loading ? <p className="empty">Loading assignments...</p> : shown.length === 0 ? (
                            <p className="empty">{assignments.length === 0 ? "No assignments yet. Add one to get started." : "No assignments match your filters."}</p>
                        ) : (
                            <div className="assignment-list">
                                {shown.map(item => (
                                    <article className={`assignment ${item.status === "Completed" ? "completed" : ""}`} key={item.id}>
                                        <input type="checkbox" aria-label={`Mark ${item.title} ${item.status === "Completed" ? "pending" : "completed"}`} checked={item.status === "Completed"} onChange={() => toggleComplete(item)} disabled={busy} />
                                        <div className="assignment-info">
                                            <h3>{item.title}</h3>
                                            <div className="assignment-tags">
                                                <span className={`course-tag course-${courseColor(item.course)}`}>{item.course}</span>
                                                {item.category_name && <span className="muted small">{item.category_name}</span>}
                                            </div>
                                            <p className="small due-line">
                                                Due {displayDate(item.due_date)}
                                                {item.status === "Pending" && item.due_date < today && <span className="deadline overdue">Overdue</span>}
                                                {item.status === "Pending" && item.due_date === today && <span className="deadline due-today">Due today</span>}
                                                {item.status === "Completed" && <span className="deadline done">Completed</span>}
                                            </p>
                                        </div>
                                        <div className="assignment-actions">
                                            <span className={`priority ${item.priority.toLowerCase()}`}>{item.priority}</span>
                                            <div className="flex gap-2">
                                                <button className="secondary small" disabled={busy} onClick={() => editAssignment(item)}>Edit</button>
                                                <button className="secondary small delete" disabled={busy} onClick={() => deleteAssignment(item)}>Delete</button>
                                            </div>
                                        </div>
                                    </article>
                                ))}
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </>
    );
}
