// The website's "Interactive Clinical Wellness Guide" (frontend/src/App.tsx). The wording is the website's.
// The website lists fixed test names and prices under "Recommended Diagnostics"; some of those tests are
// not in the catalogue and some prices differ from the real ones. The app instead recommends the real
// catalogue tests that match each goal, with their live prices.
import { matchesQuery } from './catalog';

export const HEALTH_GOALS = [
  {
    id: 'energy',
    label: 'Fatigue & Low Energy',
    insightLabel: 'Clinical Biomarker Insight',
    title: 'Overcoming Fatigue & Persistent Low Energy',
    text: 'Unexplained chronic tiredness is often traceable to underlying mineral deficiencies, red blood cell counts, or hormonal gland regulators. Evaluating complete blood elements and vitamin baseline reserves is the first step toward reclaiming optimal health.',
    points: ['Assess Oxygen-Carrying capacity (Hemoglobin metric)', 'Screen for thyroid function assays & endocrine metabolic speeds'],
    searches: [
      { label: 'Explore CBC Panels', query: 'CBC' },
      { label: 'Search Thyroid Assays', query: 'Thyroid' },
    ],
    keywords: ['CBC', 'Thyroid'],
  },
  {
    id: 'heart',
    label: 'Cardiac & Heart Health',
    insightLabel: 'Cardiac Assessment Insight',
    title: 'Cardiovascular Risk Screening',
    text: 'Evaluating cholesterol levels (lipid indexes), triglycerides, and crucial ratios like HDL/LDL provides deep clinical foresight into stroke risk factors and artery condition. Home tests are ideal for screening without hospital anxiety.',
    points: ['Evaluate bad lipid plaque concentrations (LDL)', 'Analyze overall heart and vascular baseline integrity'],
    searches: [
      { label: 'Explore Lipid Panel', query: 'Lipid' },
      { label: 'Search Heart Profiles', query: 'Cardi' },
    ],
    keywords: ['Lipid', 'Cholesterol', 'Cardi'],
  },
  {
    id: 'diabetes',
    label: 'Metabolism & HbA1c',
    insightLabel: 'Metabolic Guideline Insight',
    title: 'Understanding Glycemic Averages & HbA1c',
    text: 'Fluctuating insulin parameters can affect sleep quality, energy levels, and kidney resilience. Checking HbA1c provides an absolute average of blood sugar levels over the past 3-months, rendering simple point-in-time checks obsolete.',
    points: ['Verify standard fasting plasma glucose values', 'Review long-term biological glucose attachment ratios'],
    searches: [
      { label: 'Explore Sugar Panels', query: 'Glucose' },
      { label: 'Fasting glucose tools', query: 'HbA1c' },
    ],
    keywords: ['HbA1c', 'Glucose', 'Diabetes'],
  },
  {
    id: 'immunity',
    label: 'Immunity & Shielding',
    insightLabel: 'Shield Assessment Insight',
    title: 'Immune Response & Defenses Testing',
    text: 'Consistent auto-immune defense relies on vital white blood cells, neutrophil ratios, and essential biological cofactors like Vitamin D. Assessing standard biological shielding ensures we stay protected against ambient pathogens.',
    points: ['Audit standard leukocyte counts & defensive profiles', 'Quantify natural vitamin D absorption thresholds'],
    searches: [
      { label: 'Explore Immunity Audits', query: 'Immune' },
      { label: 'Test cell counts', query: 'CBC' },
    ],
    keywords: ['Immun', 'Vitamin D', 'CBC', 'CRP'],
  },
];

// Catalogue tests that fit a goal, in the lab's own order, without repeats
export function recommendedTests(goal, tests, limit = 3) {
  return tests.filter(test => goal.keywords.some(keyword => matchesQuery(test, keyword))).slice(0, limit);
}
