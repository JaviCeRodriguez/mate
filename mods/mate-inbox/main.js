import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { spaces, agents, panes, home, run, theme, setShared, shared, openOverlay } from "herdr";
import { rememberFinished, sessions, filterSessions } from "./model.js";
import { tabTitle } from "./tab-title.js";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;
const stateText = (state) => ({ Borrador: tr("Draft", "Borrador"), "Necesita atención": tr("Needs you", "Necesita atención"),
  Trabajando: tr("Working", "Trabajando"), Finalizada: tr("Finished", "Finalizada"),
  "En espera": tr("Waiting", "En espera"), "Sin agente": tr("No agent", "Sin agente") })[state] || state;
const projectText = (name) => name === "Sin proyecto" ? tr("No project", "Sin proyecto") : name;

export default class MateInbox extends View {
  init() {
    try { this.finished = JSON.parse(localStorage.getItem("finished") || "{}"); }
    catch { this.finished = {}; }
    if (!this.finished || typeof this.finished !== "object" || Array.isArray(this.finished)) this.finished = {};
    this.archivedOpen = localStorage.getItem("archived.open") === "true";
    this.searchEn = InputState.new({ placeholder: "Search sessions…" });
    this.searchEs = InputState.new({ placeholder: "Buscar sesiones…" });
    this.searchEn.on("change", (_event, cx) => { if (this.searchEs.value() !== this.searchEn.value()) this.searchEs.set_value(this.searchEn.value()); cx.notify(); });
    this.searchEs.on("change", (_event, cx) => { if (this.searchEn.value() !== this.searchEs.value()) this.searchEn.set_value(this.searchEs.value()); cx.notify(); });
    this.projectFilter = null;
    this.filterOpen = false;
    this.settingsOpen = false;
  }

