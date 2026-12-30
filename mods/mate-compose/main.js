import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea } from "gpui-base";
import { checking, knownAgents, spaces, home, theme, props, run, pickFolder, notify, shared, setShared } from "herdr";
import { launchPlan, dispatchLaunch } from "./launch.js";

const EFFORTS = [["default", "Predeterminado"], ["low", "Bajo"], ["medium", "Medio"], ["high", "Alto"], ["xhigh", "Muy alto"]];
const projectName = (space) => !space.named && (space.name === "~" || space.folder === home()) ? "Sin proyecto" : space.name;

export default class MateCompose extends View {
  init(_props, cx) {
    const all = spaces().filter((space) => !space.machine);
    const wanted = props()?.project || shared("mate.last-project");
    this.projectId = all.find((space) => space.id === props()?.project)?.id || all.find((space) => space.active)?.id ||
      all.find((space) => space.id === wanted)?.id || all[0]?.id;
    this.providers = [];
    this.provider = null;
    this.effort = "default";
    this.busy = false;
    this.message = TextareaState.new({ placeholder: "¿En qué querés trabajar?", rows: 5 });
    this.model = InputState.new({ placeholder: "Modelo predeterminado (o escribí un ID)" });
    this.message.focus();
    if (!checking()) cx.spawn(async (cx) => {
      try {
        this.providers = await knownAgents({ on: null });
        cx.notify();
      } catch (error) {
        notify({ title: "Agentes", body: String(error), level: "error" });
      }
    });
  }

  addProject(cx) {
    if (this.busy) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const folder = await pickFolder({ prompt: "Agregar proyecto" });
        if (folder) {
          run("space.new", { folder, machine: null });
          this.projectId = spaces().find((space) => space.active)?.id;
          if (this.projectId) setShared("mate.last-project", this.projectId);
        }
      } catch (error) {
        notify({ title: "Agregar proyecto", body: String(error), level: "error" });
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }

  send(cx) {
    if (this.busy) return;
    const provider = this.providers.find((entry) => entry.key === this.provider);
    let plan;
    try { plan = launchPlan(provider, this.model.value(), this.effort, this.message.value()); }
    catch (error) { notify({ title: "Nueva sesión", body: String(error), level: "warning" }); return; }
    const all = spaces();
    const space = all.find((entry) => entry.id === this.projectId && !entry.machine);
    if (!space) { notify({ title: "Nueva sesión", body: "Elegí un proyecto abierto.", level: "warning" }); return; }
    const draft = all.find((entry) => entry.active)?.tabs.find((tab) => tab.active)?.id;
    this.busy = true;
    const started = dispatchLaunch(plan, ({ argv, task }) => {
      run("tab.new", { space: space.id, argv, task });
      if (draft) run("tab.close", { id: draft });
      setShared("mate.last-project", space.id);
    }, () => !this.busy);
    if (!started) this.busy = false;
    cx.notify();
  }

