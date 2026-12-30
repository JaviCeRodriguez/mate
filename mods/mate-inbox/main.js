import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { spaces, agents, panes, home, run, theme, setShared, openOverlay } from "herdr";
import { rememberFinished, sessions, filterSessions } from "./model.js";
import { tabTitle } from "./tab-title.js";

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
    this.search = InputState.new({ placeholder: "Buscar sesiones…" });
    this.search.on("change", (_event, cx) => cx.notify());
    this.projectFilter = null;
    this.filterOpen = false;
  }

  select(row) {
    if (row.section === "archived") run("tab.unsettle", { id: row.id });
    run("space.select", { id: row.spaceId });
    run("tab.select", { id: row.id });
    setShared("mate.last-project", row.spaceId);
  }

  archive(row) {
    run(row.section === "archived" ? "tab.unsettle" : "tab.settle", { id: row.id });
  }

  close(row) {
    if (row.draft) openOverlay({ mod: "mate-tabbar", kind: "dialog", width: 360, height: 166,
      props: { mode: "confirm-close", tab: row.id, title: row.title } });
    else run("tab.close", { id: row.id });
  }

  section(key, title, rows, t) {
    const archived = key === "archived";
    return v_flex().id(`inbox-${key}`).flex_none()
      .child(h_flex().id(`inbox-head-${key}`).h(34).px(14).items_center().gap(6)
        .when(archived, (el) => el.cursor_pointer().on_click((_event, cx) => {
          this.archivedOpen = !this.archivedOpen;
          localStorage.setItem("archived.open", String(this.archivedOpen));
          cx.notify();
        }))
        .child(div().font_semibold().text_size(11).text_color(t.muted).child(title))
        .child(div().text_size(10).text_color(t.dim).child(String(rows.length)))
        .child(div().flex_1())
        .when(archived, (el) => el.child(div().text_size(12).text_color(t.dim).child(this.archivedOpen ? "⌄" : "›"))))
      .when(!archived || this.archivedOpen, (el) => el.children(rows.map((row) => this.card(row, t))));
  }

  card(row, t) {
    const color = row.status === "blocked" ? t.blocked : row.status === "working" ? t.working
      : row.section === "finished" ? t.done : t.muted;
    const action = row.section === "archived" ? "Restaurar" : "Archivar";
    const programIcon = row.program?.icon
      ? (row.program.tint ? svg(row.program.icon) : image(row.program.icon)).size(14).flex_none()
      : null;
    const tag = row.project === "Sin proyecto" ? "⌂" : row.project.slice(0, 1).toLocaleUpperCase();
    return v_flex().id(`inbox-row-${row.id}`).h(84).mx(6).px(11).py(9).gap(5).flex_none()
      .rounded(7).when(row.selected, (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover)).cursor_pointer().role("button")
      .accessibility_label(`${row.project}: ${row.title}, ${row.agentName ?? "sin agente"}, ${row.state}`)
      .on_click(() => this.select(row))
      .child(h_flex().items_center().gap(6)
        .child(div().size(17).flex().items_center().justify_center().rounded(4).bg(t.raised)
          .font_semibold().text_size(10).text_color(t.accent).child(tag))
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(row.project))
        .child(div().size(6).rounded(3).bg(color))
        .child(div().text_size(10).text_color(color).child(row.state)))
      .child(div().truncate().font_semibold().text_size(12).text_color(t.foreground).child(row.title))
      .child(h_flex().items_center().gap(5)
        .child(div().flex_1().min_w(0).truncate().text_size(10).text_color(t.muted)
          .child([row.branch, row.draft ? "Elegí agente" : row.agentName ?? "Terminal"].filter(Boolean).join(" · ")))
        .when(Boolean(programIcon), (el) => el.child(programIcon))
        .child(div().id(`inbox-action-${row.id}`).size(20).flex().items_center().justify_center().rounded(4)
          .text_color(t.dim).cursor_pointer().role("button").accessibility_label(`${action} ${row.title}`)
          .hover((s) => s.bg(t.raised).text_color(t.accent))
          .on_click((_event, cx) => { cx.stop_propagation(); this.archive(row); })
          .child(svg("mods/mate-inbox/icons/archive.svg").size(14)))
        .child(div().id(`inbox-close-${row.id}`).size(20).flex().items_center().justify_center().rounded(4)
          .text_size(15).text_color(t.dim).cursor_pointer().role("button")
          .accessibility_label(`Cerrar ${row.title}`)
          .hover((s) => s.bg(t.raised).text_color(t.foreground))
          .on_click((_event, cx) => { cx.stop_propagation(); this.close(row); }).child("×")));
  }

  render() {
    const all = spaces();
    const next = rememberFinished(all, this.finished);
    if (JSON.stringify(next) !== JSON.stringify(this.finished)) {
      this.finished = next;
      localStorage.setItem("finished", JSON.stringify(next));
    }
    const groups = filterSessions(sessions(all, agents(), this.finished, home(), panes(), tabTitle), this.search.value(), this.projectFilter);
    const t = theme();
    const total = Object.values(groups).reduce((count, rows) => count + rows.length, 0);
    return v_flex().id("mate-inbox").size_full().min_h(0).bg(t.chrome).text_color(t.foreground)
      .child(h_flex().h(52).px(10).gap(4).items_center()
        .child(h_flex().flex_1().min_w(0).h(32).px(7).gap(6).items_center().rounded(6).bg(t.input)
          .child(svg("mods/mate-inbox/icons/search.svg").size(15).text_color(t.muted))
          .child(Input.new(this.search).flex_1().min_w(0).h(30).text_size(12).text_color(t.foreground).accessibility_label("Buscar sesiones")))
        .child(div().id("inbox-project-filter").size(30).flex().items_center().justify_center().rounded(6)
          .text_color(this.projectFilter ? t.accent : t.muted).cursor_pointer().role("button")
          .accessibility_label("Filtrar por proyecto").hover((s) => s.bg(t.hover))
          .on_click((_event, cx) => { this.filterOpen = !this.filterOpen; cx.notify(); })
          .child(svg("mods/mate-inbox/icons/filter.svg").size(17))))
      .when(this.filterOpen, (el) => el.child(v_flex().id("inbox-project-options").px(9).py(5).gap(3).border_b(1).border_color(t.border)
        .children([[null, "Todos los proyectos"], ...all.map((space) => [space.id, space.name])].map(([id, name]) =>
          div().id(`inbox-filter-${id ?? "all"}`).h(26).px(7).flex().items_center().rounded(4)
            .text_size(11).text_color(t.foreground).bg(this.projectFilter === id ? t.selected : t.chrome)
            .cursor_pointer().role("button").accessibility_label(name)
            .on_click((_event, cx) => { this.projectFilter = id; this.filterOpen = false; cx.notify(); }).child(name)))))
      .child(v_flex().id("inbox-list").flex_1().min_h(0).overflow_y_scrollbar().py(5)
        .when(total === 0, (el) => el.child(div().p(14).text_size(11).text_color(t.muted)
          .child("No hay sesiones para este filtro.")))
        .children(LABELS.map(([key, title]) => this.section(key, title, groups[key], t))))
      .child(h_flex().id("inbox-footer").h(44).px(12).items_center().border_t(1).border_color(t.border)
        .child(div().id("inbox-settings").h(30).px(6).flex().items_center().gap(8).rounded(6)
          .cursor_pointer().role("button").accessibility_label("Abrir Settings")
          .text_size(11).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click(() => run("app.settings"))
          .child(svg("mods/mate-inbox/icons/settings.svg").size(16)).child("Settings"))
        .child(div().flex_1())
        .child(div().text_size(10).text_color(t.dim).child(`${total} sesiones`)));
  }
}
