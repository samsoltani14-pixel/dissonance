// The questionnaire. Change VERSION whenever wording, items or scales change:
// saved sessions from another version are discarded, and every export carries it.
export const VERSION = '0.2.0';

export const SCALE_MIN = 1;
export const SCALE_MAX = 7;

const FREQUENCY = ['Never', 'Rarely', 'Occasionally', 'Sometimes', 'Often', 'Usually', 'Always'];
const IMPORTANCE = [
  'Not at all important', 'Slightly important', 'Somewhat important', 'Moderately important',
  'Important', 'Very important', 'Extremely important',
];

const INTENSITY = ['Not at all', 'Slightly', 'Somewhat', 'Moderately', 'Quite a bit', 'Very much', 'Extremely'];

// Ten value domains from Schwartz (1992). Items are original to this project.
// Each item completes both "how often did you..." and "how often would you...".
export const VALUES = [
  { id: 'self_direction', name: 'Self-direction', definition: 'Thinking for yourself and choosing your own path' },
  { id: 'stimulation', name: 'Stimulation', definition: 'Novelty, variety and challenge' },
  { id: 'hedonism', name: 'Hedonism', definition: 'Pleasure and enjoyment of life' },
  { id: 'achievement', name: 'Achievement', definition: 'Succeeding through demonstrated ability' },
  { id: 'power', name: 'Power', definition: 'Status, resources and influence over others' },
  { id: 'security', name: 'Security', definition: 'Safety and stability for yourself and those around you' },
  { id: 'conformity', name: 'Conformity', definition: 'Restraint, politeness and respect for rules' },
  { id: 'tradition', name: 'Tradition', definition: 'Commitment to the customs of your family, culture or faith' },
  { id: 'benevolence', name: 'Benevolence', definition: 'Caring for the people close to you' },
  { id: 'universalism', name: 'Universalism', definition: 'Fairness for all people and care for nature' },
];

export const ITEMS = [
  { id: 'sd1', value: 'self_direction', text: 'work out your own position before adopting someone else’s' },
  { id: 'sd2', value: 'self_direction', text: 'spend time on ideas or projects you chose for yourself' },
  { id: 'st1', value: 'stimulation', text: 'try something that was new to you' },
  { id: 'st2', value: 'stimulation', text: 'choose an unfamiliar option over your usual one' },
  { id: 'he1', value: 'hedonism', text: 'make time for something purely because you enjoy it' },
  { id: 'he2', value: 'hedonism', text: 'slow down to savor something pleasant' },
  { id: 'ac1', value: 'achievement', text: 'work toward a goal that is hard for you' },
  { id: 'ac2', value: 'achievement', text: 'keep improving your work after it was already acceptable' },
  { id: 'po1', value: 'power', text: 'try to steer a group’s decision your way' },
  { id: 'po2', value: 'power', text: 'take a step to raise your income or status' },
  { id: 'se1', value: 'security', text: 'act early to prevent a problem with your health, home or money' },
  { id: 'se2', value: 'security', text: 'choose the safer option over the riskier one' },
  { id: 'co1', value: 'conformity', text: 'hold back a remark that might upset someone' },
  { id: 'co2', value: 'conformity', text: 'follow a rule even when nobody would notice if you broke it' },
  { id: 'tr1', value: 'tradition', text: 'take part in a custom of your family, culture or faith' },
  { id: 'tr2', value: 'tradition', text: 'let the teachings of your family, culture or faith guide a choice' },
  { id: 'be1', value: 'benevolence', text: 'give someone close to you your full attention' },
  { id: 'be2', value: 'benevolence', text: 'help a friend or relative when it was inconvenient for you' },
  { id: 'un1', value: 'universalism', text: 'choose an option because it was better for the environment' },
  { id: 'un2', value: 'universalism', text: 'speak up when someone was treated unfairly' },
];

// The three discomfort words from Elliot and Devine (1994). The prompt and the
// response labels are this project's own.
export const FEELINGS = [
  { id: 'uncomfortable', text: 'Uncomfortable' },
  { id: 'uneasy', text: 'Uneasy' },
  { id: 'bothered', text: 'Bothered' },
];

// Practice comes first so that freshly stated ideals cannot anchor reports of
// behavior. Discomfort comes last, so its prompt can refer to both ratings, but
// before the results, so that seeing a score cannot change the feeling reported.
// The questions never show value names.
export const MODULES = [
  {
    id: 'practice',
    title: 'What you do',
    stem: 'In the past month, when you had the chance, how often did you',
    intro: 'Think about the past month as it actually happened. Estimate how often you did each thing when you had the chance, not how often you meant to.',
    labels: FREQUENCY,
    entries: ITEMS,
  },
  {
    id: 'aspiration',
    title: 'What you want to do',
    stem: 'If you were living exactly as you want to, when you had the chance, how often would you',
    intro: 'Now imagine living exactly as you want to. Answer for your own ideal, not for what others expect of you. More is not always better: your ideal can be lower than what you do now.',
    labels: FREQUENCY,
    entries: ITEMS,
  },
  {
    id: 'importance',
    title: 'What matters',
    stem: 'As a guiding principle in your life, how important is this?',
    intro: 'Rate how much each principle matters to you. Use the full range of the scale. These ratings set how much each gap counts toward your index.',
    labels: IMPORTANCE,
    entries: VALUES.map((v) => ({ id: v.id, value: v.id, text: v.definition })),
  },
  {
    id: 'discomfort',
    title: 'How it feels',
    stem: 'When you think about any differences between what you do and what you want to do, how much do you feel this right now?',
    intro: 'Think back over your answers, and notice any differences between what you do and what you want to do. Rate how those differences make you feel right now, not your mood in general. If you don’t notice any differences, or they don’t bring up a feeling, choose 1.',
    labels: INTENSITY,
    entries: FEELINGS,
  },
];

export const TOTAL_RESPONSES = MODULES.reduce((n, m) => n + m.entries.length, 0);
