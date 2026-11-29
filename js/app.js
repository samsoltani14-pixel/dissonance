import { VERSION, VALUES, MODULES, TOTAL_RESPONSES, SCALE_MIN, SCALE_MAX } from './instrument.js';
import { score, quality, MAX_GAP } from './scoring.js';

const STORAGE_KEY = 'dissonance.session';
const ADVANCE_MS = 140; // long enough to see the chosen answer invert
const app = document.getElementById('app');

// Published as a claude.ai artifact, the page can't print or start downloads.
// It saves files through the host instead, where the host allows it.
const hosted = Boolean(window.claude?.use);
let hostDownloads = null;

/* ---------- session ---------- */

// The flow is one flat list: home, then each section's intro and items, then
// a confirmation screen, then the results.
const STEPS = [
  { type: 'home' },
  ...MODULES.flatMap((module, m) => [
    { type: 'intro', module, m },
    ...module.entries.map((_, n) => ({ type: 'item', module, m, n })),
  ]),
  { type: 'finish' },
  { type: 'results' },
];

function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function newSession() {
  return {
    version: VERSION,
    step: 0,
    order: Object.fromEntries(MODULES.map((m) => [m.id, shuffle(m.entries.map((e) => e.id))])),
    responses: Object.fromEntries(MODULES.map((m) => [m.id, {}])),
    latencies: Object.fromEntries(MODULES.map((m) => [m.id, {}])),
  };
}

// sessionStorage survives a reload but is cleared when the tab closes.
function load() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    if (saved?.version === VERSION && STEPS[saved.step]) return saved;
  } catch { /* storage blocked or corrupt: start fresh */ }
  return newSession();
}

function save() {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session)); } catch { /* keep going in memory */ }
}

function reset() {
  try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* nothing stored */ }
  session = newSession();
  location.hash = '';
  render();
}

let session = load();
let shownAt = 0;
let locked = false;

/* ---------- navigation ---------- */

const current = () => STEPS[session.step];
const onMethod = () => location.hash === '#method';

function entryFor({ module, n }) {
  const id = session.order[module.id][n];
  return module.entries.find((e) => e.id === id);
}

// Sections close once you move on, so earlier answers can't be matched to later
// ones. Until the next section starts, its intro still lets you go back.
function canGoBack() {
  const step = current();
  if (step.type === 'item') return step.n > 0;
  if (step.type === 'intro') return step.m > 0;
  return step.type === 'finish';
}

function go(delta) {
  session.step += delta;
  save();
  render();
}

function back() {
  if (!locked && canGoBack()) go(-1);
}

function next() {
  if (locked) return;
  const step = current();
  if (step.type === 'results') return;
  if (step.type === 'item' && !session.responses[step.module.id][entryFor(step).id]) return;
  go(1);
}

function answer(value) {
  const step = current();
  if (locked || step.type !== 'item') return;
  const { id } = entryFor(step);
  session.responses[step.module.id][id] = value;
  // Keep the first response time; revisits don't overwrite it.
  session.latencies[step.module.id][id] ??= Math.round(performance.now() - shownAt);
  save();
  app.querySelectorAll('[data-answer]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.answer) === value));
  });
  locked = true;
  setTimeout(() => { locked = false; go(1); }, ADVANCE_MS);
}

/* ---------- views ---------- */

const backButton = () => (canGoBack() ? '<button data-action="back">Back</button>' : '');

function homeView() {
  return `
    <h1 tabindex="-1">How far is what you do from what you want to do?</h1>
    <p>Cognitive dissonance is the tension that can arise when your actions and beliefs conflict. This questionnaire looks for one source of it: the gap between your practical values, which show in what you do, and your aspirational values, which you want to live by. It also asks, separately, how uncomfortable any gaps feel.</p>
    <ul>
      <li>${TOTAL_RESPONSES} questions in ${MODULES.length} sections, about 8 minutes.</li>
      <li>Your answers stay in this browser tab. They aren’t sent anywhere, and closing the tab normally clears them.</li>
      <li>This is an experimental measure. It has not been validated and cannot diagnose anything.</li>
    </ul>
    <div class="actions"><button class="primary" data-action="next">Begin</button></div>
    <p class="prompt">press enter to begin <span class="cursor"></span></p>`;
}

