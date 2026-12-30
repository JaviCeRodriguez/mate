import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, spaces, home, shared, setShared, pickFolder, run, notify, props, openOverlay, closeOverlay, knownAgents, checking } from "herdr";
import { entryAction, dispatchAgentLaunch, createChatSpace } from "./entry.js";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;
const noProject = (space) => !space.named && (space.name === "~" || space.folder === home());

export default class MateSession extends View {
  init(_props, cx) {
    this.busy = false;
    this.mode = props()?.mode ?? null;
    this.providers = [];
    const all = spaces().filter((space) => !space.machine);
    const wanted = shared("mate.last-project");
    const initial = all.find((space) => space.active) || all.find((space) => space.id === wanted) || all[0];
    this.projectId = initial && !noProject(initial) ? initial.id : null;
    if (this.mode && !checking()) cx.spawn(async (cx) => {
      try { this.providers = await knownAgents({ on: null }); }
      catch (error) { notify({ title: tr("Agents", "Agentes"), body: String(error), level: "error" }); }
      cx.notify();
    });
  }

  openChat(cx, project = null, onReady = null) {
    const all = spaces().filter((space) => !space.machine);
    const wanted = shared("mate.last-project");
    project ??= all.find((space) => space.active) || all.find((space) => space.id === wanted) || all[0];
    const tab = { name: tr("New session", "Nueva sesión"), mod: "mate-compose", props: project ? { project: project.id } : {} };
    if (project) {
      setShared("mate.last-project", project.id);
      run("tab.new", { space: project.id, ...tab });
      run("layout.select", { stack: "main", child: "main-tabs" });
      onReady?.();
    } else {
      run("layout.select", { stack: "main", child: "start-chat" });
      onReady?.();
    }
  }

  createSpaceWithChat(folder, cx, onReady = null) {
    cx.spawn(async (cx) => {
      try {
        const id = await createChatSpace(spaces, run, (ms) => cx.sleep(ms),
          folder, tr("New session", "Nueva sesión"));
        setShared("mate.last-project", id);
      } catch (error) {
        notify({ title: tr("New session", "Nueva sesión"), body: String(error), level: "error" });
      } finally { cx.notify(); onReady?.(); }
    });
  }

  newSession(cx) {
    const action = entryAction(shared("mate.new-session-mode"));
    if (action === "chat") this.openChat(cx);
    else this.openPicker(action === "terminal-picker" ? "terminal" : "choice");
  }

  openPicker(mode) {
    openOverlay({ mod: "mate-session", kind: "popup", width: 344, at: "pointer", props: { mode } });
  }

  closePicker() { closeOverlay(props().overlay); }

  startTerminal(agent) {
    try {
      dispatchAgentLaunch(agent, (argv) => {
        const project = spaces().find((space) => space.id === this.projectId && !space.machine);
        this.closePicker();
        if (project) {
          setShared("mate.last-project", project.id);
          run("tab.new", { space: project.id, name: agent.name, argv });
        } else run("space.new", { machine: null, tab: agent.name, argv });
      });
    } catch (error) { notify({ title: tr("New session", "Nueva sesión"), body: error.message === "Unsafe agent launch options."
      ? tr("This agent launch includes a permission bypass option.", "El inicio de este agente incluye una opción para omitir permisos.")
      : tr("Choose an installed agent.", "Elegí un agente instalado."), level: "warning" }); }
  }

  addProject(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const folder = await pickFolder({ prompt: tr("Add project", "Agregar proyecto") });
        if (folder) {
          const id = await createChatSpace(spaces, run, (ms) => cx.sleep(ms),
            folder, tr("New session", "Nueva sesión"));
          setShared("mate.last-project", id);
        }
      } catch (error) {
        notify({ title: tr("Add project", "Agregar proyecto"), body: String(error), level: "error" });
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }

  pickerRow(id, title, detail, icon, onClick, t) {
    return h_flex().id(id).w_full().min_h(54).px(9).gap(10).items_center().rounded(7)
      .cursor_pointer().role("button").accessibility_label(title)
      .hover((s) => s.bg(t.hover)).on_click(onClick)
      .child(div().size(32).flex_none().flex().items_center().justify_center().rounded(7).bg(t.selected).text_color(t.accent)
        .child(svg(`mods/mate-session/icons/${icon}.svg`).size(17)))
      .child(v_flex().flex_1().min_w(0).gap(3)
        .child(div().font_semibold().text_size(12).text_color(t.foreground).child(title))
        .child(div().text_size(10).text_color(t.muted).child(detail)));
  }

