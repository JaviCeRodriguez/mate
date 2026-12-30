import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea } from "gpui-base";
import { checking, knownAgents, spaces, home, theme, props, run, pickFolder, notify, shared, setShared } from "herdr";
import { launchPlan, dispatchLaunch, openNativeChat } from "./launch.js";
import { modelChoices, modelDisplayName } from "./models.js";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;
const noProject = (space) => !space.named && (space.name === "~" || space.folder === home());
const projectName = (space) => noProject(space) ? tr("No project", "Sin proyecto") : space.name;
const effortOptions = () => [["default", tr("Default", "Predeterminado")], ["low", tr("Low", "Bajo")],
  ["medium", tr("Medium", "Medio")], ["high", tr("High", "Alto")], ["xhigh", tr("Extra high", "Muy alto")]];
const supportsOptions = (provider) => provider?.key === "codex" || provider?.key === "claude";
const permissionOptions = () => [["default", tr("Ask before changes", "Preguntar antes de cambiar"), tr("Start read-only and request approval when needed.", "Empezar en solo lectura y pedir aprobación cuando haga falta.")],
  ["read-only", tr("Read-only", "Solo lectura"), tr("Inspect files; request approval for more.", "Inspeccionar archivos; pedir aprobación para más.")],
  ["workspace-write", tr("Workspace write", "Escritura en proyecto"), tr("Edit this project; request approval beyond it.", "Editar este proyecto; pedir aprobación fuera de él.")]];

export default class MateCompose extends View {
  init(_props, cx) {
    const all = spaces().filter((space) => !space.machine);
    const wanted = props()?.project || shared("mate.last-project");
    const initial = all.find((space) => space.id === props()?.project) || all.find((space) => space.active) ||
      all.find((space) => space.id === wanted) || all[0];
    this.projectId = initial && !noProject(initial) ? initial.id : null;
    this.providers = [];
    this.provider = null;
    this.effort = "default";
    this.busy = false;
    this.projectOpen = false;
    this.optionsOpen = false;
    this.permissionOpen = false;
    this.permission = "default";
    this.message = TextareaState.new({ placeholder: "", rows: 2 });
    this.modelId = "";
    this.message.on("change", (_event, cx) => cx.notify());
    this.message.focus();
    if (!checking()) cx.spawn(async (cx) => {
      try {
        this.providers = await knownAgents({ on: null });
        this.provider = this.providers.find((entry) => entry.installed && entry.key === "codex")?.key ||
          this.providers.find((entry) => entry.installed)?.key || null;
        cx.notify();
      } catch (error) {
        notify({ title: tr("Agents", "Agentes"), body: String(error), level: "error" });
      }
    });
  }

  addProject(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const folder = await pickFolder({ prompt: tr("Add project", "Agregar proyecto") });
        if (folder) {
          run("space.new", { folder, machine: null });
          this.projectId = spaces().find((space) => space.active)?.id;
          if (this.projectId) setShared("mate.last-project", this.projectId);
          this.projectOpen = false;
        }
      } catch (error) {
        notify({ title: tr("Add project", "Agregar proyecto"), body: String(error), level: "error" });
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }

  send(cx) {
    if (this.busy) return;
    const provider = this.providers.find((entry) => entry.key === this.provider);
    const all = spaces();
    const space = this.projectId ? all.find((entry) => entry.id === this.projectId && !entry.machine)
      : all.find((entry) => !entry.machine && noProject(entry));
    let plan;
    try { plan = launchPlan(provider, this.modelId, this.effort, this.message.value(), shared("mate.locale"), this.permission, Boolean(space && !noProject(space))); }
    catch (error) { notify({ title: tr("New session", "Nueva sesión"), body: String(error), level: "warning" }); return; }
    if (this.projectId && !space) { notify({ title: tr("New session", "Nueva sesión"), body: tr("Choose an open project.", "Elegí un proyecto abierto."), level: "warning" }); return; }
    const draft = props()?.standalone ? null : all.find((entry) => entry.active)?.tabs.find((tab) => tab.active)?.id;
    this.busy = true;
    if (provider.key === 'codex') {
      const session = `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`;
      const chatProps = { session, message: plan.task, project: space && !noProject(space) ? space.id : null,
        cwd: space?.folder || home(), model: this.modelId, effort: this.effort, permission: this.permission };
      cx.spawn(async (cx) => {
        try {
          const id = await openNativeChat(spaces, run, (ms) => cx.sleep(ms), space, chatProps);
          setShared('mate.last-project', id);
          run('layout.select', { stack: 'main', child: 'main-tabs' });
          if (draft) run('tab.close', { id: draft });
        } catch (error) { notify({ title: tr('New session', 'Nueva sesión'), body: String(error), level: 'error' }); }
        finally { this.busy = false; cx.notify(); }
      });
      cx.notify();
      return;
    }
    const started = dispatchLaunch(plan, ({ argv, task }) => {
      if (space) run("tab.new", { space: space.id, argv, task });
      else run("space.new", { machine: null, argv, task });
      run("layout.select", { stack: "main", child: "main-tabs" });
      if (draft) run("tab.close", { id: draft });
      const startedSpace = space || spaces().find((entry) => entry.active && !entry.machine);
      if (startedSpace) setShared("mate.last-project", startedSpace.id);
    }, () => !this.busy);
    if (!started) this.busy = false;
    cx.notify();
  }

