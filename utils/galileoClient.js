// Galileo API client
// - parseIntent: converts Slack text to JSON automation plan
// - summarizeLogs: converts task logs into an emoji-rich daily summary

const axios = require('axios');

const GALILEO_URL = process.env.GALILEO_API_URL || 'https://api.galileo.ai/v1/query';

function authHeader() {
  const key = process.env.GALILEO_API_KEY;
  return key ? { Authorization: `Bearer ${key}` } : {};
}

// Parse Slack message into a browser automation plan
async function parseIntent(message) {
  try {
    const payload = {
      prompt: 'Interpret Slack message→browser plan',
      message,
      format: 'json',
    };
    const r = await axios.post(GALILEO_URL, payload, { headers: authHeader() });
    // Expect r.data.plan per design
    if (r.data && r.data.plan) return r.data.plan;
  } catch (err) {
    console.warn('Galileo parseIntent failed, using heuristic fallback:', err?.message || err);
  }
  // Fallback: detect service and intent from user input
  const lower = (message || '').toLowerCase();
  
  // Detect service from keywords
  let service = 'asana'; // default
  let serviceUrl = 'https://app.asana.com';
  
  if (lower.includes('trello')) {
    service = 'trello';
    serviceUrl = 'https://trello.com/b/I7TjiplA/trello-tutorial-board';
  } else if (lower.includes('notion')) {
    service = 'notion';
    serviceUrl = 'https://www.notion.so';
  } else if (lower.includes('monday')) {
    service = 'monday';
    serviceUrl = 'https://monday.com';
  } else if (lower.includes('clickup')) {
    service = 'clickup';
    serviceUrl = 'https://clickup.com';
  } else if (lower.includes('jira')) {
    service = 'jira';
    serviceUrl = 'https://atlassian.net';
  }
  
  // Handle different intents
  if (lower.includes('create') && lower.includes('board')) {
    const instructions = service === 'trello' 
      ? `Navigate to ${serviceUrl} and explore the public Trello tutorial board`
      : `Open ${service} → create project 'Launch Tasks' → add columns To Do, Doing, Done → return URL`;
    
    return {
      intent: 'create_board',
      service: service,
      instructions: instructions,
    };
  }
  
  if (lower.startsWith('add ')) {
    const name = message.replace(/^add\s+/i, '').trim();
    return {
      intent: 'add_task',
      service: service,
      instructions: `Open ${service} → add task '${name}' to current project`,
    };
  }
  
  if (lower.startsWith('done ')) {
    const name = message.replace(/^done\s+/i, '').trim();
    return {
      intent: 'mark_done',
      service: service,
      instructions: `Open ${service} → mark task '${name}' complete`,
    };
  }
  
  // Handle direct navigation requests
  if (lower.includes('open') || lower.includes('navigate') || lower.includes('go to')) {
    return {
      intent: 'navigate',
      service: service,
      instructions: `Navigate to ${serviceUrl}`,
    };
  }
  
  return {
    intent: 'unknown',
    service: service,
    instructions: `Navigate to ${serviceUrl} and perform appropriate task board action based on: ${message}`,
  };
}

// Summarize logs with Galileo; fallback to simple emoji summary
async function summarizeLogs(logs) {
  const text = logs
    .map((l) => `${l.type || 'event'} by ${l.actor || 'unknown'} at ${l.created_at}`)
    .join('\n');
  try {
    const payload = {
      prompt: 'Summarize task logs into emoji-rich daily report with counts and contributors',
      message: text,
      format: 'text',
    };
    const r = await axios.post(GALILEO_URL, payload, { headers: authHeader() });
    if (r.data && r.data.summary) return r.data.summary;
    if (typeof r.data === 'string') return r.data;
  } catch (err) {
    console.warn('Galileo summarizeLogs failed, using fallback:', err?.message || err);
  }
  const count = logs.length;
  const actors = Array.from(new Set(logs.map((l) => l.actor).filter(Boolean)));
  return `📊 ${count} updates today\n👥 Contributors: ${actors.join(', ') || 'None'}\n✅ Keep it up!`;
}

module.exports = { parseIntent, summarizeLogs };