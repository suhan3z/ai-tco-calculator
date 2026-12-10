/*
 * Run with: node --test tests/language-currency.test.cjs
 * To verify an older revision: CALCULATOR_HTML=/absolute/calculator.html node --test tests/language-currency.test.cjs
 *
 * Executes the actual embedded application script, without copying its calculation
 * or conversion functions. The small DOM below only supplies the interfaces used
 * by that script. Browser rendering and native input behavior need a browser check.
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const sourcePath = process.env.CALCULATOR_HTML || path.join(__dirname, '..', 'calculator.html');
const source = fs.readFileSync(sourcePath, 'utf8');
const scripts = [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
assert.ok(scripts.length, 'calculator.html contains an embedded application script');
const USD_RUB = 82.5143;
const voidTags = new Set(['input', 'meta', 'link', 'br', 'hr', 'img', 'source', 'wbr']);

class Element {
  constructor(tagName, attributes = {}, parent = null) {
    this.tagName = tagName.toUpperCase();
    this.attributes = {...attributes};
    this.parentNode = parent;
    this.children = [];
    this.listeners = new Map();
    this.text = '';
  }
  get id() { return this.attributes.id || ''; }
  get dataset() {
    return Object.fromEntries(Object.entries(this.attributes)
      .filter(([name]) => name.startsWith('data-'))
      .map(([name, value]) => [name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), value]));
  }
  get value() {
    if (this.currentValue !== undefined) return this.currentValue;
    if (this.tagName === 'SELECT') {
      const options = this.querySelectorAll('option');
      return (options.find(option => option.hasAttribute('selected')) || options[0])?.getAttribute('value') || '';
    }
    return this.attributes.value || '';
  }
  set value(value) { this.currentValue = String(value); }
  get open() { return this.hasAttribute('open'); }
  set open(value) { value ? this.setAttribute('open', '') : this.removeAttribute('open'); }
  get disabled() { return this.hasAttribute('disabled'); }
  get isConnected() {
    let node = this;
    while (node.parentNode) node = node.parentNode;
    return node.tagName === '#DOCUMENT';
  }
  get validity() {
    const value = Number(this.value);
    const min = this.getAttribute('min');
    const max = this.getAttribute('max');
    return {valid: this.value !== '' && Number.isFinite(value)
      && (min === null || value >= Number(min)) && (max === null || value <= Number(max))};
  }
  get content() { return this.attributes.content || ''; }
  set content(value) { this.attributes.content = String(value); }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this.clear(); this.text = String(value); }
  set innerHTML(html) { this.clear(); parseFragment(String(html), this); }
  clear() {
    for (const child of this.children) child.parentNode = null;
    this.children = [];
    this.text = '';
  }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return Object.hasOwn(this.attributes, name) ? this.attributes[name] : null; }
  hasAttribute(name) { return Object.hasOwn(this.attributes, name); }
  removeAttribute(name) { delete this.attributes[name]; }
  matches(selector) {
    return selector.split(',').some(part => {
      let remaining = part.trim();
      const tag = remaining.match(/^[a-z][\w-]*/i);
      if (tag) {
        if (this.tagName !== tag[0].toUpperCase()) return false;
        remaining = remaining.slice(tag[0].length);
      }
      const constraints = [...remaining.matchAll(/([.#])([\w-]+)|\[([^\]=]+)(?:=["']?([^\]"']*)["']?)?\]/g)];
      return constraints.every(match => {
        if (match[1] === '#') return this.id === match[2];
        if (match[1] === '.') return (this.attributes.class || '').split(/\s+/).includes(match[2]);
        return match[4] === undefined ? this.hasAttribute(match[3]) : this.getAttribute(match[3]) === match[4];
      });
    });
  }
  querySelectorAll(selector) {
    const result = [];
    for (const child of this.children) {
      if (child.matches(selector)) result.push(child);
      result.push(...child.querySelectorAll(selector));
    }
    return result;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { return this.matches(selector) ? this : this.parentNode?.closest(selector) || null; }
  addEventListener(name, listener) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(listener);
  }
  dispatch(name, event = {}) { for (const listener of this.listeners.get(name) || []) listener({target: this, ...event}); }
  scrollIntoView() {}
}

function parseFragment(html, root) {
  const stack = [root];
  const tokens = html.match(/<!--[\s\S]*?-->|<[^>]*>|[^<]+/g) || [];
  for (const token of tokens) {
    if (token.startsWith('<!--')) continue;
    const closing = token.match(/^<\/([\w-]+)/);
    if (closing) {
      if (stack.length > 1 && stack.at(-1).tagName === closing[1].toUpperCase()) stack.pop();
      continue;
    }
    const opening = token.match(/^<([\w-]+)([\s\S]*?)\/?\s*>$/);
    if (!opening) { stack.at(-1).text += token; continue; }
    const attributes = {};
    for (const match of opening[2].matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attributes[match[1]] = match[2] ?? match[3] ?? match[4] ?? '';
    }
    const element = new Element(opening[1], attributes, stack.at(-1));
    stack.at(-1).children.push(element);
    if (!voidTags.has(opening[1].toLowerCase()) && !token.endsWith('/>')) stack.push(element);
  }
}

