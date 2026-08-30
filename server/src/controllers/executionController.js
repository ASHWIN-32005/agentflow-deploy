const executionService = require('../services/executionService');

async function list(req, res, next) {
  try {
    const { workflowId, status, page, limit } = req.query;
    const data = await executionService.listExecutions(req.user.id, { workflowId, status, page, limit });
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const execution = await executionService.getExecution(req.user.id, req.params.id);
    res.json({ success: true, data: { execution } });
  } catch (err) {
    next(err);
  }
}

async function timeline(req, res, next) {
  try {
    const logs = await executionService.getTimeline(req.user.id, req.params.id);
    res.json({ success: true, data: { logs } });
  } catch (err) {
    next(err);
  }
}

async function pause(req, res, next) {
  try {
    const execution = await executionService.pauseExecution(req.user.id, req.params.id);
    res.json({ success: true, data: { execution } });
  } catch (err) {
    next(err);
  }
}

async function resume(req, res, next) {
  try {
    const execution = await executionService.resumeExecution(req.user.id, req.params.id);
    res.json({ success: true, data: { execution } });
  } catch (err) {
    next(err);
  }
}

async function cancel(req, res, next) {
  try {
    const execution = await executionService.cancelExecution(req.user.id, req.params.id);
    res.json({ success: true, data: { execution } });
  } catch (err) {
    next(err);
  }
}

module.exports = { list, getOne, timeline, pause, resume, cancel };
