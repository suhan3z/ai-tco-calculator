# AI TCO calculator

**Download [calculator.html](https://github.com/suhan3z/ai-tco-calculator/releases/latest/download/calculator.html), then open the saved file in your browser.**

One HTML file with embedded CSS and ordinary JavaScript. No server, build, package installation, API key or account is required. GitHub displays source; download the file to run it. GitHub Pages is not enabled.

- RU/EN switch, or append `?lang=en&region=us` / `?lang=ru&region=ru` to the local file URL.
- Complete Russia, United States and Germany cost presets. RU displays and edits RUB; EN displays and edits USD.
- Language changes preserve the scenario, fractional input values and expanded settings. Currency conversion uses the fixed snapshot rate without changing the underlying USD calculation. Switching still works when a local viewer restricts URL updates or browser storage.
- Editable team size, monthly input/output tokens per person, hardware, depreciation, engineering payroll, electricity/cooling, maintenance and setup.
- Six model scenarios on a common chart. Four have local hardware budgets; two are API-only.
- Separate thresholds for lower economic TCO and recovering the full equipment/setup budget. A short action applies the recovery workload; its selected state explains the target.

Price snapshot: **17 November 2026**. Presets combine public quotes, published occupational/electricity statistics and explicit planning estimates. They are **not** uniform national market averages or final procurement offers. Sources and calculation bases are in [data/pricing-snapshot.json](data/pricing-snapshot.json). Older salary observations are identified there.

## Country budgets

| Input, USD | Russia | United States | Germany |
|---|---:|---:|---:|
| DevOps gross / month | 3,029.78 | 8,640.00 | 6,097.35 |
| ML gross / month | 3,635.73 | 10,566.67 | 7,381.58 |
| Employer overhead, planning % | 30 | 30 | 25 |
| Electricity / kWh | 0.1212 | 0.1447 | 0.2267 |
| Other operation / month | 36.36 | 100.00 | 110.14 |
| API payment overhead, planning % | 5 | 0 | 0 |
| Qwen3.8 hardware budget | 32,853.44 | 19,000.00 | 23,294.61 |
| Ripple hardware budget | 64,494.98 | 37,000.00 | 45,487.82 |
| DeepSeek hardware budget | 767,094.19 | 368,876.64 | 418,532.00 |
| Kimi hardware budget | from 889,071.35 | from 605,151.02 | 715,910.00 |

Hardware asking prices retain seller VAT where included (RU/DE); US sales tax/shipping are not modelled. No VAT recovery is assumed. Germany's H200/B300 values are complete planning budgets rather than live supplier quotes. US PRO pricing is a manufacturer price anchor with no stock; US B300 adds a $40,000 configuration allowance to a starting quote. API list rates are provider-specific and identical between countries; payment overhead is separate. Eligibility and actual tax treatment depend on your contract.

Electricity uses different public observation bands: US commercial national average; Germany non-household 500–2,000 MWh/year. Russia uses an editable budget of 10 RUB/kWh. These are scenario anchors, not an assertion that every deployment qualifies for a particular tariff. Cooling and effort allocation are editable assumptions.

## Method

Economic cost = depreciation/renewal reserve + allocated engineering payroll + electricity/cooling + maintenance reserve + other operation + one-time setup. Equipment purchase is shown separately and is not added a second time to depreciation.

The TCO threshold equates total API and self-hosting economic costs over the selected period. It can differ from the full-purchase recovery threshold when the comparison horizon differs from hardware life or residual value is nonzero. Differences within 1% are treated as practically equal; rounding a threshold is not counted as a meaningful advantage. Starting-price hardware stays explicitly marked as a lower estimate.

Purchase coverage = (equipment + setup) / (API token bill − local operation excluding depreciation). Shared administration cancels. Threshold uses the shorter of the comparison horizon and first hardware renewal. This is allocated-budget coverage, not a cash-flow/NPV forecast. The model does not verify serving capacity, future price changes, financing, equipment sale or the need for additional nodes. Benchmark context, concurrency, throughput and latency before buying. The graph compares cost within each model; it does not claim different models deliver equivalent quality.

Qwen3.8 uses the quoted DeepInfra BF16 promotional rate; expiry is unknown. B300 starting prices are lower bounds. API-only models deliberately have no invented local configuration. No calculator inputs are submitted to a server.

## Regression checks

Run `node --test tests/language-currency.test.cjs` with Node.js 20 or newer. No packages are required. The suite executes the embedded application script and checks language/currency round trips, input precision, all three country presets, unavailable history/storage, localized input labels and rounded cost totals. Browser rendering and native input behavior are checked separately in a browser.

## По-русски

Скачайте `calculator.html` по ссылке выше и откройте сохранённый файл в браузере. Это обычный HTML со встроенным JavaScript. Всё работает локально, без установки и сервера.

Внутри RU/EN, полностью заполненные пресеты России, США и Германии. В русской версии все денежные суммы и поля в рублях, в английской — в долларах. Страна меняет цены оборудования, ФОТ и эксплуатацию; команда и нагрузка сохраняются. При переключении языка введённый сценарий сохраняется, суммы пересчитываются по курсу среза 82,5143 ₽ за доллар. Язык можно задать параметром `?lang=ru`, страну — `&region=ru` (также `us` и `de`).

Часть цен — котировки, часть — явно обозначенные сметы. ФОТ распределяется по занятости инженеров, мощность парка на выбранной нагрузке нужно проверять отдельно. Отдельно показаны порог экономии по TCO и порог возврата всей покупки. При применении порога 24 месяца становятся целью подбора, а не независимым прогнозом. Разницу до 1% считаем практически равной. Расчёт показывает условия возврата вложений по смете; денежная окупаемость не рассчитана.
