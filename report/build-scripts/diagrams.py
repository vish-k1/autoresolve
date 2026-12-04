import sys, os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, Ellipse, Rectangle

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
INK = "#1a1a1a"


def fig(w, h):
    f, ax = plt.subplots(figsize=(w, h), dpi=200)
    ax.set_xlim(0, w * 10); ax.set_ylim(0, h * 10); ax.axis("off")
    return f, ax


def box(ax, x, y, w, h, text, fc="#ffffff", bold=False, fs=9, rounded=True):
    style = "round,pad=0.02,rounding_size=1.2" if rounded else "square,pad=0"
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle=style, fc=fc, ec=INK, lw=1.1))
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center", fontsize=fs,
            fontweight="bold" if bold else "normal", color=INK, wrap=True)


def arrow(ax, x1, y1, x2, y2, label=None, fs=7, off=(0, 1.2), both=False):
    ax.annotate("", xy=(x2, y2), xytext=(x1, y1),
                arrowprops=dict(arrowstyle="<|-|>" if both else "-|>", color=INK, lw=0.9))
    if label:
        ax.text((x1 + x2) / 2 + off[0], (y1 + y2) / 2 + off[1], label, ha="center",
                va="center", fontsize=fs, color="#333",
                bbox=dict(fc="white", ec="none", pad=0.6))


def save(f, name):
    f.savefig(os.path.join(OUT, name), bbox_inches="tight", facecolor="white")
    plt.close(f)


# ---------- 1. System architecture ----------
f, ax = fig(10, 7)
ax.text(50, 67, "AutoResolve – Three-tier System Architecture", ha="center", fontsize=12, fontweight="bold")
# client tier
ax.add_patch(Rectangle((3, 48), 94, 15, fc="#eef4fb", ec=INK, lw=0.8, ls="--"))
ax.text(5, 61, "Presentation tier (browser / mobile)", fontsize=8, style="italic")
for i, (t) in enumerate(["Student", "Class Teacher", "HOD", "Principal"]):
    box(ax, 8 + i * 22, 50.5, 18, 7, t, fs=9)
# frontend
ax.add_patch(Rectangle((3, 30), 94, 15, fc="#f3f8ef", ec=INK, lw=0.8, ls="--"))
ax.text(5, 43, "Frontend – React 18 + TypeScript + Vite + Tailwind CSS", fontsize=8, style="italic")
box(ax, 8, 32, 26, 8, "Pages\n(Dashboard, New Complaint,\nAnalytics, Routing, Users…)", fs=7.5)
box(ax, 37, 32, 26, 8, "AuthContext\n(JWT kept in browser)", fs=7.5)
box(ax, 66, 32, 26, 8, "API client (lib/api.ts)\nREST calls over HTTP/JSON", fs=7.5)
# backend
ax.add_patch(Rectangle((3, 8), 94, 19, fc="#fbf4ea", ec=INK, lw=0.8, ls="--"))
ax.text(5, 25, "Application tier – FastAPI (Python)", fontsize=8, style="italic")
box(ax, 6, 14, 17, 8, "REST routes\n/api/…", fs=7.5)
box(ax, 25, 14, 17, 8, "Security\nJWT + password\nhashing", fs=7.5)
box(ax, 44, 14, 24, 8, "Services\nrouting · status rules\nreview · stats", fs=7.5)
box(ax, 70, 14, 12, 8, "File\nService", fs=7.5)
box(ax, 84, 14, 11, 8, "SQLAlchemy\nORM", fs=7.5)
# storage
box(ax, 20, 0.5, 26, 5.5, "Database: SQLite (dev) / MySQL 8", fc="#eeeeee", fs=8)
box(ax, 56, 0.5, 26, 5.5, "uploads/ (evidence files)", fc="#eeeeee", fs=8)
arrow(ax, 50, 50, 50, 41, "HTTPS", both=True, off=(5, 0))
arrow(ax, 79, 32, 79, 23, "JSON + Bearer token", both=True, off=(9, 0))
arrow(ax, 89, 14, 33, 6.2, "SQL", off=(10, 0))
arrow(ax, 76, 14, 69, 6.2)
save(f, "architecture.png")

