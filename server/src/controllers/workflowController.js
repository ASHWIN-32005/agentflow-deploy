const workflowService = require('../services/workflowService');
const aiService = require('../services/aiService');
const executionService = require('../services/executionService');

async function dashboard(req, res, next) {
  try {
    const data = await workflowService.getDashboardStats(req.user.id);
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function list(req, res, next) {
  try {
    const { search, status, page, limit } = req.query;
    const data = await workflowService.listWorkflows(req.user.id, { search, status, page, limit });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const workflow = await workflowService.createWorkflow(req.user.id, req.body);
    res.status(201).json({ success: true, data: { workflow } });
  } catch (err) {
    next(err);
  }
}

async function generate(req, res, next) {
  try {
    const { prompt } = req.body;
    const generated = await aiService.generateWorkflowFromPrompt(prompt);
    const workflow = await workflowService.createWorkflow(req.user.id, {
      name: generated.name,
      description: generated.description,
      nodes: generated.nodes,
      edges: generated.edges,
      tags: generated.tags,
      status: 'draft',
    });
    workflow.generationSource = generated.source;
    workflow.generatedFromPrompt = prompt;
    if (typeof workflow.save === 'function') await workflow.save();

    res.status(201).json({ success: true, data: { workflow, source: generated.source } });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const workflow = await workflowService.getWorkflow(req.user.id, req.params.id);
    res.json({ success: true, data: { workflow } });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const workflow = await workflowService.updateWorkflow(req.user.id, req.params.id, req.body);
    res.json({ success: true, data: { workflow } });
  } catch (err) {
    next(err);
  }
}

async function duplicate(req, res, next) {
  try {
    const workflow = await workflowService.duplicateWorkflow(req.user.id, req.params.id);
    res.status(201).json({ success: true, data: { workflow } });
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await workflowService.deleteWorkflow(req.user.id, req.params.id);
    res.json({ success: true, data: { deleted: true } });
  } catch (err) {
    next(err);
  }
}

async function execute(req, res, next) {
  try {
    const execution = await executionService.startExecution(req.user.id, req.params.id, req.body?.inputs || {});
    res.status(202).json({ success: true, data: { execution } });
  } catch (err) {
    next(err);
  }
}

module.exports = { dashboard, list, create, generate, getOne, update, duplicate, remove, execute };
