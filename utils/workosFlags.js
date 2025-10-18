// WorkOS Feature Flags helper
// automationEnabled: checks remote WorkOS flag and/or local channel flag
// toggleAutomation: toggles remote flag and updates local channel state

const axios = require('axios');
const { setChannelAutomationEnabled } = require('./db');

const WORKOS_BASE = 'https://api.workos.com/feature_flags';
const FLAG_KEY = process.env.WORKOS_FEATURE_FLAG_KEY || 'automation_enabled';

function workosAuth() {
  const key = process.env.WORKOS_API_KEY;
  return key ? { Authorization: `Bearer ${key}` } : {};
}

function pickFlagValue(data) {
  if (!data) return undefined;
  if (typeof data[FLAG_KEY] !== 'undefined') return !!data[FLAG_KEY];
  if (typeof data.automation_enabled !== 'undefined') return !!data.automation_enabled;
  if (data.flags && typeof data.flags[FLAG_KEY] !== 'undefined') return !!data.flags[FLAG_KEY];
  return undefined;
}

async function automationEnabled(orgId, localChannelRow) {
  // Prefer local channel flag if present (privacy toggle per channel)
  if (localChannelRow && typeof localChannelRow.automation_enabled !== 'undefined') {
    return !!localChannelRow.automation_enabled;
  }
  try {
    const effectiveOrgId = orgId || process.env.WORKOS_ORG_ID;
    if (!effectiveOrgId) return true; // default allow if orgId missing
    const r = await axios.get(`${WORKOS_BASE}/${effectiveOrgId}`, { headers: workosAuth() });
    const val = pickFlagValue(r.data);
    return typeof val === 'undefined' ? true : val;
  } catch (err) {
    console.warn('WorkOS automationEnabled check failed, defaulting to enabled:', err?.message || err);
    return true;
  }
}

async function toggleAutomation(orgId, slackChannelId, enable) {
  // Update local channel flag first
  const row = await setChannelAutomationEnabled(slackChannelId, enable);
  try {
    const effectiveOrgId = orgId || process.env.WORKOS_ORG_ID;
    if (effectiveOrgId) {
      await axios.patch(
        `${WORKOS_BASE}/${effectiveOrgId}`,
        { [FLAG_KEY]: !!enable, automation_enabled: !!enable },
        { headers: workosAuth() }
      );
    }
  } catch (err) {
    console.warn('WorkOS toggle failed (local flag applied):', err?.message || err);
  }
  return row;
}

module.exports = { automationEnabled, toggleAutomation };