function start({url = 'https://calculator.test/calculator.html?lang=en&region=ru', storedLanguage, browserLanguage = 'en-US', denyHistory = false, denyStorage = false} = {}) {
  const document = new Element('#document');
  document.documentElement = new Element('html', {}, document);
  document.children.push(document.documentElement);
  document.documentElement.innerHTML = '<head><meta name="description" content="Compare AI API and self-hosting costs in USD."></head><body><div id="app"></div></body>';
  let currentUrl = new URL(url);
  const storage = new Map(storedLanguage === undefined ? [] : [['ai-tco-lang', storedLanguage]]);
  const window = new Element('#window');
  const context = vm.createContext({
    console, URL, URLSearchParams, document, window,
    navigator: {language: browserLanguage},
    location: {get href() { return currentUrl.href; }, get search() { return currentUrl.search; }},
    history: {replaceState(_state, _unused, nextUrl) {
      if (denyHistory) throw new DOMException('URL rewriting is unavailable', 'SecurityError');
      currentUrl = new URL(nextUrl, currentUrl);
    }},
    localStorage: {
      getItem(key) { if (denyStorage) throw new DOMException('Storage is unavailable', 'SecurityError'); return storage.get(key) ?? null; },
      setItem(key, value) { if (denyStorage) throw new DOMException('Storage is unavailable', 'SecurityError'); storage.set(key, String(value)); }
    }
  });
  for (const script of scripts) vm.runInContext(script, context, {filename: sourcePath});
  const get = selector => {
    const element = document.querySelector(selector);
    assert.ok(element, `Element exists: ${selector}`);
    return element;
  };
  return {
    document, window, storage, get,
    result: () => JSON.parse(JSON.stringify(window.aiTco.result)),
    input(selector, value) {
      const element = get(selector);
      element.value = value;
      assert.equal(element.validity.valid, true, `Test input is valid: ${selector}=${value}`);
      document.dispatch('input', {target: element});
    },
    click(selector) { document.dispatch('click', {target: get(selector)}); },
    language(code) { this.click(`[data-lang="${code}"]`); },
    region(code) { const element = get('#region'); element.value = code; document.dispatch('change', {target: element}); },
    history(nextUrl) { currentUrl = new URL(nextUrl, currentUrl); window.dispatch('popstate'); },
    url: () => currentUrl
  };
}

const input = key => `[data-key="${key}"]`;
const modelInput = (model, key) => `[data-model="${model}"][data-param="${key}"]`;
const numeric = (app, selector) => Number(app.get(selector).value);
function approximately(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) <= Math.max(Math.abs(expected) * 1e-14, Number.MIN_VALUE), `${message}: expected ${expected}, got ${actual}`);
}

for (const region of ['ru', 'us', 'de']) {
  test(`language round trips preserve the complete calculation in region ${region}`, () => {
    const app = start({url: `https://calculator.test/calculator.html?lang=en&region=${region}`});
    app.input(input('users'), 37);
    app.input(input('inputM'), 123.456789);
    app.input(input('outputM'), 12.345678);
    app.input(input('sreSalary'), 4321.123456);
    app.input(modelInput('qwen38', 'capex'), 123456.789012);
    const before = app.result();
    for (let iteration = 0; iteration < 5; iteration++) {
      for (const language of ['ru', 'en']) {
        app.language(language);
        assert.deepEqual(app.result(), before, 'Language must not alter canonical financial inputs or model results');
        assert.equal(app.window.aiTco.region, region);
        assert.equal(app.get('#region').value, region);
        assert.equal(app.window.aiTco.lang, language);
        assert.equal(app.document.documentElement.lang, language);
        assert.equal(app.window.aiTco.currency, language === 'ru' ? 'RUB' : 'USD');
        approximately(numeric(app, input('sreSalary')), before.s.sreSalary * (language === 'ru' ? USD_RUB : 1), 'Displayed payroll follows the selected currency');
      }
    }
  });
}