  select(row) {
    if (row.section === "archived") run("tab.unsettle", { id: row.id });
    run("space.select", { id: row.spaceId });
    run("tab.select", { id: row.id });
    run("layout.select", { stack: "main", child: "main-tabs" });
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

  renderSettings(t) {
    const choice = (code, label) => div().id(`mate-language-${code}`).h(38).px(12).flex().items_center().rounded(6)
      .border_1().border_color(shared("mate.locale") === code || (code === "en" && shared("mate.locale") !== "es") ? t.accent : t.border)
      .bg(shared("mate.locale") === code || (code === "en" && shared("mate.locale") !== "es") ? t.selected : t.surface)
      .cursor_pointer().role("button").accessibility_label(label)
      .on_click(() => setShared("mate.locale", code)).child(label);
    const sessionMode = shared("mate.new-session-mode") === "terminal" || shared("mate.new-session-mode") === "ask"
      ? shared("mate.new-session-mode") : "chat";
    const sessionChoice = (code, label) => div().id(`mate-session-mode-${code}`).h(32).px(10).flex().items_center().rounded(6)
      .border_1().border_color(sessionMode === code ? t.accent : t.border)
      .bg(sessionMode === code ? t.selected : t.surface)
      .text_size(11).cursor_pointer().role("button").accessibility_label(label)
      .on_click(() => setShared("mate.new-session-mode", code)).child(label);
    return v_flex().id("mate-settings").size_full().min_h(0).bg(t.chrome).text_color(t.foreground)
      .child(h_flex().h(52).px(12).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().id("mate-settings-back").size(28).flex().items_center().justify_center().rounded(6)
          .cursor_pointer().role("button").accessibility_label(tr("Back to sessions", "Volver a sesiones"))
          .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.settingsOpen = false; cx.notify(); })
          .child(svg("mods/mate-inbox/icons/arrow-left.svg").size(17)))
        .child(div().font_semibold().text_size(14).child(tr("Mate settings", "Configuración de Mate"))))
      .child(v_flex().flex_1().min_h(0).overflow_y_scrollbar().p(14).gap(15)
      .child(div().text_size(11).text_color(t.muted)
        .child(tr("Choose the language for Mate's controls. Changes apply immediately.", "Elegí el idioma de los controles de Mate. El cambio se aplica de inmediato.")))
      .child(v_flex().gap(7)
        .child(div().font_semibold().text_size(11).child(tr("Language", "Idioma")))
        .child(h_flex().gap(8).child(choice("en", "English")).child(choice("es", "Español"))))
      .child(v_flex().gap(7)
        .child(div().font_semibold().text_size(11).child(tr("New session button", "Botón de nueva sesión")))
        .child(div().text_size(10).text_color(t.muted)
          .child(tr("Choose what the pencil button opens. Its arrow always shows both options.", "Elegí qué abre el botón del lápiz. Su flecha siempre muestra ambas opciones.")))
        .child(v_flex().gap(5)
          .child(sessionChoice("chat", tr("Chat (default)", "Chat (predeterminado)")))
          .child(sessionChoice("terminal", tr("Terminal: choose agent", "Terminal: elegir agente")))
          .child(sessionChoice("ask", tr("Always ask", "Preguntar siempre")))))
      .child(div().w_full().h(1).bg(t.border))
      .child(v_flex().gap(7)
        .child(div().font_semibold().text_size(12).child(tr("Appearance", "Apariencia")))
        .child(div().text_size(11).text_color(t.muted)
          .child(tr("Theme and font settings are managed by Herdr.", "Los temas y las fuentes se configuran en Herdr.")))
        .child(div().id("mate-appearance-settings").px(9).h(34).flex().items_center().rounded(6)
          .border_1().border_color(t.border).cursor_pointer().role("button")
          .accessibility_label(tr("Open appearance settings", "Abrir configuración de apariencia"))
          .on_click(() => run("app.settings"))
          .child(div().truncate().text_size(11).child(tr("Open Herdr settings", "Abrir configuración de Herdr"))))));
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
        .when(archived, (el) => el.child(svg(`mods/mate-inbox/icons/chevron-${this.archivedOpen ? "down" : "right"}.svg`).size(13).text_color(t.dim))))
      .when(!archived || this.archivedOpen, (el) => el.children(rows.map((row) => this.card(row, t))));
  }

  card(row, t) {
    const title = row.draft ? tr("New session", "Nueva sesión") : row.title;
    const color = row.status === "blocked" ? t.blocked : row.status === "working" ? t.working
      : row.section === "finished" ? t.done : t.muted;
    const action = row.section === "archived" ? tr("Restore", "Restaurar") : tr("Archive", "Archivar");
    const programIcon = row.program?.icon
      ? (row.program.tint ? svg(row.program.icon) : image(row.program.icon)).size(14).flex_none()
      : null;
    const tag = row.project === "Sin proyecto" ? "M" : row.project.slice(0, 1).toLocaleUpperCase();
    return v_flex().id(`inbox-row-${row.id}`).h(84).mx(6).px(11).py(9).gap(5).flex_none()
      .rounded(7).when(row.selected, (el) => el.bg(t.selected))
      .hover((s) => s.bg(t.hover)).cursor_pointer().role("button")
      .accessibility_label(`${projectText(row.project)}: ${title}, ${row.agentName ?? tr("no agent", "sin agente")}, ${stateText(row.state)}`)
      .on_click(() => this.select(row))
      .child(h_flex().items_center().gap(6)
        .child(div().size(17).flex().items_center().justify_center().rounded(4).bg(t.raised)
          .font_semibold().text_size(10).text_color(t.accent).child(tag))
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(projectText(row.project)))
        .child(div().size(6).rounded(3).bg(color))
        .child(div().text_size(10).text_color(color).child(stateText(row.state))))
      .child(div().truncate().font_semibold().text_size(12).text_color(t.foreground).child(title))
      .child(h_flex().items_center().gap(5)
        .child(div().flex_1().min_w(0).truncate().text_size(10).text_color(t.muted)
          .child([row.branch, row.draft ? tr("Choose an agent", "Elegí agente") : row.agentName ?? tr("Terminal", "Terminal")].filter(Boolean).join(" · ")))
        .when(Boolean(programIcon), (el) => el.child(programIcon))
        .child(div().id(`inbox-action-${row.id}`).size(20).flex().items_center().justify_center().rounded(4)
          .text_color(t.dim).cursor_pointer().role("button").accessibility_label(`${action} ${title}`)
          .hover((s) => s.bg(t.raised).text_color(t.accent))
          .on_click((_event, cx) => { cx.stop_propagation(); this.archive(row); })
          .child(svg("mods/mate-inbox/icons/archive.svg").size(14)))
        .child(div().id(`inbox-close-${row.id}`).size(20).flex().items_center().justify_center().rounded(4)
          .text_color(t.dim).cursor_pointer().role("button")
          .accessibility_label(`${tr("Close", "Cerrar")} ${title}`)
          .hover((s) => s.bg(t.raised).text_color(t.foreground))
          .on_click((_event, cx) => { cx.stop_propagation(); this.close(row); })
          .child(svg("mods/mate-inbox/icons/close.svg").size(13))));
  }

  render() {
    const t = theme();
    if (this.settingsOpen) return this.renderSettings(t);
    const all = spaces();
    const next = rememberFinished(all, this.finished);
    if (JSON.stringify(next) !== JSON.stringify(this.finished)) {
      this.finished = next;
      localStorage.setItem("finished", JSON.stringify(next));
    }
    const search = shared("mate.locale") === "es" ? this.searchEs : this.searchEn;
    const groups = filterSessions(sessions(all, agents(), this.finished, home(), panes(), tabTitle), search.value(), this.projectFilter);
    const total = Object.values(groups).reduce((count, rows) => count + rows.length, 0);
    const labels = [["attention", tr("Needs you", "Necesitan atención")], ["active", tr("Active", "En curso")],
      ["finished", tr("Finished", "Finalizadas")], ["archived", tr("Archived", "Archivadas")]];
    return v_flex().id("mate-inbox").size_full().min_h(0).bg(t.chrome).text_color(t.foreground)
      .child(h_flex().h(52).px(10).gap(4).items_center()
        .child(h_flex().flex_1().min_w(0).h(32).px(7).gap(6).items_center().rounded(6).bg(t.input)
          .child(svg("mods/mate-inbox/icons/search.svg").size(15).text_color(t.muted))
          .child(Input.new(search).flex_1().min_w(0).h(30).text_size(12).text_color(t.foreground).accessibility_label(tr("Search sessions", "Buscar sesiones"))))
        .child(div().id("inbox-project-filter").size(30).flex().items_center().justify_center().rounded(6)
          .text_color(this.projectFilter ? t.accent : t.muted).cursor_pointer().role("button")
          .accessibility_label(tr("Filter by project", "Filtrar por proyecto")).hover((s) => s.bg(t.hover))
          .on_click((_event, cx) => { this.filterOpen = !this.filterOpen; cx.notify(); })
          .child(svg("mods/mate-inbox/icons/filter.svg").size(17))))
      .when(this.filterOpen, (el) => el.child(v_flex().id("inbox-project-options").px(9).py(5).gap(3).border_b(1).border_color(t.border)
        .children([[null, tr("All projects", "Todos los proyectos")], ...all.map((space) => [space.id, projectText(space.name)])].map(([id, name]) =>
          div().id(`inbox-filter-${id ?? "all"}`).h(26).px(7).flex().items_center().rounded(4)
            .text_size(11).text_color(t.foreground).bg(this.projectFilter === id ? t.selected : t.chrome)
            .cursor_pointer().role("button").accessibility_label(name)
            .on_click((_event, cx) => { this.projectFilter = id; this.filterOpen = false; cx.notify(); }).child(name)))))
      .child(v_flex().id("inbox-list").flex_1().min_h(0).overflow_y_scrollbar().py(5)
        .when(total === 0, (el) => el.child(div().p(14).text_size(11).text_color(t.muted)
          .child(tr("No sessions match this filter.", "No hay sesiones para este filtro."))))
        .children(labels.map(([key, title]) => this.section(key, title, groups[key], t))))
      .child(h_flex().id("inbox-footer").h(44).px(12).items_center().border_t(1).border_color(t.border)
        .child(div().id("inbox-settings").h(30).px(6).flex().items_center().gap(8).rounded(6)
          .cursor_pointer().role("button").accessibility_label(tr("Open Mate settings", "Abrir configuración de Mate"))
          .text_size(11).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click((_event, cx) => { this.settingsOpen = true; cx.notify(); })
          .child(svg("mods/mate-inbox/icons/settings.svg").size(16)).child(tr("Settings", "Configuración")))
        .child(div().flex_1())
        .child(div().text_size(10).text_color(t.dim).child(`${total} ${total === 1 ? tr("session", "sesión") : tr("sessions", "sesiones")}`)));
  }
}
