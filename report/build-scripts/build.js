// Builds the AutoResolve Final Project report (.docx) in the format of the sample FP report.
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell, AlignmentType,
  HeadingLevel, WidthType, BorderStyle, ShadingType, PageBreak, Footer, PageNumber,
  LevelFormat, TableOfContents, VerticalAlign, TabStopType,
} = require("docx");

const [, , PROJECT, IMG, OUT] = process.argv;
const SHOTS = path.join(PROJECT, "docs", "screenshots");

const FONT = "Times New Roman";
const HFONT = "Cambria";
const BLUE = "2F5496";
const CONTENT = 9360; // 6.5 in at 1" margins, US Letter (as in the sample)

// ---------- helpers ----------
const run = (t, o = {}) => new TextRun({ text: t, font: FONT, size: 24, ...o });
const ph = (t) => new TextRun({ text: t, font: FONT, size: 24, highlight: "yellow" }); // to fill in
function P(children, o = {}) {
  if (typeof children === "string") children = [run(children)];
  return new Paragraph({ children, alignment: AlignmentType.JUSTIFIED, spacing: { after: 120, line: 360 }, ...o });
}
const C = (children, o = {}) => P(children, { alignment: AlignmentType.CENTER, ...o });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const H3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const brk = () => new Paragraph({ children: [new PageBreak()] });
const blank = (n = 1) => Array.from({ length: n }, () => new Paragraph({ children: [] }));
const bullet = (t) => new Paragraph({ numbering: { reference: "bullets", level: 0 },
  children: typeof t === "string" ? [run(t)] : t, spacing: { after: 60, line: 320 }, alignment: AlignmentType.JUSTIFIED });
let numList = 0;
const numbered = (items) => { const ref = `num${numList++}`; NUMREFS.push(ref);
  return items.map((t) => new Paragraph({ numbering: { reference: ref, level: 0 }, children: [run(t)],
    spacing: { after: 60, line: 320 }, alignment: AlignmentType.JUSTIFIED })); };
const NUMREFS = [];

// image size from PNG/JPEG header
function dims(file) {
  const b = fs.readFileSync(file);
  if (b[0] === 0x89) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  let i = 2;
  while (i < b.length) {
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xc3) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error("dims " + file);
}
let FIG = 0, TAB = 0;
const figures = [];
const FN = {};
function img(file, caption, maxW = 560, maxH = 360) {
  const [w, h] = dims(file);
  const s = Math.min(maxW / w, maxH / h);
  FIG++;
  figures.push(caption);
  FN[path.basename(file)] = FIG;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 120, after: 60 }, keepNext: true,
      children: [new ImageRun({ type: file.endsWith(".png") ? "png" : "jpg", data: fs.readFileSync(file),
        transformation: { width: Math.round(w * s), height: Math.round(h * s) },
        altText: { title: caption, description: caption, name: path.basename(file) } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: [new TextRun({ text: `Figure ${FIG}: ${caption}`, font: FONT, size: 20, italics: true })] }),
  ];
}
function pairRow(items) { return mobileRow(items, 290, 210); }
function mobileRow(items, mw = 140, mh = 300) {
  const w = CONTENT / items.length;
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const nb = { top: none, bottom: none, left: none, right: none };
  return new Table({ width: { size: CONTENT, type: WidthType.DXA }, columnWidths: items.map(() => w), rows: [new TableRow({ cantSplit: true,
    children: items.map(([f, cap]) => { const [ps] = shot(f, cap, mw, mh); const fig = FIG;
      return new TableCell({ borders: nb, width: { size: w, type: WidthType.DXA }, children: [ps,
        new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: `Figure ${fig}: ${cap}`, font: FONT, size: 18, italics: true })] })] }); }) })] });
}
const shot = (f, cap, w, h) => img(path.join(SHOTS, f), cap, w, h);
const dia = (f, cap, w, h) => img(path.join(IMG, f), cap, w, h);

// empty frame for a photo / screenshot the group must paste in
function frame(label, caption, height = 3600) {
  FIG++;
  const b = { style: BorderStyle.DASHED, size: 8, color: "7F7F7F" };
  return [
    new Table({ width: { size: CONTENT, type: WidthType.DXA }, columnWidths: [CONTENT], rows: [new TableRow({
      height: { value: height, rule: "atLeast" }, children: [new TableCell({ width: { size: CONTENT, type: WidthType.DXA },
        borders: { top: b, bottom: b, left: b, right: b }, verticalAlign: VerticalAlign.CENTER,
        children: [C([new TextRun({ text: label, font: FONT, size: 22, color: "7F7F7F", italics: true })], { keepNext: true })] })] })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 },
      children: [new TextRun({ text: `Figure ${FIG}: `, font: FONT, size: 20, italics: true }),
        new TextRun({ text: caption, font: FONT, size: 20, italics: true, highlight: "yellow" })] }),
  ];
}

