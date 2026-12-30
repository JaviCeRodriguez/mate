import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, panes, props, theme, run, openOverlay, closeOverlay, setShared, shared, notify } from "herdr";
import { tabTitle } from "./model.js";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;
const options = () => [
  ["chat", tr("Agent chat", "Chat con agente"), tr("Choose an agent and send your first message.", "Elegí un agente y enviá tu primer mensaje.")],
  ["terminal", tr("Terminal", "Terminal"), tr("Open another terminal in this project.", "Abrí otra terminal en el proyecto.")],
  ["files", tr("Files", "Archivos"), tr("Browse project files.", "Explorá los archivos del proyecto.")],
  ["changes", tr("Changes", "Cambios"), tr("Review Git changes.", "Revisá los cambios de Git.")],
  ["compare", tr("Compare branches", "Comparar ramas"), tr("Review changes against a local branch.", "Revisá cambios respecto de una rama local.")],
  ["document", tr("Blank document", "Documento vacío"), tr("Write plain text and save it.", "Escribí texto sin formato y guardalo.")],
];
const ICONS = { chat: "chat", terminal: "terminal", files: "files", changes: "changes", compare: "compare", document: "document" };
const icon = (kind, size = 17) => svg(`mods/mate-tabbar/icons/${ICONS[kind]}.svg`).size(size);
const tabKind = (mod) => mod === "mate-compose" || mod === "mate-chat" ? "chat" : mod === "files" ? "files"
  : mod === "changes" ? "changes" : mod === "mate-compare" ? "compare"
  : mod === "mate-document" ? "document" : "terminal";

export default class MateTabbar extends View {
  closeTab(tab) {
    const mod = panes().find((pane) => pane.tab === tab.id)?.mod;
    if (mod === "mate-document" || mod === "mate-compose") {
      openOverlay({ mod: "mate-tabbar", kind: "dialog", width: 360, height: 166,
        props: { mode: "confirm-close", tab: tab.id, title: tab.name } });
    } else run("tab.close", { id: tab.id });
  }

  choose(kind) {
    const space = spaces().find((entry) => entry.active);
    if (!space) return;
    if (space.machine && (kind === "chat" || kind === "compare" || kind === "document")) {
      notify({ title: tr("New tab", "Nueva pestaña"), body: tr("This option needs a local project.", "Esta opción requiere un proyecto local."), level: "warning" });
      return;
    }
    const base = { space: space.id };
    if (kind === "chat") run("tab.new", { ...base, name: tr("New session", "Nueva sesión"), mod: "mate-compose", props: { project: space.id } });
    else if (kind === "terminal") run("tab.new", base);
    else if (kind === "files") run("tab.new", { ...base, name: tr("Files", "Archivos"), mod: "files" });
    else if (kind === "changes") run("tab.new", { ...base, name: tr("Changes", "Cambios"), mod: "changes" });
    else if (kind === "compare") run("tab.new", { ...base, name: tr("Compare branches", "Comparar ramas"), mod: "mate-compare", props: { project: space.id } });
    else if (kind === "document") run("tab.new", { ...base, name: tr("New document", "Documento nuevo"), mod: "mate-document", props: { project: space.id } });
    setShared("mate.last-project", space.id);
    run("layout.select", { stack: "main", child: "main-tabs" });
    closeOverlay(props().overlay);
  }