# ---------- 2. DFD Level 0 ----------
f, ax = fig(10, 6)
ax.text(50, 57, "Data Flow Diagram – Level 0 (Context Diagram)", ha="center", fontsize=12, fontweight="bold")
ax.add_patch(Ellipse((50, 28), 26, 18, fc="#eef4fb", ec=INK, lw=1.2))
ax.text(50, 28, "0.0\nAutoResolve\nComplaint\nManagement System", ha="center", va="center", fontsize=9, fontweight="bold")
box(ax, 2, 40, 18, 8, "STUDENT", rounded=False, bold=True)
box(ax, 80, 40, 18, 8, "CLASS TEACHER", rounded=False, bold=True)
box(ax, 2, 8, 18, 8, "HOD", rounded=False, bold=True)
box(ax, 80, 8, 18, 8, "PRINCIPAL", rounded=False, bold=True)
arrow(ax, 20, 46, 38, 34, "complaint, evidence,\nreview request", off=(-2, 4))
arrow(ax, 38, 31, 20, 42, "tracking ID, status,\ntimeline", off=(0, -4.5))
arrow(ax, 62, 34, 80, 46, "assigned complaints", off=(1, 4))
arrow(ax, 80, 42, 62, 31, "status update,\ninternal note", off=(0, -4))
arrow(ax, 20, 14, 39, 22, "reassign, routing rules,\nusers, review decision", off=(-3, 4))
arrow(ax, 38, 20, 20, 11, "analytics, workload", off=(2, -3))
arrow(ax, 80, 14, 61, 22, "escalation decisions", off=(3, 3))
arrow(ax, 62, 20, 80, 11, "escalated queue,\nHOD complaints", off=(0, -4))
save(f, "dfd_level0.png")

# ---------- 3. DFD Level 1 ----------
f, ax = fig(11, 8.5)
ax.text(55, 83, "Data Flow Diagram – Level 1", ha="center", fontsize=12, fontweight="bold")
PX = 55


def proc(y, t):
    ax.add_patch(Ellipse((PX, y), 20, 9, fc="#eef4fb", ec=INK, lw=1.1))
    ax.text(PX, y, t, ha="center", va="center", fontsize=7.8)


def store(y, t):
    x = 84
    ax.plot([x, x + 24], [y + 3, y + 3], color=INK, lw=1)
    ax.plot([x, x + 24], [y - 3, y - 3], color=INK, lw=1)
    ax.plot([x, x], [y - 3, y + 3], color=INK, lw=1)
    ax.text(x + 12, y, t, ha="center", va="center", fontsize=7.5)


box(ax, 2, 56, 14, 8, "STUDENT", rounded=False, bold=True)
box(ax, 2, 6, 14, 10, "STAFF\n(Teacher / HOD /\nPrincipal)", rounded=False, bold=True, fs=7.5)
proc(74, "1.0\nLogin / Register")
proc(60, "2.0\nSubmit Complaint")
proc(46, "3.0\nRoute & Set Deadline")
proc(32, "5.0\nRequest Review")
proc(18, "4.0\nUpdate Status /\nNote / Reassign")
proc(4, "6.0\nAnalytics & Workload")
store(74, "D1  users")
store(62, "D6  evidence")
store(52, "D3  category_routing")
store(42, "D4  division_assignments")
store(32, "D2  complaints")
store(18, "D5  status_updates")
arrow(ax, 16, 63, 45.5, 73, "credentials", off=(-2, 2))
arrow(ax, 16, 60, 45, 60, "complaint form", off=(0, 1.6))
arrow(ax, 16, 57, 46, 33.5, "reason", off=(-4, -1))
arrow(ax, 65, 74, 84, 74, "verify / create", off=(0, 1.6))
arrow(ax, 65, 61, 84, 62, "file", off=(0, 1.6))
arrow(ax, PX, 55.5, PX, 50.5)
arrow(ax, 84, 52, 64.5, 47.5, "rule", off=(2, 1.8))
arrow(ax, 84, 42, 64.5, 44.5, "class teacher", off=(1, -1.8))
arrow(ax, 61, 42, 84, 34, "new complaint", off=(-1, -2))
arrow(ax, 65, 32, 84, 31, "review_requested", off=(0, -1.6))
arrow(ax, 16, 12, 45.5, 17, "status, message, note", off=(-2, 2))
arrow(ax, 64.5, 20, 84, 29.5, "", )
arrow(ax, 65, 18, 84, 18, "history", off=(0, 1.6))
arrow(ax, 86, 29, 64, 6, "complaint data", off=(5, -1))
arrow(ax, 45, 4, 16, 8, "reports", off=(0, -2))
save(f, "dfd_level1.png")

