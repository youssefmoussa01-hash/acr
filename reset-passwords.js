const bcrypt = require('bcryptjs');
const fs = require('fs-extra');
const path = require('path');

const USERS_FILE = path.join(__dirname, 'users.json');

async function loadUsers(){ try{ return JSON.parse(await fs.readFile(USERS_FILE,'utf8')); } catch { return {}; } }
async function saveUsers(users){ await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8'); }

(async () => {
  const users = await loadUsers();
  for (const id of Object.keys(users)) {
    const newPwd = 'password-' + id; // pick whatever pattern you like
    users[id].passwordHash = await bcrypt.hash(newPwd, 12);
    console.log(id, '->', newPwd); // copy these new passwords now
  }
  await saveUsers(users);
  console.log('Passwords reset and written to users.json');
})();