  render() {
    const t = theme();
    if (props()?.mode === "confirm-close") return v_flex().size_full().p(16).gap(12).bg(t.popover)
      .child(div().font_semibold().text_size(15).text_color(t.foreground).child(tr("Close tab", "Cerrar pestaña")))
      .child(div().text_size(12).text_color(t.muted).child(tr("Unsaved or unsent content will be lost.", "El contenido sin guardar o sin enviar se perderá.")))
      .child(h_flex().gap(8).justify_end()
        .child(div().px(12).h(30).flex().items_center().rounded(5).border_1().border_color(t.border)
          .cursor_pointer().role("button").accessibility_label(tr("Cancel closing", "Cancelar cierre"))
          .on_click(() => closeOverlay(props().overlay)).child(tr("Cancel", "Cancelar")))
        .child(div().px(12).h(30).flex().items_center().rounded(5).bg(t.solid).text_color(t.solid_foreground)
          .cursor_pointer().role("button").accessibility_label(tr("Close tab and discard content", "Cerrar pestaña y descartar contenido"))
          .on_click(() => { const tab = props().tab; closeOverlay(props().overlay); run("tab.close", { id: tab }); }).child(tr("Close", "Cerrar"))));
    if (props()?.mode === "menu") return v_flex().size_full().p(16).gap(5).bg(t.popover)
      .child(div().font_semibold().text_size(17).text_color(t.foreground).child(tr("New tab", "Nueva pestaña")))
      .child(div().mb(8).text_size(11).text_color(t.muted).child(tr("Choose how to work in this project.", "Elegí una forma de trabajar en este proyecto.")))
      .children(options().map(([key, title, detail]) => h_flex().id(`tab-option-${key}`).w_full().h(55).px(9).gap(11)
        .items_center().rounded(8).cursor_pointer().role("button").accessibility_label(title)
        .hover((s) => s.bg(t.hover)).on_click(() => this.choose(key))
        .child(div().size(34).flex_none().flex().items_center().justify_center().rounded(8)
          .bg(t.selected).text_color(t.accent).child(icon(key, 18)))
        .child(v_flex().flex_1().min_w(0).gap(2)
          .child(div().font_semibold().text_size(12).text_color(t.foreground).child(title))
          .child(div().truncate().text_size(10).text_color(t.muted).child(detail)))));
    const space = spaces().find((entry) => entry.active);
    const allPanes = panes();
    return h_flex().id("mate-tabbar").size_full().px(7).gap(5).items_center().bg(t.chrome)
      .child(h_flex().flex_1().min_w(0).h_full().gap(4).overflow_hidden().items_center()
        .children((space?.tabs ?? []).map((tab) => {
          const mod = allPanes.find((pane) => pane.tab === tab.id)?.mod;
          const defaultTitle = mod === "mate-compose" ? tr("New session", "Nueva sesión")
            : mod === "mate-compare" ? tr("Compare branches", "Comparar ramas")
            : mod === "mate-document" ? tr("New document", "Documento nuevo")
            : mod === "files" ? tr("Files", "Archivos")
            : mod === "changes" ? tr("Changes", "Cambios")
            : tabTitle(tab, space, allPanes);
          return h_flex().id(`mate-tab-${tab.id}`).h(30).px(9).gap(6).items_center()
          .rounded(5).bg(tab.active ? t.selected : t.chrome).cursor_pointer()
          .on_click(() => { run("tab.select", { id: tab.id }); run("layout.select", { stack: "main", child: "main-tabs" }); })
          .child(div().text_color(tab.active ? t.accent : t.muted)
            .child(icon(tabKind(allPanes.find((pane) => pane.tab === tab.id)?.mod), 13)))
          .child(div().max_w(170).truncate().text_size(11).text_color(t.foreground)
            .child(defaultTitle))
          .child(div().id(`mate-tab-close-${tab.id}`).size(19).flex().items_center().justify_center()
            .rounded(4).text_color(t.muted).cursor_pointer()
            .role("button").accessibility_label(`${tr("Close", "Cerrar")} ${defaultTitle}`)
            .hover((s) => s.bg(t.hover).text_color(t.foreground))
            .on_click((_event, cx) => { cx.stop_propagation(); this.closeTab(tab); })
            .child(svg("mods/mate-tabbar/icons/close.svg").size(13))); })))
      .child(div().id("mate-tab-new").size(26).flex().items_center().justify_center().rounded(5)
        .text_color(t.foreground).cursor_pointer().role("button")
        .accessibility_label(tr("Open new tab options", "Abrir opciones de nueva pestaña"))
        .on_click(() => openOverlay({ mod: "mate-tabbar", kind: "dialog", width: 420, height: 470, props: { mode: "menu" } }))
        .child(svg("mods/mate-tabbar/icons/plus.svg").size(15)));
  }
}
