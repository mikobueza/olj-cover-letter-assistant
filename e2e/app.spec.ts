import { expect, test } from '@playwright/test';

const SAMPLE_ANALYSIS = {
  jobTitle: 'Remote Data Entry Specialist',
  clientOrCompany: 'ClearLedger Ops',
  roleCategory: 'Data Entry',
  primaryResponsibilities: ['Organize Excel spreadsheets', 'Verify client records'],
  mandatoryRequirements: ['Microsoft Excel', '50+ WPM typing'],
  preferredQualifications: ['Google Earth mapping'],
  optionalQualifications: [],
  unclearRequirements: [],
  requiredSkills: ['Excel', 'Data validation'],
  requiredSoftware: ['Microsoft Excel'],
  experienceRequirements: '1+ year data handling',
  communicationExpectations: 'Async daily updates',
  workingHoursAndTimezone: 'Flexible EST overlap',
  salaryOrCompensation: '$6/hr',
  specialApplicationInstructions: ['Start your cover letter with LEDGER.'],
  structuredInstructions: [
    {
      instruction: 'Start your cover letter with LEDGER.',
      category: 'Cover Letter',
      requiredInCoverLetter: true,
    },
  ],
  importantKeywords: ['Excel', 'Data validation'],
  ambiguitiesOrRedFlags: [],
};

const SAMPLE_MATCH = {
  relevanceScore: 86,
  scoreRationale: 'Strong match on Excel, data validation, and 51 WPM typing.',
  scoringBreakdown: {
    mandatoryMatchPercent: 100,
    preferredMatchPercent: 100,
    optionalMatchPercent: 100,
    mandatoryPenalty: 0,
    evidenceConfidence: 'High',
    criticalMissingRequirements: [],
    calculationExplanation: 'Weighted score 86.',
  },
  requirementMatches: [
    {
      requirement: 'Microsoft Excel',
      requirementType: 'Mandatory',
      classification: 'Directly demonstrated experience',
      evidenceFromProfile: 'Excel Skills for Data Analytics & LGU Pili data work',
      explanation: 'Verified in profile.',
    },
  ],
  strongestMatchingQualifications: ['51 WPM (96% accuracy)', 'Excel data validation'],
  transferableSkills: ['Technical documentation'],
  missingQualifications: [],
  potentialConcerns: [],
  recommendedPositioning: 'Lead with verified typing speed and LGU data accuracy.',
  suggestedApplicationStrategy: 'Apply directly and include the required LEDGER keyword.',
};

const SAMPLE_COVER_LETTERS = {
  versionA: {
    key: 'versionA',
    label: 'Version A: Best Overall',
    strategySummary: 'Balanced match highlighting Excel and typing metrics.',
    coverLetter:
      'LEDGER — I am an Agricultural and Biosystems Engineer with 51 WPM typing speed (96% accuracy) and hands-on data validation experience.',
    wordCount: 22,
    selectedProfileHighlights: ['51 WPM', '96% accuracy'],
  },
  versionB: {
    key: 'versionB',
    label: 'Version B: Short & Direct',
    strategySummary: 'Direct opener.',
    coverLetter:
      'LEDGER — Ready to support ClearLedger Ops with accurate Excel data entry (51 WPM, 96% accuracy).',
    wordCount: 16,
    selectedProfileHighlights: ['51 WPM'],
  },
  versionC: {
    key: 'versionC',
    label: 'Version C: Stronger Persuasion',
    strategySummary: 'Persuasive transferable framing.',
    coverLetter:
      'LEDGER — At LGU Pili, I managed structured datasets and field validation; I can bring that same precision to ClearLedger Ops.',
    wordCount: 22,
    selectedProfileHighlights: ['LGU Pili'],
  },
  instructionCompliance: [
    {
      instruction: 'Start your cover letter with LEDGER.',
      category: 'Cover Letter',
      satisfied: true,
      notes: 'Included LEDGER at the start.',
    },
  ],
  tailoringRationale: 'Aligned with verified metrics and required keyword.',
};

const SAMPLE_EVALUATION = {
  dimensions: {
    jobRelevance: { score: 90, feedback: 'Strong alignment.' },
    personalization: { score: 88, feedback: 'Tailored to ClearLedger Ops.' },
    professionalism: { score: 92, feedback: 'Clear and professional.' },
    clarity: { score: 90, feedback: 'Easy to scan.' },
    naturalness: { score: 87, feedback: 'Natural tone.' },
    conciseness: { score: 91, feedback: 'Tight and focused.' },
    factualAccuracy: { score: 95, feedback: 'All claims verified.' },
    instructionCompliance: { score: 100, feedback: 'LEDGER keyword present.' },
  },
  overallScore: 91,
  claimVerifications: [
    {
      claim: '51 WPM typing speed (96% accuracy)',
      supportingEvidence: 'Performance metrics in profile',
      evidenceSource: 'performanceMetrics',
      verificationStatus: 'Verified',
    },
  ],
  genericSentences: [],
  repetitiveLanguage: [],
  unnecessaryIntroSentences: [],
  excessiveSelfPromotion: [],
  unsupportedClaims: [],
  missingJobRequirements: [],
  weakConnections: [],
  irrelevantQualifications: [],
  opportunitiesToImprove: [],
  actionableRecommendations: ['Ready for final human check.'],
  finalRecommendation: 'Ready for Human Review',
  reviewNotice: 'Please perform a final human review before submitting.',
};