test('fractional workload and staffing values remain visible after changing language', () => {
  const app = start();
  const values = [['inputM', 123.456789], ['outputM', 12.345678], ['sharedFte', 0.001], ['busyHours', 176.123456]];
  for (const [key, value] of values) app.input(input(key), value);
  app.input(modelInput('qwen38', 'sreFte'), 0.12345);
  app.input(modelInput('qwen38', 'mlFte'), 0.001);
  const before = app.result();
  for (const language of ['ru', 'en']) {
    app.language(language);
    for (const [key, value] of values) assert.equal(numeric(app, input(key)), value, `${key} keeps its entered precision`);
    assert.equal(numeric(app, modelInput('qwen38', 'sreFte')), 0.12345);
    assert.equal(numeric(app, modelInput('qwen38', 'mlFte')), 0.001);
    assert.deepEqual(app.result(), before);
  }
});

test('all editable monetary inputs keep precision and use the same conversion', () => {
  const app = start();
  const values = [['sreSalary', 4321.123456], ['mlSalary', 5432.654321], ['kwh', 0.314159], ['fixed', 123.456789]];
  const budgets = [['qwen38', 123456.789012], ['ripple', 234567.890123], ['deepseek', 345678.901234], ['kimi', 456789.012345]];
  for (const [key, value] of values) app.input(input(key), value);
  for (const [id, value] of budgets) app.input(modelInput(id, 'capex'), value);
  const before = app.result();
  for (const language of ['ru', 'en']) {
    app.language(language);
    const factor = language === 'ru' ? USD_RUB : 1;
    for (const [key, value] of values) approximately(numeric(app, input(key)), value * factor, `${key} precision`);
    for (const [id, value] of budgets) approximately(numeric(app, modelInput(id, 'capex')), value * factor, `${id} equipment precision`);
    assert.deepEqual(app.result(), before);
  }
});

test('small nonzero monetary amounts never become zero when switching languages', () => {
  const app = start();
  app.input(input('kwh'), 0.00001);
  app.input(input('fixed'), 0.000001);
  for (const language of ['ru', 'en']) {
    app.language(language);
    const factor = language === 'ru' ? USD_RUB : 1;
    approximately(numeric(app, input('kwh')), 0.00001 * factor, 'Small electricity tariff');
    approximately(numeric(app, input('fixed')), 0.000001 * factor, 'Small fixed amount');
  }
});

test('rubles entered by the user convert back without changing the scenario', () => {
  const app = start({url: 'https://calculator.test/calculator.html?lang=ru&region=de'});
  app.input(input('sreSalary'), 250000.123456);
  app.input(input('kwh'), 10.123456);
  app.input(modelInput('qwen38', 'capex'), 1000000.123456);
  const before = app.result();
  app.language('en');
  approximately(numeric(app, input('sreSalary')), 250000.123456 / USD_RUB, 'RUB payroll converted to USD');
  approximately(numeric(app, input('kwh')), 10.123456 / USD_RUB, 'RUB electricity converted to USD');
  app.language('ru');
  approximately(numeric(app, input('sreSalary')), 250000.123456, 'Payroll round trip');
  approximately(numeric(app, modelInput('qwen38', 'capex')), 1000000.123456, 'Equipment round trip');
  assert.deepEqual(app.result(), before);
});

test('default ruble values are not polluted by floating-point noise', () => {
  const app = start({url: 'https://calculator.test/calculator.html?lang=ru&region=ru'});
  assert.equal(app.get(input('sreSalary')).value, '250000');
  assert.equal(app.get(input('mlSalary')).value, '300000');
  assert.equal(app.get(input('kwh')).value, '10');
  app.language('en');
  app.language('ru');
  assert.equal(app.get(input('sreSalary')).value, '250000');
});

test('changing language preserves the expanded settings panel', () => {
  const app = start();
  app.get('.settings').open = true;
  app.language('ru');
  assert.equal(app.get('.settings').open, true);
  app.get('.settings').open = false;
  app.language('en');
  assert.equal(app.get('.settings').open, false);
});

test('clicking the current language does not replace the input controls', () => {
  const app = start();
  const field = app.get(input('inputM'));
  app.input(input('inputM'), 80.123456);
  app.get('.settings').open = true;
  app.language('en');
  assert.ok(app.get(input('inputM')) === field, 'A no-op language selection preserves the existing edit control');
  assert.equal(app.get('.settings').open, true);
  assert.equal(numeric(app, input('inputM')), 80.123456);
});

test('a denied history update cannot leave displayed and interpreted currencies different', () => {
  const app = start({denyHistory: true});
  const before = app.result();
  assert.doesNotThrow(() => app.language('ru'));
  assert.equal(app.document.documentElement.lang, 'ru');
  assert.equal(app.window.aiTco.lang, 'ru');
  assert.equal(app.window.aiTco.currency, 'RUB');
  assert.deepEqual(app.result(), before);
  app.input(input('sreSalary'), 82514.3);
  approximately(app.result().s.sreSalary, 1000, 'Visible RUB input is interpreted as RUB');
  assert.doesNotThrow(() => app.language('en'));
  approximately(numeric(app, input('sreSalary')), 1000, 'Canonical USD value is displayed');
});

