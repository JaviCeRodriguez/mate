import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, agents, home, run, theme } from "herdr";
import { rememberFinished, sessions } from "./model.js";

const LABELS = [
  ["attention", "Necesitan atención"],
  ["active", "En curso"],
  ["finished", "Finalizadas"],
  ["archived", "Archivadas"],
];

export default class MateInbox extends View {
  init() {
    try { this.finished = JSON.parse(localStorage.getItem("finished") || "{}"); }
    catch { this.finished = {}; }
    if (!this.finished || typeof this.finished !== "object" || Array.isArray(this.finished)) this.finished = {};
    this.archivedOpen = localStorage.getItem("archived.open") === "true";
  }

  select(row) {
    if (row.section === "archived") run("tab.unsettle", { id: row.id });
    run("space.select", { id: row.spaceId });
    run("tab.select", { id: row.id });
  }

  archive(row) {
    run(row.section === "archived" ? "tab.unsettle" : "tab.settle", { id: row.id });
  }

  section(key, title, rows, t) {
    const archived = key === "archived";
    return v_flex().id(`inbox-${key}`).flex_none()
      .child(h_flex().id(`inbox-head-${key}`).h(32).px(12).items_center().gap(6)
        .when(archived, (el) => el.cursor_pointer().on_click((_event, cx) => {
          this.archivedOpen = !this.archivedOpen;
          localStorage.setItem("archived.open", String(this.archivedOpen));
          cx.notify();
        }))
        .child(div().font_semibold().text_size(11).text_color(t.muted).child(`${title} · ${rows.length}`))
        .when(archived, (el) => el.child(div().text_color(t.dim).child(this.archivedOpen ? "⌄" : "›"))))
      .when(!archived || this.archivedOpen, (el) => el.children(rows.map((row) => this.card(row, t))));
  }

  card(row, t) {
    const color = row.status === "blocked" ? t.blocked : row.status === "working" ? t.working
      : row.section === "finished" ? t.done : t.muted;
    const action = row.section === "archived" ? "Restaurar" : "Archivar";
    return v_flex().id(`inbox-row-${row.id}`).h(68).px(12).py(7).gap(3).flex_none().w_full()
      .when(row.selected, (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover)).cursor_pointer().on_click(() => this.select(row))
      .child(h_flex().items_center().gap(7)
        .child(div().size(7).rounded(4).bg(color).flex_none())
        .child(div().flex_1().min_w(0).truncate().font_semibold().text_size(12).text_color(t.foreground).child(row.project))
        .child(div().id(`inbox-action-${row.id}`).flex_none().text_size(10).text_color(t.accent).cursor_pointer()
          .on_click((_event, cx) => { cx.stop_propagation(); this.archive(row); }).child(action)))
      .child(div().pl(14).truncate().text_size(11).text_color(t.foreground).child(row.title))
      .child(div().pl(14).truncate().text_size(10).text_color(color)
        .child(`${row.state}${row.branch ? ` · ${row.branch}` : ""}${row.machine ? ` · ${row.machine}` : ""}`));
  }

  render() {
    const all = spaces();
    const next = rememberFinished(all, this.finished);
    if (JSON.stringify(next) !== JSON.stringify(this.finished)) {
      this.finished = next;
      localStorage.setItem("finished", JSON.stringify(next));
    }
    const groups = sessions(all, agents(), this.finished, home());
    const t = theme();
    const total = Object.values(groups).reduce((count, rows) => count + rows.length, 0);
    return v_flex().id("mate-inbox").size_full().min_h(0).bg(t.chrome).text_color(t.foreground)
      .child(h_flex().h(38).px(12).items_center().border_b(1).border_color(t.border)
        .child(div().font_semibold().text_size(13).child("Sesiones"))
        .child(div().flex_1())
        .child(div().text_size(11).text_color(t.muted).child(String(total))))
      .child(v_flex().id("inbox-list").flex_1().min_h(0).overflow_y_scrollbar().py(5)
        .when(total === 0, (el) => el.child(div().p(12).text_size(11).text_color(t.muted).child("Todavía no hay sesiones.")))
        .children(LABELS.map(([key, title]) => this.section(key, title, groups[key], t))));
  }
}
