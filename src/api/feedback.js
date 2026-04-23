// src/api/feedback.js

import fs from 'fs';
import { config } from '../config.js';

const FEEDBACK_PATH = config.FEEDBACK_LOG;

/**
 * Stores structured feedback from users for ISAAC.
 * Accepts JSON with optional `type`, `message`, `user`, and `meta` fields.
 *
 * @type {import('@sveltejs/kit').RequestHandler}
 */
export async function POST({ request }) {
  try {
    const feedback = await request.json();

    // Validate and structure entry
    const entry = {
      timestamp: new Date().toISOString(),
      type: feedback.type || 'general',
      message: feedback.message || '',
      user: feedback.user || 'anonymous',
      meta: feedback.meta || {}
    };

    // Read existing feedback log
    let log = [];
    if (fs.existsSync(FEEDBACK_PATH)) {
      try {
        const contents = fs.readFileSync(FEEDBACK_PATH, 'utf8');
        log = JSON.parse(contents || '[]');
        if (!Array.isArray(log)) log = [];
      } catch (parseErr) {
        console.warn('⚠️ Feedback log corrupted. Resetting...');
        log = [];
      }
    }

    // Append and trim history to last 200 entries
    log.unshift(entry);
    fs.writeFileSync(FEEDBACK_PATH, JSON.stringify(log.slice(0, 200), null, 2));

    return new Response(JSON.stringify({
      status: 'ok',
      received: true,
      entry
    }), {
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('❌ Feedback handler error:', err);
    return new Response(JSON.stringify({
      status: 'error',
      message: err.message || 'Invalid request format'
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}