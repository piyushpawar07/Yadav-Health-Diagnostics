// The website's "Interactive Clinical Wellness Guide" (frontend/src/App.tsx). The wording is the website's.
// The website lists fixed test names and prices under "Recommended Diagnostics"; some of those tests are
// not in the catalogue and some prices differ from the real ones. The app instead recommends the real
// catalogue tests that match each goal, with their live prices.
import { translate } from '../i18n';
import { matchesQuery } from './catalog';

// Text is read through getters, so it follows the language the user picks
export const HEALTH_GOALS = [
  {
    id: 'energy',
    get label() { return translate('goals.energy.label'); },
    get insightLabel() { return translate('goals.energy.insight'); },
    get title() { return translate('goals.energy.title'); },
    get text() { return translate('goals.energy.text'); },
    get points() { return [translate('goals.energy.point1'), translate('goals.energy.point2')]; },
    searches: [
      { query: 'CBC', get label() { return translate('goals.energy.search1'); } },
      { query: 'Thyroid', get label() { return translate('goals.energy.search2'); } },
    ],
    keywords: ['CBC', 'Thyroid'],
  },
  {
    id: 'heart',
    get label() { return translate('goals.heart.label'); },
    get insightLabel() { return translate('goals.heart.insight'); },
    get title() { return translate('goals.heart.title'); },
    get text() { return translate('goals.heart.text'); },
    get points() { return [translate('goals.heart.point1'), translate('goals.heart.point2')]; },
    searches: [
      { query: 'Lipid', get label() { return translate('goals.heart.search1'); } },
      { query: 'Cardi', get label() { return translate('goals.heart.search2'); } },
    ],
    keywords: ['Lipid', 'Cholesterol', 'Cardi'],
  },
  {
    id: 'diabetes',
    get label() { return translate('goals.diabetes.label'); },
    get insightLabel() { return translate('goals.diabetes.insight'); },
    get title() { return translate('goals.diabetes.title'); },
    get text() { return translate('goals.diabetes.text'); },
    get points() { return [translate('goals.diabetes.point1'), translate('goals.diabetes.point2')]; },
    searches: [
      { query: 'Glucose', get label() { return translate('goals.diabetes.search1'); } },
      { query: 'HbA1c', get label() { return translate('goals.diabetes.search2'); } },
    ],
    keywords: ['HbA1c', 'Glucose', 'Diabetes'],
  },
  {
    id: 'immunity',
    get label() { return translate('goals.immunity.label'); },
    get insightLabel() { return translate('goals.immunity.insight'); },
    get title() { return translate('goals.immunity.title'); },
    get text() { return translate('goals.immunity.text'); },
    get points() { return [translate('goals.immunity.point1'), translate('goals.immunity.point2')]; },
    searches: [
      { query: 'Immune', get label() { return translate('goals.immunity.search1'); } },
      { query: 'CBC', get label() { return translate('goals.immunity.search2'); } },
    ],
    keywords: ['Immun', 'Vitamin D', 'CBC', 'CRP'],
  },
];

// Catalogue tests that fit a goal, in the lab's own order, without repeats
export function recommendedTests(goal, tests, limit = 3) {
  return tests.filter(test => goal.keywords.some(keyword => matchesQuery(test, keyword))).slice(0, limit);
}
