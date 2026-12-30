import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, window, appHome, exec, notify, theme, checking, run, shared } from "herdr";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;

export default class MatePreview extends View {
  init() { this.busy = false; }

  render() {
    const space = spaces().find((item) => item.active);
    const available = window()?.platform === "windows" && space?.machine == null && Boolean(space?.folder);
    const t = theme();
    const nav = (id, label) => div().id(`mate-nav-${id}`).px(8).py(4).rounded(5).text_size(12)
      .text_color(t.foreground).cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click(() => run("layout.select", { stack: "panel-body", child: id })).child(label);
    return v_flex().id("mate-preview").h(72).border_b(1).border_color(t.border)
      .child(h_flex().h(36).px(10).items_center().gap(4).border_b(1).border_color(t.border)
        .child(nav("files", tr("Files", "Archivos"))).child(nav("changes", tr("Changes", "Cambios"))).child(nav("history", tr("History", "Historial"))))
      .child(h_flex().h(36).px(10).items_center().child(div().id("mate-preview-open").px(8).py(4).rounded(5).text_size(12)
        .text_color(available ? t.foreground : t.dim)
        .when(available && !this.busy, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
          .on_click((_event, cx) => this.open(space.folder, cx)))
        .child(this.busy ? tr("Opening…", "Abriendo…") : tr("Open index.html in browser", "Abrir index.html en navegador"))));
  }

  open(root, cx) {
    if (this.busy || checking()) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const script = `${appHome()}\\mods\\mate-preview\\open.ps1`;
        const result = await exec("powershell", ["-NoProfile", "-File", script, "-ProjectRoot", root], { timeout: 10000 });
        if (result.code !== 0) throw new Error(result.stderr.trim() || tr("Could not open index.html", "No se pudo abrir index.html"));
      } catch (error) {
        notify({ title: tr("Preview", "Vista previa"), body: String(error), level: "error" });
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }
}
