/**
 * Planner Agent — decides node execution ordering via topological sort and
 * emits a confidence score reflecting how well-formed the graph is.
 */
function topologicalSort(nodes, edges) {
  const ids = nodes.map((n) => n.id);
  const inDegree = new Map(ids.map((id) => [id, 0]));
  const adjacency = new Map(ids.map((id) => [id, []]));

  edges.forEach((e) => {
    if (!adjacency.has(e.source) || !inDegree.has(e.target)) return;
    adjacency.get(e.source).push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) || 0) + 1);
  });

  // Stable start: prefer trigger-type nodes with in-degree 0 first.
  const queue = ids
    .filter((id) => inDegree.get(id) === 0)
    .sort((a, b) => {
      const na = nodes.find((n) => n.id === a);
      const nb = nodes.find((n) => n.id === b);
      if (na.type === 'trigger' && nb.type !== 'trigger') return -1;
      if (nb.type === 'trigger' && na.type !== 'trigger') return 1;
      return 0;
    });

  const order = [];
  const q = [...queue];
  while (q.length) {
    const id = q.shift();
    order.push(id);
    (adjacency.get(id) || []).forEach((next) => {
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) q.push(next);
    });
  }

  const hasCycle = order.length !== ids.length;
  return { order: hasCycle ? ids : order, hasCycle };
}

function plan(workflow) {
  const nodes = workflow.nodes || [];
  const edges = workflow.edges || [];

  if (nodes.length === 0) {
    return { order: [], confidence: 0, warnings: ['Workflow has no nodes'] };
  }

  const { order, hasCycle } = topologicalSort(nodes, edges);
  const warnings = [];
  let confidence = 1;

  if (hasCycle) {
    confidence -= 0.4;
    warnings.push('Cycle detected in workflow graph — falling back to declared node order');
  }

  const hasTrigger = nodes.some((n) => n.type === 'trigger');
  if (!hasTrigger) {
    confidence -= 0.15;
    warnings.push('No trigger node present — execution will start from the first node');
  }

  const connectedIds = new Set(edges.flatMap((e) => [e.source, e.target]));
  const orphanCount = nodes.filter((n) => nodes.length > 1 && !connectedIds.has(n.id)).length;
  if (orphanCount > 0) {
    confidence -= Math.min(0.3, orphanCount * 0.1);
    warnings.push(`${orphanCount} node(s) are not connected to the graph`);
  }

  confidence = Math.max(0.1, Math.round(confidence * 100) / 100);

  return { order, confidence, warnings };
}

module.exports = { plan };
