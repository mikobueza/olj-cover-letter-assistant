import type {
  CandidateMatch,
  EvidenceClassification,
  RequirementMatch,
  ScoringBreakdown,
} from '../../src/types/index.js';

const EVIDENCE_WEIGHT: Record<EvidenceClassification, number> = {
  'Directly demonstrated experience': 1.0,
  'Transferable experience': 0.75,
  'Relevant education or training': 0.6,
  // Unverified is NOT proof of inability; treated conservatively above confirmed gaps
  'No established evidence': 0.25,
  'Potential qualification gap': 0.0,
};

function avgCategoryScore(items: RequirementMatch[]): number | null {
  if (items.length === 0) return null;
  const total = items.reduce(
    (sum, item) => sum + (EVIDENCE_WEIGHT[item.classification] ?? 0),
    0
  );
  return Math.round((total / items.length) * 100);
}

/**
 * Computes a transparent, deterministic weighted match score & breakdown
 * from the AI's requirement-by-requirement classifications:
 * - Nominal weights: Mandatory 60%, Preferred 30%, Optional 10% (normalized over present categories)
 * - Confirmed mandatory gaps ('Potential qualification gap'): -10 pts each (max -35)
 * - Unverified mandatory requirements ('No established evidence'): -3 pts each (max -15) + lowers confidence
 * - Unclear requirements do not inflate scores and lower confidence if prevalent
 */
