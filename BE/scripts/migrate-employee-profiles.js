const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const db = require('../common/db');

async function run() {
  const pool = db.promise();
  const [employees] = await pool.query('SELECT * FROM nhanvien ORDER BY NhanVienID');
  const [existing] = await pool.query("SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME IN ('hosonhanvien','tailieunhanvien')");
  const names = ['hosonhanvien', 'tailieunhanvien'];
  const missing = names.filter(name => !existing.some(row => row.TABLE_NAME === name));
  console.log(JSON.stringify({ employees: employees.length, createTables: missing }, null, 2));
  if (!process.argv.includes('--apply')) return;
  const backupDir = path.resolve(__dirname, '../../output/staff-backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const prefix = path.join(backupDir, `profiles-${new Date().toISOString().replace(/[:.]/g, '-')}`);
  fs.writeFileSync(`${prefix}.json`, JSON.stringify({ employees, existingTables: existing }, null, 2), { flag: 'wx' });
  fs.writeFileSync(`${prefix}-rollback.sql`, [
    '-- Run only before adding employee profiles or documents.',
    ...missing.reverse().map(name => `DROP TABLE \`${name}\`;`),
    '',
  ].join('\n'), { flag: 'wx' });
  const sql = fs.readFileSync(path.join(__dirname, '../sql/migration-employee-profiles.sql'), 'utf8');
  for (const statement of sql.split(';').map(value => value.trim()).filter(Boolean)) await pool.query(statement);
  const [after] = await pool.query('SELECT * FROM nhanvien ORDER BY NhanVienID');
  assert.deepEqual(after, employees);
  for (const name of names) await pool.query(`SELECT * FROM \`${name}\` LIMIT 0`);
  console.log(`Migration verified. Backup: ${prefix}.json`);
}
run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => db.promise().end());
