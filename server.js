// server.js
const express = require("express");
const cors = require("cors");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const fs = require("fs-extra");
const path = require("path");

const app = express();

// =============================
// FILE PATHS
// =============================
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");

const USERS_FILE = path.join(ROOT, "users.json");
const MESSAGES_FILE = path.join(ROOT, "messages.json");
const MEETINGS_FILE = path.join(ROOT, "meetings.json");
const PROMOTIONS_FILE = path.join(ROOT, "promotions.json");

// =============================
// MIDDLEWARE
// =============================
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || "CHANGE_THIS_SECRET",
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false, httpOnly: true }
  })
);

// STATIC
app.use(express.static(PUBLIC_DIR));

// =============================
// JSON HELPERS
// =============================
async function readJSON(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    return fallback;
  }
}
async function writeJSON(file, data) {
  return fs.writeFile(file, JSON.stringify(data, null, 2));
}

// Loaders
const loadUsers = () => readJSON(USERS_FILE, {});
const saveUsers = (u) => writeJSON(USERS_FILE, u);

const loadMessages = () => readJSON(MESSAGES_FILE, []);
const saveMessages = (m) => writeJSON(MESSAGES_FILE, m);

const loadMeeting = () => readJSON(MEETINGS_FILE, {});
const saveMeeting = (m) => writeJSON(MEETINGS_FILE, m);

const loadPromotions = () => readJSON(PROMOTIONS_FILE, []);
const savePromotions = (p) => writeJSON(PROMOTIONS_FILE, p);

// =============================
// AUTH HELPERS
// =============================
const ensureAuth = (req, res, next) => {
  if (req.session && req.session.staffId) return next();
  return res.status(401).json({ error: "Unauthorized" });
};

const requireOwner = (req, res, next) => {
  if (req.session.role === "owner") return next();
  return res.status(403).json({ error: "Owner only" });
};

// =============================
// SMART ROUTES
// =============================
app.get("/", (req, res) => {
  if (req.session.staffId) return res.redirect("/staff");
  return res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

app.get("/staff", (req, res) => {
  if (req.session.staffId)
    return res.sendFile(path.join(PUBLIC_DIR, "staff-area.html"));

  return res.sendFile(path.join(PUBLIC_DIR, "staff.html"));
});

// =============================
// LOGIN
// =============================
app.post("/api/staff/login", async (req, res) => {
  const id = (req.body.id || req.body.staffId || "").trim();
  const password = req.body.password;

  if (!id || !password)
    return res.status(400).json({ error: "Missing credentials" });

  const users = await loadUsers();
  const user = users[id];

  if (!user) return res.status(401).json({ error: "Invalid ID or password" });
  if (user.disabled) return res.status(403).json({ error: "Account disabled" });

  if (!bcrypt.compareSync(password, user.passwordHash || ""))
    return res.status(401).json({ error: "Invalid ID or password" });

  req.session.staffId = id;
  req.session.role = user.role;

  user.online = true;
  await saveUsers(users);

  return res.json({ success: true, id, role: user.role });
});

// =============================
// LOGOUT
// =============================
app.post("/api/staff/logout", ensureAuth, async (req, res) => {
  const users = await loadUsers();
  if (users[req.session.staffId]) users[req.session.staffId].online = false;

  await saveUsers(users);

  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    return res.json({ success: true });
  });
});

// =============================
// GET CURRENT USER
// =============================
app.get("/api/staff/user", ensureAuth, async (req, res) => {
  const users = await loadUsers();
  const u = users[req.session.staffId];

  return res.json({
    id: req.session.staffId,
    name: u.name,
    role: u.role,
    disabled: u.disabled || false
  });
});

// =============================
// CHAT MESSAGES
// =============================
app.get("/api/staff/messages", ensureAuth, async (req, res) => {
  return res.json(await loadMessages());
});

app.post("/api/staff/messages", ensureAuth, async (req, res) => {
  const text = req.body.text?.trim();
  if (!text) return res.status(400).json({ error: "Empty message" });

  const users = await loadUsers();
  const messages = await loadMessages();

  messages.push({
    id: Date.now(),
    senderId: req.session.staffId,
    senderName: users[req.session.staffId].name,
    text,
    timestamp: Date.now()
  });

  await saveMessages(messages);
  return res.json({ success: true });
});

// =============================
// ANNOUNCEMENTS
// =============================
app.get("/api/staff/meeting", ensureAuth, async (req, res) => {
  return res.json(await loadMeeting());
});

app.post("/api/staff/meeting", ensureAuth, requireOwner, async (req, res) => {
  const { notes } = req.body;

  const meeting = {
    notes: notes || "",
    lastUpdatedTimestamp: Date.now(),
    lastUpdatedBy: req.session.staffId
  };

  await saveMeeting(meeting);
  return res.json({ success: true });
});

// =============================
// PROMOTIONS
// =============================
app.get("/api/staff/promotions", ensureAuth, async (req, res) => {
  return res.json(await loadPromotions());
});

app.post("/api/staff/promotions", ensureAuth, requireOwner, async (req, res) => {
  const { staff, type, reason } = req.body;

  if (!staff || !type)
    return res.status(400).json({ error: "Missing fields" });

  const promotions = await loadPromotions();

  promotions.push({
    id: Date.now(),
    staff,
    type,
    reason,
    timestamp: Date.now()
  });

  await savePromotions(promotions);

  return res.json({ success: true });
});

// =============================
// ACCOUNTS LIST
// =============================
app.get("/api/staff/accounts", ensureAuth, async (req, res) => {
  const users = await loadUsers();
  return res.json(
    Object.keys(users).map((id) => ({
      id,
      name: users[id].name,
      role: users[id].role,
      disabled: !!users[id].disabled
    }))
  );
});

// =============================
// DISABLE / ENABLE ACCOUNT
// =============================
app.post("/api/staff/disable", ensureAuth, requireOwner, async (req, res) => {
  const { id } = req.body;

  const users = await loadUsers();
  if (!users[id]) return res.status(404).json({ error: "User not found" });

  users[id].disabled = !users[id].disabled;
  await saveUsers(users);

  return res.json({ success: true });
});

// =============================
// ADD NEW USER (OWNER ONLY)
// =============================
app.post("/api/staff/add", ensureAuth, requireOwner, async (req, res) => {
  const { id, name, password, role } = req.body;

  if (!id || !name || !password)
    return res.status(400).json({ error: "Missing fields" });

  const users = await loadUsers();
  if (users[id]) return res.status(400).json({ error: "User exists" });

  users[id] = {
    name,
    role: role || "staff",
    passwordHash: bcrypt.hashSync(password, 12),
    disabled: false,
    online: false
  };

  await saveUsers(users);

  return res.json({ success: true });
});

// =============================
// START SERVER
// =============================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () =>
  console.log("SERVER RUNNING on port " + PORT)
);
