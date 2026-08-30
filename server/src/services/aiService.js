const axios = require('axios');
const env = require('../config/env');

let GoogleGenerativeAI = null;
try {
  // Optional at require-time so the app still boots if the package or API key is absent.
  // eslint-disable-next-line global-require
  ({ GoogleGenerativeAI } = require('@google/generative-ai'));
} catch {
  GoogleGenerativeAI = null;
}

const SYSTEM_PROMPT = `You are the workflow generator for Agentflow_AI, an agentic automation platform.
Given a natural-language automation request, respond with STRICT JSON only (no markdown fences, no prose) matching this shape:
{
  "name": "short workflow name",
  "description": "one sentence description",
  "tags": ["tag1", "tag2"],
  "nodes": [
    { "id": "trigger-1", "type": "trigger", "position": { "x": 0, "y": 0 }, "data": { "label": "...", "config": {} } },
    { "id": "action-1", "type": "action", "position": { "x": 280, "y": 0 }, "data": { "label": "...", "provider": "gmail", "config": {} } }
  ],
  "edges": [ { "id": "e-trigger-1-action-1", "source": "trigger-1", "target": "action-1", "animated": true } ]
}
Node "type" must be one of: trigger, action, ai, logic, condition.
Space nodes left-to-right using position.x increments of ~280 and keep position.y at 0 unless branching.
Keep it to 3-7 nodes for a single automation. Use provider values from: gmail, slack, discord, google-sheets, ai, none.

A downstream node's config values may reference an earlier node's output with {{nodeId.field}}, and the
workflow's run-time inputs with {{inputs.field}} (string interpolation, not real Handlebars).

Gmail actions (set via data.config.action on a "gmail" action node): "send" ({to, subject, body}),
"read" ({query, maxResults} -> {messages:[{id,threadId}]}), "read_full" (same but each message includes
from/subject/body/snippet), "reply" ({inReplyToMessageId, body, to?, subject?} -> replies in-thread,
defaulting "to"/"subject" from the original message when omitted), "mark_read" ({messageId}).
A Gmail *trigger* node (provider "gmail") polls for new unread mail; its data.config may set
{query, maxResults} (query is a Gmail search query, e.g. 'subject:invoice'; "is:unread" is always
implied). When it fires, the matching message is available to every later node as {{inputs.email}}
(fields: id, threadId, from, to, subject, snippet, body). Example "reply to every new email" workflow:
trigger(gmail, {query:""}) -> ai(generate_reply) -> action(gmail, {action:"reply",
inReplyToMessageId:"{{inputs.email.id}}", body:"{{<ai-node-id>.output}}"}).`;

function buildDeterministicWorkflow(prompt) {
  const p = (prompt || '').toLowerCase();
  const nodes = [];
  const edges = [];
  let x = 0;
  const step = 280;

  function addNode(type, label, provider, config = {}) {
    const id = `${type}-${nodes.length + 1}`;
    nodes.push({ id, type, position: { x, y: 0 }, data: { label, provider, config } });
    x += step;
    if (nodes.length > 1) {
      const prev = nodes[nodes.length - 2];
      edges.push({ id: `e-${prev.id}-${id}`, source: prev.id, target: id, animated: true });
    }
    return id;
  }

  let name = 'Generated Automation';
  let tags = ['generated', 'deterministic'];

  if (p.includes('invoice')) {
    name = 'Invoice Routing Automation';
    tags = ['invoice', 'finance'];
    addNode('trigger', 'New email received', 'gmail', { filter: 'subject contains "invoice"' });
    addNode('ai', 'Extract invoice details', 'ai', { task: 'extract_fields' });
    addNode('condition', 'Amount over threshold?', 'none', { field: 'amount', operator: '>', value: 1000 });
    addNode('action', 'Append row to Sheet', 'google-sheets', { spreadsheet: 'Invoices', range: 'Sheet1!A:E' });
    addNode('action', 'Notify finance on Slack', 'slack', { channel: '#finance' });
  } else if (p.includes('slack') || p.includes('notify') || p.includes('notification')) {
    name = 'Event Notification Automation';
    tags = ['notification'];
    addNode('trigger', 'Manual / webhook trigger', 'none', {});
    addNode('ai', 'Summarize event payload', 'ai', { task: 'summarize' });
    addNode('action', 'Post to Slack channel', 'slack', { channel: '#alerts' });
  } else if (p.includes('discord')) {
    name = 'Discord Notification Automation';
    tags = ['notification', 'discord'];
    addNode('trigger', 'Manual / webhook trigger', 'none', {});
    addNode('action', 'Post message to Discord', 'discord', { channel: 'general' });
  } else if (p.includes('sheet')) {
    name = 'Sheet Append Automation';
    tags = ['sheets', 'data'];
    addNode('trigger', 'New form/email data', 'gmail', {});
    addNode('action', 'Append row to Google Sheet', 'google-sheets', { spreadsheet: 'Data', range: 'Sheet1!A:D' });
  } else if (p.includes('email') || p.includes('gmail') || p.includes('mail')) {
    name = 'Email Auto-Reply Automation';
    tags = ['email', 'auto-reply'];
    addNode('trigger', 'New unread email received', 'gmail', { query: '', maxResults: 5 });
    const aiId = addNode('ai', 'Draft AI reply', 'ai', { task: 'generate_reply' });
    addNode('action', 'Reply via Gmail', 'gmail', {
      action: 'reply',
      inReplyToMessageId: '{{inputs.email.id}}',
      body: `{{${aiId}.output}}`,
    });
  } else {
    addNode('trigger', 'Manual trigger', 'none', {});
    addNode('ai', 'Process with AI', 'ai', { task: 'generic', prompt: prompt || 'Process the input' });
    addNode('action', 'Send notification', 'slack', { channel: '#general' });
  }

  return {
    name,
    description: prompt ? `Automation generated for: "${prompt}"` : 'Deterministically generated automation',
    tags,
    nodes,
    edges,
  };
}