function introView({ module, m }) {
  return `
    <p>Section ${m + 1} of ${MODULES.length}, ${module.entries.length} questions</p>
    <h1 tabindex="-1">${module.title}</h1>
    <p>${module.intro}</p>
    ${m > 0 ? '<p>Once you start this section, you can’t change your answers in the one before it.</p>' : ''}
    <div class="actions">
      <button class="primary" data-action="next">Start section</button>
      ${backButton()}
    </div>`;
}

function itemView(step) {
  const { module, m, n } = step;
  const entry = entryFor(step);
  const chosen = session.responses[module.id][entry.id];
  const position = MODULES.slice(0, m).reduce((sum, x) => sum + x.entries.length, 0) + n + 1;
  const width = 25;
  const filled = Math.round(((position - 1) / TOTAL_RESPONSES) * width);
  // Some stems are whole questions; the others are finished by the item.
  const end = module.stem.endsWith('?') ? '' : '?';

  return `
    <div class="status">
      <span>${module.title}</span>
      <span><span class="bar" aria-hidden="true">[${'#'.repeat(filled)}${'-'.repeat(width - filled)}] </span>${position}/${TOTAL_RESPONSES}</span>
    </div>
    <h1 class="question" tabindex="-1" id="question">
      <span class="stem">${module.stem}</span>
      <span class="statement">${entry.text}${end}</span>
    </h1>
    <div class="options" role="group" aria-labelledby="question">
      ${module.labels.map((label, i) => {
        const value = SCALE_MIN + i;
        return `<button data-answer="${value}" aria-pressed="${value === chosen}"><b>${value}</b>${label}</button>`;
      }).join('')}
    </div>
    <p class="prompt">press ${SCALE_MIN}-${SCALE_MAX}${canGoBack() ? ', backspace to go back' : ''} <span class="cursor"></span></p>
    <div class="actions">
      ${backButton()}
      ${chosen ? '<button data-action="next">Next</button>' : ''}
      <button data-action="reset" data-confirm="Erase all answers?">Quit</button>
    </div>`;
}

function finishView() {
  return `
    <h1 tabindex="-1">All ${TOTAL_RESPONSES} answers recorded.</h1>
    <p>You can still go back through this last section. Once you see your results, your answers are final.</p>
    <div class="actions">
      <button class="primary" data-action="next">See results</button>
      ${backButton()}
    </div>`;
}

// One character per half step from 1 to 7: every possible two-item mean.
function plot({ practice, aspiration }) {
  const at = (x) => Math.round((x - SCALE_MIN) * 2);
  const p = at(practice);
  const a = at(aspiration);
  return Array.from({ length: MAX_GAP * 2 + 1 }, (_, i) => {
    if (i === p && i === a) return '*';
    if (i === p) return 'P';
    if (i === a) return 'A';
    return i > Math.min(p, a) && i < Math.max(p, a) ? '=' : '.';
  }).join('');
}

// Ticks at 0, 17, 33, 50 and 100: the band cutoffs.
function ruler(index) {
  const line = [...'|----|----|----|--------------|'];
  line[Math.round((index / 100) * (line.length - 1))] = '█';
  return `${line.join('')}\n0    17   33   50           100`;
}

function bandText({ index, steps, values }) {
  if (index === 0) {
    return values.some((v) => v.gap > 0)
      ? 'Your only gaps were in values you rated not at all important, so they don’t count toward the index.'
      : 'You gave the same answer for what you do and what you want to do on every item.';
  }
  return `Across your values, what you do and what you want to do differ by an average of ${steps.toFixed(2)} steps on the seven-point scale. The largest possible gap is ${MAX_GAP} steps.`;
}

