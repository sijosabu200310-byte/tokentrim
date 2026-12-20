import { ENGINE_ASSUMPTIONS, MODEL_TIERS } from "../data/tiers";
import type { ModelTiers, TierLevel } from "../data/tiers";
import type { ModelInfo, ModelTier, TaskType, Workload, WorkloadLine } from "../types";
import { getModelPricing, models as defaultModels } from "../data/models";

export type LeverName = "downgrade" | "routing" | "caching" | "batch" | "committed";

export interface ModelOption {
  modelId: string;
  monthlyCost: number;
  tierLevel: TierLevel;
  tradeOffText: string;
}

export interface LineCalculation {
  currentModelId: string;
  currentCost: number;
  finalCost: number;
  leverSavings: Record<LeverName, number>;
  recommendedModelId: string;
  reason: string;
  appliedOrder: LeverName[];
  top3: ModelOption[];
}

export interface WorkloadCalculation {
  currentMonthly: number;
  optimisedMonthly: number;
  annualSavings: number;
  perLeverTotals: Record<LeverName, number>;
  verdict: "efficient" | "moderate" | "high";
  lines: LineCalculation[];
}

interface ModelShare {
  model: ModelInfo;
  requestShare: number;
}

const LEVER_ORDER: LeverName[] = ["downgrade", "routing", "caching", "batch", "committed"];

function getModel(modelId: string, modelList: ModelInfo[]): ModelInfo | undefined {
  return modelList.find((model) => model.id === modelId);
}

function getModelLevel(taskType: TaskType, modelId: string, tiers: ModelTiers): TierLevel | undefined {
  return ([1, 2, 3] as const).find((level) => tiers[taskType][level].modelIds.includes(modelId));
}

function getTier(model: ModelInfo): ModelTier {
  return model.tier;
}

function baseMonthlyCost(line: WorkloadLine, model: ModelInfo): number {
  const pricing = getModelPricing(model);
  return (
    (line.requestsPerMonth *
      (line.avgInputTokens * pricing.inputPricePerMTok + line.avgOutputTokens * pricing.outputPricePerMTok)) /
    1_000_000
  );
}

function cheapestModel(
  modelIds: string[],
  line: WorkloadLine,
  modelList: ModelInfo[],
): ModelInfo | undefined {
  return modelIds
    .map((modelId) => getModel(modelId, modelList))
    .filter((model): model is ModelInfo => model !== undefined)
    .sort((left, right) => baseMonthlyCost(line, left) - baseMonthlyCost(line, right))[0];
}

function modelIdsThroughLevel(taskType: TaskType, maxLevel: TierLevel, tiers: ModelTiers): string[] {
  return ([1, 2, 3] as const)
    .filter((level) => level <= maxLevel)
    .flatMap((level) => tiers[taskType][level].modelIds);
}

function costForMix(line: WorkloadLine, mix: ModelShare[]): number {
  return mix.reduce((total, entry) => total + baseMonthlyCost(line, entry.model) * entry.requestShare, 0);
}

function costAfterCaching(line: WorkloadLine, mix: ModelShare[]): number {
  return mix.reduce((total, { model, requestShare }) => {
    const pricing = getModelPricing(model);
    const cacheableRequestShare = model.stacksBatchWithCache
      ? 1
      : 1 - line.batchableShare;
    const cacheableInputShare =
      pricing.cachedInputPricePerMTok === null ? 0 : line.repeatedPrefixShare * cacheableRequestShare;
    const cachedRate = Math.min(
      pricing.inputPricePerMTok,
      pricing.cachedInputPricePerMTok ?? pricing.inputPricePerMTok,
    );
    const regularInputShare = 1 - cacheableInputShare;
    const inputRate =
      regularInputShare * pricing.inputPricePerMTok +
      cacheableInputShare * cachedRate;
    const monthlyCost =
      (line.requestsPerMonth *
        (line.avgInputTokens * inputRate + line.avgOutputTokens * pricing.outputPricePerMTok)) /
      1_000_000;
    return total + monthlyCost * requestShare;
  }, 0);
}

function costAfterBatch(line: WorkloadLine, mix: ModelShare[]): number {
  return mix.reduce((total, { model, requestShare }) => {
    const pricing = getModelPricing(model);
    if (model.batchDiscount === null || line.batchableShare === 0) {
      return total + baseMonthlyCost(line, model) * requestShare;
    }

    const nonBatchShare = 1 - line.batchableShare;
    const cacheShare = pricing.cachedInputPricePerMTok === null ? 0 : line.repeatedPrefixShare;
    const nonBatchInputRate =
      (1 - cacheShare) * pricing.inputPricePerMTok +
      cacheShare * (pricing.cachedInputPricePerMTok ?? pricing.inputPricePerMTok);
    const nonBatchCost =
      (line.requestsPerMonth *
        (line.avgInputTokens * nonBatchInputRate + line.avgOutputTokens * pricing.outputPricePerMTok) *
        nonBatchShare) /
      1_000_000;

    // Cache and batch discounts only stack when the model explicitly supports it.
    const batchInputRate =
      model.stacksBatchWithCache
        ? nonBatchInputRate
        : pricing.inputPricePerMTok;
    const batchCost =
      (line.requestsPerMonth *
        (line.avgInputTokens * batchInputRate + line.avgOutputTokens * pricing.outputPricePerMTok) *
        line.batchableShare *
        (1 - Math.min(1, Math.max(0, model.batchDiscount ?? 0)))) /
      1_000_000;

    return total + (nonBatchCost + batchCost) * requestShare;
  }, 0);
}