function normalizeGenerated(parsed) {
  if (!parsed || !Array.isArray(parsed.nodes) || parsed.nodes.length === 0) {
    throw new Error('AI response missing a valid nodes array');
  }
  return {
    name: parsed.name || 'Generated Automation',
    description: parsed.description || '',
    tags: Array.isArray(parsed.tags) ? parsed.tags : [],
    nodes: parsed.nodes,
    edges: Array.isArray(parsed.edges) ? parsed.edges : [],
  };
}

function extractJson(text) {
  const trimmed = text.trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '');
  return JSON.parse(trimmed);
}

async function generateWithOpenRouter(prompt) {
  const { data } = await axios.post(
    'https://openrouter.ai/api/v1/chat/completions',
    {
      model: env.OPENROUTER_MODEL,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt },
      ],
      temperature: 0.3,
    },
    {
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 20000,
    }
  );
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('Empty OpenRouter response');
  return normalizeGenerated(extractJson(content));
}

async function generateWithGemini(prompt) {
  if (!GoogleGenerativeAI) throw new Error('@google/generative-ai not installed');
  const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
  const model = genAI.getGenerativeModel({ model: env.GEMINI_MODEL });
  const result = await model.generateContent(`${SYSTEM_PROMPT}\n\nUser request: ${prompt}`);
  const text = result?.response?.text?.();
  if (!text) throw new Error('Empty Gemini response');
  return normalizeGenerated(extractJson(text));
}

/**
 * Generate a workflow graph from a natural-language prompt.
 * Prefers OpenRouter, falls back to Gemini, falls back to a deterministic
 * rule-based builder so the feature always works offline / without keys.
 */
async function generateWorkflowFromPrompt(prompt) {
  if (!prompt || !prompt.trim()) {
    const err = new Error('A prompt is required to generate a workflow');
    err.status = 400;
    err.code = 'PROMPT_REQUIRED';
    throw err;
  }

  if (env.OPENROUTER_API_KEY) {
    try {
      const generated = await generateWithOpenRouter(prompt);
      return { ...generated, source: 'openrouter' };
    } catch (err) {
      console.warn('[aiService] OpenRouter generation failed, falling back:', err.message);
    }
  }

  if (env.GEMINI_API_KEY) {
    try {
      const generated = await generateWithGemini(prompt);
      return { ...generated, source: 'gemini' };
    } catch (err) {
      console.warn('[aiService] Gemini generation failed, falling back:', err.message);
    }
  }

  const generated = buildDeterministicWorkflow(prompt);
  return { ...generated, source: 'deterministic' };
}

/**
 * Free-text completion used by the execution agent when a workflow runs an
 * "ai" node (summarize, generate_reply, extract_fields, generic). Same
 * OpenRouter -> Gemini -> deterministic fallback chain as workflow
 * generation, so a node execution always produces *something* even with no
 * API keys configured (useful for demos / local dev).
 */
async function generateText(prompt) {
  if (env.OPENROUTER_API_KEY) {
    try {
      const { data } = await axios.post(
        'https://openrouter.ai/api/v1/chat/completions',
        { model: env.OPENROUTER_MODEL, messages: [{ role: 'user', content: prompt }], temperature: 0.4 },
        { headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}` }, timeout: 20000 }
      );
      const content = data?.choices?.[0]?.message?.content;
      if (content) return { text: content, source: 'openrouter' };
    } catch (err) {
      console.warn('[aiService] OpenRouter text completion failed, falling back:', err.message);
    }
  }

  if (env.GEMINI_API_KEY && GoogleGenerativeAI) {
    try {
      const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: env.GEMINI_MODEL });
      const result = await model.generateContent(prompt);
      const text = result?.response?.text?.();
      if (text) return { text, source: 'gemini' };
    } catch (err) {
      console.warn('[aiService] Gemini text completion failed, falling back:', err.message);
    }
  }

  return {
    text: `[deterministic mock output] ${prompt.slice(0, 240)}`,
    source: 'deterministic',
  };
}

module.exports = { generateWorkflowFromPrompt, buildDeterministicWorkflow, generateText };
