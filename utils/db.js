// SQLite helper for Galileo WorkOS AI PM
// Fully commented and promise-wrapped helpers for orgs, channels, users, tasks, and task logs

const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Database file placed under server/ for simplicity
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', '..', 'database', 'data.sqlite');

// Single DB instance
const db = new sqlite3.Database(DB_PATH);

// Promisified helpers
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this); // contains lastID, changes
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

// Initialize schema, id columns auto-increment for convenience
async function initDb() {
  await run(
    `CREATE TABLE IF NOT EXISTS organizations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      slack_team_id TEXT UNIQUE,
      workos_org_id TEXT
    )`
  );
  await run(
    `CREATE TABLE IF NOT EXISTS channels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slack_channel_id TEXT UNIQUE,
      org_id INTEGER,
      automation_enabled INTEGER DEFAULT 1,
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )`
  );
  await run(
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slack_user_id TEXT,
      name TEXT,
      email TEXT,
      org_id INTEGER,
      FOREIGN KEY (org_id) REFERENCES organizations(id)
    )`
  );
  await run(
    `CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project TEXT,
      name TEXT,
      state TEXT,
      assignee TEXT,
      created_by TEXT,
      created_at TEXT
    )`
  );
  await run(
    `CREATE TABLE IF NOT EXISTS task_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      type TEXT,
      actor TEXT,
      message_link TEXT,
      created_at TEXT,
      FOREIGN KEY (task_id) REFERENCES tasks(id)
    )`
  );
}

// Org helpers
async function getOrCreateOrg(slackTeamId, name = null, workosOrgId = null) {
  const existing = await get(
    'SELECT * FROM organizations WHERE slack_team_id = ?',
    [slackTeamId]
  );
  if (existing) return existing;
  await run(
    'INSERT INTO organizations (name, slack_team_id, workos_org_id) VALUES (?, ?, ?)',
    [name, slackTeamId, workosOrgId]
  );
  return await get('SELECT * FROM organizations WHERE slack_team_id = ?', [slackTeamId]);
}

// Channel helpers
async function getOrCreateChannel(slackChannelId, orgId) {
  const existing = await get(
    'SELECT * FROM channels WHERE slack_channel_id = ?',
    [slackChannelId]
  );
  if (existing) return existing;
  await run(
    'INSERT INTO channels (slack_channel_id, org_id, automation_enabled) VALUES (?, ?, 1)',
    [slackChannelId, orgId]
  );
  return await get('SELECT * FROM channels WHERE slack_channel_id = ?', [slackChannelId]);
}

async function setChannelAutomationEnabled(slackChannelId, enabled) {
  await run(
    'UPDATE channels SET automation_enabled = ? WHERE slack_channel_id = ?',
    [enabled ? 1 : 0, slackChannelId]
  );
  return await get('SELECT * FROM channels WHERE slack_channel_id = ?', [slackChannelId]);
}

async function getAllChannels() {
  return await all('SELECT * FROM channels', []);
}

// User helper
async function getOrCreateUser(slackUserId, name, email, orgId) {
  const existing = await get(
    'SELECT * FROM users WHERE slack_user_id = ? AND org_id = ?',
    [slackUserId, orgId]
  );
  if (existing) return existing;
  await run(
    'INSERT INTO users (slack_user_id, name, email, org_id) VALUES (?, ?, ?, ?)',
    [slackUserId, name, email, orgId]
  );
  return await get(
    'SELECT * FROM users WHERE slack_user_id = ? AND org_id = ?',
    [slackUserId, orgId]
  );
}

// Task helpers
async function addTask({ project, name, state = 'todo', assignee = null, createdBy = null }) {
  const createdAt = new Date().toISOString();
  const r = await run(
    'INSERT INTO tasks (project, name, state, assignee, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [project, name, state, assignee, createdBy, createdAt]
  );
  return r.lastID;
}

async function updateTaskState(taskName, newState) {
  await run('UPDATE tasks SET state = ? WHERE name = ?', [newState, taskName]);
  const t = await get('SELECT * FROM tasks WHERE name = ?', [taskName]);
  return t;
}

async function findTaskByName(name) {
  return await get('SELECT * FROM tasks WHERE name = ?', [name]);
}

// Log helpers
async function addTaskLog({ taskId, type, actor, messageLink }) {
  const createdAt = new Date().toISOString();
  const r = await run(
    'INSERT INTO task_logs (task_id, type, actor, message_link, created_at) VALUES (?, ?, ?, ?, ?)',
    [taskId, type, actor, messageLink || null, createdAt]
  );
  return r.lastID;
}

async function getLogsSince(sinceISO) {
  return await all('SELECT * FROM task_logs WHERE created_at >= ?', [sinceISO]);
}

module.exports = {
  db,
  initDb,
  getOrCreateOrg,
  getOrCreateChannel,
  setChannelAutomationEnabled,
  getAllChannels,
  getOrCreateUser,
  addTask,
  updateTaskState,
  findTaskByName,
  addTaskLog,
  getLogsSince,
};