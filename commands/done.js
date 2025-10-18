// /jobboard done "Task Name"
// Marks a task complete via Browser Use and updates DB state + logs

const { parseIntent } = require('../utils/galileoClient');
const { executePlan } = require('../utils/browserClient');
const { automationEnabled } = require('../utils/workosFlags');
const {
  getOrCreateOrg,
  getOrCreateChannel,
  updateTaskState,
  findTaskByName,
  addTaskLog,
} = require('../utils/db');

module.exports = async function handleDone({ app, command, ack, respond }) {
  await ack();
  const text = (command.text || '').trim();
  const match = text.match(/done\s+"([^"]+)"|done\s+(.+)/i);
  const taskName = match ? (match[1] || match[2]).trim() : null;
  if (!taskName) return respond('Please provide a task name: /jobboard done "Fix login"');

  const org = await getOrCreateOrg(command.team_id, null, null);
  const channel = await getOrCreateChannel(command.channel_id, org.id);

  const allowed = await automationEnabled(org.workos_org_id, channel);
  if (!allowed) {
    return respond('🔒 Automation disabled for this channel. Ask an admin to /jobboard toggle on');
  }

  const plan = await parseIntent(`done ${taskName}`);
  const result = await executePlan(plan);

  const t = await updateTaskState(taskName, 'done');
  const task = t || (await findTaskByName(taskName));
  if (task) {
    await addTaskLog({ taskId: task.id, type: 'mark_done', actor: command.user_id, messageLink: null });
  }

  if (result.status === 'success') {
    return respond(`✅ Marked '${taskName}' as done.`);
  }
  return respond(`⚠️ Failed to mark done: ${result.output || 'Unknown error'}`);
};