const border = { style: BorderStyle.SINGLE, size: 4, color: "9DB2D6" };
const borders = { top: border, bottom: border, left: border, right: border };
function table(head, rows, widths, caption) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cell = (t, i, isHead) => new TableCell({
    borders, width: { size: widths[i], type: WidthType.DXA },
    shading: isHead ? { fill: "DCE6F2", type: ShadingType.CLEAR, color: "auto" } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ spacing: { after: 0 }, children: Array.isArray(t) ? t :
      [new TextRun({ text: String(t), font: FONT, size: 21, bold: isHead })] })],
  });
  const out = [new Table({ width: { size: total, type: WidthType.DXA }, columnWidths: widths, rows: [
    new TableRow({ tableHeader: true, children: head.map((h, i) => cell(h, i, true)) }),
    ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, i, false)) })),
  ] })];
  if (caption) {
    TAB++;
    out.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 },
      children: [new TextRun({ text: `Table ${TAB}: ${caption}`, font: FONT, size: 20, italics: true })] }));
  } else out.push(new Paragraph({ children: [], spacing: { after: 120 } }));
  return out;
}
const phCell = (t = "[to fill]") => [new TextRun({ text: t, font: FONT, size: 21, highlight: "yellow" })];

// ---------- fixed facts ----------
const TITLE = "AUTORESOLVE: A ROLE-BASED STUDENT COMPLAINT MANAGEMENT SYSTEM WITH AUTOMATIC ROUTING";
const COLLEGE = "Pimpri Chinchwad College of Engineering and Research";
const UNIV = "Savitribai Phule Pune University (SPPU)";
const DEPT = "Department of BCA";
const AY = "2025 – 2026";
const GUIDE = "Prof. Harshada Deshpande";
const MEMBERS = ["Roneet Patil", "Vishal Pandharkar", "Pratik Warkhede", "Sameer Zine"];

// ---------- title page ----------
const titlePage = [
  ...blank(1),
  C([run(COLLEGE, { bold: true, size: 30 })], { spacing: { after: 60 } }),
  C([run(`(Affiliated to ${UNIV})`, { size: 22 })]),
  C([run(DEPT, { bold: true, size: 26 })], { spacing: { after: 480 } }),
  C([run("FINAL PROJECT (FP) REPORT", { bold: true, size: 30 })], { spacing: { after: 60 } }),
  C([run("on", { italics: true })]),
  C([run(TITLE, { bold: true, size: 28, color: BLUE })], { spacing: { after: 360 } }),
  C("Submitted in partial fulfilment of the requirements for the degree of"),
  C([run("Bachelor of Computer Applications (BCA)", { bold: true })], { spacing: { after: 360 } }),
  C([run("Submitted by", { bold: true })]),
  ...MEMBERS.flatMap((m) => [
    C([run(m.toUpperCase(), { bold: true })], { spacing: { after: 0 } }),
    C([run("Seat No: "), ph("[__________]"), run("  /  PRN: "), ph("[__________]")], { spacing: { after: 160 } }),
  ]),
  C([run("Under the guidance of", { italics: true })], { spacing: { before: 240, after: 0 } }),
  C([run(`Internal Guide: ${GUIDE}`, { bold: true })]),
  C([run(`Academic Year: ${AY}`, { bold: true })]),
];

// ---------- certificates: one per member + one department copy ----------
function signRow() {
  const w = CONTENT / 4;
  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const nb = { top: none, bottom: none, left: none, right: none };
  const roles = [[GUIDE, "Project Guide"], ["[HOD Name]", "Head of Department"], ["", "Internal Examiner 1"], ["", "Internal Examiner 2"]];
  return new Table({ width: { size: CONTENT, type: WidthType.DXA }, columnWidths: [w, w, w, w], rows: [new TableRow({
    children: roles.map(([n, r]) => new TableCell({ borders: nb, width: { size: w, type: WidthType.DXA }, children: [
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [run("________________", { size: 22 })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0 }, children: [n.startsWith("[") ?
        new TextRun({ text: n, font: FONT, size: 21, highlight: "yellow" }) : run(n, { size: 21, bold: true })] }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [run(r, { size: 21 })] }),
    ] })) })] });
}
function certificate(names, copyLabel) {
  const who = names.length === 1
    ? [run("This is to certify that "), run(`Mr. ${names[0]}`, { bold: true }), run(" (Seat No: "), ph("[______]"),
       run(", PRN: "), ph("[______]"), run(")")]
    : [run("This is to certify that "), run(names.join(", ").replace(/, ([^,]*)$/, " and $1"), { bold: true })];
  return [
    C([run(COLLEGE, { bold: true, size: 28 })], { spacing: { after: 0 } }),
    C([run(`${DEPT}  |  ${UNIV}`, { size: 22 })], { spacing: { after: 360 } }),
    C([run("CERTIFICATE", { bold: true, size: 32, underline: {} })], { spacing: { after: 360 } }),
    P([...who, run(", student" + (names.length > 1 ? "s" : "") + " of Bachelor of Computer Applications (BCA), "
      + `${COLLEGE}, ha${names.length > 1 ? "ve" : "s"} satisfactorily completed the Final Project titled `),
      run(`"AutoResolve: A Role-Based Student Complaint Management System with Automatic Routing"`, { bold: true }),
      run(` in partial fulfilment of the requirements for the degree of Bachelor of Computer Applications of ${UNIV} during the academic year ${AY}.`)]),
    P("The work was carried out under our supervision, and to the best of our knowledge it is the original work of the student"
      + (names.length > 1 ? "s" : "") + " named above."),
    ...(names.length > 1 ? table(["Sr. No.", "Name of Student", "Seat No.", "PRN"],
      names.map((n, i) => [String(i + 1), n, phCell("[______]"), phCell("[______]")]), [900, 3860, 2300, 2300]) : []),
    ...blank(1),
    P([run("Date: "), ph("[DD/MM/YYYY]")], { spacing: { after: 0 } }),
    P("Place: Pune", { spacing: { after: 900 } }),
    signRow(),
    C([run(copyLabel, { italics: true, size: 20, color: "7F7F7F" })], { spacing: { before: 240 } }),
  ];
}
const VARIANT = process.env.VARIANT || "dept";
const certificates = VARIANT === "all" ? [...MEMBERS.flatMap((m) => [...certificate([m], `Student copy – ${m}`), brk()]), ...certificate(MEMBERS, "Department copy")]
  : VARIANT === "dept" ? certificate(MEMBERS, "Department copy")
  : certificate([MEMBERS[Number(VARIANT)]], `Student copy – ${MEMBERS[Number(VARIANT)]}`);