  button(id, label, selected, action, t) {
    return div().id(id).h(31).px(10).flex().items_center().rounded(6)
      .border_1().border_color(selected ? t.accent : t.border).bg(selected ? t.selected : t.surface)
      .text_size(11).text_color(t.foreground).cursor_pointer().role("button")
      .accessibility_label(label).hover((s) => s.bg(t.hover)).on_click(action).child(label);
  }

  projectPicker(t, all) {
    return v_flex().id("compose-project-picker").w_full().p(12).gap(9).rounded(9)
      .border_1().border_color(t.border).bg(t.popover)
      .child(div().font_semibold().text_size(12).child(tr("Choose a project", "Elegí un proyecto")))
      .child(h_flex().gap(6).flex_wrap()
        .child(this.button("compose-no-project", tr("No project", "Sin proyecto"), this.projectId === null, (_event, cx) => {
          this.projectId = null; this.projectOpen = false;
          if (this.permission === "workspace-write") this.permission = "default";
          cx.notify();
        }, t))
        .children(all.filter((space) => !noProject(space)).map((space) =>
          this.button(`compose-project-${space.id}`, projectName(space), space.id === this.projectId, (_event, cx) => {
            this.projectId = space.id;
            this.projectOpen = false;
            setShared("mate.last-project", space.id);
            cx.notify();
          }, t)))
        .child(this.button("compose-add-project", tr("Add project", "Agregar proyecto"), false,
          (_event, cx) => this.addProject(cx), t)));
  }

