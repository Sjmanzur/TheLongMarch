import { campaignBalance } from "../data/gameConfig.js";
import {
  campaignRegionDefinitions,
  getCampaignRegionDefinition
} from "../data/campaignRegionDefinitions.js";
import { getCampaignNodeDefinition } from "../data/campaignNodeDefinitions.js";
import {
  campaignEventDefinitions,
  campaignRandomOutcomeDefinitions
} from "../data/campaignEventDefinitions.js";

export const CAMPAIGN_STATE_VERSION = 4;

function shuffle(list, randomFn = Math.random) {
  const copy = list.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(randomFn() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function pickWeighted(entries, randomFn = Math.random) {
  const validEntries = entries.filter((entry) => (entry.weight ?? 0) > 0);
  const totalWeight = validEntries.reduce((sum, entry) => sum + entry.weight, 0);
  if (!validEntries.length || totalWeight <= 0) {
    return entries[0] ?? null;
  }

  let threshold = randomFn() * totalWeight;
  for (const entry of validEntries) {
    threshold -= entry.weight;
    if (threshold <= 0) {
      return entry;
    }
  }

  return validEntries[validEntries.length - 1] ?? null;
}

function rollInt(range = {}, randomFn = Math.random) {
  const min = Math.max(0, Math.floor(Number(range.min) || 0));
  const max = Math.max(min, Math.floor(Number(range.max) || min));
  return min + Math.floor(randomFn() * (max - min + 1));
}

function uniqueIds(list = []) {
  return [...new Set(list.filter((entry) => typeof entry === "string" && entry.length > 0))];
}

function createPendingNode(nodeId, mode = "service", note = "") {
  if (typeof nodeId !== "string" || !nodeId.length) {
    return null;
  }

  return {
    nodeId,
    mode: mode === "battle" ? "battle" : "service",
    note: typeof note === "string" ? note : ""
  };
}

function pickCommanderProfileId(commanderPool, randomFn = Math.random) {
  return pickWeighted(commanderPool, randomFn)?.profileId ?? "bulwark";
}

function getCampaignColumnCount() {
  return Math.max(2, Number(campaignBalance.mapColumnCount) || getInternalStepCount() + 2);
}

function getInternalStepCount() {
  return Math.max(1, Number(campaignBalance.internalStepCount) || 8);
}

function getMinNodesPerRegion() {
  return Math.max(3, Number(campaignBalance.minNodesPerRegion) || 25);
}

function getMaxNodesPerRegion() {
  return Math.max(getMinNodesPerRegion(), Number(campaignBalance.maxNodesPerRegion) || 38);
}

function getMaxLaneCount() {
  return Math.max(1, Number(campaignBalance.maxLaneCount) || 5);
}

function getMinLaneCount() {
  return clamp(Number(campaignBalance.minLaneCount) || 3, 1, getMaxLaneCount());
}

function getMinNodesPerStep() {
  return Math.max(1, Number(campaignBalance.minNodesPerStep) || 3);
}

function getMaxNodesPerStep() {
  return Math.max(getMinNodesPerStep(), Number(campaignBalance.maxNodesPerStep) || 5);
}

function getMinConnectionsPerStep() {
  return clamp(Number(campaignBalance.minConnectionsPerStep) || 1, 1, 3);
}

function getMaxConnectionsPerStep() {
  return clamp(
    Number(campaignBalance.maxConnectionsPerStep) || 3,
    getMinConnectionsPerStep(),
    3
  );
}

function createRange(length) {
  return Array.from({ length }, (_, index) => index);
}

function listLaneRowCombinations(laneCount, nodeCount, start = 0, current = [], combinations = []) {
  if (current.length === nodeCount) {
    combinations.push(current.slice());
    return combinations;
  }

  for (let laneIndex = start; laneIndex < laneCount; laneIndex += 1) {
    current.push(laneIndex);
    listLaneRowCombinations(laneCount, nodeCount, laneIndex + 1, current, combinations);
    current.pop();
  }

  return combinations;
}

function scoreLaneRowCombination(rows, previousRows = [], laneCount) {
  const centerLane = (laneCount - 1) / 2;
  const centerBias = rows.reduce((sum, row) => sum - Math.abs(row - centerLane), 0);
  const spreadBias = rows.length > 1 ? rows[rows.length - 1] - rows[0] : 0;
  const continuityBias = previousRows.length
    ? rows.reduce((sum, row) => {
        const nearestPreviousDistance = previousRows.reduce(
          (nearest, previousRow) => Math.min(nearest, Math.abs(previousRow - row)),
          Number.POSITIVE_INFINITY
        );
        return sum - nearestPreviousDistance;
      }, 0)
    : 0;

  return continuityBias * 1.5 + centerBias * 0.35 + spreadBias * 0.15;
}

function pickLaneRows(nodeCount, laneCount, previousRows = [], randomFn = Math.random) {
  const normalizedCount = clamp(nodeCount, 1, laneCount);
  const combinations = listLaneRowCombinations(laneCount, normalizedCount);
  if (!combinations.length) {
    return createRange(normalizedCount);
  }

  const weightedCombinations = combinations.map((rows) => ({
    rows,
    weight: Math.max(1, 8 + scoreLaneRowCombination(rows, previousRows, laneCount))
  }));

  return (pickWeighted(weightedCombinations, randomFn)?.rows ?? combinations[0]).slice();
}

function createRegionStepLayout(randomFn = Math.random) {
  const laneCount = rollInt(
    {
      min: getMinLaneCount(),
      max: getMaxLaneCount()
    },
    randomFn
  );
  const internalStepCount = getInternalStepCount();
  const minimumInternalNodes = Math.max(0, getMinNodesPerRegion() - 2);
  const maximumInternalNodes = Math.max(minimumInternalNodes, getMaxNodesPerRegion() - 2);
  const minimumStepNodes = clamp(getMinNodesPerStep(), 1, laneCount);
  const maximumStepNodes = clamp(getMaxNodesPerStep(), minimumStepNodes, laneCount);
  const minimumPossibleInternalNodes = minimumStepNodes * internalStepCount;
  const maximumPossibleInternalNodes = maximumStepNodes * internalStepCount;
  const targetInternalNodes = clamp(
    rollInt(
      {
        min: minimumInternalNodes,
        max: maximumInternalNodes
      },
      randomFn
    ),
    minimumPossibleInternalNodes,
    maximumPossibleInternalNodes
  );
  const stepNodeCounts = Array.from({ length: internalStepCount }, () => minimumStepNodes);
  let remainingNodes = targetInternalNodes - minimumPossibleInternalNodes;

  while (remainingNodes > 0) {
    const expandableIndexes = stepNodeCounts
      .map((nodeCount, index) => ({ nodeCount, index }))
      .filter(({ nodeCount }) => nodeCount < maximumStepNodes)
      .map(({ index }) => index);
    if (!expandableIndexes.length) {
      break;
    }

    const targetIndex =
      expandableIndexes[Math.floor(randomFn() * expandableIndexes.length)] ?? expandableIndexes[0];
    stepNodeCounts[targetIndex] += 1;
    remainingNodes -= 1;
  }

  let previousRows = [];
  const steps = stepNodeCounts.map((nodeCount, index) => {
    const laneRows = pickLaneRows(nodeCount, laneCount, previousRows, randomFn);
    previousRows = laneRows;
    return {
      columnIndex: index + 1,
      laneRows
    };
  });

  return {
    laneCount,
    stepNodeCounts,
    steps,
    targetInternalNodes
  };
}

function createNodePayload(nodeType, regionIndex, columnIndex, randomFn = Math.random) {
  if (nodeType === "event") {
    return {
      eventId: campaignEventDefinitions[Math.floor(randomFn() * campaignEventDefinitions.length)]?.id ?? null
    };
  }

  if (nodeType === "random-event") {
    return {
      outcomeId:
        campaignRandomOutcomeDefinitions[
          Math.floor(randomFn() * campaignRandomOutcomeDefinitions.length)
        ]?.id ?? null
    };
  }

  if (nodeType === "training") {
    return {
      goldCost:
        campaignBalance.trainingAttributePointBaseCost +
        regionIndex * campaignBalance.trainingAttributePointCostPerRegion +
        Math.max(0, columnIndex - 1)
    };
  }

  return {};
}

function createNodeTypePool(
  regionDefinition,
  internalNodeCount,
  { forceEngineer = false } = {},
  randomFn = Math.random
) {
  const budgets = regionDefinition.nodeBudgets ?? {};
  const counts = {
    market: rollInt(budgets.market, randomFn),
    training: rollInt(budgets.training, randomFn),
    "engineers-guild": forceEngineer
      ? 1
      : Math.min(1, rollInt(budgets["engineers-guild"], randomFn))
  };

  const eventTotal = rollInt(budgets.eventTotal, randomFn);
  const randomEventCount = Math.min(eventTotal, rollInt(budgets["random-event"], randomFn));
  counts["random-event"] = randomEventCount;
  counts.event = Math.max(0, eventTotal - randomEventCount);

  const reducibleOrder = ["event", "random-event", "training", "market", "engineers-guild"];
  let allocatedSpecialCount = Object.values(counts).reduce((sum, value) => sum + value, 0);
  while (allocatedSpecialCount > internalNodeCount) {
    const reducibleType = reducibleOrder.find((nodeType) => {
      if (nodeType === "engineers-guild" && forceEngineer) {
        return false;
      }

      const budget = budgets[nodeType] ?? {};
      const minimum = Math.max(0, Math.floor(Number(budget.min) || 0));
      return (counts[nodeType] ?? 0) > minimum;
    });

    if (!reducibleType) {
      break;
    }

    counts[reducibleType] -= 1;
    allocatedSpecialCount -= 1;
  }

  const battleCount = Math.max(0, internalNodeCount - allocatedSpecialCount);
  const nodeTypes = [
    ...Array.from({ length: counts.market ?? 0 }, () => "market"),
    ...Array.from({ length: counts.training ?? 0 }, () => "training"),
    ...Array.from({ length: counts["engineers-guild"] ?? 0 }, () => "engineers-guild"),
    ...Array.from({ length: counts.event ?? 0 }, () => "event"),
    ...Array.from({ length: counts["random-event"] ?? 0 }, () => "random-event"),
    ...Array.from({ length: battleCount }, () => "battle")
  ];

  return {
    nodeTypes: shuffle(nodeTypes, randomFn),
    counts: {
      ...counts,
      battle: battleCount
    }
  };
}

function assignInternalNodeTypes(
  regionDefinition,
  steps,
  regionIndex,
  options = {},
  randomFn = Math.random
) {
  const positions = steps.flatMap((step) =>
    step.laneRows.map((laneRow) => ({
      columnIndex: step.columnIndex,
      lane: laneRow
    }))
  );
  const { nodeTypes, counts } = createNodeTypePool(
    regionDefinition,
    positions.length,
    options,
    randomFn
  );
  const availablePositionKeys = new Set(
    positions.map((position) => `${position.columnIndex}:${position.lane}`)
  );
  const assignedNodeTypes = new Map();
  const engineerColumnCap =
    regionDefinition.pathRules?.guaranteedEngineerMaxColumn ?? getInternalStepCount();

  const assignType = (nodeType, preferredPositions = null) => {
    const candidatePositions = (preferredPositions ?? positions).filter((position) =>
      availablePositionKeys.has(`${position.columnIndex}:${position.lane}`)
    );
    if (!candidatePositions.length) {
      return null;
    }

    const pickedPosition =
      candidatePositions[Math.floor(randomFn() * candidatePositions.length)] ?? null;
    if (!pickedPosition) {
      return null;
    }

    const positionKey = `${pickedPosition.columnIndex}:${pickedPosition.lane}`;
    availablePositionKeys.delete(positionKey);
    assignedNodeTypes.set(positionKey, nodeType);
    return pickedPosition;
  };

  if ((counts["engineers-guild"] ?? 0) > 0) {
    const earlyEngineerPositions = positions.filter(
      (position) => position.columnIndex <= engineerColumnCap
    );
    assignType("engineers-guild", earlyEngineerPositions);
  }

  for (const nodeType of nodeTypes) {
    if (nodeType === "engineers-guild") {
      continue;
    }
    assignType(nodeType);
  }

  return positions.map((position) => ({
    nodeId: `region-${regionIndex + 1}-c${position.columnIndex}-l${position.lane}`,
    regionRunId: `region-${regionIndex + 1}`,
    nodeType: assignedNodeTypes.get(`${position.columnIndex}:${position.lane}`) ?? "battle",
    depth: position.columnIndex,
    lane: position.lane,
    riskTier: clamp(regionIndex + position.columnIndex, 1, 5),
    rewardTier: clamp(regionIndex + position.columnIndex + 1, 1, 5),
    payload: createNodePayload(
      assignedNodeTypes.get(`${position.columnIndex}:${position.lane}`) ?? "battle",
      regionIndex,
      position.columnIndex,
      randomFn
    )
  }));
}

function createConnection(connectionSet, fromNodeId, toNodeId) {
  if (!fromNodeId || !toNodeId) {
    return;
  }

  connectionSet.add(`${fromNodeId}=>${toNodeId}`);
}

function pickNearestNode(sourceLane, targetNodes = [], maxLaneShift = Number.POSITIVE_INFINITY) {
  const sorted = targetNodes
    .filter((node) => Math.abs(node.lane - sourceLane) <= maxLaneShift)
    .slice()
    .sort((left, right) => Math.abs(left.lane - sourceLane) - Math.abs(right.lane - sourceLane));
  return sorted[0] ?? null;
}

function pickConnectionTargets(fromNode, toNodes, randomFn = Math.random) {
  const laneLimitedCandidates = toNodes
    .filter((node) => Math.abs(node.lane - fromNode.lane) <= 2)
    .slice()
    .sort((left, right) => Math.abs(left.lane - fromNode.lane) - Math.abs(right.lane - fromNode.lane));
  const sortedCandidates = (laneLimitedCandidates.length ? laneLimitedCandidates : toNodes.slice())
    .sort((left, right) => Math.abs(left.lane - fromNode.lane) - Math.abs(right.lane - fromNode.lane));

  if (!sortedCandidates.length) {
    return [];
  }

  const maxConnections = Math.min(getMaxConnectionsPerStep(), sortedCandidates.length);
  const desiredConnections = clamp(
    rollInt(
      {
        min: getMinConnectionsPerStep(),
        max: maxConnections
      },
      randomFn
    ),
    1,
    maxConnections
  );
  const chosenTargets = [sortedCandidates[0]];
  const remainingCandidates = sortedCandidates.slice(1);

  while (chosenTargets.length < desiredConnections && remainingCandidates.length) {
    const weightedChoice = pickWeighted(
      remainingCandidates.map((node) => ({
        node,
        weight: Math.max(1, 5 - Math.abs(node.lane - fromNode.lane))
      })),
      randomFn
    )?.node;
    if (!weightedChoice) {
      break;
    }

    chosenTargets.push(weightedChoice);
    const weightedIndex = remainingCandidates.findIndex((node) => node.nodeId === weightedChoice.nodeId);
    if (weightedIndex >= 0) {
      remainingCandidates.splice(weightedIndex, 1);
    } else {
      break;
    }
  }

  return uniqueIds(chosenTargets.map((node) => node.nodeId))
    .map((nodeId) => sortedCandidates.find((node) => node.nodeId === nodeId))
    .filter(Boolean);
}

function createRegionConnections(region, randomFn = Math.random) {
  const connectionSet = new Set();
  const nodesByDepth = new Map();

  for (const node of region.nodes) {
    const existing = nodesByDepth.get(node.depth) ?? [];
    existing.push(node);
    nodesByDepth.set(node.depth, existing);
  }

  const entryTargets = nodesByDepth.get(1) ?? [];
  const entryNode = region.nodes.find((node) => node.nodeId === region.entryNodeId);
  for (const node of pickConnectionTargets(entryNode ?? { lane: 0 }, entryTargets, randomFn)) {
    createConnection(connectionSet, region.entryNodeId, node.nodeId);
  }

  const lastInternalDepth = Math.max(1, region.stepNodeCounts?.length ?? getInternalStepCount());
  for (let depth = 1; depth < lastInternalDepth; depth += 1) {
    const fromNodes = (nodesByDepth.get(depth) ?? [])
      .slice()
      .sort((left, right) => left.lane - right.lane);
    const toNodes = (nodesByDepth.get(depth + 1) ?? [])
      .slice()
      .sort((left, right) => left.lane - right.lane);
    const incomingByTarget = new Map();
    const outgoingCountBySource = new Map();
    const targetsBySource = new Map();

    const registerConnection = (fromNode, targetNode) => {
      if (!fromNode || !targetNode) {
        return false;
      }
      const existingTargets = targetsBySource.get(fromNode.nodeId) ?? new Set();
      if (existingTargets.has(targetNode.nodeId)) {
        return false;
      }
      createConnection(connectionSet, fromNode.nodeId, targetNode.nodeId);
      existingTargets.add(targetNode.nodeId);
      targetsBySource.set(fromNode.nodeId, existingTargets);
      outgoingCountBySource.set(fromNode.nodeId, existingTargets.size);
      incomingByTarget.set(targetNode.nodeId, (incomingByTarget.get(targetNode.nodeId) ?? 0) + 1);
      return true;
    };

    for (const fromNode of fromNodes) {
      const nearestTarget =
        pickNearestNode(fromNode.lane, toNodes, 2) ?? pickNearestNode(fromNode.lane, toNodes);
      registerConnection(fromNode, nearestTarget);
    }

    for (const toNode of toNodes) {
      if (incomingByTarget.has(toNode.nodeId)) {
        continue;
      }

      const nearestSource =
        pickNearestNode(
          toNode.lane,
          fromNodes.filter(
            (node) =>
              (outgoingCountBySource.get(node.nodeId) ?? 0) < getMaxConnectionsPerStep() &&
              !(targetsBySource.get(node.nodeId)?.has(toNode.nodeId))
          ),
          2
        ) ??
        pickNearestNode(
          toNode.lane,
          fromNodes.filter(
            (node) =>
              (outgoingCountBySource.get(node.nodeId) ?? 0) < getMaxConnectionsPerStep() &&
              !(targetsBySource.get(node.nodeId)?.has(toNode.nodeId))
          )
        );
      registerConnection(nearestSource, toNode);
    }

    for (const fromNode of fromNodes) {
      const currentTargets = targetsBySource.get(fromNode.nodeId) ?? new Set();
      const remainingCapacity = getMaxConnectionsPerStep() - currentTargets.size;
      if (remainingCapacity <= 0) {
        continue;
      }

      const desiredTargets = pickConnectionTargets(fromNode, toNodes, randomFn).filter(
        (targetNode) => !currentTargets.has(targetNode.nodeId)
      );
      for (const targetNode of desiredTargets.slice(0, remainingCapacity)) {
        registerConnection(fromNode, targetNode);
      }
    }
  }

  const exitSources = nodesByDepth.get(lastInternalDepth) ?? [];
  for (const node of exitSources) {
    createConnection(connectionSet, node.nodeId, region.exitNodeId);
  }

  return [...connectionSet].map((connectionId) => {
    const [fromNodeId, toNodeId] = connectionId.split("=>");
    return {
      connectionId,
      fromNodeId,
      toNodeId
    };
  });
}

function createRegionInstance(
  regionDefinition,
  regionIndex,
  previousRegionSummary = null,
  randomFn = Math.random
) {
  const regionRunId = `region-${regionIndex + 1}`;
  const commanderProfileId = pickCommanderProfileId(
    regionDefinition.commanderProfilePool ?? [],
    randomFn
  );
  const { laneCount, stepNodeCounts, steps } = createRegionStepLayout(randomFn);
  const shouldGuaranteeEngineer =
    Boolean(previousRegionSummary) &&
    Number(previousRegionSummary?.nodeCounts?.["engineers-guild"] ?? 0) <= 0;
  const internalNodes = assignInternalNodeTypes(
    regionDefinition,
    steps,
    regionIndex,
    {
      forceEngineer: shouldGuaranteeEngineer
    },
    randomFn
  );
  const centerLane = Math.max(0, Math.floor(laneCount / 2));
  const entryNode = {
    nodeId: `${regionRunId}-entry`,
    regionRunId,
    nodeType: "battle",
    depth: 0,
    lane: centerLane,
    riskTier: clamp(regionIndex + 1, 1, 5),
    rewardTier: clamp(regionIndex + 1, 1, 5),
    payload: {
      isEntry: true
    }
  };
  const exitNode = {
    nodeId: `${regionRunId}-exit`,
    regionRunId,
    nodeType: "battle",
    depth: getCampaignColumnCount() - 1,
    lane: centerLane,
    riskTier: clamp(regionIndex + 3, 1, 5),
    rewardTier: clamp(regionIndex + 3, 1, 5),
    payload: {
      isExit: true
    }
  };
  const nodes = [entryNode, ...internalNodes, exitNode];
  const nodeCounts = nodes.reduce((totals, node) => {
    totals[node.nodeType] = (totals[node.nodeType] ?? 0) + 1;
    return totals;
  }, {});

  const region = {
    regionRunId,
    regionDefinitionId: regionDefinition.id,
    regionIndex,
    name: regionDefinition.name,
    theme: regionDefinition.theme,
    commanderProfileId,
    rewardMultiplier: regionDefinition.rewardMultiplier ?? 1,
    mapColumnCount: getCampaignColumnCount(),
    maxLaneCount: laneCount,
    stepNodeCounts,
    entryNodeId: entryNode.nodeId,
    exitNodeId: exitNode.nodeId,
    nodes,
    nodeCounts,
    connections: []
  };

  region.connections = createRegionConnections(region, randomFn);
  return region;
}

function getOutgoingNodeIds(region, nodeId) {
  return (region?.connections ?? [])
    .filter((connection) => connection.fromNodeId === nodeId)
    .map((connection) => connection.toNodeId);
}

function findRegionByNodeId(campaignState, nodeId) {
  return (
    (campaignState?.regions ?? []).find((region) =>
      region.nodes.some((node) => node.nodeId === nodeId)
    ) ?? null
  );
}

function collectAllNodeIds(campaignState) {
  return (campaignState?.regions ?? []).flatMap((region) => region.nodes.map((node) => node.nodeId));
}

function getInitialVisibleNodeIds(region) {
  return uniqueIds([region?.entryNodeId]).filter(Boolean);
}

function getVisibleNodeIdsForPosition(campaignState, completedNodeIds = campaignState?.completedNodeIds ?? []) {
  const currentRegion = getCampaignCurrentRegion(campaignState);
  if (!currentRegion) {
    return [];
  }

  if (!campaignState?.currentNodeId) {
    return getInitialVisibleNodeIds(currentRegion).filter((nodeId) => !completedNodeIds.includes(nodeId));
  }

  return getOutgoingNodeIds(currentRegion, campaignState.currentNodeId).filter(
    (nodeId) => !completedNodeIds.includes(nodeId)
  );
}

function migrateLegacyCampaignState(rawState, fallback) {
  const nextRegionIndex = clamp(
    Number(rawState?.currentRegionIndex) || 0,
    0,
    Math.max(0, (fallback.regions?.length ?? 1) - 1)
  );
  const currentRegion = fallback.regions?.[nextRegionIndex] ?? fallback.regions?.[0] ?? null;

  return {
    ...fallback,
    currentRegionIndex: nextRegionIndex,
    currentNodeId: null,
    pendingNode: createPendingNode(currentRegion?.entryNodeId, "battle"),
    globalNodeProgress: Math.max(0, Number(rawState?.globalNodeProgress) || 0),
    visibleNodeIds: getInitialVisibleNodeIds(currentRegion),
    discoveredNodeIds: uniqueIds([currentRegion?.entryNodeId]),
    completedNodeIds: [],
    history: []
  };
}

export function createDefaultCampaignState(randomFn = Math.random) {
  const regionOrder = shuffle(campaignRegionDefinitions.map((region) => region.id), randomFn).slice(
    0,
    campaignBalance.regionCount
  );
  const regions = [];

  for (const [regionIndex, regionId] of regionOrder.entries()) {
    const regionDefinition = getCampaignRegionDefinition(regionId);
    const previousRegion = regions[regions.length - 1] ?? null;
    regions.push(createRegionInstance(regionDefinition, regionIndex, previousRegion, randomFn));
  }

  const firstRegion = regions[0] ?? null;
  const entryNodeId = firstRegion?.entryNodeId ?? null;

  return {
    version: CAMPAIGN_STATE_VERSION,
    seed: Math.floor(randomFn() * Number.MAX_SAFE_INTEGER),
    currentRegionIndex: 0,
    currentNodeId: null,
    pendingNode: createPendingNode(entryNodeId, "battle"),
    globalNodeProgress: 0,
    regionOrder,
    regions,
    visibleNodeIds: getInitialVisibleNodeIds(firstRegion),
    completedNodeIds: [],
    discoveredNodeIds: uniqueIds([entryNodeId]),
    history: []
  };
}

export function getCampaignCurrentRegion(campaignState) {
  return campaignState?.regions?.[campaignState.currentRegionIndex ?? 0] ?? null;
}

export function getCampaignNode(campaignState, nodeId) {
  if (!nodeId) {
    return null;
  }

  return (
    (campaignState?.regions ?? [])
      .flatMap((region) => region.nodes)
      .find((node) => node.nodeId === nodeId) ?? null
  );
}

export function getCampaignCurrentNode(campaignState) {
  return getCampaignNode(campaignState, campaignState?.currentNodeId);
}

export function getCampaignPendingNode(campaignState) {
  return getCampaignNode(campaignState, campaignState?.pendingNode?.nodeId);
}

export function getCampaignMissionStage(campaignState) {
  return Math.max(1, (Number(campaignState?.globalNodeProgress) || 0) + 1);
}

export function getCampaignCurrentCommanderProfileId(campaignState) {
  return getCampaignCurrentRegion(campaignState)?.commanderProfileId ?? null;
}

export function getCampaignReachableNodes(campaignState) {
  return uniqueIds(campaignState?.visibleNodeIds)
    .map((nodeId) => getCampaignNode(campaignState, nodeId))
    .filter(Boolean);
}

export function getCampaignNodeState(campaignState, nodeId) {
  if ((campaignState?.currentNodeId ?? null) === nodeId) {
    return "current";
  }
  if ((campaignState?.pendingNode?.nodeId ?? null) === nodeId) {
    return "pending";
  }
  if ((campaignState?.completedNodeIds ?? []).includes(nodeId)) {
    return "completed";
  }
  if ((campaignState?.visibleNodeIds ?? []).includes(nodeId)) {
    return "visible";
  }
  if ((campaignState?.discoveredNodeIds ?? []).includes(nodeId)) {
    return "discovered";
  }
  return "hidden";
}

export function sanitizeCampaignState(rawState, randomFn = Math.random) {
  const fallback = createDefaultCampaignState(randomFn);
  if (!rawState || typeof rawState !== "object") {
    return fallback;
  }

  if (Number(rawState.version) !== CAMPAIGN_STATE_VERSION) {
    return migrateLegacyCampaignState(rawState, fallback);
  }

  const rawRegions =
    Array.isArray(rawState.regions) && rawState.regions.length === fallback.regions.length
      ? rawState.regions
      : fallback.regions;
  const regions = rawRegions.map((rawRegion, index) => {
    const fallbackRegion = fallback.regions[index];
    if (!rawRegion || !Array.isArray(rawRegion.nodes) || !Array.isArray(rawRegion.connections)) {
      return fallbackRegion;
    }

    return {
      regionRunId:
        typeof rawRegion.regionRunId === "string" ? rawRegion.regionRunId : fallbackRegion.regionRunId,
      regionDefinitionId:
        typeof rawRegion.regionDefinitionId === "string"
          ? rawRegion.regionDefinitionId
          : fallbackRegion.regionDefinitionId,
      regionIndex: index,
      name: typeof rawRegion.name === "string" ? rawRegion.name : fallbackRegion.name,
      theme: typeof rawRegion.theme === "string" ? rawRegion.theme : fallbackRegion.theme,
      commanderProfileId:
        typeof rawRegion.commanderProfileId === "string"
          ? rawRegion.commanderProfileId
          : fallbackRegion.commanderProfileId,
      rewardMultiplier: Number(rawRegion.rewardMultiplier) || fallbackRegion.rewardMultiplier,
      mapColumnCount: clamp(
        Number(rawRegion.mapColumnCount) || fallbackRegion.mapColumnCount,
        2,
        getCampaignColumnCount()
      ),
      maxLaneCount: clamp(
        Number(rawRegion.maxLaneCount) || fallbackRegion.maxLaneCount,
        1,
        getMaxLaneCount()
      ),
      stepNodeCounts:
        Array.isArray(rawRegion.stepNodeCounts) &&
        rawRegion.stepNodeCounts.length === fallbackRegion.stepNodeCounts.length
          ? rawRegion.stepNodeCounts.map((value) =>
              clamp(Number(value) || 1, 1, fallbackRegion.maxLaneCount)
            )
          : fallbackRegion.stepNodeCounts,
      entryNodeId:
        typeof rawRegion.entryNodeId === "string" ? rawRegion.entryNodeId : fallbackRegion.entryNodeId,
      exitNodeId:
        typeof rawRegion.exitNodeId === "string" ? rawRegion.exitNodeId : fallbackRegion.exitNodeId,
      nodes: rawRegion.nodes
        .filter((node) => node && typeof node.nodeId === "string" && typeof node.nodeType === "string")
        .map((node) => ({
          nodeId: node.nodeId,
          regionRunId:
            typeof node.regionRunId === "string" ? node.regionRunId : fallbackRegion.regionRunId,
          nodeType: getCampaignNodeDefinition(node.nodeType)?.id ?? "battle",
          depth: clamp(Number(node.depth) || 0, 0, getCampaignColumnCount() - 1),
          lane: clamp(Number(node.lane) || 0, 0, getMaxLaneCount() - 1),
          riskTier: clamp(Number(node.riskTier) || 1, 1, 5),
          rewardTier: clamp(Number(node.rewardTier) || 1, 1, 5),
          payload: typeof node.payload === "object" && node.payload ? { ...node.payload } : {}
        })),
      nodeCounts:
        rawRegion.nodeCounts && typeof rawRegion.nodeCounts === "object"
          ? { ...rawRegion.nodeCounts }
          : fallbackRegion.nodeCounts,
      connections: rawRegion.connections
        .filter(
          (connection) =>
            connection &&
            typeof connection.fromNodeId === "string" &&
            typeof connection.toNodeId === "string"
        )
        .map((connection) => ({
          connectionId:
            typeof connection.connectionId === "string"
              ? connection.connectionId
              : `${connection.fromNodeId}=>${connection.toNodeId}`,
          fromNodeId: connection.fromNodeId,
          toNodeId: connection.toNodeId
        }))
    };
  });

  const baseState = {
    version: CAMPAIGN_STATE_VERSION,
    seed: Math.max(0, Number(rawState.seed) || fallback.seed),
    currentRegionIndex: clamp(
      Number(rawState.currentRegionIndex) || 0,
      0,
      Math.max(0, regions.length - 1)
    ),
    currentNodeId: typeof rawState.currentNodeId === "string" ? rawState.currentNodeId : null,
    pendingNode:
      rawState.pendingNode &&
      typeof rawState.pendingNode.nodeId === "string" &&
      typeof rawState.pendingNode.mode === "string"
        ? createPendingNode(rawState.pendingNode.nodeId, rawState.pendingNode.mode, rawState.pendingNode.note)
        : null,
    globalNodeProgress: Math.max(0, Number(rawState.globalNodeProgress) || 0),
    regionOrder:
      Array.isArray(rawState.regionOrder) && rawState.regionOrder.length === regions.length
        ? rawState.regionOrder.filter((entry) => typeof entry === "string")
        : fallback.regionOrder,
    regions,
    visibleNodeIds: uniqueIds(rawState.visibleNodeIds),
    completedNodeIds: uniqueIds(rawState.completedNodeIds),
    discoveredNodeIds: uniqueIds(rawState.discoveredNodeIds),
    history: Array.isArray(rawState.history)
      ? rawState.history
          .filter((entry) => entry && typeof entry.nodeId === "string")
          .map((entry) => ({
            nodeId: entry.nodeId,
            nodeType: typeof entry.nodeType === "string" ? entry.nodeType : "battle",
            result: typeof entry.result === "string" ? entry.result : "completed",
            notes: Array.isArray(entry.notes) ? entry.notes.filter((note) => typeof note === "string") : []
          }))
      : []
  };

  const validNodeIds = new Set(collectAllNodeIds(baseState));
  const currentRegion = getCampaignCurrentRegion(baseState) ?? fallback.regions[0] ?? null;
  let currentNodeId =
    typeof baseState.currentNodeId === "string" && validNodeIds.has(baseState.currentNodeId)
      ? baseState.currentNodeId
      : null;
  let filteredCompleted = uniqueIds(baseState.completedNodeIds).filter((nodeId) => validNodeIds.has(nodeId));
  let pendingNode =
    baseState.pendingNode && validNodeIds.has(baseState.pendingNode.nodeId)
      ? baseState.pendingNode
      : null;

  const visibleNodeIdsForPosition = getVisibleNodeIdsForPosition(
    {
      ...baseState,
      currentNodeId,
      pendingNode: null,
      completedNodeIds: filteredCompleted
    },
    filteredCompleted
  );
  if (pendingNode && !visibleNodeIdsForPosition.includes(pendingNode.nodeId)) {
    pendingNode = null;
  }

  if (!currentNodeId && !pendingNode && currentRegion?.entryNodeId) {
    pendingNode = createPendingNode(currentRegion.entryNodeId, "battle");
  }

  const sanitizedState = {
    ...baseState,
    currentNodeId,
    pendingNode,
    completedNodeIds: filteredCompleted
  };
  const visibleNodeIds = getVisibleNodeIdsForPosition(sanitizedState, filteredCompleted);
  const discoveredNodeIds = uniqueIds([
    ...baseState.discoveredNodeIds,
    currentNodeId,
    ...visibleNodeIds,
    ...(pendingNode ? [pendingNode.nodeId] : [])
  ]).filter((nodeId) => validNodeIds.has(nodeId));

  return {
    ...sanitizedState,
    currentNodeId,
    pendingNode,
    completedNodeIds: filteredCompleted,
    visibleNodeIds,
    discoveredNodeIds
  };
}

export function selectCampaignNode(campaignState, nodeId) {
  if (!(campaignState?.visibleNodeIds ?? []).includes(nodeId)) {
    return campaignState;
  }

  const node = getCampaignNode(campaignState, nodeId);
  if (!node) {
    return campaignState;
  }

  const nextPendingNode = createPendingNode(nodeId, node.nodeType === "battle" ? "battle" : "service");
  if (
    campaignState?.pendingNode?.nodeId === nextPendingNode?.nodeId &&
    campaignState?.pendingNode?.mode === nextPendingNode?.mode
  ) {
    return campaignState;
  }

  return {
    ...campaignState,
    pendingNode: nextPendingNode,
    discoveredNodeIds: uniqueIds([...(campaignState.discoveredNodeIds ?? []), nodeId])
  };
}

export function clearPendingCampaignNode(campaignState) {
  if (!campaignState?.pendingNode) {
    return campaignState;
  }

  return {
    ...campaignState,
    pendingNode: null
  };
}

export function setCampaignPendingNodeMode(campaignState, mode = "service", note = "") {
  if (!campaignState?.pendingNode) {
    return campaignState;
  }

  return {
    ...campaignState,
    pendingNode: {
      ...campaignState.pendingNode,
      mode: mode === "battle" ? "battle" : "service",
      note: typeof note === "string" ? note : ""
    }
  };
}

export function completePendingCampaignNode(campaignState, historyEntry = {}) {
  const pendingNode = campaignState?.pendingNode;
  if (!pendingNode?.nodeId) {
    return campaignState;
  }

  const pendingRegion = findRegionByNodeId(campaignState, pendingNode.nodeId);
  const pendingNodeDefinition = getCampaignNode(campaignState, pendingNode.nodeId);
  if (!pendingRegion || !pendingNodeDefinition) {
    return {
      ...campaignState,
      pendingNode: null
    };
  }

  const completedNodeIds = uniqueIds([...(campaignState.completedNodeIds ?? []), pendingNode.nodeId]);
  let currentRegionIndex = campaignState.currentRegionIndex ?? 0;
  let currentNodeId = pendingNode.nodeId;
  let nextPendingNode = null;
  let visibleNodeIds = [];
  let discoveredNodeIds = uniqueIds([...(campaignState.discoveredNodeIds ?? []), pendingNode.nodeId]);

  if (pendingNode.nodeId === pendingRegion.exitNodeId) {
    const nextRegionIndex = pendingRegion.regionIndex + 1;
    const nextRegion = campaignState.regions?.[nextRegionIndex] ?? null;
    if (nextRegion) {
      currentRegionIndex = nextRegionIndex;
      currentNodeId = null;
      nextPendingNode = createPendingNode(nextRegion.entryNodeId, "battle");
      visibleNodeIds = getInitialVisibleNodeIds(nextRegion);
      discoveredNodeIds = uniqueIds([...discoveredNodeIds, nextRegion.entryNodeId]);
    }
  } else {
    visibleNodeIds = getOutgoingNodeIds(pendingRegion, pendingNode.nodeId).filter(
      (nodeId) => !completedNodeIds.includes(nodeId)
    );
    discoveredNodeIds = uniqueIds([...discoveredNodeIds, ...visibleNodeIds]);
  }

  return {
    ...campaignState,
    currentRegionIndex,
    currentNodeId,
    pendingNode: nextPendingNode,
    globalNodeProgress: Math.max(0, Number(campaignState.globalNodeProgress) || 0) + 1,
    completedNodeIds,
    visibleNodeIds: uniqueIds(visibleNodeIds).filter((nodeId) => !completedNodeIds.includes(nodeId)),
    discoveredNodeIds,
    history: [
      ...(campaignState.history ?? []),
      {
        nodeId: pendingNode.nodeId,
        nodeType: pendingNodeDefinition.nodeType,
        result: typeof historyEntry.result === "string" ? historyEntry.result : "completed",
        notes: Array.isArray(historyEntry.notes)
          ? historyEntry.notes.filter((note) => typeof note === "string")
          : []
      }
    ]
  };
}