// ---------- front matter ----------
const declaration = [
  H1("Declaration"),
  P(`We, the undersigned students of Bachelor of Computer Applications, ${COLLEGE}, hereby declare that the Final Project report titled "AutoResolve: A Role-Based Student Complaint Management System with Automatic Routing" is our own work, carried out under the guidance of ${GUIDE}. The work has not been submitted to any other university or institution for the award of any degree or diploma.`),
  ...blank(1),
  ...table(["Sr. No.", "Name of Student", "Seat No.", "PRN", "Signature"],
    MEMBERS.map((m, i) => [String(i + 1), m, phCell("[______]"), phCell("[______]"), ""]), [800, 3060, 1800, 1800, 1900]),
  P([run("Date: "), ph("[DD/MM/YYYY]")], { spacing: { after: 0 } }),
  P("Place: Pune"),
];
const acknowledgement = [
  H1("Acknowledgement"),
  P(`We express our sincere gratitude to our internal guide, ${GUIDE}, for her continuous guidance, timely feedback and encouragement at every stage of this project, from requirement gathering to the final report.`),
  P([run("We are thankful to "), ph("[Prof. Kamini ________]"), run(" for her guidance on the project requirements and report format, and to "),
    ph("[HOD Name]"), run(", Head of the Department of BCA, and "), ph("[Principal Name]"),
    run(`, Principal, ${COLLEGE}, for providing the facilities and academic support needed to complete this work.`)]),
  P("We thank the students and staff members who spared their time during our field visit and who answered our public awareness survey and website feedback form. Their responses shaped the requirements and the evaluation of AutoResolve."),
  P("Finally, we thank our families and friends for their constant motivation and support."),
  ...blank(1),
  ...MEMBERS.map((m) => new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 0 }, children: [run(m)] })),
];
const abstract = [
  H1("Abstract"),
  P("In most colleges, students raise complaints about classrooms, laboratories, cleanliness, timetables or teaching by speaking to a teacher or writing an application. Such complaints are easy to lose, have no deadline, give the student no way to follow progress, and leave students afraid to complain about a teacher because their name will be known."),
  P("AutoResolve is a web-based student complaint management system built to solve this problem. A student registers, raises a complaint with a category, a privacy level (public, confidential or anonymous) and optional file evidence, and receives a tracking ID. The system automatically routes each complaint to the class teacher of the student's division or to the Head of Department according to configurable category rules; complaints about a teacher go to the HOD and complaints about the HOD go to the Principal. Every category carries an escalation window, so overdue complaints are flagged. Staff update the status along an enforced life cycle, write messages visible to the student and private internal notes, and the student can request a review of a resolution."),
  P("The system was developed with a React 18 and TypeScript front end, a FastAPI (Python) REST back end, SQLAlchemy ORM with SQLite or MySQL 8, and JWT-based authentication. It provides separate dashboards for students, class teachers, the HOD and the Principal, along with analytics on resolution rate, average resolution time and teacher workload. The application was tested with automated API tests and works on desktop and mobile browsers."),
  P([run("Keywords: ", { bold: true, italics: true }), run("Complaint Management, Automatic Routing, Role-Based Access Control, FastAPI, React, JWT, Escalation.", { italics: true })]),
];
const toc = [
  H1("Index"),
  new TableOfContents("Index", { hyperlink: true, headingStyleRange: "1-2" }),
  P([run("(If the page numbers do not appear, right-click the index in Microsoft Word and choose ", { italics: true, size: 20 }),
     run("Update Field → Update entire table", { italics: true, size: 20, bold: true }), run(".)", { italics: true, size: 20 })]),
];

// ---------- 1. Organization profile ----------
const orgProfile = [
  H1("1. Organization Profile"),
  P(`The project was carried out within the ${DEPT}, ${COLLEGE}, which is also the intended user of the system. The department served as the field-study site: its students, class teachers and Head of Department are the four user groups that AutoResolve is designed for.`),
  H2("1.1 Institute at a Glance"),
  ...table(["Particular", "Details"], [
    ["Name of Institute", COLLEGE],
    ["Affiliation", UNIV],
    ["Department", DEPT],
    ["Location", "Pune, Maharashtra"],
    ["Academic Year", AY],
    ["Project Guide", GUIDE],
    ["Project Domain", "Web Application – Student Services / Grievance Management"],
  ], [3200, 6160], "Institute details"),
  H2("1.2 Need for the System in the Department"),
  P("Student complaints in the department reach staff through several informal channels: in person, through written applications and through class messaging groups. These channels do not record who is responsible for a complaint, when it should be resolved or what has been done about it. A single system that records, routes and tracks every complaint allows the HOD to see the whole picture and allows students to follow their complaints without repeated follow-ups."),
];