# ---------- 4. ER diagram ----------
f, ax = fig(13, 8)
ax.text(65, 77, "Entity Relationship Diagram", ha="center", fontsize=12, fontweight="bold")


def ent(x, y, name, attrs, w=22):
    h = 4 + 2.6 * len(attrs)
    ax.add_patch(Rectangle((x, y - h), w, h, fc="white", ec=INK, lw=1.1))
    ax.add_patch(Rectangle((x, y - 4), w, 4, fc="#dbe7f5", ec=INK, lw=1.1))
    ax.text(x + w / 2, y - 2, name, ha="center", va="center", fontsize=8.5, fontweight="bold")
    for i, a in enumerate(attrs):
        ax.text(x + 1, y - 5.6 - i * 2.6, a, fontsize=6.8, va="center", family="monospace")
    return y - h


def lab(x, y, t):
    ax.text(x, y, t, fontsize=7, ha="center", va="center",
            bbox=dict(fc="#fff8dc", ec=INK, lw=0.6, boxstyle="round,pad=0.25"))


ent(4, 72, "USERS", ["PK id", "email (unique)", "hashed_password", "full_name", "role", "academic_year", "division", "is_active"])
cb = ent(53, 72, "COMPLAINTS", ["PK id", "tracking_id (unique)", "title, description", "category, visibility", "status, deadline", "FK student_id", "FK assigned_teacher_id", "FK accused_teacher_id", "is_against_hod", "resolved_at, closed_at"], w=24)
ent(104, 72, "CATEGORY_ROUTING", ["PK id", "category (unique)", "default_assignee_role", "requires_hod_approval", "escalation_days"])
ax.plot([26, 53], [62, 62], color=INK, lw=0.9); lab(39.5, 62, "raises / assigned  1 : N")
ax.plot([77, 104], [62, 62], color=INK, lw=0.9); lab(90.5, 62, "routes  1 : N")
kids = [("STATUS_UPDATES", ["PK id", "FK complaint_id", "FK author_id", "old/new_status", "message", "is_visible_to_student"]),
        ("EVIDENCE", ["PK id", "FK complaint_id", "filename", "file_path", "file_size, mime_type"]),
        ("INTERNAL_NOTES", ["PK id", "FK complaint_id", "FK author_id", "content"]),
        ("REASSIGNMENTS", ["PK id", "FK complaint_id", "from_teacher_id", "to_teacher_id", "reassigned_by", "reason"]),
        ("REVIEW_REQUESTS", ["PK id", "FK complaint_id", "requested_by", "reason", "status", "reviewed_by"])]
xs = [30, 50.5, 71, 91.5, 112]
busy = cb - 4
ax.plot([65, 65], [cb, busy], color=INK, lw=0.9)
ax.plot([xs[0] + 9, xs[-1] + 9], [busy, busy], color=INK, lw=0.9)
lab(80, busy + 2.2, "has  1 : N")
for x, (n, at) in zip(xs, kids):
    ax.plot([x + 9, x + 9], [busy, 32], color=INK, lw=0.9)
    ent(x, 32, n, at, w=18)
