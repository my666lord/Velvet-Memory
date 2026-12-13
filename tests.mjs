import assert from "node:assert/strict";
import {
  cause,
  decode,
  fresh,
  inject,
  request,
  row,
  valid,
  review,
} from "./core.js";
const msg = (i, loc = "Салун", tier = 5, text = "Тихий разговор") =>
  row(
    {
      mes: `**Пн, 12 мая, весна • 18:20 • Дождь • ${loc} • Шарлотта, Шейн**
<details>◆ Отношения
Себастиан: [P] S T${tier} +8
◆ Персонаж
Баланс 123</details>
${text}`,
    },
    i,
  );
const scene = Array.from({ length: 24 }, (_, i) => msg(i));
assert.equal(scene[0].date, "12 мая");
assert.equal(scene[0].place, "Салун");
assert.equal(scene[0].who[1], "Шейн");
assert(!scene[0].t.includes("Баланс"));
assert(!cause(scene.slice(0, 18)));
assert(cause(scene));
assert(cause([...scene.slice(0, 3), msg(3, "Салун", 4)]));
assert(
  cause([...scene.slice(0, 3), msg(3, "Дом", 5, "Шейн признался в обмане")]),
);
assert(!cause(scene.slice(0, 10).map((_, i) => msg(i, "Улица " + i))));
const d = { ...fresh(), mode: 1 };
const x = {
  cat: "Личное",
  ok: true,
  people: "Себастиан",
  text: "Доверил тайну о переезде",
  src: [[0, scene[0].h]],
};
d.items = [x];
assert.equal(inject(d, scene), "");
for (const name of ["Себастианом", "Себастиана", "Себастиану"]) {
  const rr = [...scene, row({ mes: "Встреча с " + name }, 24)];
  assert(inject(d, rr).includes(x.text));
  assert(
    !inject(
      d,
      [...rr, row({ mes: "другое" }, 25)].map((r, i) =>
        i === 0 ? msg(0, "Дом") : r,
      ),
    ),
  );
}
assert(!valid(x, [msg(0, "Дом")]));
assert(valid(x, [{ ...scene[0], hidden: true }]));
assert(!inject(d, scene).includes("Баланс"));
assert(review({ ...x, text: "Он доверил тайну о переезде вчера" }, [x]));
assert.throws(() => decode('{"notes":[{"ids":[888]}]}', scene));
assert.equal(decode('{"notes":[]}', scene).length, 0);
const data = request(d, scene, scene.slice(0, 4));
assert(!JSON.stringify(data).includes("Баланс"));
assert(!data.messages[1][2].includes("Салун"));
assert.equal(data.known.length, 0);
assert(!inject({ ...d, mode: 0 }, scene));
console.log("Velvet Memory regression checks passed");
import { directory, allowance } from "./core.js";
assert.equal(
  directory([{ people: "Шейн, Эмили, шейн" }, { people: "Эмили" }]).find(
    (p) => p.label === "Эмили",
  ).count,
  2,
);
assert(allowance({ limit: 2, meter: { date: "a", count: 2 } }, "a").blocked);
assert(!allowance({ limit: 2, meter: { date: "a", count: 2 } }, "b").blocked);
const scoped = { ...x, localPin: true, pin: true, people: "Шейн, Эмили" };
d.items = [scoped];
assert(inject(d, scene).includes(scoped.text));
const alone = [
  ...scene,
  row(
    {
      mes: "**Пн, 12 мая, весна • 18:20 • Ясно • Дом • Шарлотта**\nШарлотта вспомнила Шейна.",
    },
    24,
  ),
];
assert(!inject(d, alone).includes(scoped.text));
assert(!request(d, alone, alone.slice(-2)).known.length);
d.items = Array.from({ length: 6 }, (_, i) => ({
  ...x,
  people: "Шейн",
  text: "Запись " + i,
}));
assert.equal(
  inject({ ...d, economy: true }, scene).split("Запись").length - 1,
  2,
);
assert.equal(inject(d, scene).split("Запись").length - 1, 3);
assert.equal(
  request({ ...d, economy: true }, scene, scene.slice(-4)).known.length,
  3,
);
console.log("Character filters, scoped priority, limits and economy passed");