// ---------- 2. Objectives ----------
const objectives = [
  H1("2. Objectives of the Project"),
  H2("2.1 Problem Statement"),
  P("Students in colleges face day-to-day problems such as broken classroom equipment, unclean washrooms, non-working lab computers, lifts out of order and timetable clashes. These complaints are usually raised verbally or on paper, so they are forgotten, nobody is clearly responsible, there is no deadline and the student cannot see progress. Students also hesitate to complain about a teacher because the complaint goes to the same teacher or their identity becomes known. There is a need for a system that records every complaint, sends it to the right person automatically, enforces deadlines, protects the student's identity when needed and keeps the student informed until the complaint is resolved."),
  H2("2.2 Objectives"),
  ...numbered([
    "To study how complaints are currently raised and handled in the college through a field visit and a public awareness survey.",
    "To design a role-based system for four user types – Student, Class Teacher, HOD and Principal – with separate permissions.",
    "To develop automatic routing that sends each complaint to the correct staff member based on its category, the student's division and whether it concerns a teacher or the HOD.",
    "To implement deadlines and escalation for every category so that overdue complaints are flagged.",
    "To provide privacy options (public, confidential, anonymous), file evidence upload, a status timeline and a review-request process for students.",
    "To provide analytics on resolution rate, average resolution time and teacher workload for the HOD and Principal.",
    "To test the system and collect user feedback on the website.",
  ]),
  H2("2.3 Scope"),
  P("AutoResolve handles complaints within one college department, from Year 1 to Year 4, divisions A and B. It covers registration and login, complaint submission with evidence, automatic routing, status updates, internal notes, reassignment, review requests, routing-rule and division management, user management and analytics. It runs in any modern desktop or mobile browser. Notifications by e-mail or SMS and multi-department or multi-college deployment are outside the current scope."),
];

// ---------- 3. Technologies ----------
const tech = [
  H1("3. Technologies Used"),
  H2("3.1 Software Stack"),
  ...table(["Category", "Technology", "Purpose"], [
    ["Programming Languages", "Python 3.12, TypeScript 5", "Back-end logic; type-safe front-end code"],
    ["Back-end Framework", "FastAPI 0.111, Uvicorn", "REST API, request validation, interactive API docs"],
    ["ORM and Validation", "SQLAlchemy 2.0, Pydantic 2.7", "Database models and request/response schemas"],
    ["Database", "SQLite (development), MySQL 8 (Docker)", "Storing users, complaints, history and rules"],
    ["Authentication", "JWT (python-jose), passlib (SHA-256 crypt)", "Secure login tokens and password hashing"],
    ["Front-end Framework", "React 18, Vite, React Router", "Single-page user interface and navigation"],
    ["Styling and UI", "Tailwind CSS, Lucide icons, react-hot-toast", "Responsive design, icons, notifications"],
    ["Charts", "Recharts", "Analytics and dashboard charts"],
    ["Testing", "pytest, requests, Playwright", "API tests and browser end-to-end tests"],
    ["Tools", "VS Code, Git/GitHub, Docker Compose", "Development, version control, deployment"],
  ], [2300, 3400, 3660], "Software stack"),
  H2("3.2 Hardware Requirements"),
  bullet("Processor: Intel Core i3 or higher"),
  bullet("RAM: 8 GB (minimum 4 GB)"),
  bullet("Storage: at least 2 GB free space for the application, database and evidence files"),
  bullet("Client devices: any desktop, laptop or smartphone with a modern browser"),
  H2("3.3 Software Requirements"),
  bullet("Operating system: Windows, Linux or macOS"),
  bullet("Python 3.11 or 3.12 and Node.js 18 or later"),
  bullet("Browser: Google Chrome, Microsoft Edge or Mozilla Firefox"),
  bullet("Optional: Docker and Docker Compose for running MySQL, back end and front end together"),
  H2("3.4 Why These Technologies?"),
  P("FastAPI validates every request against typed schemas and generates interactive API documentation automatically, which reduced errors between the front end and the back end. SQLAlchemy allowed the same code to run on SQLite during development and on MySQL in deployment. React with TypeScript made it possible to build four role-specific dashboards from shared components, and Tailwind CSS made the interface responsive, which matters because most students use their phones. JWT tokens keep the back end stateless and make role checks simple on every request."),
];

