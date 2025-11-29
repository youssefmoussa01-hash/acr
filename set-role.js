const fs = require('fs-extra');
const path = require('path');
const USERS_FILE = path.join(__dirname, 'users.json');

async function loadUsers() {
  try { return JSON.parse(await fs.readFile(USERS_FILE, 'utf8')); }
  catch { return {}; }
}
async function saveUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

(async () => {
  const [,, id, role] = process.argv;
  if (!id || !role) {
    console.error('Usage: node set-role.js <id> <role>');
    process.exit(1);
  }
  const users = await loadUsers();
  if (!users[id]) {
    console.error('User not found:', id);
    process.exit(1);
  }
  users[id].role = role;
  await saveUsers(users);
  console.log('Set', id, 'role to', role);
})();