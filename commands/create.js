// /jobboard create "Project Name"
// Creates a board via Browser Use automation. Logs task creation.

const { parseIntent } = require('../utils/galileoClient');
const { executePlan } = require('../utils/browserClient');
const { automationEnabled } = require('../utils/workosFlags');
const {
  getOrCreateOrg,
  getOrCreateChannel,
  addTask,
  addTaskLog,
} = require('../utils/db');

module.exports = async function handleCreate({ app, command, ack, respond }) {
  await ack();
  const text = (command.text || '').trim();
  const projectMatch = text.match(/create\s+"([^"]+)"|create\s+(.+)/i);
  const project = projectMatch ? (projectMatch[1] || projectMatch[2]).trim() : 'Launch Tasks';

  // org and channel context
  const org = await getOrCreateOrg(command.team_id, null, null);
  const channel = await getOrCreateChannel(command.channel_id, org.id);

  // WorkOS/local flag check
  const allowed = await automationEnabled(org.workos_org_id, channel);
  if (!allowed) {
    return respond('🔒 Automation disabled for this channel. Ask an admin to /jobboard toggle on');
  }

  // Use Galileo to build an automation plan from the Slack intent
  const plan = await parseIntent(`create board ${project}`);

  // Execute the plan via Browser Use automation service
  const result = await executePlan(plan);

  // Log task creation in DB (a board corresponds to a project and a first task entry for traceability)
  const taskId = await addTask({ project, name: `${project} board`, state: 'todo', createdBy: command.user_id });
  await addTaskLog({ taskId, type: 'create_board', actor: command.user_id, messageLink: null });

  if (result.status === 'success') {
    return respond(`✅ Board created for '${project}'. ${result.url ? `Link: ${result.url}` : ''}`.trim());
  }
  return respond(`⚠️ Failed to create board: ${result.output || 'Unknown error'}`);
};