// ---------- 4. Work done ----------
const W = [4000, 2680, 2680];
const work = [
  H1("4. Work Done / Tasks Performed"),
  P("This chapter describes the work in the order it was carried out: field study and survey, requirement analysis, system and database design, implementation, testing and feedback."),
  H2("4.1 Week-wise Work Summary"),
  ...table(["Weeks", "Task Performed"], [
    [phCell("[1 – 2]"), "Topic finalisation, field visit and study of the existing complaint process"],
    [phCell("[3 – 4]"), "Public awareness survey through Google Forms; requirement analysis"],
    [phCell("[5 – 6]"), "System design: architecture, DFD, ER diagram, use cases and routing rules"],
    [phCell("[7 – 9]"), "Back-end development: database models, authentication, routing and status logic, REST API"],
    [phCell("[10 – 12]"), "Front-end development: dashboards for each role, complaint forms, analytics"],
    [phCell("[13 – 14]"), "Testing, bug fixing and website feedback collection"],
    [phCell("[15 – 16]"), "Documentation and final presentation"],
  ], [1800, 7560], "Week-wise work summary"),

  H2("4.2 Field Visit"),
  P([run("A field visit was carried out to understand how complaints are raised and handled at present and to interact with the people who would use the system. Details of the visit are given in Table " + (TAB + 1) + ".")]),
  ...table(["Particular", "Details"], [
    ["Place visited", phCell("[Name and address of the place]")],
    ["Date and time", phCell("[DD/MM/YYYY, time]")],
    ["People interacted with", phCell("[e.g. students of FY/SY/TY BCA, class teachers, office staff]")],
    ["Number of people", phCell("[__]")],
    ["Visited by", phCell("[Names of group members present]")],
    ["Purpose", "To observe the current complaint process and collect problems faced by students and staff"],
  ], [3000, 6360], "Field visit details"),
  ...frame("Paste geotagged field visit photo 1 here (interaction with students)", "[Field visit – interaction with students, place, date]", 3000),
  ...frame("Paste geotagged field visit photo 2 here (interaction with staff)", "[Field visit – interaction with staff, place, date]", 3000),
  H3("Observations from the Field Visit"),
  P([ph("[Write 4–6 points that you actually observed or were told during the visit, for example how complaints are raised today, how long they take, and what problems students and staff mentioned.]")]),

  H2("4.3 Public Awareness Survey"),
  P("A questionnaire was prepared in Google Forms and shared with students to understand the problems they face, how they raise complaints today and which features they would want in an online system. The questions are listed in Table " + (TAB + 1) + "."),
  ...table(["No.", "Question", "Type"], [
    ["1", "Name (optional)", "Short answer"],
    ["2", "Course and year", "Multiple choice"],
    ["3", "Have you ever faced a problem in college that you wanted to complain about?", "Yes / No"],
    ["4", "What kind of problem was it?", "Checkboxes (categories)"],
    ["5", "How do you usually raise a complaint today?", "Multiple choice"],
    ["6", "Was your last complaint resolved?", "Multiple choice"],
    ["7", "How long did it take to get resolved?", "Multiple choice"],
    ["8", "Have you ever not complained because you were afraid your name would be known?", "Yes / No / Sometimes"],
    ["9", "Would you use an online system to raise and track complaints?", "Yes / Maybe / No"],
    ["10", "Which features matter most to you?", "Checkboxes"],
    ["11", "Should a system automatically send each complaint to the right person?", "Yes / No / Not sure"],
    ["12", "Any suggestions?", "Paragraph"],
  ], [700, 6060, 2600], "Public awareness survey questionnaire"),
  ...frame("Paste screenshot of the Google Form (questions page)", "[Google Form – public awareness survey]", 3000),
  ...frame("Paste screenshot of the Google Forms responses summary", "[Google Forms – responses summary (total responses: __)]", 3000),
  H3("Survey Analysis"),
  P([run("Total responses received: "), ph("[__]"), run(". The charts below are made from the exported responses.")]),
  ...frame("Charts made from the survey responses go here (Q3, Q4, Q5, Q8, Q9)", "[Survey response charts]", 2400),
  P([ph("[Write the findings from the real responses, with percentages, e.g. “__% of students said …”. Link each finding to a feature of AutoResolve.]")]),

  H2("4.4 Requirement Analysis"),
  H3("Functional Requirements"),
  ...table(["Role", "Functional requirements"], [
    ["Student", "Register and log in; raise a complaint with category, privacy level and file evidence; receive a tracking ID; see the status timeline; request a review of a resolution."],
    ["Class Teacher", "See complaints assigned to them and complaints from their divisions; update status with a message for the student; add internal notes."],
    ["HOD", "See all department complaints except those about the HOD; reassign complaints; approve or reject review requests; assign teachers to divisions; edit routing rules; manage users; view analytics and workload."],
    ["Principal", "Everything the HOD can do, plus complaints about the HOD and the Escalated queue."],
  ], [1800, 7560], "Functional requirements by role"),
  H3("Non-functional Requirements"),
  bullet("Security: passwords stored only as hashes; every API call checks a JWT and the user's role."),
  bullet("Privacy: the student's name is hidden from all staff in anonymous complaints; internal notes are never shown to students."),
  bullet("Integrity: status changes are allowed only along the defined life cycle for each role, enforced on the server."),
  bullet("Usability: responsive layout that works on mobile phones; form validation with clear messages."),
  bullet("Limits: evidence files up to 10 MB each, of type PDF, PNG, JPG, JPEG, DOC or DOCX."),

  H2("4.5 System Design"),
  P("AutoResolve follows a three-tier architecture. The presentation tier is a React single-page application used by the four roles. It calls the application tier, a FastAPI REST service, over HTTP with a JSON Web Token in every request. The application tier applies authentication, routing and status rules through its service layer and stores data through SQLAlchemy in SQLite or MySQL, while evidence files are saved in an uploads folder."),
  ...dia("architecture.png", "System architecture of AutoResolve"),
  ...dia("use_case.png", "Use case diagram"),
  ...dia("dfd_level0.png", "Data flow diagram – Level 0 (context diagram)"),
  ...dia("dfd_level1.png", "Data flow diagram – Level 1"),
  H3("Complaint Life Cycle"),
  P("Each complaint moves through a fixed set of statuses. The back end keeps a table of allowed transitions for each role and rejects any other change. A resolved complaint can be closed, or the student can request a review; if the HOD or Principal approves the review the complaint is reopened. The HOD and Principal can escalate a complaint at any active stage."),
  ...dia("status_flow.png", "Complaint life cycle and status transitions"),
  H3("Automatic Routing Rules"),
  P("When a complaint is submitted, the system decides who receives it. A complaint about a teacher goes to the HOD, and a complaint about the HOD goes to the Principal. Otherwise the category rule decides: the complaint goes either to the class teacher assigned to the student's year and division or to the HOD. If no class teacher is assigned, it falls back to the HOD. The deadline is set from the category's escalation window. The HOD or Principal can change these rules from the Routing Rules page."),
  ...table(["Category", "Sent to", "HOD approval", "Escalation window"], [
    ["Teacher Related", "HOD", "Required", "3 days"], ["Classroom", "Class teacher", "—", "7 days"],
    ["Cleaning & Housekeeping", "Class teacher", "—", "7 days"], ["Computer Lab & Equipment", "Class teacher", "—", "5 days"],
    ["Lift & Infrastructure", "Class teacher", "—", "3 days"], ["Timetable & Academic", "HOD", "Required", "5 days"],
    ["Facilities & Maintenance", "Class teacher", "—", "7 days"], ["Other", "Class teacher", "—", "7 days"],
  ], [3160, 2200, 1800, 2200], "Default category routing rules"),

  H2("4.6 Database Design"),
  P("The database has nine tables. The complaints table is central; every status change, internal note, evidence file, reassignment and review request is stored in its own table linked to a complaint, so the full history of a complaint is preserved."),
  ...dia("er_diagram.png", "Entity relationship diagram", 620, 700),
  H3("Data Dictionary"),
  ...dd("users", "Stores all accounts: students and staff", [
    ["id", "Integer", "Primary key"], ["email", "Varchar(255)", "Unique, login ID"], ["hashed_password", "Varchar(255)", "Password hash"],
    ["full_name", "Varchar(255)", "Name of the user"], ["role", "Enum", "student, class_teacher, hod, principal"],
    ["academic_year", "Enum", "1–4 (students)"], ["division", "Enum", "A or B (students)"], ["is_active", "Boolean", "Deactivated users cannot log in"],
    ["created_at, updated_at", "DateTime", "Timestamps"]]),
  ...dd("complaints", "One row per complaint", [
    ["id", "Integer", "Primary key"], ["tracking_id", "Varchar(50)", "Unique, e.g. AR-2026-0001"], ["title", "Varchar(500)", "Short title"],
    ["description", "Text", "Full description"], ["category", "Enum", "One of 8 categories"], ["visibility", "Enum", "public, confidential, anonymous"],
    ["status", "Enum", "One of 8 statuses"], ["student_id", "Integer (FK users)", "Student who raised it"],
    ["assigned_teacher_id", "Integer (FK users)", "Current assignee (class teacher)"], ["original_teacher_id", "Integer (FK users)", "First assignee"],
    ["academic_year, division", "Enum", "Student's class"], ["is_against_teacher", "Boolean", "Complaint concerns a teacher"],
    ["accused_teacher_id", "Integer (FK users)", "Teacher concerned"], ["is_against_hod", "Boolean", "Complaint concerns the HOD"],
    ["deadline", "DateTime", "Submission time + escalation days"], ["resolved_at, closed_at", "DateTime", "When resolved / closed"],
    ["created_at, updated_at", "DateTime", "Timestamps"]]),
  ...table(["Table", "Purpose", "Key fields"], [
    ["status_updates", "History of every status change", "complaint_id, author_id, old_status, new_status, message, is_visible_to_student"],
    ["evidence", "Files attached to complaints (max 10 MB each)", "complaint_id, original_filename, file_path, file_size, mime_type"],
    ["internal_notes", "Staff-only notes on a complaint", "complaint_id, author_id, content"],
    ["reassignments", "Reassignments by HOD / Principal", "complaint_id, from_teacher_id, to_teacher_id, reassigned_by, reason"],
    ["review_requests", "Student requests to review a resolution", "complaint_id, requested_by, reason, status, reviewed_by, review_notes"],
    ["division_assignments", "Class teacher for each year and division", "teacher_id, academic_year, division, is_active"],
    ["category_routing", "Routing rule for each category", "category, default_assignee_role, requires_hod_approval, escalation_days"],
  ], [2300, 3000, 4060], "Other tables (every table also has an id primary key and timestamps)"),

  H2("4.7 Implementation"),
  H3("Homepage and its Source Code"),
  P("The homepage of AutoResolve is the sign-in page. A visitor who is not logged in is sent here; a logged-in user is sent to the dashboard for their role. The same page switches between sign in and student registration, validates the form before sending it, and calls the authentication API through the AuthContext."),
  ...shot("01-login.png", "Homepage – sign in"),
  ...dia("code_login_page.png", "Source code of the homepage – frontend/src/pages/LoginPage.tsx (lines 23–63)", 560, 470),
  ...dia("code_app_routes.png", "Connected source code – role-protected routes in frontend/src/App.tsx (lines 20–48)", 560, 330),
  H3("Back-end Source Code"),
  P("When a student submits the complaint form, the POST /api/complaints endpoint checks that the user is a student, validates any accused teacher, saves evidence files and calls the complaint service. The service generates the tracking ID, decides the routing, sets the deadline and records the first status update. Status changes are checked against a table of allowed transitions for each role before they are saved."),
  ...dia("code_create_route.png", "Complaint submission endpoint – backend/app/api/routes.py (lines 145–201)", 560, 520),
  ...dia("code_routing.png", "Automatic routing logic – backend/app/services/__init__.py (lines 171–213)", 560, 420),
  H3("REST API Overview"),
  ...table(["Method", "Endpoint", "Who", "Purpose"], [
    ["POST", "/auth/register", "Public", "Student self-registration"], ["POST", "/auth/login", "Public", "Log in and get a JWT"],
    ["GET", "/auth/me", "Any", "Current user"], ["GET / POST", "/complaints", "Any / Student", "List complaints / create with evidence"],
    ["GET", "/complaints/{id}", "Any", "Complaint with timeline, notes and evidence"], ["POST", "/complaints/{id}/status", "Staff", "Change status"],
    ["POST", "/complaints/{id}/notes", "Staff", "Add internal note"], ["POST", "/complaints/{id}/reassign", "HOD, Principal", "Reassign"],
    ["POST", "/complaints/{id}/review", "Student", "Request review"], ["PUT", "/complaints/{id}/reviews/{rid}", "Staff", "Approve / reject review"],
    ["GET / POST / DELETE", "/divisions", "HOD, Principal", "Division assignments"], ["GET / PUT", "/routing", "HOD, Principal", "Routing rules"],
    ["GET / POST / PUT", "/users", "HOD, Principal", "Manage users"], ["GET", "/stats/…", "Role-based", "Dashboard, workload, analytics"],
  ], [1700, 3000, 1760, 2900], "REST API endpoints (all under /api)"),

  H2("4.8 Project Working Screenshots"),
  P("The screenshots below show the main screens of each role. They were taken from a fresh installation loaded with the demo data script (seed_demo.py)."),
  H3("Student"),
  pairRow([["02-register.png", "Student registration"], ["04-student-dashboard.png", "Student dashboard"]]),
  pairRow([["07-new-complaint-filled.png", "Raising an anonymous complaint"], ["08-new-complaint-against-teacher.png", "Complaint about a teacher, routed to the HOD"]]),
  pairRow([["09-student-my-complaints.png", "My complaints, with search and filters"], ["10-student-complaint-detail.png", "Complaint detail and timeline"]]),
  H3("Class Teacher"),
  pairRow([["12-teacher-dashboard.png", "Class teacher dashboard"], ["15-teacher-update-status.png", "Updating status, with a message and internal notes"]]),
  H3("HOD and Principal"),
  pairRow([["16-hod-dashboard.png", "HOD dashboard"], ["20-hod-reassign.png", "Reassigning a complaint"]]),
  pairRow([["21-hod-review-decision.png", "Deciding on a review request"], ["22-analytics.png", "Analytics"]]),
  pairRow([["27-routing.png", "Routing rules"], ["34-principal-escalated.png", "Principal – escalated complaints"]]),
  H3("Mobile View"),
  mobileRow([["35-mobile-login.png", "Mobile – sign in"], ["36-mobile-dashboard.png", "Mobile – dashboard"],
    ["37-mobile-menu.png", "Mobile – navigation menu"], ["38-mobile-complaint-detail.png", "Mobile – complaint detail"]]),

  H2("4.9 Testing"),
  P("Automated API tests were written with pytest and the requests library. They were run against the back end started on a fresh database created with init_db.py and seed_demo.py. Table " + (TAB + 1) + " lists each test and its actual result."),
  ...table(["Test ID", "Test case", "Input", "Expected", "Result"], [
    ["T1", "API health check", "GET /health", "Status ok", "Pass"],
    ["T2", "HOD login", "hod@college.edu / correct password", "JWT returned", "Pass"],
    ["T3", "Principal login", "principal@college.edu / correct password", "JWT returned", "Pass"],
    ["T4", "Class teacher login", "teacher1@college.edu / correct password", "JWT returned", "Pass"],
    ["T5", "Create complaint as a new student", "Register, log in, submit complaint", "Complaint created", "Fail *"],
  ], [900, 2400, 2760, 1700, 1600], "Automated API test results"),
  P([run("* T5 failed because the test sends academic_year as \"YEAR_1\", while the application expects \"1\". The test script needs to be corrected; complaint creation itself works through the application, as shown in Figures " + FN["07-new-complaint-filled.png"] + " and " + FN["08-new-complaint-against-teacher.png"] + ". Each of T1–T4 exists in two test files and all eight runs passed (8 passed, 1 failed).", { size: 21, italics: true })]),
  P("In addition, the front-end was type-checked and built for production with npm run build, and form validation was checked on the sign-in, registration and complaint forms."),

  H2("4.10 Website Feedback Analysis"),
  P("After development, users tried the application and filled a feedback form in Google Forms. The feedback questions are listed in Table " + (TAB + 1) + "."),
  ...table(["No.", "Question", "Type"], [
    ["1", "Your role while testing", "Student / Teacher / Other"], ["2", "Ease of registering and signing in", "Rating 1–5"],
    ["3", "Ease of raising a complaint", "Rating 1–5"], ["4", "Clarity of the status timeline", "Rating 1–5"],
    ["5", "Look and design of the website", "Rating 1–5"], ["6", "Did it work well on your mobile?", "Yes / Partly / Didn't try"],
    ["7", "Was the complaint sent to the right person?", "Yes / No / Not sure"], ["8", "Would you prefer this over the current way of complaining?", "Yes / Maybe / No"],
    ["9", "Overall rating", "Rating 1–5"], ["10", "What should we improve?", "Paragraph"],
  ], [700, 6060, 2600], "Website feedback questionnaire"),
  ...frame("Paste screenshot of the feedback Google Form", "[Google Form – website feedback]", 3000),
  ...frame("Paste screenshot of the feedback responses summary", "[Google Forms – feedback responses (total: __)]", 3000),
  ...frame("Charts made from the feedback responses go here (average ratings, Q8)", "[Feedback response charts]", 2400),
  P([ph("[Write the findings from the real feedback with numbers, and list the improvements users asked for.]")]),

  H2("4.11 Results and Discussion"),
  P("All the planned modules were implemented and work together: registration and login, complaint submission with privacy options and evidence, automatic routing, deadlines and overdue flags, status updates with student-visible messages and internal notes, reassignment, review requests, routing-rule and division management, user management, analytics and teacher workload. Each of the four roles sees only the complaints and actions its permissions allow, and the server rejects status changes outside the allowed life cycle. The interface works on both desktop and mobile screens (Figures " + FN["35-mobile-login.png"] + "–" + FN["38-mobile-complaint-detail.png"] + ")."),
];
function dd(name, desc, rows) {
  return [
    new Paragraph({ spacing: { before: 160, after: 60 }, keepNext: true, children: [run(`Table: ${name}`, { bold: true, size: 22 }), run(` – ${desc}`, { size: 22 })] }),
    ...table(["Field", "Data type", "Description"], rows, [3000, 2560, 3800], `Data dictionary – ${name}`),
  ];
}