function resultsView() {
  const result = score(session.responses);
  const latencies = MODULES.flatMap((m) => Object.values(session.latencies[m.id]));
  const { medianMs, flags } = quality(session.responses, latencies);
  const labels = MODULES[0].labels;
  const label = (n) => `${labels[n - SCALE_MIN].toLowerCase()} (${n})`;

  return `
    <h1 class="index" tabindex="-1">Dissonance index <strong>${result.index.toFixed(1)}</strong> out of 100, ${result.band}</h1>
    <pre class="ruler" aria-hidden="true">${ruler(result.index)}</pre>
    <p>${bandText(result)}${result.unweighted ? ' You rated every value not at all important, so all ten count equally here.' : ' Values you rated as more important count for more.'}</p>
    <p>This index shows where dissonance could come from. Your discomfort score below covers how it feels. “Low” to “very high” describe the size of the gap, not how you compare with other people.</p>
    ${flags.map((f) => `<p class="flag">Read this result with caution. ${f}</p>`).join('')}

    <h2>Discomfort</h2>
    <p><strong>${result.discomfort.toFixed(1)}</strong> on a scale from ${SCALE_MIN} (not at all) to ${SCALE_MAX} (extremely).</p>
    <p>This is the average of how uncomfortable, uneasy and bothered you said any differences made you feel, before you saw your results. It doesn’t change your index. The two can disagree: a wide gap may not bother you, and a small one may bother you a lot. The scores use different scales, so don’t compare the numbers directly.</p>

    <h2>Your values, by effect on the index</h2>
    <table>
      <thead><tr>
        <th scope="col">Value</th>
        <th scope="col" aria-hidden="true">1 to 7</th>
        <th scope="col" class="num wide">Practice</th>
        <th scope="col" class="num wide">Aspiration</th>
        <th scope="col" class="num">Gap</th>
        <th scope="col" class="num wide">Weight</th>
        <th scope="col">You are</th>
      </tr></thead>
      <tbody>${result.values.map((v) => `<tr>
        <th scope="row">${v.name}</th>
        <td class="plot" aria-hidden="true">${plot(v)}</td>
        <td class="num wide">${v.practice.toFixed(1)}</td>
        <td class="num wide">${v.aspiration.toFixed(1)}</td>
        <td class="num">${v.gap.toFixed(1)}</td>
        <td class="num wide">${result.unweighted ? 1 : v.importance - SCALE_MIN}</td>
        <td>${v.direction}</td>
      </tr>`).join('')}</tbody>
    </table>
    <p class="legend">P is practice, A is aspiration, and * means they match. “Below” means you do this less than you want to, and “above” means more. “Mixed” means one of the two items is below and the other above, so the gap can be larger than the distance from P to A.</p>

    ${result.topItems.length ? `
    <h2>Where the gap is widest, weighted by importance</h2>
    <ul>${result.topItems.map((i) => `<li>${i.text[0].toUpperCase()}${i.text.slice(1)}: you answered ${label(i.practice)} for what you do and ${label(i.aspiration)} for what you want.</li>`).join('')}</ul>` : ''}

    <h2>Response check</h2>
    <p>Median response time: ${medianMs === null ? 'not recorded' : `${(medianMs / 1000).toFixed(1)} s`}. ${flags.length ? 'See the caution above.' : 'No very fast or identical answering patterns found.'}</p>

    <div class="actions">
      <button data-action="download"${hosted && !hostDownloads ? ' hidden' : ''}>Download data (.csv)</button>
      ${hosted ? '' : '<button data-action="print">Print</button>'}
      <button data-action="reset" data-confirm="Erase all answers?">Erase and restart</button>
    </div>
    <p id="save-status" class="save-status" role="status"></p>`;
}

