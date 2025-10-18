// /jobboard toggle on|off
// Toggles automation via local channel flag and remote WorkOS flag

const { getOrCreateOrg, getOrCreateChannel } = require('../utils/db');
const { toggleAutomation } = require('../utils/workosFlags');

module.exports = async function handleToggle({ app, command, ack, respond }) {
  await ack();
  const text = (command.text || '').trim();
  const m = text.match(/toggle\s+(on|off)/i);
  if (!m) return respond('Usage: /jobboard toggle on|off');
  const enable = m[1].toLowerCase() === 'on';

  const org = await getOrCreateOrg(command.team_id, null, null);
  const channel = await getOrCreateChannel(command.channel_id, org.id);

  await toggleAutomation(org.workos_org_id, channel.slack_channel_id, enable);

  return respond(enable ? '🔓 Automation enabled' : '🔒 Automation disabled');
};