// ---------- 5. Progress report ----------
const progress = [
  H1("5. Progress Report"),
  P(`Project: AutoResolve  |  Guide: ${GUIDE}  |  Academic Year: ${AY}`),
  ...table(["Sr. No.", "Date", "Work presented / progress", "Guide's remarks", "Guide's sign"],
    Array.from({ length: 10 }, (_, i) => [String(i + 1), "", "", "", ""]), [900, 1400, 3260, 2300, 1500]),
  ...table(["Name of Student", "Seat No.", "PRN", "Signature"],
    MEMBERS.map((m) => [m, phCell("[______]"), phCell("[______]"), ""]), [3060, 2000, 2000, 2300]),
];

// ---------- 6. Closing ----------
const closing = [
  H1("6. Learning Outcomes, Conclusion and Future Scope"),
  H2("6.1 Learning Outcomes"),
  bullet("Learned to gather requirements from real users through a field visit and surveys."),
  bullet("Gained practical experience in building a REST API with FastAPI, SQLAlchemy and JWT authentication."),
  bullet("Learned to build a responsive single-page application with React, TypeScript and Tailwind CSS."),
  bullet("Understood role-based access control, data privacy and enforcing business rules on the server."),
  bullet("Practised database design, automated testing, version control with Git and teamwork."),
  H2("6.2 Conclusion"),
  P("AutoResolve met its objectives by replacing informal complaint handling with a single system that records every complaint, routes it automatically to the right person, enforces deadlines and keeps the student informed through a timeline. Anonymous complaints and separate routing for complaints about teachers and the HOD address students' fear of being identified, and the analytics give the HOD and Principal a clear view of pending work and resolution times."),
  H2("6.3 Future Scope"),
  bullet("E-mail, SMS or push notifications when a complaint's status changes or becomes overdue."),
  bullet("An Android and iOS mobile application."),
  bullet("Automatic escalation by a scheduled job when the deadline passes."),
  bullet("Support for multiple departments and colleges from one installation."),
  bullet("Text-based prediction of complaint category and urgency."),
  H2("6.4 References"),
  ...numbered([
    "FastAPI Documentation, https://fastapi.tiangolo.com",
    "SQLAlchemy 2.0 Documentation, https://docs.sqlalchemy.org",
    "Pydantic Documentation, https://docs.pydantic.dev",
    "React Documentation, https://react.dev",
    "TypeScript Documentation, https://www.typescriptlang.org/docs",
    "Tailwind CSS Documentation, https://tailwindcss.com/docs",
    "Recharts Documentation, https://recharts.org",
    "M. Jones, J. Bradley and N. Sakimura, “JSON Web Token (JWT),” RFC 7519, IETF, 2015.",
    "pytest Documentation, https://docs.pytest.org",
  ]),
];

