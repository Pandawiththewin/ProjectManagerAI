// Galileo WorkOS AI PM - Node.js service
// - Slack Bot using @slack/bolt (Socket Mode)
// - Express server for health on port 8080
// - Commands: /jobboard create|add|done|summary|toggle
// - Utils: Galileo (intent+summary), Browser Use client, WorkOS flags, SQLite DB
// - Daily summary job using node-cron

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const { App } = require('@slack/bolt');

const { initDb, getAllChannels, getLogsSince } = require('./utils/db');
const { summarizeLogs } = require('./utils/galileoClient');

// Load command handlers
const handleCreate = require('./commands/create');
const handleAdd = require('./commands/add');
const handleDone = require('./commands/done');
const handleSummary = require('./commands/summary');
const handleToggle = require('./commands/toggle');

const PORT = Number(process.env.PORT || 8080);
const LOG_LEVEL = process.env.LOG_LEVEL || 'info';

(async function main() {
  // Initialize database schema
  await initDb();

  // Express server for health checks and future webhooks
  const appHttp = express();
  appHttp.use(cors());
  appHttp.use(express.json());

  appHttp.get('/', (req, res) => {
    res.json({ 
      message: 'Galileo WorkOS AI PM - Node.js Service', 
      service: 'galileo-workos-ai-pm',
      port: PORT,
      endpoints: {
        health: '/health',
        slack: 'Socket Mode enabled'
      }
    });
  });

  appHttp.get('/health', (req, res) => {
    res.json({ status: 'ok', service: 'galileo-workos-ai-pm', port: PORT });
  });

  appHttp.listen(PORT, () => {
    console.log(`[http] Express listening on http://localhost:${PORT}`);
    console.log(`⚡ Bolt app is running! Port ${PORT}`);
  });

  // Slack Bolt (Socket Mode). Start only if tokens provided.
  const slackBotToken = process.env.SLACK_BOT_TOKEN;
  const slackAppToken = process.env.SLACK_APP_TOKEN;
  let slackApp = null;

  if (slackBotToken && slackAppToken) {
    slackApp = new App({
      token: slackBotToken,
      appToken: slackAppToken,
      socketMode: true,
      logLevel: LOG_LEVEL,
    });

    // Slash command router: /jobboard
    slackApp.command('/jobboard', async ({ command, ack, respond, client, body }) => {
      try {
        const text = (command.text || '').trim();
        const lower = text.toLowerCase();
        const ctx = { app: slackApp, command, ack, respond };
        if (lower.startsWith('create')) return handleCreate(ctx);
        if (lower.startsWith('add')) return handleAdd(ctx);
        if (lower.startsWith('done')) return handleDone(ctx);
        if (lower.startsWith('summary')) return handleSummary(ctx);
        if (lower.startsWith('toggle')) return handleToggle(ctx);
        await ack();
        return respond('Usage: /jobboard create|add|done|summary|toggle');
      } catch (err) {
        console.error('Slash command error:', err);
        try { await ack(); } catch {}
        return respond('⚠️ Command error. Please try again.');
      }
    });

    // Mentions: interpret with Galileo and run via Browser Use
    const { parseIntent } = require('./utils/galileoClient');
    const { executePlan } = require('./utils/browserClient');
    const { getOrCreateOrg, getOrCreateChannel } = require('./utils/db');
    const { automationEnabled } = require('./utils/workosFlags');

    slackApp.event('app_mention', async ({ event, client }) => {
      try {
        const org = await getOrCreateOrg(event.team, null, null);
        const channel = await getOrCreateChannel(event.channel, org.id);
        const allowed = await automationEnabled(org.workos_org_id, channel);
        if (!allowed) {
          await client.chat.postMessage({ channel: event.channel, text: '🔒 Automation disabled here. Use /jobboard toggle on to enable.' });
          return;
        }
        const plan = await parseIntent(event.text || '');
        const result = await executePlan(plan);
        const msg = result.status === 'success'
          ? `✅ Action completed. ${result.url ? `Link: ${result.url}` : ''}`
          : `⚠️ Automation error: ${result.output || 'Unknown error'}`;
        await client.chat.postMessage({ channel: event.channel, text: msg });
      } catch (err) {
        console.error('app_mention error:', err);
      }
    });

    // Start Slack socket mode
    await slackApp.start();
    console.log('[slack] Bolt app started in Socket Mode');
  } else {
    console.warn('[slack] Tokens not provided. Slack bot disabled. Set SLACK_BOT_TOKEN and SLACK_APP_TOKEN in .env');
  }

  // Daily summary job at 18:00 server time
  cron.schedule('0 18 * * *', async () => {
    try {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const logs = await getLogsSince(since);
      const summary = await summarizeLogs(logs);

      if (slackApp) {
        const channels = await getAllChannels();
        for (const ch of channels) {
          if (ch.automation_enabled) {
            try {
              await slackApp.client.chat.postMessage({ channel: ch.slack_channel_id, text: summary });
            } catch (err) {
              console.warn('Failed to post summary to channel', ch.slack_channel_id, err?.message || err);
            }
          }
        }
      } else {
        console.log('[summary] Slack disabled; summary generated:', summary);
      }
    } catch (err) {
      console.error('Daily summary job failed:', err);
    }
  });
})();