test('a denied history update cannot interrupt a country change', () => {
  const app = start({denyHistory: true});
  app.input(input('inputM'), 123.456789);
  assert.doesNotThrow(() => app.region('us'));
  assert.equal(app.window.aiTco.region, 'us');
  assert.equal(app.get('#region').value, 'us');
  assert.equal(app.result().s.sreSalary, 8640);
  assert.equal(numeric(app, input('sreSalary')), 8640);
  assert.equal(numeric(app, input('inputM')), 123.456789);
});

test('unavailable storage does not prevent language switching', () => {
  const app = start({denyStorage: true});
  assert.doesNotThrow(() => app.language('ru'));
  assert.equal(app.window.aiTco.lang, 'ru');
  assert.equal(app.document.documentElement.lang, 'ru');
});

test('model input accessible labels follow language and currency', () => {
  const app = start();
  assert.match(app.get(modelInput('qwen38', 'capex')).getAttribute('aria-label'), /Equipment, USD/);
  assert.match(app.get(modelInput('qwen38', 'sreFte')).getAttribute('aria-label'), /DevOps FTE/);
  app.language('ru');
  assert.match(app.get(modelInput('qwen38', 'capex')).getAttribute('aria-label'), /Оборудование, ₽/);
  assert.match(app.get(modelInput('qwen38', 'sreFte')).getAttribute('aria-label'), /DevOps, ставки/);
  assert.match(app.get(modelInput('qwen38', 'mlFte')).getAttribute('aria-label'), /ML, ставки/);
});

test('history language changes within the same country preserve custom budgets', () => {
  const app = start({url: 'https://calculator.test/calculator.html?lang=en&region=us'});
  app.input(input('sreSalary'), 4321.123456);
  app.input(modelInput('qwen38', 'capex'), 123456.789012);
  app.input(modelInput('qwen38', 'mlFte'), 0.12345);
  const before = app.result();
  app.history('?lang=ru&region=us#details');
  assert.equal(app.window.aiTco.lang, 'ru');
  assert.equal(app.result().s.sreSalary, before.s.sreSalary, 'Same-country history preserves custom payroll');
  assert.deepEqual(app.result(), before, 'Same-country history must not reload the country preset');
  app.history('?lang=en&region=us');
  assert.deepEqual(app.result(), before);
});

test('history country changes apply the preset but preserve team and workload', () => {
  const app = start({url: 'https://calculator.test/calculator.html?lang=en&region=ru'});
  app.input(input('users'), 37);
  app.input(input('inputM'), 123.456789);
  app.input(input('outputM'), 12.345678);
  app.input(modelInput('qwen38', 'capex'), 12345);
  app.history('?lang=en&region=us');
  const result = app.result();
  assert.equal(result.s.users, 37);
  assert.equal(result.s.inputM, 123.456789);
  assert.equal(result.s.outputM, 12.345678);
  assert.equal(result.s.sreSalary, 8640);
  assert.equal(result.rows.find(row => row.id === 'qwen38').capex, 19000);
});

test('initial language precedence is URL, stored preference, then browser', () => {
  assert.equal(start({storedLanguage: 'ru'}).window.aiTco.lang, 'en');
  assert.equal(start({url: 'https://calculator.test/calculator.html', storedLanguage: 'ru'}).window.aiTco.lang, 'ru');
  assert.equal(start({url: 'https://calculator.test/calculator.html', browserLanguage: 'ru-RU'}).window.aiTco.lang, 'ru');
  assert.equal(start({url: 'https://calculator.test/calculator.html?lang=invalid', storedLanguage: 'invalid'}).window.aiTco.lang, 'en');
});

test('the description currency changes with the document language', () => {
  const app = start();
  assert.match(app.get('meta[name="description"]').content, /USD/);
  app.language('ru');
  assert.match(app.get('meta[name="description"]').content, /рубл/);
});

test('rounded cost components add up to the displayed total in both currencies', () => {
  const app = start();
  for (const language of ['ru', 'en']) {
    app.language(language);
    for (const id of ['qwen38', 'ripple', 'deepseek', 'kimi']) {
      const detail = app.get(`#detail-${id}`);
      const parts = detail.querySelectorAll('[data-amount]').map(element => Number(element.getAttribute('data-amount')));
      assert.equal(parts.length, 8);
      assert.equal(parts.reduce((sum, amount) => sum + amount, 0), Number(detail.querySelector('[data-total]').getAttribute('data-total')), `${id} rounded total in ${language}`);
    }
  }
});
