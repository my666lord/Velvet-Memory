import {
  fresh,
  names,
  personKey,
  directory,
  allowance,
  request,
  hash,
  review,
  cats,
  row,
  valid,
  pending,
  batch,
  cause,
  decode,
  key,
  inject,
  instruction,
} from "./core.js?v=0.4.0";
const ctx = () => SillyTavern.getContext(),
  K = "velvetMemory1",
  get = () => (ctx().chatMetadata[K] ??= fresh());
const chat = () =>
  JSON.stringify([ctx().groupId, ctx().characterId, ctx().chatId]);
const cache = new WeakMap();
const rows = () =>
    ctx().chat.map((m, i) => {
      const v = cache.get(m);
      if (
        v &&
        v.mes === m.mes &&
        v.name === m.name &&
        v.user === m.is_user &&
        v.data.i === i &&
        v.data.hidden === !!m.is_system
      )
        return v.data;
      const data = row(m, i);
      cache.set(m, { mes: m.mes, name: m.name, user: m.is_user, data });
      return data;
    }),
  active = () => !!ctx().chatId;
const VERSION = "0.4.0";
const dialog = document.createElement("dialog");
dialog.id = "vmPanel";
document.body.append(dialog);
const $ = (s) => dialog.querySelector("#" + s),
  esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
let tab = 0,
  busy = false,
  playing = false,
  stamp = "",
  timer,
  notice = "",
  person = "",
  search = "",
  filter = "",
  selected = null,
  range = "",
  editing = false;
const btn = (a, t, c = "") =>
  `<button class="${c}" data-act="${a}">${t}</button>`;