  render() {
    const t = theme();
    const all = spaces().filter((space) => !space.machine);
    const current = all.find((space) => space.id === this.projectId);
    const provider = this.providers.find((entry) => entry.key === this.provider);
    const chip = (id, label, selected, action) => div().id(id).px(11).h(30).flex().items_center().rounded(6)
      .border_1().border_color(selected ? t.accent : t.border).bg(selected ? t.selected : t.surface)
      .text_size(11).text_color(t.foreground).cursor_pointer().role("button").accessibility_label(label)
      .on_click(action).child(label);
    const projectRow = h_flex().gap(6).flex_wrap().children(all.map((space) =>
      chip(`compose-project-${space.id}`, projectName(space), space.id === this.projectId, (_event, cx) => {
        this.projectId = space.id;
        setShared("mate.last-project", space.id);
        cx.notify();
      })));
    projectRow.child(chip("compose-add-project", "+ Agregar proyecto", false, (_event, cx) => this.addProject(cx)));
    const installed = this.providers.filter((entry) => entry.installed);
    const providerRow = h_flex().gap(6).flex_wrap().children(installed.map((entry) => {
      const icon = entry.icon ? (entry.tint ? svg(entry.icon) : image(entry.icon)).size(15) : div().child(entry.name.slice(0, 1));
      return h_flex().id(`compose-provider-${entry.key}`).h(32).px(9).items_center().gap(6).rounded(6)
        .border_1().border_color(this.provider === entry.key ? t.accent : t.border)
        .bg(this.provider === entry.key ? t.selected : t.surface).opacity(entry.installed ? 1 : 0.5)
        .cursor_pointer().role("button").accessibility_label(`${entry.name}${entry.installed ? "" : ", no instalado"}`)
        .on_click((_event, cx) => {
          if (entry.installed) { this.provider = entry.key; this.model.set_value(""); this.effort = "default"; cx.notify(); }
        }).child(icon).child(div().text_size(11).child(entry.name));
    }));
    const providerBlock = v_flex().gap(7).child(div().font_semibold().text_size(12).child("Proveedor")).child(providerRow);
    if (!this.providers.length) providerBlock.child(div().text_size(11).text_color(t.muted).child("Buscando agentes instalados…"));
    else if (!installed.length) providerBlock.child(div().text_size(11).text_color(t.muted).child("No hay agentes instalados. Instalá uno y autenticá su CLI oficial."));
    const root = v_flex().id("mate-compose").size_full().p(22).items_center().justify_center()
      .overflow_y_scrollbar().bg(t.background).text_color(t.foreground);
    const content = v_flex().w_full().max_w(740).gap(16)
      .child(div().font_semibold().text_size(23).child("¿Qué querés hacer hoy?"))
      .child(div().text_size(12).text_color(t.muted).child("Elegí dónde trabajar y escribí el primer mensaje."))
      .child(v_flex().gap(7).child(div().font_semibold().text_size(11).text_color(t.muted).child("Proyecto"))
        .child(projectRow));
    const composer = v_flex().id("mate-prompt-card").w_full().p(16).gap(13).rounded(12)
      .border_1().border_color(t.border).bg(t.surface)
      .child(Textarea.new(this.message).w_full().h(108).text_size(14).text_color(t.foreground))
      .child(div().w_full().h(1).bg(t.border))
      .child(providerBlock);
    if (provider) {
      const configurable = provider.key === "codex" || provider.key === "claude";
      const effortRow = h_flex().gap(6).flex_wrap().children(EFFORTS.filter(([value]) =>
        value === "default" || configurable)
        .map(([value, label]) => chip(`compose-effort-${value}`, label, this.effort === value, (_event, cx) => {
          this.effort = value; cx.notify();
        })));
      composer.child(v_flex().gap(10)
        .child(v_flex().gap(5).child(div().font_semibold().text_size(12).child("Modelo"))
          .child(configurable ? div().w_full().rounded(7).border_1().border_color(t.border).bg(t.input)
            .child(Input.new(this.model).w_full().h(34).text_size(12).text_color(t.foreground))
            : div().text_size(11).text_color(t.muted).child("Usa el modelo predeterminado del agente.")))
        .child(v_flex().gap(5).child(div().font_semibold().text_size(12).child("Esfuerzo")).child(effortRow)));
    }
    composer.child(h_flex().items_center().gap(12)
        .child(div().text_size(11).text_color(t.muted).flex_1()
          .child(current ? `En ${projectName(current)} · Se inicia al enviar` : "Elegí un proyecto."))
        .child(div().id("compose-send").px(18).h(36).flex().items_center().rounded(7).bg(t.solid)
          .text_color(t.solid_foreground).font_semibold().text_size(12).cursor_pointer().role("button")
          .accessibility_label("Iniciar sesión y enviar mensaje")
          .on_click((_event, cx) => this.send(cx)).child(this.busy ? "Abriendo…" : "Iniciar sesión")));
    return root.child(content.child(composer));
  }
}
