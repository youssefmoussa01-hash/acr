// generateHash.js
const bcrypt = require('bcrypt');

async function createHash() {
  const password = "12345";         
  const saltRounds = 12;            
  const hash = await bcrypt.hash(password, saltRounds);
  console.log(hash);                
}

createHash();
