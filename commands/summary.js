// /jobboard summary
// Summarizes recent logs using Galileo and posts emoji-rich report

const { summarizeLogs } = require('../utils/galileoClient');
const { getLogsSince } = require('../utils/db');

module.exports = async function handleSummary({ app, command, ack, respond }) {
  await ack();
  // default to last 24 hours
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const logs = await getLogsSince(since);
  const summary = await summarizeLogs(logs);
  return respond(summary);
};