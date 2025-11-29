const bcrypt = require('bcryptjs');
const fs = require('fs-extra');
const path = require('path');
const crypto = require('crypto');

const USERS_FILE = path.join(__dirname, 'users.json');

async function loadUsers() {
  try { return JSON.parse(await fs.readFile(USERS_FILE, 'utf8')); }
  catch { return {}; }
}

async function saveUsers(users) {
  await fs.writeFile(USERS_FILE, JSON.stringify(users, null, 2), 'utf8');
}

function randomPassword() {
  return crypto.randomBytes(8).toString('base64url');
}

async function addTestUsers(usersToAdd, { force = false } = {}) {
  const users = await loadUsers();
  const created = [];

  for (const u of usersToAdd) {
    if (users[u.id] && !force) {
      console.log(`Skipping ${u.id} — already exists`);
      continue;
    }
    const pwd = u.password || randomPassword();
    const hash = await bcrypt.hash(pwd, 12);
    users[u.id] = { id: u.id, fullname: u.fullname || '', passwordHash: hash };
    created.push({ id: u.id, password: pwd });
  }

  await saveUsers(users);

  if (created.length) {
    console.log('Created these test accounts (copy the passwords now):');
    created.forEach(c => console.log(`${c.id} : ${c.password}`));
  } else {
    console.log('No new accounts created.');
  }
}

const staffList = [
  { id: 'staff01', fullname: 'Staff One' },
  { id: 'staff02', fullname: 'Staff Two' },
  { id: 'staff03', fullname: 'Staff Three' },
  { id: 'staff04', fullname: 'Staff Four' },
  { id: 'staff05', fullname: 'Staff Five' },
  { id: 'staff06', fullname: 'Staff Six' }
];

addTestUsers(staffList).catch(err => {
  console.error('Error creating test users:', err);
  process.exit(1);
});