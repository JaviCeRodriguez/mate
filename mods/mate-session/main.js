import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, spaces, shared, setShared, pickFolder, run, notify } from "herdr";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;

export default class MateSession extends View {
  init() { this.busy = false; }

  newSession() {
    const all = spaces().filter((space) => !space.machine);
    const wanted = shared("mate.last-project");
    let project = all.find((space) => space.active);
    if (!project) project = all.find((space) => space.id === wanted) || all[0];
    if (!project) {
      run("space.new", { machine: null });
      project = spaces().find((space) => space.active);
    }
    if (project) {
      setShared("mate.last-project", project.id);
      run("tab.new", { space: project.id, name: tr("New session", "Nueva sesión"), mod: "mate-compose", props: { project: project.id } });
    }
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
          const project = spaces().find((space) => space.active);
          if (project) {
            setShared("mate.last-project", project.id);
            run("tab.new", { space: project.id, name: tr("New session", "Nueva sesión"), mod: "mate-compose", props: { project: project.id } });
          }
        }
      } catch (error) {
        notify({ title: tr("Add project", "Agregar proyecto"), body: String(error), level: "error" });
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }

  render() {
    const t = theme();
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
      .child(action("mate-new-session", tr("New session", "Nueva sesión"), "compose", () => this.newSession(), true));
  }
}