ent(4, 32, "DIVISION_ASSIGNMENTS", ["PK id", "FK teacher_id", "academic_year", "division", "is_active"])
ax.plot([15, 15], [72 - 4 - 2.6 * 8, 32], color=INK, lw=0.9); lab(15, 40, "teaches 1 : N")
save(f, "er_diagram.png")

# ---------- 5. Complaint status flow ----------
f, ax = fig(11, 4.5)
ax.text(55, 42, "Complaint Life Cycle (status transitions enforced by the backend)", ha="center", fontsize=11, fontweight="bold")
xs = [2, 19, 36, 53, 70, 87]
names = ["Submitted", "Assigned", "In Progress", "Under Review", "Resolved", "Closed"]
for x, n in zip(xs, names):
    box(ax, x, 24, 14, 7, n, fs=8.5)
for a, b in zip(xs[:-1], xs[1:]):
    arrow(ax, a + 14, 27.5, b, 27.5)
box(ax, 62, 4, 22, 7, "Review Requested", fs=8.5, fc="#fff4e5")
box(ax, 24, 4, 20, 7, "Escalated\n(HOD / Principal)", fs=8, fc="#fde8e8")
arrow(ax, 77, 24, 76, 11, "student asks\nfor review", off=(6, 0))
arrow(ax, 66, 11, 44, 24, "approved → reopen", off=(-2, 2))
arrow(ax, 30, 24, 32, 11, "overdue / serious", off=(-8, 0))
save(f, "status_flow.png")

# ---------- 6. Use case ----------
f, ax = fig(10, 7)
ax.text(50, 67, "Use Case Diagram", ha="center", fontsize=12, fontweight="bold")
ax.add_patch(Rectangle((22, 2), 56, 62, fc="none", ec=INK, lw=1))
ax.text(50, 61, "AutoResolve", ha="center", fontsize=9, fontweight="bold")
ucs = [("Register / Login", 55), ("Raise complaint + evidence", 48), ("Track status timeline", 41),
       ("Request review", 34), ("Update status / add note", 27), ("Reassign / decide review", 20),
       ("Manage routing, divisions, users", 13), ("View analytics & workload", 6)]
for t, y in ucs:
    ax.add_patch(Ellipse((50, y), 34, 5.5, fc="#eef4fb", ec=INK, lw=0.9))
    ax.text(50, y, t, ha="center", va="center", fontsize=7.5)


def actor(x, y, n):
    ax.add_patch(plt.Circle((x, y + 4), 1.3, fc="white", ec=INK))
    ax.plot([x, x], [y + 2.7, y - 1], color=INK, lw=1)
    ax.plot([x - 2, x + 2], [y + 1.5, y + 1.5], color=INK, lw=1)
    ax.plot([x, x - 1.6], [y - 1, y - 3.5], color=INK, lw=1)
    ax.plot([x, x + 1.6], [y - 1, y - 3.5], color=INK, lw=1)
    ax.text(x, y - 5.5, n, ha="center", fontsize=8, fontweight="bold")


actor(8, 45, "Student"); actor(92, 45, "Class Teacher"); actor(92, 15, "HOD"); actor(8, 12, "Principal")
for y in (55, 48, 41, 34):
    ax.plot([10, 33], [46, y], color=INK, lw=0.6)
for y in (55, 41, 27):
    ax.plot([90, 67], [46, y], color=INK, lw=0.6)
for y in (55, 27, 20, 13, 6):
    ax.plot([90, 67], [16, y], color=INK, lw=0.6)
for y in (55, 20, 13, 6):
    ax.plot([10, 33], [13, y], color=INK, lw=0.6)
save(f, "use_case.png")
print("done")
