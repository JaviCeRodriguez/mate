import { View, div } from "gpui-kit";
import { spaces, window, appHome, exec, notify, theme, checking } from "herdr";

export default class MatePreview extends View {
  init() { this.busy = false; }

  render() {
    const space = spaces().find((item) => item.active);
    const available = window()?.platform === "windows" && space?.machine == null && Boolean(space?.folder);
    const t = theme();
    return div().id("mate-preview").h(36).px(10).flex().items_center().border_b(1).border_color(t.border)
      .child(div().id("mate-preview-open").px(8).py(4).rounded(5).text_size(12)
        .text_color(available ? t.foreground : t.dim)
        .when(available && !this.busy, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
          .on_click((_event, cx) => this.open(space.folder, cx)))
        .child(this.busy ? "Abriendo…" : "Abrir index.html en navegador"));
  }

  open(root, cx) {
    if (this.busy || checking()) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const script = `${appHome()}\\mods\\mate-preview\\open.ps1`;
        const result = await exec("powershell", ["-NoProfile", "-File", script, "-ProjectRoot", root], { timeout: 10000 });
        if (result.code !== 0) throw new Error(result.stderr.trim() || "No se pudo abrir index.html");
      } catch (error) {
        notify({ title: "Vista previa", body: String(error), level: "error" });
      } finally {
        this.busy = false;
        cx.notify();
      }
    });
  }
}