function tierTradeOff(level: TierLevel): string {
  if (level === 1) return "Highest quality tier; typically the most expensive.";
  if (level === 2) return "Strong quality at a lower cost than the top tier.";
  return "Lowest-cost tier; may need simpler tasks or more retries.";
}

function getTopOptions(line: WorkloadLine, modelList: ModelInfo[], tiers: ModelTiers): ModelOption[] {
  const ids = [...new Set(modelIdsThroughLevel(line.taskType, 3, tiers))];
  return ids
    .map((modelId) => {
      const model = getModel(modelId, modelList);
      const tierLevel = getModelLevel(line.taskType, modelId, tiers);
      if (!model || !tierLevel) return undefined;
      return {
        modelId,
        monthlyCost: baseMonthlyCost(line, model),
        tierLevel,
        tradeOffText: tierTradeOff(tierLevel),
      };
    })
    .filter((option): option is ModelOption => option !== undefined)
    .sort((left, right) => left.monthlyCost - right.monthlyCost)
    .slice(0, 3);
}

function nonIncreasingCost(before: number, proposedAfter: number): number {
  return Math.min(before, Math.max(0, proposedAfter));
}

export function getSavingsVerdict(monthlySavings: number): WorkloadCalculation["verdict"] {
  return monthlySavings < 50 ? "efficient" : monthlySavings > 1000 ? "high" : "moderate";
}

export function calculateLine(
  line: WorkloadLine,
  modelList: ModelInfo[],
  tiers: ModelTiers,
): LineCalculation {
  const currentModel = getModel(line.modelId, modelList);
  if (!currentModel) throw new Error(`Unknown modelId: ${line.modelId}`);

  const currentCost = baseMonthlyCost(line, currentModel);
  const savings: Record<LeverName, number> = {
    downgrade: 0,
    routing: 0,
    caching: 0,
    batch: 0,
    committed: 0,
  };
  let cost = currentCost;
  let recommendedModel = currentModel;
  const maxLevel: TierLevel | undefined = line.quality === "good_enough" ? 2 : line.quality === "cheapest" ? 3 : undefined;

  if (maxLevel !== undefined) {
    const candidate = cheapestModel(modelIdsThroughLevel(line.taskType, maxLevel, tiers), line, modelList);
    if (candidate && baseMonthlyCost(line, candidate) < cost) {
      const after = nonIncreasingCost(cost, baseMonthlyCost(line, candidate));
      savings.downgrade = cost - after;
      cost = after;
      recommendedModel = candidate;
    }
  }

  let mix: ModelShare[] = [{ model: recommendedModel, requestShare: 1 }];
  const routingShare = ENGINE_ASSUMPTIONS.routingShare[line.taskType];
  if (line.quality !== "frontier" && getTier(recommendedModel) !== ENGINE_ASSUMPTIONS.routingTargetTier) {
    const smallIds = ([1, 2, 3] as const)
      .flatMap((level) => tiers[line.taskType][level].modelIds)
      .filter((modelId) => getModel(modelId, modelList)?.tier === ENGINE_ASSUMPTIONS.routingTargetTier);
    const routingModel = cheapestModel(smallIds, line, modelList);
    if (routingModel && routingModel.id !== recommendedModel.id && routingShare > 0) {
      const routedMix = [
        { model: recommendedModel, requestShare: 1 - routingShare },
        { model: routingModel, requestShare: routingShare },
      ];
      const routedCost = costForMix(line, routedMix);
      if (routedCost < cost) {
        savings.routing = cost - routedCost;
        cost = routedCost;
        mix = routedMix;
      }
    }
  }

  const afterCaching = nonIncreasingCost(cost, costAfterCaching(line, mix));
  savings.caching = cost - afterCaching;
  cost = afterCaching;

  const afterBatch = nonIncreasingCost(cost, costAfterBatch(line, mix));
  savings.batch = cost - afterBatch;
  cost = afterBatch;

  const afterCommitted = nonIncreasingCost(
    cost,
    cost * (1 - ENGINE_ASSUMPTIONS.committedDiscount),
  );
  savings.committed = cost - afterCommitted;
  cost = afterCommitted;

  const reason =
    recommendedModel.id === currentModel.id
      ? "The current model remains the best fit under the selected quality requirement."
      : `Switching to ${recommendedModel.displayName} lowers the base cost while meeting the selected quality requirement.`;

  return {
    currentModelId: currentModel.id,
    currentCost,
    finalCost: cost,
    leverSavings: savings,
    recommendedModelId: recommendedModel.id,
    reason,
    appliedOrder: LEVER_ORDER,
    top3: getTopOptions(line, modelList, tiers),
  };
}

export function calculateWorkload(workload: Workload): WorkloadCalculation {
  const lines = workload.map((line) => calculateLine(line, defaultModels, MODEL_TIERS));
  const currentMonthly = lines.reduce((total, line) => total + line.currentCost, 0);
  const optimisedMonthly = lines.reduce((total, line) => total + line.finalCost, 0);
  const perLeverTotals = LEVER_ORDER.reduce(
    (totals, lever) => {
      totals[lever] = lines.reduce((total, line) => total + line.leverSavings[lever], 0);
      return totals;
    },
    { downgrade: 0, routing: 0, caching: 0, batch: 0, committed: 0 },
  );
  const monthlySavings = currentMonthly - optimisedMonthly;

  return {
    currentMonthly,
    optimisedMonthly,
    annualSavings: monthlySavings * 12,
    perLeverTotals,
    verdict: getSavingsVerdict(monthlySavings),
    lines,
  };
}