  renderPicker(t) {
    const all = spaces().filter((space) => !space.machine);
    const installed = this.providers.filter((agent) => agent.installed);
    const chip = (id, label) => div().id(`session-project-${id ?? "none"}`).h(27).px(8).flex().items_center().rounded(5)
      .border_1().border_color(this.projectId === id ? t.accent : t.border)
      .bg(this.projectId === id ? t.selected : t.surface)
      .text_size(10).text_color(t.foreground).cursor_pointer().role("button").accessibility_label(label)
      .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.projectId = id; cx.notify(); }).child(label);
    const root = v_flex().id("mate-session-picker").w_full().p(12).gap(8).rounded(9).bg(t.popover).text_color(t.foreground);
    root.child(h_flex().h(26).items_center().gap(8)
      .child(div().flex_1().font_semibold().text_size(13).child(this.mode === "choice" ? tr("New session", "Nueva sesión") : tr("Terminal session", "Sesión en terminal")))
      .child(div().id("session-picker-close").size(24).flex().items_center().justify_center().rounded(5)
        .cursor_pointer().role("button").accessibility_label(tr("Close session menu", "Cerrar menú de sesiones"))
        .hover((s) => s.bg(t.hover)).on_click(() => this.closePicker())
        .child(svg("mods/mate-session/icons/close.svg").size(14))));
    if (this.mode === "choice") return root
      .child(this.pickerRow("session-choice-chat", tr("Chat", "Chat"), tr("Codex continues here; other agents open their CLI.", "Codex continúa acá; los demás agentes abren su CLI."),
        "compose", (_event, cx) => this.openChat(cx, null, () => this.closePicker()), t))
      .child(this.pickerRow("session-choice-terminal", tr("Terminal", "Terminal"), tr("Choose an installed agent to start in a terminal.", "Elegí un agente instalado para iniciar en terminal."),
        "terminal", (_event, cx) => { this.mode = "terminal"; cx.notify(); }, t));
    root.child(div().text_size(10).text_color(t.muted)
      .child(tr("The agent CLI manages model and permissions in this mode.", "La CLI del agente configura modelo y permisos en este modo.")))
      .child(div().font_semibold().text_size(11).child(tr("Project", "Proyecto")))
      .child(h_flex().w_full().max_h(105).gap(5).flex_wrap().overflow_y_scrollbar()
        .child(chip(null, tr("No project", "Sin proyecto")))
        .children(all.filter((space) => !noProject(space)).map((space) => chip(space.id, space.name))))
      .child(div().w_full().h(1).bg(t.border))
      .child(div().font_semibold().text_size(11).child(tr("Installed agent", "Agente instalado")));
    if (installed.length) root.child(v_flex().w_full().max_h(210).overflow_y_scrollbar().gap(3)
      .children(installed.map((agent) => h_flex().id(`session-agent-${agent.key}`).w_full().h(36).px(9).gap(9)
        .items_center().rounded(6).cursor_pointer().role("button").accessibility_label(`${tr("Start", "Iniciar")} ${agent.name}`)
        .hover((s) => s.bg(t.hover)).on_click(() => this.startTerminal(agent))
        .child(agent.icon ? (agent.tint ? svg(agent.icon) : image(agent.icon)).size(16) : div().size(16))
        .child(div().font_semibold().text_size(11).child(agent.name)))));
    else root.child(div().px(8).py(9).text_size(11).text_color(t.muted)
      .child(this.providers.length ? tr("No installed agents found.", "No se encontraron agentes instalados.")
        : tr("Finding installed agents…", "Buscando agentes instalados…")));
    return root;
  }

  render() {
    const t = theme();
    if (this.mode) return this.renderPicker(t);
    const primaryAction = entryAction(shared("mate.new-session-mode"));
    const primaryLabel = primaryAction === "chat" ? tr("New chat", "Nuevo chat")
      : primaryAction === "terminal-picker" ? tr("New terminal session", "Nueva sesión en terminal")
      : tr("Choose session type", "Elegir tipo de sesión");
    const action = (id, label, icon, handler, primary = false) => div().id(id).size(30).flex().items_center().justify_center()
      .rounded(6).bg(primary ? t.selected : t.chrome).text_color(primary ? t.accent : t.muted)
      .cursor_pointer().role("button").accessibility_label(label)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_click(handler)
      .child(svg(`mods/mate-session/icons/${icon}.svg`).size(17));
    return h_flex().id("mate-session-entry").size_full().px(12).gap(8).items_center().bg(t.chrome)
      .border_b(1).border_color(t.border)
      .child(div().size(28).flex().items_center().justify_center().rounded(7).bg(t.solid)
        .text_color(t.solid_foreground).child(svg("mods/mate-session/icons/mate.svg").size(21)))
      .child(div().font_semibold().text_size(17).text_color(t.foreground).child("mate."))
      .child(div().flex_1())
      .child(action("mate-add-project", tr("Add project", "Agregar proyecto"), "folder-plus", (_event, cx) => this.addProject(cx)))
      .child(action("mate-new-session", primaryLabel, "compose", (_event, cx) => this.newSession(cx), true))
      .child(action("mate-new-session-options", tr("Choose chat or terminal", "Elegir chat o terminal"), "chevron-down", () => this.openPicker("choice")));
  }
}