// ---------- document ----------
const footer = new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
  new TextRun({ text: "AutoResolve – Final Project Report | Page ", font: FONT, size: 18 }),
  new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 18 })] })] });
const H = (size, before, after) => ({ run: { font: HFONT, size, bold: true, color: BLUE }, paragraph: { spacing: { before, after }, keepNext: true, keepLines: true } });
const doc = new Document({
  creator: "AutoResolve project group", title: "AutoResolve – Final Project Report",
  features: { updateFields: true },
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true, ...H(32, 0, 240), paragraph: { ...H(32, 0, 240).paragraph, outlineLevel: 0 } },
      { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true, ...H(26, 240, 120), paragraph: { ...H(26, 240, 120).paragraph, outlineLevel: 1 } },
      { id: "Heading3", name: "Heading 3", basedOn: "Normal", next: "Normal", quickFormat: true, run: { font: FONT, size: 24, bold: true }, paragraph: { spacing: { before: 200, after: 100 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: { config: [
    { reference: "bullets", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] },
    ...Array.from({ length: 4 }, (_, i) => ({ reference: `num${i}`, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 720, hanging: 360 } } } }] })),
  ] },
  sections: [
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children: titlePage },
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children: certificates },
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 }, pageNumbers: { start: 1 } } },
      footers: { default: footer },
      children: [...declaration, brk(), ...acknowledgement, brk(), ...abstract, brk(), ...toc, brk(),
        ...orgProfile, brk(), ...objectives, brk(), ...tech, brk(), ...work, brk(), ...progress, ...closing] },
  ],
});
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log("wrote", OUT, "figures", FIG, "tables", TAB, "numbered lists", NUMREFS.length); });
