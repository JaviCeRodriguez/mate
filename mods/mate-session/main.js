import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, props, openOverlay, closeOverlay, pickFolder, run, notify } from "herdr";

export default class MateSession extends View {
  init(_props, cx) {
    this.busy = false;
    if (props()?.mode === "create") {
      this.handle = cx.focus_handle();
      this.handle.focus();
    }
  }

  chooseProject(cx) {
    if (this.busy) return;
    const overlay = props().overlay;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const folder = await pickFolder({ prompt: "Abrir sesión" });
        this.busy = false;
        if (folder) {
          closeOverlay(overlay);
          run("space.new", { folder, machine: null });
        } else cx.notify();
      } catch (error) {
        this.busy = false;
        notify({ title: "Nueva sesión", body: String(error), level: "error" });
        cx.notify();
      }
    });
  }

  withoutProject() {
    closeOverlay(props().overlay);
    run("space.new", { machine: null });
  }

  render() {
    const t = theme();
    if (props()?.mode !== "create") {
      return v_flex().id("mate-session-entry").h(64).px(10).py(10).border_b(1).border_color(t.border)
        .child(h_flex().id("mate-new-session").h(42).px(12).gap(8).items_center().rounded(8)
          .bg(t.solid).text_color(t.solid_foreground).cursor_pointer().hover((s) => s.opacity(0.86))
          .on_click(() => openOverlay({ mod: "mate-session", kind: "dialog", width: 420, height: 232, props: { mode: "create" } }))
          .child(div().text_size(17).child("+"))
          .child(div().font_semibold().text_size(13).child("Nueva sesión")));
    }

    const option = (id, title, detail, action) =>
      v_flex().id(id).w_full().p(12).gap(3).rounded(8).border_1().border_color(t.border)
        .cursor_pointer().hover((s) => s.bg(t.hover)).on_click(action)
        .child(div().font_semibold().text_color(t.foreground).child(title))
        .child(div().text_size(11).text_color(t.muted).child(detail));

    return v_flex().id("mate-session-dialog").size_full().p(18).gap(12).rounded(8).bg(t.popover)
      .track_focus(this.handle)
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(16).font_semibold().text_color(t.foreground).child("Nueva sesión"))
        .child(div().text_size(11).text_color(t.dim).child("Esc para cerrar")))
      .child(div().text_size(12).text_color(t.muted).child("Elegí dónde querés trabajar."))
      .child(option("mate-session-project", "Elegir proyecto…", this.busy ? "Abriendo carpetas…" : "Abrir una terminal en la carpeta que elijas.", (_event, cx) => this.chooseProject(cx)))
      .child(option("mate-session-home", "Sin proyecto", "Empezar en tu carpeta personal.", () => this.withoutProject()));
  }
}
