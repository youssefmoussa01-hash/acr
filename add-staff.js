// add-staff.js — SAFE VERSION WITH ROLE SUPPORT

const bcrypt = require('bcryptjs');
const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');

const USERS_FILE = path.join(__dirname, 'users.json');

// Load users
async function loadUsers() {
  try {
    return JSON.parse(await fs.readFile(USERS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

// Save users
async function saveUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

// Add new staff with role
async function addStaff(id, pwd, fullname, role = "staff") {

  const users = await loadUsers();

  // Prevent overwriting the owner accidentally
  if (users[id] && users[id].role === "owner") {
    console.log("❌ ERROR: Cannot overwrite an owner account.");
    process.exit(1);
  }

  // Validate role
  const validRoles = ["owner", "admin", "staff"];
  if (!validRoles.includes(role.toLowerCase())) {
    console.log("❌ ERROR: Invalid role. Use: owner, admin, staff");
    process.exit(1);
  }

  // Generate password if not provided
  const password = pwd || crypto.randomBytes(6).toString('base64url');

  const hash = await bcrypt.hash(password, 12);

  users[id] = {
    id,
    fullname: fullname || "",
    passwordHash: hash,
    role: role.toLowerCase(),
    disabled: false
  };

  await saveUsers(users);

  console.log(`✅ Created ${id}`);
  console.log(`➡ Role: ${role}`);
  console.log(`➡ Password (copy now!): ${password}`);
}

// CLI input
const [,, id, pwd, fullname, role] = process.argv;

if (!id) {
  console.log("Usage: node add-staff.js <id> [password] [fullname] [role]");
  process.exit(1);
}

// Run
addStaff(id, pwd, fullname, role).catch(err => {
  console.error(err);
  process.exit(1);
});
