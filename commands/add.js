// /jobboard add "Task Name" @assignee
// Adds a task via Browser Use automation and logs entry

const { parseIntent } = require('../utils/galileoClient');
const { executePlan } = require('../utils/browserClient');
const { automationEnabled } = require('../utils/workosFlags');
const {
  getOrCreateOrg,
  getOrCreateChannel,
  addTask,
  addTaskLog,
} = require('../utils/db');

function extractAssignee(text) {
  // Slack mention format <@U12345> or @name string
  const m = text.match(/<@([A-Z0-9]+)>/);
  if (m) return m[1];
  const at = text.match(/@([\w.-]+)/);
  return at ? at[1] : null;
}

module.exports = async function handleAdd({ app, command, ack, respond }) {
  await ack();
  const text = (command.text || '').trim();
  // capture quoted task or remainder after add
  const match = text.match(/add\s+"([^"]+)"|add\s+(.+)/i);
  const taskName = match ? (match[1] || match[2]).trim() : 'New Task';
  const assignee = extractAssignee(text);

  const org = await getOrCreateOrg(command.team_id, null, null);
  const channel = await getOrCreateChannel(command.channel_id, org.id);

  const allowed = await automationEnabled(org.workos_org_id, channel);
  if (!allowed) {
    return respond('🔒 Automation disabled for this channel. Ask an admin to /jobboard toggle on');
  }

  const plan = await parseIntent(`add task ${taskName} ${assignee ? 'assign to ' + assignee : ''}`);
  const result = await executePlan(plan);

  const taskId = await addTask({ project: 'Default', name: taskName, state: 'todo', assignee, createdBy: command.user_id });
  await addTaskLog({ taskId, type: 'add_task', actor: command.user_id, messageLink: null });

  if (result.status === 'success') {
    return respond(`✅ Added task '${taskName}'${assignee ? ` → @${assignee}` : ''}.`);
  }
  return respond(`⚠️ Failed to add task: ${result.output || 'Unknown error'}`);
};