export function computeWeightedScoringBreakdown(
  requirementMatches: RequirementMatch[]
): { weightedScore: number; breakdown: ScoringBreakdown } {
  const mandatory = requirementMatches.filter(
    (r) => r.requirementType === 'Mandatory'
  );
  const preferred = requirementMatches.filter(
    (r) => r.requirementType === 'Preferred'
  );
  const optional = requirementMatches.filter(
    (r) => r.requirementType === 'Optional'
  );
  const unclear = requirementMatches.filter(
    (r) => r.requirementType === 'Unclear'
  );

  const scorableCount = mandatory.length + preferred.length + optional.length;

  if (requirementMatches.length === 0 || scorableCount === 0) {
    return {
      weightedScore: 0,
      breakdown: {
        mandatoryMatchPercent: 0,
        preferredMatchPercent: 0,
        optionalMatchPercent: 0,
        mandatoryPenalty: 0,
        evidenceConfidence: 'Low',
        criticalMissingRequirements: [],
        calculationExplanation:
          requirementMatches.length === 0
            ? 'Insufficient requirements extracted: no scorable requirements were identified to produce a reliable match score.'
            : `Insufficient scorable requirements: all ${unclear.length} extracted item(s) were classified as Unclear, so a reliable weighted score cannot be computed.`,
      },
    };
  }

  const mandatoryPct = avgCategoryScore(mandatory);
  const preferredPct = avgCategoryScore(preferred);
  const optionalPct = avgCategoryScore(optional);

  const activeWeights: Array<{
    name: string;
    pct: number;
    nominalWeight: number;
  }> = [];
  if (mandatoryPct !== null) {
    activeWeights.push({
      name: 'Mandatory',
      pct: mandatoryPct,
      nominalWeight: 0.6,
    });
  }
  if (preferredPct !== null) {
    activeWeights.push({
      name: 'Preferred',
      pct: preferredPct,
      nominalWeight: 0.3,
    });
  }
  if (optionalPct !== null) {
    activeWeights.push({
      name: 'Optional',
      pct: optionalPct,
      nominalWeight: 0.1,
    });
  }

  const totalWeight = activeWeights.reduce((sum, w) => sum + w.nominalWeight, 0);
  const normalizedTerms = activeWeights.map((w) => ({
    ...w,
    effectiveWeight: w.nominalWeight / totalWeight,
  }));

  const baseWeighted = normalizedTerms.reduce(
    (sum, w) => sum + w.pct * w.effectiveWeight,
    0
  );

  const confirmedMandatoryGaps = mandatory
    .filter((r) => r.classification === 'Potential qualification gap')
    .map((r) => r.requirement);

  const unverifiedMandatory = mandatory
    .filter((r) => r.classification === 'No established evidence')
    .map((r) => r.requirement);

  const gapPenalty = Math.min(35, confirmedMandatoryGaps.length * 10);
  const unverifiedPenalty = Math.min(15, unverifiedMandatory.length * 3);
  const mandatoryPenalty = gapPenalty + unverifiedPenalty;

  const weightedScore = Math.max(
    0,
    Math.min(100, Math.round(baseWeighted - mandatoryPenalty))
  );

  const establishedCount = requirementMatches.filter(
    (r) =>
      r.classification === 'Directly demonstrated experience' ||
      r.classification === 'Transferable experience' ||
      r.classification === 'Relevant education or training'
  ).length;
  const establishedRatio = establishedCount / requirementMatches.length;

  const unverifiedOrUnclearRatio =
    (requirementMatches.filter(
      (r) => r.classification === 'No established evidence'
    ).length +
      unclear.length) /
    requirementMatches.length;

  let evidenceConfidence: 'High' | 'Medium' | 'Low' =
    establishedRatio >= 0.7 && unverifiedOrUnclearRatio <= 0.25
      ? 'High'
      : establishedRatio >= 0.4 && unverifiedOrUnclearRatio <= 0.55
        ? 'Medium'
        : 'Low';

  if (scorableCount < 2) {
    evidenceConfidence = 'Low';
  }

  const weightSummary = normalizedTerms
    .map((t) => `${t.name} (${t.pct}% × ${Math.round(t.effectiveWeight * 100)}%)`)
    .join(' + ');

  const missingCategories: string[] = [];
  if (mandatoryPct === null) missingCategories.push('Mandatory');
  if (preferredPct === null) missingCategories.push('Preferred');
  if (optionalPct === null) missingCategories.push('Optional');

  const categoryNote =
    missingCategories.length > 0
      ? ` Absent categories (${missingCategories.join(', ')}) were excluded and remaining weights normalized to 100%.`
      : '';

  const unclearNote =
    unclear.length > 0
      ? ` ${unclear.length} Unclear requirement(s) lowered evidence confidence.`
      : '';

  const lowCountNote =
    scorableCount < 2
      ? ' Warning: fewer than 2 scorable requirements extracted; treat score as preliminary.'
      : '';

  const calculationExplanation = `Normalized weighted base: ${weightSummary} = ${Math.round(
    baseWeighted
  )}/100.${categoryNote} Confirmed mandatory gap penalty: -${gapPenalty} (${confirmedMandatoryGaps.length} confirmed gap${
    confirmedMandatoryGaps.length === 1 ? '' : 's'
  }); Unverified mandatory review penalty: -${unverifiedPenalty} (${unverifiedMandatory.length} unverified item${
    unverifiedMandatory.length === 1 ? '' : 's'
  }) → Final: ${weightedScore}/100.${unclearNote}${lowCountNote}`;

  return {
    weightedScore,
    breakdown: {
      mandatoryMatchPercent: mandatoryPct ?? 0,
      preferredMatchPercent: preferredPct ?? 0,
      optionalMatchPercent: optionalPct ?? 0,
      mandatoryPenalty,
      evidenceConfidence,
      criticalMissingRequirements: [
        ...confirmedMandatoryGaps,
        ...unverifiedMandatory.map((u) => `${u} (Unverified — review needed)`),
      ],
      calculationExplanation,
    },
  };
}

export function reconcileCandidateMatchScore(
  match: CandidateMatch
): CandidateMatch {
  const { weightedScore, breakdown } = computeWeightedScoringBreakdown(
    match.requirementMatches ?? []
  );
  return {
    ...match,
    relevanceScore: weightedScore,
    scoringBreakdown: breakdown,
  };
}