function methodView() {
  return `
    <h1 tabindex="-1">Method</h1>
    <p>Version ${VERSION}. Experimental and not validated.</p>

    <h2>What it measures</h2>
    <p>Festinger proposed that inconsistent cognitions produce dissonance, and that it grows with their importance. This questionnaire applies that idea to values. It compares what you do with what you want to do, then weights each gap by how much the value matters to you.</p>
    <p>A gap is a possible source of dissonance, not the feeling itself. Elliot and Devine describe dissonance as psychological discomfort, so this questionnaire scores discomfort separately. Someone can have a wide gap and feel at ease with it.</p>

    <h2>Design</h2>
    <ul>
      <li>The ten values come from Schwartz’s theory: ${VALUES.map((v) => v.name.toLowerCase()).join(', ')}. The behavior and importance questions were written for this project and are not from a published scale.</li>
      <li>Each value has two behaviors. You rate each one twice on the same seven-point frequency scale: how often you did it in the past month, and how often you would if you lived as you want to. Using one scale lets the two answers be subtracted.</li>
      <li>The practice section comes first so that stating your ideals doesn’t influence how you report your behavior. Question order is random within each section, and earlier sections can’t be reopened.</li>
      <li>Gaps count in both directions. Doing something more than you want to is also a mismatch.</li>
      <li>The last section asks how uncomfortable, uneasy and bothered you feel about any differences. Those three words come from Elliot and Devine’s measure, as reported by Bran and Vaidis. The prompt and response labels were written for this project. The Dissonance Thermometer places these words in a longer list of feelings. Here they appear alone, so this is an adaptation and evidence for the original may not apply.</li>
      <li>Discomfort comes after the other ratings but before the results, so seeing a score can’t affect it.</li>
      <li>Comparing actual and ideal selves follows Higgins. Rating importance alongside behavior has a precedent in the Valued Living Questionnaire.</li>
    </ul>

    <h2>Scoring</h2>
    <pre class="formula">gap    = mean of |aspiration - practice| over a value’s two items
weight = importance - 1
index  = 100 × sum(weight × gap) / (${MAX_GAP} × sum(weight))

discomfort = mean of the three feeling ratings (1 to 7)</pre>
    <p>Discomfort is never added to the index. Keeping the scores separate makes it possible to test whether people with bigger gaps report more discomfort. It has no low or high labels because there are no norms to base them on.</p>
    <p>If you rate every value not at all important, all ten are weighted equally.</p>
    <p>The labels follow the average weighted gap: low is under 1 step, moderate is 1 to under 2, high is 2 to under 3, and very high is 3 or more. On the index, those cutoffs fall at about 17, 33 and 50. They are descriptive choices, not clinical thresholds or population norms.</p>

    <h2>Limits</h2>
    <ul>
      <li>Reliability and validity have not been tested. Two items give only a rough reading of each value, so treat differences between values as prompts for reflection.</li>
      <li>Difference scores can be less reliable than the ratings behind them, and they can hide which rating drives a result. Edwards covers these problems. The data download includes both original ratings so they can be analyzed separately.</li>
      <li>Both ratings are self-reported in one sitting. Memory, wanting to look good and wanting to seem consistent can all change the gap.</li>
      <li>The discomfort section asks about all your differences together, so it can’t show which value is behind a feeling. It relies on the differences you notice yourself, and its wording may suggest that differences should feel bad. One set of answers also can’t show that a gap caused the feeling.</li>
      <li>The practice questions cover one month, which may not be typical for you.</li>
    </ul>

    <h2>References</h2>
    <ul class="ref">
      <li>Bran, A., &amp; Vaidis, D. C. (2020). On the characteristics of the cognitive dissonance state: Exploration within the Pleasure Arousal Dominance model. Psychologica Belgica, 60(1), 86-102.</li>
      <li>Edwards, J. R. (2001). Ten difference score myths. Organizational Research Methods, 4(3), 265-287.</li>
      <li>Elliot, A. J., &amp; Devine, P. G. (1994). On the motivational nature of cognitive dissonance: Dissonance as psychological discomfort. Journal of Personality and Social Psychology, 67(3), 382-394.</li>
      <li>Festinger, L. (1957). A theory of cognitive dissonance. Stanford University Press.</li>
      <li>Higgins, E. T. (1987). Self-discrepancy: A theory relating self and affect. Psychological Review, 94(3), 319-340.</li>
      <li>Schwartz, S. H. (1992). Universals in the content and structure of values: Theoretical advances and empirical tests in 20 countries. Advances in Experimental Social Psychology, 25, 1-65.</li>
      <li>Wilson, K. G., Sandoz, E. K., Kitchens, J., &amp; Roberts, M. (2010). The Valued Living Questionnaire: Defining and measuring valued action within a behavioral framework. The Psychological Record, 60(2), 249-272.</li>
    </ul>
    <div class="actions"><button data-action="close-method">${session.step === 0 ? 'Back to start' : 'Back to where you were'}</button></div>`;
}