const options = (l, v) =>
  l
    .map((x) => `<option ${v === x ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
const launch = document.createElement("button");
launch.className = "menu_button vmLaunch";
launch.textContent = "✧ Velvet Memory · Память";
launch.onclick = () => {
  if (!active()) return alert("Сначала открой чат");
  reset();
  render();
  dialog.showModal();
};
function mount() {
  const box = document.querySelector(
    "#extensions_settings2,#extensions_settings",
  );
  if (box) box.prepend(launch);
  else setTimeout(mount, 1200);
}
function reset() {
  stamp = chat();
  selected = null;
  person = range = search = filter = notice = "";
  editing = false;
  tab = 0;
}
function refresh() {
  const c = ctx(),
    text = active() && c.chatMetadata[K]?.mode ? inject(get(), rows()) : "";
  c.setExtensionPrompt(K, text, 0, 0, false, 0);
  const db = active() ? c.chatMetadata[K] : null;
  launch.textContent =
    "✧ Velvet Memory · " +
    (db
      ? db.items.filter((x) => !x.ok).length +
        " на проверке" +
        (db.pause ? " ⚠" : "")
      : "Память");
}
function log(d, msg) {
  d.log.unshift(new Date().toLocaleString("ru") + " · " + msg);
  d.log.length = Math.min(60, d.log.length);
}
async function save(msg) {
  const d = get();
  log(d, msg);
  notice = msg;
  refresh();
  dialog
    .querySelectorAll("button,input,textarea,select")
    .forEach((el) => (el.disabled = true));
  try {
    await ctx().saveMetadata();
  } finally {
    dialog
      .querySelectorAll("button,input,textarea,select")
      .forEach((el) => (el.disabled = false));
  }
}
function ids(q) {
  return q.map((x) => [x.i, x.h]);
}
function parseRange(rr) {
  const m = range.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
  if (!m || +m[1] > +(m[2] ?? m[1]) || !rr[+(m[2] ?? m[1])])
    throw Error("Укажи номера сообщений, например 2-9");
  return rr.slice(+m[1], +(m[2] ?? m[1]) + 1);
}
const identity = (x) =>
  hash(JSON.stringify([x.text, x.people, x.date, x.src, x.cat]));
const duplicateId = (x) =>
  JSON.stringify([...new Set(names(x.people).map(personKey))].sort()) +
  "|" +
  key(x.text);
const today = () => new Date().toLocaleDateString("sv-SE");
const belongs = (x) =>
  !person || names(x.people).some((n) => personKey(n) === person);
function peoplePanel(d) {
  const people = directory(d.items);
  if (!people.some((p) => p.id === person)) person = "";
  return `<label class="vmPeople">Персонажи<select id="person"><option value="">Все записи</option>${people.map((p) => `<option value="${esc(p.id)}" ${p.id === person ? "selected" : ""}>${esc(p.label)} · ${p.count}</option>`).join("")}</select></label>`;
}
function cards() {
  const d = get(),
    rr = rows();
  const order = ["Личное", "Кто знает", "Открыто", "Хроника", "Мир", "Архив"];
  $("list").innerHTML =
    d.items
      .map((x, i) => ({ x, i }))
      .reverse()
      .filter(
        ({ x }) =>
          belongs(x) &&
          (!filter ||
            filter === x.cat ||
            (filter === "Проверка" && !x.ok) ||
            (filter === "Закреплено" && x.pin) ||
            (filter === "Изменились источники" && !valid(x, rr))) &&
          [x.date, x.people, x.text]
            .join(" ")
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .sort((a, b) =>
        person ? order.indexOf(a.x.cat) - order.indexOf(b.x.cat) : 0,
      )
      .map(
        ({ x, i }, j, list) =>
          `${person && list[j - 1]?.x.cat !== x.cat ? `<h3 class="vmGroup">${esc(x.cat)}</h3>` : ""}<article><small>${x.localPin ? "★ В сцене · " : x.pin ? "★ " : ""}${esc([x.cat, x.date, x.people].filter(Boolean).join(" · "))}</small>
 <p>${esc(x.text)}</p>${x.prior && !x.ok ? `<small>Раньше · ${esc(x.prior.text)}</small>${btn("replace" + i, "Принять и убрать старое в архив")}` : ""}${!valid(x, rr) ? "<b>Источник изменён · исключено</b>" : !x.ok ? "<b>" + esc(x.warning || "Черновик") + "</b>" : ""}
 <div>${btn("edit" + i, "Открыть")}${!x.ok && !x.prior && valid(x, rr) ? btn("yes" + i, "Принять", "hot") : ""}${btn("merge" + i, "Объединить")}${btn("drop" + i, "Удалить")}</div></article>`,
      )
      .join("") || "<p>Здесь пока нет записей.</p>";
}
function render() {
  if (!active() || stamp !== chat()) {
    dialog.close();
    return;
  }
  const d = get(),
    rr = rows(),
    q = pending(d, rr.slice(d.start || 0)),
    drafts = d.items.filter((x) => !x.ok).length,
    output = inject(d, rr);
  let body = "";
  if (tab === 0)
    body = `<article class="vmStatus">
<div class="vmState"><span class="${d.mode ? "vmOn" : ""}">${d.mode ? "Память включена" : "Наблюдение"}</span><small>${d.pause ? "Ошибка" : d.stopped ? "На паузе" : d.auto ? "Авторазбор" : "Вручную"}</small></div>
<p>${d.pause ? esc(d.pause) : d.auto ? (d.trust ? "Обычные записи сохраняются сами. Спорные ждут проверки." : "Новые записи ждут твоего подтверждения.") : d.mode ? "Принятые записи доступны в игре." : "Записи пока не передаются в игру."}</p>
${d.mode && (d.pause || d.stopped) ? btn("resume", "Продолжить авторазбор", "hot") : d.auto && d.mode ? btn("stop", "Приостановить авторазбор") : btn("easy", "✧ Включить автопамять", "hot")}
${!d.auto || d.pause ? "<small>Только для этого чата. Разборы расходуют токены API.</small>" : ""}</article>
<article class="vmQueue"><small>${d.economy ? "Экономный режим · " : ""}Авторазборов сегодня в чате: ${allowance(d, today()).used}${d.limit ? " из " + d.limit : ""}${allowance(d, today()).blocked ? " · до завтра только вручную" : ""}</small><div class="vmCounts"><div><strong>${q.length}</strong>в очереди</div><div><strong>${drafts}</strong>на проверке</div></div>
${batch(q).length ? btn("run", "Разобрать " + batch(q).length + " сообщ.") : ""}
${drafts ? btn("review", "Проверить записи", "hot") : ""}
${q.length ? "<small>Один запрос на разбор. Скрытые сообщения пропускаются.</small>" : ""}</article>
 <article><h3>Запомнить и скрыть</h3>${d.hiddenBatch ? btn("restore", "Вернуть последние скрытые") : ""}
 <p>Выбери сообщения автоматически или введи номера (0–${rr.length - 1}). Перед скрытием я спрошу тебя.</p>
 ${btn("suggest", "Выбрать старые сообщения")}<div class="vmRange"><input id="range" aria-label="Номера сообщений" placeholder="Например, 0-7" value="${esc(range)}">${btn("preview", "Показать")}</div>
 <div id="preview"></div></article>
 <small>Для игры достаточно включить автопамять. Любую запись можно исправить на вкладке «Память». Штатный Summary лучше приостановить.</small>`;
  if (tab === 1)
    body = `${peoplePanel(d)}<input id="search" value="${esc(search)}" placeholder="Имя, дата или слова"><select id="filter">${options(["Все", "Проверка", "Закреплено", "Изменились источники", ...cats], filter)}</select>${btn("new", "＋ Запись")}${btn("accept", "Принять черновики")}<div id="list"></div>`;
  if (tab === 2)
    body = `<article><h3>Что получает модель · ${output.length} знаков</h3><p>${esc(output) || "Ничего"}</p></article><article><h3>Расход на разборы</h3><p>${d.stats?.calls || 0} ответов · ${d.stats?.reported || 0} с данными о токенах</p><p>${d.stats?.input || 0} входящих · ${d.stats?.output || 0} исходящих</p><small>С версии 0.3. Только по отчётам API. Без обычных ответов игры. Если провайдер не прислал расход, ноль не означает бесплатный запрос.</small></article><h3>История действий</h3>${btn("undo", "Отменить правку записей")}<p>${esc(d.log.join("\n\n"))}</p>`;
  if (tab === 3)
    body = `<article><h3>Только для этого чата</h3>
 <label><input id="use" type="checkbox" ${d.mode ? "checked" : ""}> Передавать принятые записи модели</label>
 <label><input id="auto" type="checkbox" ${d.auto ? "checked" : ""}> Авторазбор через Main API</label>
 <small>Расходует API. После ответа проверяет смену дня, места и отношений. От 4 сообщений для важных перемен, страховка на 24 или 11 500 знаках. При выключенном автопринятии все записи ждут проверки. При ошибке остановится.</small>
 <label><input id="economy" type="checkbox" ${d.economy ? "checked" : ""}> Экономный режим</label><small>До 1100 знаков памяти + инструкция. До двух обычных записей на персонажа. Бытовые сцены копятся дольше.</small>
 <label>Авторазборов в сутки на чат<input type="number" id="limit" inputmode="numeric" min="0" max="999" value="${d.limit || 0}"></label><small>0 — без ограничения. Ручные разборы и токены игры сюда не входят. Остаток очереди сохранится.</small>
 <label><input id="trust" type="checkbox" ${d.trust ? "checked" : ""}> Принимать обычные записи автоматически</label>
<label><input type="checkbox" id="history" ${d.start ? "" : "checked"}> Разобрать и старую историю при авторазборе</label><label>Бюджет записей в знаках<input id="budget" type="number" min="500" max="8000" value="${d.budget}"></label>
 ${btn("settings", "Сохранить и снять паузу", "hot")}</article>
 <article><h3>Копия записей</h3>${btn("export", "Скачать JSON")}<label>Добавить из JSON как черновики<input type="file" id="file" accept=".json"></label>${btn("import", "Загрузить")}</article>
 <small>Звезда повышает приоритет. Архив и изменённые источники исключены. Скрытие глазиком оставляет уже сохранённые факты. Для исключения из канона удали запись. Повторный разбор доступен через диапазон.</small>`;
  dialog.innerHTML = `<header><div class="vmTitle"><strong>✧ Velvet Memory</strong><span class="vmVersion">v${VERSION}</span></div><button type="button" aria-label="Закрыть" data-act="close">×</button></header><nav aria-label="Разделы памяти">${["Обзор", "Память", "Журнал", "Настройки"].map((x, i) => btn("tab" + i, x, i === tab ? "hot" : "")).join("")}</nav><section id="msg">${esc(busy ? "Идёт обработка…" : notice)}</section><main>${body}</main>`;
  dialog
    .querySelectorAll("nav button")
    .forEach((el, i) => el.setAttribute("aria-pressed", String(i === tab)));
  if (tab === 1) {
    cards();
    $("person").onchange = (e) => {
      person = e.target.value;
      search = "";
      $("search").value = "";
      cards();
    };
    $("search").oninput = (e) => {
      search = e.target.value;
      cards();
    };
    $("filter").onchange = (e) => {
      filter = e.target.value;
      cards();
    };
  }
  if (tab === 0)
    $("range").oninput = (e) => {
      range = e.target.value;
      $("preview").innerHTML = "";
    };
  dialog.scrollTop = 0;
}
function edit(i) {
  const x = get().items[i] || {
      src: [],
      people: directory(get().items).find((p) => p.id === person)?.label || "",
      cat: person ? "Личное" : "Хроника",
    },
    rr = rows();
  selected = i;
  editing = true;
  dialog.querySelector("main").innerHTML =
    `<select id="cat">${options(cats, x.cat)}</select>
 <input id="date" placeholder="Дата в игре" value="${esc(x.date)}"><input id="people" placeholder="Имена через запятую" value="${esc(x.people)}">
 <textarea rows="6" maxlength="800" id="text" placeholder="Что запомнить?">${esc(x.text)}</textarea>
 <label>Когда подсказывать модели<select id="pin"><option value="normal">По ситуации</option><option value="scene" ${x.localPin ? "selected" : ""}>★ Только с персонажем</option><option value="always" ${x.pin && !x.localPin ? "selected" : ""}>★ Во всех сценах</option></select></label><small>«Только с персонажем» ждёт хотя бы одно из указанных имён в последней шапке. Звезда повышает приоритет в пределах бюджета.</small>
 ${btn("store", "Сохранить и принять", "hot")}${btn("back", "Назад")}
 ${x.src.map(([j, h]) => `<details><summary>Источник #${j}</summary><p>${rr[j]?.h === h ? esc(rr[j].t) : "Сообщение изменено или удалено"}</p></details>`).join("")}`;
}
function snapshot(d) {
  d.prev = structuredClone(d.items);
}
async function run(q, reason, automatic = false) {
  if (busy || playing) throw Error("Дождись завершения ответа");
  const d = get(),
    id = chat(),
    part = batch(q);
  if (ctx().streamingProcessor && ctx().streamingProcessor.isFinished === false)
    throw Error("Дождись конца генерации");
  if (!part.length)
    throw Error(
      q.length
        ? "Первое сообщение длиннее 15 500 знаков. Добавь запись вручную."
        : "Нет новых видимых сообщений",
    );
  busy = true;
  if (dialog.open && !editing) render();
  try {
    if (automatic) {
      const date = today(),
        state = allowance(d, date);
      if (state.blocked) return;
      d.meter = { date, count: state.used + 1 };
      await ctx().saveMetadata();
      if (
        get() !== d ||
        chat() !== id ||
        playing ||
        !d.auto ||
        !valid({ src: ids(part) }, rows()) ||
        part.some((r) => ctx().chat[r.i]?.is_system)
      )
        return;
    }
    const before = rows();
    const payload = request(d, before, part);
    const params = {
      prompt: JSON.stringify(payload),
      systemPrompt: instruction,
      responseLength: 1800,
      trimNames: false,
    };
    const c = ctx();
    let raw, usage;
    if (
      c.mainApi === "openai" &&
      c.generateRawData &&
      c.extractMessageFromData
    ) {
      const result = await c.generateRawData(params);
      usage = result?.usage;
      raw = c.extractMessageFromData(result, c.mainApi);
    } else raw = await c.generateRaw(params);
    const rr = rows();
    if (chat() !== id || get() !== d) return;
    const stats = (d.stats ??= { calls: 0, reported: 0, input: 0, output: 0 });
    stats.calls++;
    const input = usage?.prompt_tokens ?? usage?.input_tokens,
      output = usage?.completion_tokens ?? usage?.output_tokens;
    const metered = Number.isFinite(input) && Number.isFinite(output);
    if (metered) {
      stats.input += input;
      stats.output += output;
      stats.reported++;
    }
    if (
      playing ||
      !valid({ src: ids(part) }, rr) ||
      part.some((r) => rr[r.i].hidden)
    ) {
      log(d, "Изменилась сцена. Разбор отброшен.");
      return;
    }
    if (typeof raw !== "string") throw Error("Модель не вернула текст");
    const notes = decode(
        raw.replace(/^\s*<think>[\s\S]*?<\/think>/i, ""),
        part,
      ),
      seen = new Set(
        d.items.filter((r) => valid(r, rr)).map((x) => duplicateId(x)),
      );
    let count = 0;
    for (const x of notes) {
      if (seen.has(duplicateId(x))) continue;
      x.date ||=
        rr
          .slice(0, x.src[0][0] + 1)
          .reverse()
          .find((r) => r.date && !r.hidden)?.date || "";
      const old = payload.known.find(([n]) => n === x.related);
      if (old) {
        x.prior = { id: identity(d.items[old[0]]), text: old[2] };
      }
      const warning =
        x.related !== null
          ? "Проверь изменение прежнего факта"
          : review(x, d.items.slice(-80));
      const item = { ...x, warning, ok: !!d.trust && !warning };
      d.items.push(item);
      if (d.prev) d.prev.push(structuredClone(item));
      seen.add(duplicateId(x));
      count++;
    }
    for (const r of part) d.done[r.i] = r.h;
    await save(
      reason +
        " · #" +
        part[0].i +
        "–" +
        part.at(-1).i +
        " · новых записей " +
        count +
        (metered ? " · токены " + input + " → " + output : ""),
    );
  } catch (e) {
    if (chat() === id && get() === d) {
      d.pause = String(e.message).slice(0, 160);
      await save("Разбор не сохранён · " + d.pause);
    }
  } finally {
    busy = false;
    if (dialog.open && !editing) render();
  }
}
let previewHash = "";
function download(d) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify({ version: 1, items: d.items }, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "Velvet-" + Date.now() + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function action(a) {
  if (a === "close") {
    dialog.close();
    return;
  }
  if (!active() || stamp !== chat()) return dialog.close();
  if (busy) throw Error("Дождись завершения разбора");
  const d = get(),
    rr = rows(),
    i = Number(a.match(/\d+$/)?.[0]);
  if (a.startsWith("tab") || a === "review" || a === "back") {
    editing = false;
    if (a !== "back") person = "";
    tab = a === "review" ? 1 : a === "back" ? 1 : i;
    filter = a === "review" ? "Проверка" : "";
    search = "";
    notice = "";
    render();
    return;
  }
  if (a === "new" || a.startsWith("edit")) return edit(a === "new" ? -1 : i);
  if (a === "export") return download(d);
  if (playing) throw Error("Дождись ответа в игре");
  if (a === "restore") {
    const src = d.hiddenBatch;
    if (
      !src?.length ||
      !valid({ src }, rr) ||
      !src.every(([j]) => rr[j].hidden)
    )
      throw Error("Сообщения изменились. Проверь их вручную.");
    const first = src[0][0],
      last = src.at(-1)[0];
    if (
      !src.every(([j], k) => Number.isInteger(j) && j === first + k) ||
      !confirm("Вернуть в контекст #" + first + "–" + last + "?")
    )
      return;
    await ctx().executeSlashCommandsWithOptions(
      "/unhide " + first + "-" + last,
    );
    if (get() !== d || src.some(([j]) => ctx().chat[j]?.is_system))
      throw Error("Проверь видимость сообщений");
    delete d.hiddenBatch;
    await save("Сообщения возвращены");
    render();
    return;
  }
  if (a.startsWith("replace")) {
    const x = d.items[i],
      old = d.items.find((y) => identity(y) === x.prior?.id);
    if (!old || !valid(old, rr) || !valid(x, rr))
      throw Error("Старая запись или источник изменены. Проверь вручную.");
    if (!confirm("Убрать прежний факт в архив и принять новый?")) return;
    snapshot(d);
    old.cat = "Архив";
    x.ok = true;
    await save("Прежний факт в архиве");
    render();
    return;
  }
  if (a === "resume") {
    d.auto = true;
    d.stopped = false;
    d.pause = "";
    await save("Авторазбор продолжится после ответа");
    render();
    return;
  }
  if (a === "easy") {
    if (
      !confirm(
        "Включить автопамять в этом чате? Она начнёт с последних 12 сообщений и будет отправлять сцены текущей модели за счёт API. Обычные записи попадут в игру сразу, спорные можно проверить. Скрытия без тебя не будет.",
      )
    )
      return;
    d.start = Math.max(0, rr.length - 12);
    d.auto = d.trust = true;
    d.stopped = false;
    d.mode = 1;
    d.pause = "";
    await save(
      "Автопамять включена. Первый разбор — после подходящего ответа.",
    );
    render();
    return;
  }
  if (a === "stop") {
    d.auto = false;
    d.stopped = true;
    await save("Разбор на паузе. Принятые записи остаются в игре.");
    render();
    return;
  }
  if (a === "suggest") {
    const start = rr.findIndex((x) => !x.hidden && x.t);
    if (start < 0 || start >= rr.length - 5)
      throw Error(
        "Оставим пять последних сообщений в чате. Пока скрывать нечего.",
      );
    let end = start;
    while (
      end < rr.length - 6 &&
      end - start < 11 &&
      !rr[end + 1].hidden &&
      rr[end + 1].t
    )
      end++;
    range = start + "-" + end;
    $("range").value = range;
    return action("preview");
  }
  if (a === "run") return run(pending(d, rr.slice(d.start || 0)), "Вручную");
  if (["preview", "part", "hide", "again"].includes(a)) {
    const r = parseRange(rr),
      q = pending(d, r),
      last = r.at(-1).i;
    const fingerprint = JSON.stringify(r.map((x) => [x.h, x.hidden]));
    if (a === "preview") {
      previewHash = fingerprint;
      $("preview").innerHTML =
        `<p>Видимых без разбора: ${q.length}</p>${d.items
          .filter((x) => x.src.some(([j]) => j >= r[0].i && j <= last))
          .map(
            (x) =>
              `<small>${!valid(x, rr) ? "Изменён источник" : !x.ok ? "Проверить" : esc(x.cat)} · ${esc(x.text)}</small>`,
          )
          .join(
            "",
          )}${btn("part", "Разобрать новые")}${btn("again", "Разобрать заново")}${btn("hide", "Скрыть после проверки", "hot")}` +
        r
          .map(
            (x) =>
              `<details><summary>#${x.i} · ${x.hidden ? "скрыто" : d.done[x.i] === x.h ? "проверено моделью" : "без разбора"} · ${esc(x.t.slice(0, 55))}</summary><p>${esc(x.t)}</p></details>`,
          )
          .join("");
      return;
    }
    if (previewHash !== fingerprint)
      throw Error("Диапазон изменился. Нажми «Показать»");
    if (a !== "hide")
      return run(
        a === "again" ? r.filter((x) => !x.hidden && x.t) : q,
        "Диапазон",
      );
    if (
      !d.mode ||
      q.length ||
      last >= rr.length - 1 ||
      r.some((x) => x.hidden || !x.t)
    )
      throw Error(
        "Включи память, проверь разбор и выбери только видимые сообщения, кроме последнего",
      );
    const related = d.items.filter((x) =>
      x.src.some(([j]) => j >= r[0].i && j <= last),
    );
    if (
      !related.length ||
      related.some((x) => !x.ok || !valid(x, rr)) ||
      !related.some((x) => x.cat !== "Архив")
    )
      throw Error(
        "Нужны принятые записи из диапазона без черновиков и устаревших источников",
      );
    await ctx().saveMetadata();
    if (
      playing ||
      chat() !== stamp ||
      get() !== d ||
      !valid({ src: ids(r) }, rows()) ||
      r.some((x) => ctx().chat[x.i]?.is_system)
    )
      throw Error("Чат изменился");
    download(d);
    if (
      !confirm(
        "Проверь, что JSON скачан и записи полны. Скрыть #" +
          r[0].i +
          "–" +
          last +
          "? Модель может упустить детали.",
      )
    )
      return;
    await ctx().executeSlashCommandsWithOptions("/hide " + r[0].i + "-" + last);
    if (get() !== d || r.some((x) => !ctx().chat[x.i]?.is_system))
      throw Error("Проверь скрытие в чате");
    d.hiddenBatch = ids(r);
    await save(
      "Скрыты #" +
        r[0].i +
        "–" +
        last +
        " · возврат через /unhide " +
        r[0].i +
        "-" +
        last,
    );
  } else if (a === "settings") {
    d.mode = +$("use").checked;
    d.auto = $("auto").checked;
    d.economy = $("economy").checked;
    d.limit = Math.min(
      999,
      Math.max(0, Math.floor(Number($("limit").value) || 0)),
    );
    d.stopped = false;
    d.trust = $("trust").checked;
    d.start = $("history").checked ? 0 : d.start || Math.max(0, rr.length - 12);
    d.budget = Math.max(500, Math.min(8000, Number($("budget").value) || 2400));
    d.pause = "";
    await save("Настройки сохранены");
  } else if (a === "store") {
    const old = d.items[selected],
      text = $("text").value.trim();
    if (!text) throw Error("Заполни текст");
    if ($("pin").value === "scene" && !names($("people").value).length)
      throw Error("Укажи имя для привязки к сцене");
    if (
      old &&
      !valid(old, rr) &&
      !confirm("Источник изменился. Оставить запись как ручную без ссылки?")
    )
      return;
    snapshot(d);
    const item = {
      text,
      people: $("people").value,
      date: $("date").value,
      cat: $("cat").value,
      pin: $("pin").value !== "normal",
      localPin: $("pin").value === "scene",
      ok: true,
      src: old && valid(old, rr) ? old.src : [],
    };
    if (old) d.items[selected] = item;
    else d.items.push(item);
    editing = false;
    filter = search = "";
    await save("Запись принята");
  } else if (a === "import") {
    const file = $("file").files[0];
    if (!file || file.size > 4000000) throw Error("Выбери JSON до 4 МБ");
    const o = JSON.parse(await file.text());
    if (
      get() !== d ||
      o.version !== 1 ||
      !Array.isArray(o.items) ||
      o.items.length > 5000
    )
      throw Error("Неподходящий файл или чат");
    const seen = new Set(d.items.map((x) => duplicateId(x))),
      add = [];
    for (const x of o.items) {
      if (
        !cats.includes(x.cat) ||
        !["text", "date", "people"].every(
          (k) => typeof x[k] === "string" && x[k].length <= 800,
        )
      )
        throw Error("Неверные поля");
      if (!seen.has(duplicateId(x))) {
        add.push({
          text: x.text,
          cat: x.cat,
          date: x.date,
          people: x.people,
          pin: !!x.pin,
          localPin: !!x.localPin,
          ok: false,
          src: [],
        });
        seen.add(duplicateId(x));
      }
    }
    snapshot(d);
    d.items.push(...add);
    await save("Добавлено без привязки к сообщениям: " + add.length);
  } else if (a.startsWith("merge")) {
    const x = d.items[i];
    if (!valid(x, rr)) throw Error("Проверь источник");
    const list = d.items
      .map((r, j) => ({ r, j }))
      .filter(({ r, j }) => j !== i && valid(r, rr) && r.cat !== "Архив")
      .reverse();
    if (!list.length) throw Error("Нет других активных записей");
    dialog.querySelector("main").innerHTML =
      `<p>${esc(x.text)}</p>${x.prior && !x.ok ? `<small>Раньше · ${esc(x.prior.text)}</small>${btn("replace" + i, "Принять и убрать старое в архив")}` : ""}<select id="target">${list.map(({ r, j }) => `<option value="${j}">${esc(r.text.slice(0, 90))}</option>`).join("")}</select><textarea id="combined" rows="7" maxlength="800"></textarea>${btn("combine" + i, "Объединить в черновик", "hot")}${btn("back", "Назад")}`;
    const fill = () => {
      $("combined").value = x.text + " " + d.items[+$("target").value].text;
    };
    $("target").onchange = fill;
    fill();
    editing = true;
    return;
  } else if (a.startsWith("combine")) {
    const j = +$("target").value,
      x = d.items[i],
      y = d.items[j],
      text = $("combined").value.trim();
    if (!text || text.length > 800 || ![x, y].every((r) => valid(r, rr)))
      throw Error("Проверь источники и объём (до 800 знаков)");
    snapshot(d);
    d.items[i] = {
      ...x,
      text,
      people: [
        ...new Set(
          (x.people + "," + y.people)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ].join(", "),
      src: [...new Map([...x.src, ...y.src])],
      pin: x.pin || y.pin,
      localPin: !!(x.localPin || y.localPin),
      ok: false,
    };
    d.items.splice(j, 1);
    editing = false;
    filter = "Проверка";
    search = "";
    await save("Объединено. Проверь дату и категорию первой записи");
  } else if (a === "undo") {
    if (!d.prev) throw Error("Нет сохранённой правки");
    d.items = d.prev;
    delete d.prev;
    await save("Восстановлены записи до правки");
  } else if (a === "accept") {
    if (
      !confirm(
        "Принять обычные черновики выбранного персонажа или всего чата, если никто не выбран? Спорные останутся на проверке.",
      )
    )
      return;
    snapshot(d);
    d.items.forEach((x) => {
      if (belongs(x) && !x.warning && !x.prior && valid(x, rr)) x.ok = true;
    });
    await save("Обычные черновики приняты");
  } else if (a.startsWith("yes") || a.startsWith("drop")) {
    if (a.startsWith("drop") && !confirm("Удалить эту запись из памяти?"))
      return;
    snapshot(d);
    if (a.startsWith("yes")) {
      if (!valid(d.items[i], rr)) throw Error("Источник изменён");
      d.items[i].ok = true;
    } else d.items.splice(i, 1);
    await save("Память изменена");
  }
  render();
}
dialog.onclick = (e) => {
  const a = e.target.dataset.act;
  if (a)
    action(a).catch((e) => {
      $("msg").textContent = e.message;
      dialog.scrollTop = 0;
    });
};
function init() {
  mount();
  const c = ctx(),
    on = (n, f) => {
      if (c.eventTypes[n]) c.eventSource.on(c.eventTypes[n], f);
    };
  on("CHAT_CHANGED", () => {
    clearTimeout(timer);
    playing = false;
    dialog.close();
    reset();
    refresh();
  });
  on("GENERATION_STARTED", (_t, _o, dry) => {
    if (dry) return;
    playing = true;
    clearTimeout(timer);
    refresh();
  });
  for (const n of [
    "MESSAGE_SWIPED",
    "MESSAGE_DELETED",
    "MESSAGE_EDITED",
    "MESSAGE_UPDATED",
    "MESSAGE_RECEIVED",
    "MESSAGE_SENT",
  ])
    on(n, refresh);
  on("GENERATION_STOPPED", () => {
    playing = false;
    clearTimeout(timer);
  });
  on("GENERATION_ENDED", () => {
    playing = false;
    refresh();
    clearTimeout(timer);
    const id = chat();
    timer = setTimeout(() => {
      if (!active() || chat() !== id || busy || playing || dialog.open) return;
      const d = ctx().chatMetadata[K];
      if (!d?.auto || d.pause || allowance(d, today()).blocked) return;
      const rr = rows();
      if (!d.auto || d.pause || rr.at(-1)?.hidden || ctx().chat.at(-1)?.is_user)
        return;
      const q = pending(d, rr.slice(d.start || 0)),
        why = cause(q, d.economy);
      if (why && q.length && q.at(-1).i === rr.length - 1)
        run(q, why, true).catch((e) => {
          d.pause = e.message;
          refresh();
        });
    }, 2300);
  });
  reset();
  refresh();
}
init();
