// Browser Use automation client
// Posts plan JSON to the Python FastAPI /run endpoint and returns the result

const axios = require('axios');

const baseUrl = process.env.AUTOMATION_SERVICE_URL || 'http://localhost:8081';

async function executePlan(plan) {
  try {
    const r = await axios.post(`${baseUrl}/run`, plan, {
      timeout: 120000, // allow long automation
    });
    return r.data;
  } catch (err) {
    console.error('executePlan failed:', err?.message || err);
    return { status: 'error', output: err?.message || String(err) };
  }
}

module.exports = { executePlan };