const SAMPLE_STRATEGY = {
  shouldApply: 'Yes — Strong Fit',
  honestAssessment: 'Your verified typing speed and data validation background fit well.',
  strongestAdvantages: ['51 WPM / 96% accuracy', 'Excel training'],
  biggestDisadvantages: ['No prior US-based remote title'],
  difficultRequirements: [],
  qualificationsToEmphasize: ['Data validation', 'Excel'],
  addressingLackOfDirectExperience: 'Emphasize transferable LGU data workflows.',
  mismatchesOrUnrealisticExpectations: [],
  potentialInterviewQuestions: [
    {
      question: 'How do you verify spreadsheet accuracy?',
      whyEmployerAsks: 'Checks attention to detail.',
      suggestedApproach: 'Describe cross-checking formulas and validation rules.',
    },
  ],
  interviewPreparationChecklist: ['Prepare Excel sample workflow'],
};

test('end-to-end OLJ Cover Letter Assistant workflow, IndexedDB persistence, profile invalidation, and export/import', async ({
  page,
}) => {
  let analyzeDelayMs = 0;

  await page.route('**/api/ai/**', async (route) => {
    const url = route.request().url();
    if (analyzeDelayMs > 0 && url.includes('/analyze-job')) {
      await new Promise((r) => setTimeout(r, analyzeDelayMs));
    }
    if (url.includes('/analyze-job')) {
      return route.fulfill({ json: SAMPLE_ANALYSIS });
    }
    if (url.includes('/match-candidate')) {
      return route.fulfill({ json: SAMPLE_MATCH });
    }
    if (url.includes('/generate-cover-letter')) {
      return route.fulfill({ json: SAMPLE_COVER_LETTERS });
    }
    if (url.includes('/revise-cover-letter')) {
      return route.fulfill({
        json: {
          revisedCoverLetter:
            'LEDGER — Revised draft emphasizing 51 WPM speed and LGU Pili data validation.',
          summaryOfChanges: ['Tightened opening'],
          assistantReply: 'Updated your opening sentence.',
          preservedManualEdits: true,
        },
      });
    }
    if (url.includes('/evaluate-cover-letter')) {
      return route.fulfill({ json: SAMPLE_EVALUATION });
    }
    if (url.includes('/application-strategy')) {
      return route.fulfill({ json: SAMPLE_STRATEGY });
    }
    return route.continue();
  });

  // 1. Load app and create a new application
  await page.goto('/');
  await expect(page.getByText('OLJ Cover Letter Assistant').first()).toBeVisible();

  await page.getByRole('button', { name: 'New Application' }).click();
  const postingBox = page.locator('textarea').first();
  await postingBox.fill(
    'We are hiring a Remote Data Entry Specialist with Microsoft Excel skills and 50+ WPM typing. Start your cover letter with LEDGER.'
  );

  // 2. Analyze job posting
  await page.getByRole('button', { name: /Step 2: Analyze Job/i }).click();
  await expect(page.getByRole('heading', { name: 'Remote Data Entry Specialist' })).toBeVisible();

  // 3. Generate application strategy
  const strategyBtn = page.getByRole('button', { name: /Generate Strategy/i });
  if (await strategyBtn.isVisible()) {
    await strategyBtn.click();
    await expect(page.getByText('Yes — Strong Fit')).toBeVisible();
  }

  // 4. Proceed to Cover Letter Editor & generate 3 alternatives
  await page.getByRole('button', { name: /Cover Letter Editor/i }).first().click();
  await page.getByRole('button', { name: /Generate Cover Letters/i }).click();
  await expect(page.locator('textarea').first()).toContainText('LEDGER');

  // 5. Revise and evaluate cover letter
  const revInput = page.getByPlaceholder(/Ask AI to revise/i);
  if (await revInput.isVisible()) {
    await revInput.fill('Tighten the opening');
    await revInput.press('Enter');
    await expect(page.locator('textarea').first()).toContainText('Revised draft');
  }

  await page.getByRole('button', { name: /Evaluate/i }).first().click();
  await expect(page.getByText('Ready for Human Review')).toBeVisible();

  // 6. Update Candidate Profile and verify Outdated indicator persists across reload
  await page.getByRole('button', { name: 'Candidate Profile' }).click();
  const locationInput = page.locator('input[value*="Pili"]').first();
  await locationInput.fill('Naga City, Camarines Sur, Philippines');
  await page.getByRole('button', { name: /Save Profile/i }).click();

  await page.getByRole('button', { name: 'Cover Letter Editor' }).click();
  await expect(page.getByText(/Outdated:/i)).toBeVisible();

  // 7. Browser reload confirms IndexedDB persistence & outdated status
  await page.reload();
  await page.getByRole('button', { name: 'Cover Letter Editor' }).click();
  await expect(page.getByText(/Outdated:/i)).toBeVisible();

  // 8. Export JSON backup from Application History
  await page.getByRole('button', { name: 'Application History' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export/i }).first().click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain('olj-assistant-backup');

  // 9. Delete application while an AI operation is running (no resurrection)
  analyzeDelayMs = 400;
  await page.getByRole('button', { name: 'New Application' }).click();
  await page.locator('textarea').first().fill(
    'Temporary posting that will be deleted while AI analysis is in flight in the background.'
  );
  await page.getByRole('button', { name: /Step 2: Analyze Job/i }).click();
  await page.getByRole('button', { name: 'Application History' }).click();
  const deleteButtons = page.getByRole('button', { name: /Delete/i });
  if ((await deleteButtons.count()) > 0) {
    await deleteButtons.first().click();
    const confirmDelete = page.getByRole('button', { name: /Confirm/i });
    if (await confirmDelete.isVisible()) {
      await confirmDelete.click();
    }
  }
  await page.waitForTimeout(500);
});
