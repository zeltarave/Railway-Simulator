const { Pool } = require('pg');
const path = require('path');

if (process.env.NODE_ENV === 'test') {
    require('dotenv').config({ path: path.resolve(process.cwd(), '.env.test') });
} else if (!process.env.DB_USER) {
    require('dotenv').config();
}

const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_DATABASE,
    password: process.env.DB_PASSWORD,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false,
});

if (process.env.NODE_ENV !== 'test') {
    pool.on('connect', () => {
      console.log('Successfully connected to the PostgreSQL database!');
    });
}

pool.on('error', (err, client) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
  if (process.env.NODE_ENV !== 'test') {
      process.exit(-1);
  }
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  getClient: () => pool.connect(),
  pool,
};