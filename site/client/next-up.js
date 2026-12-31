// 首頁最上面的「接著學」：上次那門課的下一個單元。沒有進度、或那門課已經全部完成時不顯示。
// 建置時打包成行內腳本，接在卡片後面執行（lib/bundle.mjs 的 inlineScript）：放在 ac.js 裡會晚一拍才出現，把整頁往下推。
import { summary, nextUnit, lastCourse, onProgressChange } from './progress-store.js';

function paint(box, courses) {
  const course = lastCourse(courses.map((c) => ({ ...c, units: c.units.map(([id]) => id) })));
  const next = course && nextUnit(course.id, course.units);
  box.hidden = !next;
  if (!next) return;
  const { done, total } = summary(course.id, course.units);
  box.querySelector('a').href = `${course.url}${next}/`;
  box.querySelector('.next-up__unit').textContent = courses.find((c) => c.id === course.id).units.find(([id]) => id === next)[1];
  box.querySelector('.next-up__course').textContent = course.title;
  box.querySelector('.next-up__count').textContent = `已完成 ${done}／${total}`;
}

try {
  const box = document.querySelector('[data-next-up]');
  const courses = JSON.parse(box.querySelector('[data-next-up-courses]').textContent);
  paint(box, courses);
  onProgressChange(() => paint(box, courses));
} catch (err) { console.warn('[agentclass]', err); }
