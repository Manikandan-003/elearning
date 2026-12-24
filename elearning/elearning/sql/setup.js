// Creates the database and tables, then adds the demo data from seed.js.
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const seed = require('./seed');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true
  });
  await conn.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  await conn.query('USE elearning');

  const added = await seed(conn);
  console.log('Seed data added:', added);
  console.log('Demo logins (password: password123): instructor@demo.com, student@demo.com');
  console.log('Database ready.');
  await conn.end();
})().catch(e => { console.error('Setup failed:', e.message); process.exit(1); });