const VIEWS = { home: homeView, intro: introView, item: itemView, finish: finishView, results: resultsView };

function render({ focus = true } = {}) {
  const step = current();
  app.innerHTML = onMethod() ? methodView() : VIEWS[step.type](step);
  window.scrollTo(0, 0);
  // Moving focus to the heading makes screen readers announce each new screen.
  if (focus) app.querySelector('h1').focus({ preventScroll: true });
  shownAt = performance.now();
}

/* ---------- export ---------- */

async function saveThroughHost(csv) {
  let message;
  try {
    await hostDownloads.save({ filename: 'dissonance-data.csv', data: csv });
    message = 'Data sent to your device to save.';
  } catch (error) {
    message = {
      declined: 'Download canceled. Nothing was saved.',
      rate_limited: 'A download is already open, or there were too many attempts. Wait a moment, then try again.',
      host_unavailable: 'This app can’t save files. Open this link in a web browser, retake the assessment there, then download your data.',
    }[error?.code] ?? 'The file couldn’t be saved here. Your results are still on this page.';
  }
  const status = document.getElementById('save-status');
  if (status) status.textContent = message;
}

function download() {
  const quote = (x) => `"${String(x ?? '').replaceAll('"', '""')}"`;
  const rows = [['version', 'section', 'position', 'item_id', 'value', 'text', 'response', 'response_ms']];
  for (const module of MODULES) {
    session.order[module.id].forEach((id, i) => {
      const entry = module.entries.find((e) => e.id === id);
      rows.push([VERSION, module.id, i + 1, id, entry.value, entry.text,
        session.responses[module.id][id], session.latencies[module.id][id]]);
    });
  }
  // The byte-order mark makes Excel read the file as UTF-8.
  const csv = `\uFEFF${rows.map((r) => r.map(quote).join(',')).join('\r\n')}\r\n`;
  if (hosted) return saveThroughHost(csv);
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'dissonance-data.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- events ---------- */

const ACTIONS = {
  next,
  back,
  download,
  print: () => window.print(),
  reset,
  'close-method': () => { location.hash = ''; },
};

app.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.answer) return answer(Number(button.dataset.answer));
  if (locked) return;
  // Destructive buttons ask once, in place, before acting.
  if (button.dataset.confirm) {
    button.textContent = button.dataset.confirm;
    delete button.dataset.confirm;
    return;
  }
  ACTIONS[button.dataset.action]?.();
});

document.addEventListener('keydown', (event) => {
  // Ignoring repeats stops a held key from answering several questions.
  if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || onMethod()) return;
  if (event.key === 'Enter') {
    if (event.target.closest('a, button')) return; // the focused control handles it
    event.preventDefault();
    next();
  } else if (event.key === 'Backspace') {
    event.preventDefault();
    back();
  } else if (/^\d$/.test(event.key)) {
    const value = Number(event.key);
    if (value >= SCALE_MIN && value <= SCALE_MAX) answer(value);
  }
});

window.addEventListener('hashchange', () => render());

render({ focus: false });

if (hosted) {
  window.claude.use('downloads').then((downloads) => {
    hostDownloads = downloads;
    const button = app.querySelector('[data-action="download"]');
    if (button && downloads) button.hidden = false;
  }).catch(() => { /* the download button stays hidden */ });
}