  optionsPicker(t, installed, provider) {
    const configurable = supportsOptions(provider);
    const agentList = v_flex().w(132).flex_none().gap(5)
      .child(div().font_semibold().text_size(11).text_color(t.muted).child(tr("Agent", "Agente")))
      .children(installed.map((entry) => {
        const icon = entry.icon ? (entry.tint ? svg(entry.icon) : image(entry.icon)).size(15) : div().child(entry.name.slice(0, 1));
        return h_flex().id(`compose-provider-${entry.key}`).h(34).px(9).items_center().gap(7).rounded(6)
          .bg(this.provider === entry.key ? t.selected : t.popover)
          .cursor_pointer().role("button").accessibility_label(entry.name)
          .hover((s) => s.bg(t.hover)).on_click((_event, cx) => {
            this.provider = entry.key;
            this.modelId = "";
            this.effort = "default";
            this.permission = "default";
            this.permissionOpen = false;
            cx.notify();
          }).child(icon).child(div().text_size(11).child(entry.name));
      }));
    const models = v_flex().flex_1().min_w(0).gap(3)
      .child(div().font_semibold().text_size(11).text_color(t.muted).child(tr("Model", "Modelo")))
      .children(modelChoices(provider?.key).map((entry) => h_flex().id(`compose-model-${entry.id || "default"}`)
        .w_full().h(33).px(9).gap(8).items_center().rounded(6)
        .bg(this.modelId === entry.id ? t.selected : t.surface)
        .cursor_pointer().role("button")
        .accessibility_label(entry.id ? entry.name : tr("Provider default model", "Modelo predeterminado del agente"))
        .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.modelId = entry.id; cx.notify(); })
        .child(div().flex_1().min_w(0).truncate().text_size(11).child(entry.id ? entry.name : tr("Provider default", "Predeterminado del agente")))
        .when(this.modelId === entry.id, (el) => el.child(svg("mods/mate-compose/icons/check.svg").size(16).text_color(t.accent)))))
      .child(div().pt(5).text_size(10).text_color(t.muted)
        .child(provider?.key === "codex"
          ? tr("Published OpenAI models. Access depends on your Codex account.", "Modelos publicados por OpenAI. El acceso depende de tu cuenta de Codex.")
          : tr("Other models can be chosen in the agent CLI.", "Podés elegir otros modelos en la CLI del agente.")));
    const effortList = v_flex().w(123).flex_none().gap(3)
      .child(div().font_semibold().text_size(11).text_color(t.muted).child(tr("Reasoning", "Razonamiento")))
      .children(effortOptions().filter(([value]) => value === "default" || configurable)
        .map(([value, label]) => h_flex().id(`compose-effort-${value}`).h(33).px(9).gap(4).items_center().rounded(6)
          .bg(this.effort === value ? t.selected : t.surface)
          .cursor_pointer().role("button").accessibility_label(`${tr("Reasoning", "Razonamiento")}: ${label}`)
          .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.effort = value; cx.notify(); })
          .child(div().flex_1().text_size(11).child(label))
          .when(this.effort === value, (el) => el.child(svg("mods/mate-compose/icons/check.svg").size(16).text_color(t.accent)))));
    return v_flex().id("compose-options").w_full().gap(10).pt(11).border_t(1).border_color(t.border)
      .child(h_flex().items_center()
        .child(div().flex_1().font_semibold().text_size(12).child(tr("Agent and model", "Agente y modelo")))
        .child(div().id("compose-options-close").size(24).flex().items_center().justify_center()
          .rounded(5).cursor_pointer().role("button").accessibility_label(tr("Close agent options", "Cerrar opciones del agente"))
          .on_click((_event, cx) => { this.optionsOpen = false; cx.notify(); })
          .child(svg("mods/mate-compose/icons/close.svg").size(15))))
      .child(installed.length ? h_flex().items_start().gap(10).child(agentList)
        .child(div().w(1).bg(t.border)).child(models)
        .child(div().w(1).bg(t.border)).child(effortList)
        : div().text_size(11).text_color(t.muted)
          .child(this.providers.length ? tr("No agents installed. Install one through its official CLI.", "No hay agentes instalados. Instalá uno desde su CLI oficial.")
            : tr("Finding installed agents…", "Buscando agentes instalados…")));
  }

  permissionPicker(t, hasProject) {
    return h_flex().w_full().justify_end()
      .child(v_flex().id("compose-permission-options").w(320).p(9).gap(5).rounded(9)
        .border_1().border_color(t.border).bg(t.popover)
        .child(div().px(6).py(4).font_semibold().text_size(12).child(tr("Permissions", "Permisos")))
        .children(permissionOptions().map(([key, label, detail]) => h_flex().id(`compose-permission-${key}`)
          .w_full().min_h(48).px(8).py(5).gap(8).items_center().rounded(6)
          .bg(this.permission === key ? t.selected : t.popover)
          .accessibility_label(`${label}. ${key === "workspace-write" && !hasProject ? tr("Choose a project first.", "Elegí un proyecto primero.") : detail}`)
          .when(key !== "workspace-write" || hasProject, (el) => el.cursor_pointer().role("button").hover((s) => s.bg(t.hover)))
          .on_click((_event, cx) => {
            if (key === "workspace-write" && !hasProject) return;
            this.permission = key; this.permissionOpen = false; cx.notify();
          })
          .child(v_flex().flex_1().min_w(0).gap(2)
            .child(div().font_semibold().text_size(11).text_color(key === "workspace-write" && !hasProject ? t.dim : t.foreground).child(label))
            .child(div().text_size(10).text_color(t.muted).child(key === "workspace-write" && !hasProject
              ? tr("Choose a project first.", "Elegí un proyecto primero.") : detail)))
          .when(this.permission === key, (el) => el.child(svg("mods/mate-compose/icons/check.svg").size(16).text_color(t.accent))))));
  }

  render() {
    const t = theme();
    const all = spaces().filter((space) => !space.machine);
    const current = all.find((space) => space.id === this.projectId);
    const provider = this.providers.find((entry) => entry.key === this.provider);
    const installed = this.providers.filter((entry) => entry.installed);
    const name = current ? projectName(current) : null;
    const heading = name ? `${tr("What should we build in", "¿Qué vamos a crear en")} ${name}?`
      : tr("What should we build?", "¿Qué vamos a crear?");
    const effortName = effortOptions().find(([key]) => key === this.effort)?.[1] || tr("Default", "Predeterminado");
    const modelName = modelDisplayName(provider?.key, this.modelId);
    const selector = provider ? `${provider.name} · ${modelName === "default" ? tr("Default model", "Modelo predeterminado") : modelName} · ${effortName}`
      : tr("Choose agent and model", "Elegí agente y modelo");
    const root = v_flex().id("mate-compose").size_full().p(22).items_center().justify_center()
      .overflow_y_scrollbar().bg(t.background).text_color(t.foreground);
    const content = v_flex().w_full().max_w(760).gap(12)
      .child(v_flex().items_center().gap(7).mb(7)
        .child(div().font_semibold().text_size(27).child(heading))
        .child(div().id("compose-project-hint").text_size(12).text_color(t.muted)
          .cursor_pointer().role("button").accessibility_label(name ? tr("Start without a project", "Empezar sin proyecto")
            : tr("Choose a project", "Elegir proyecto"))
          .hover((s) => s.text_color(t.accent)).on_click((_event, cx) => {
            if (name) {
              this.projectId = null;
              if (this.permission === "workspace-write") this.permission = "default";
            }
            else this.projectOpen = true;
            cx.notify();
          }).child(name ? tr("or start without a project", "o empezá sin proyecto")
            : tr("Choose a project, or start here without one", "Elegí un proyecto o empezá sin uno"))));
    if (props()?.standalone) content.child(div().id("compose-back").text_size(11).text_color(t.muted)
      .cursor_pointer().role("button").accessibility_label(tr("Back to workspace", "Volver al espacio de trabajo"))
      .on_click(() => run("layout.select", { stack: "main", child: "main-tabs" }))
      .child(tr("Back to workspace", "Volver al espacio de trabajo")));
    if (this.projectOpen) content.child(this.projectPicker(t, all));
    const card = v_flex().id("mate-prompt-card").w_full().p(13).gap(7).rounded(13)
      .border_1().border_color(t.border).bg(t.surface)
      .child(div().text_size(12).text_color(t.muted)
        .child(tr("Ask anything…", "Preguntá lo que quieras…")))
      .child(Textarea.new(this.message).w_full().h(44).text_size(14).text_color(t.foreground)
        .accessibility_label(tr("First message", "Primer mensaje")));
    if (this.optionsOpen) card.child(this.optionsPicker(t, installed, provider));
    const canSend = !this.busy && Boolean(provider) && Boolean(this.message.value().trim());
    card.child(h_flex().items_center().gap(8)
      .child(div().id("compose-project-trigger").h(32).px(9).flex().items_center().rounded(6)
        .text_size(11).text_color(t.muted).cursor_pointer().role("button")
        .accessibility_label(tr("Choose project", "Elegir proyecto"))
        .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.projectOpen = !this.projectOpen; cx.notify(); })
        .child(name ? `${tr("Project", "Proyecto")}: ${name}` : tr("No project", "Sin proyecto")))
      .child(div().flex_1())
      .child(h_flex().id("compose-agent-trigger").h(32).px(9).gap(6).items_center().min_w(0).rounded(6)
        .text_size(11).text_color(t.muted).cursor_pointer().role("button")
        .accessibility_label(tr("Choose agent, model and effort", "Elegir agente, modelo y esfuerzo"))
        .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.optionsOpen = !this.optionsOpen; this.permissionOpen = false; cx.notify(); })
        .when(Boolean(provider?.icon), (el) => el.child((provider.tint ? svg(provider.icon) : image(provider.icon)).size(14)))
        .child(div().min_w(0).truncate().child(selector))
        .child(svg("mods/mate-compose/icons/chevron-down.svg").size(14)))
      .child(div().id("compose-send").size(34).flex().items_center().justify_center().rounded(17)
        .bg(canSend ? t.solid : t.raised).text_color(canSend ? t.solid_foreground : t.dim)
        .cursor_pointer().role("button")
        .accessibility_label(tr("Start session and send message", "Iniciar sesión y enviar mensaje"))
        .on_click((_event, cx) => { if (canSend) this.send(cx); })
        .child(svg("mods/mate-compose/icons/arrow-up.svg").size(17))));
    content.child(card);
    if (provider && provider.key !== 'codex') content.child(div().px(7).text_size(11).text_color(t.muted)
      .child(tr('This agent continues in its terminal after Send.', 'Este agente continúa en su terminal después de Enviar.')));
    if (this.permissionOpen && provider?.key === "codex") content.child(this.permissionPicker(t, Boolean(current)));
    const permissionName = permissionOptions().find(([key]) => key === this.permission)?.[1] || tr("Ask before changes", "Preguntar antes de cambiar");
    content.child(h_flex().w_full().px(7).gap(10).items_center().text_size(11).text_color(t.muted)
        .child(div().child(name ? tr("Current project", "Proyecto actual") : tr("Without a project", "Sin proyecto")))
        .child(div().flex_1())
        .when(Boolean(current?.branch), (el) => el.child(div().child(current.branch)))
        .child(provider?.key === "codex" ? h_flex().id("compose-permission-trigger").h(27).px(7).gap(5).items_center().rounded(6)
          .cursor_pointer().role("button").accessibility_label(tr("Choose session permissions", "Elegir permisos de la sesión"))
          .hover((s) => s.bg(t.hover)).on_click((_event, cx) => { this.permissionOpen = !this.permissionOpen; this.optionsOpen = false; cx.notify(); })
          .child(svg("mods/mate-compose/icons/shield.svg").size(13))
          .child(div().child(permissionName))
          .child(svg("mods/mate-compose/icons/chevron-down.svg").size(12))
          : div().child(tr("Permissions in agent CLI", "Permisos en la CLI del agente"))));
    return root.child(content);
  }
}
