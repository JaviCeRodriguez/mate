import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, spaces, props, theme, exec, notify } from "herdr";
import { diffArgs } from "./model.js";

export default class MateCompare extends View {
  init(_props, cx) {
    this.branches = [];
    this.selected = null;
    this.output = "";
    this.busy = false;
    if (!checking()) this.loadBranches(cx);
  }

  folder() {
    const space = spaces().find((entry) => entry.id === props()?.project);
    return space && !space.machine ? space.folder : null;
  }

  loadBranches(cx) {
    const folder = this.folder();
    if (!folder) { this.output = "La comparación de ramas requiere un proyecto local."; return; }
    cx.spawn(async (cx) => {
      try {
        const result = await exec("git", ["branch", "--format=%(refname:short)"], { cwd: folder, timeout: 10000 });
        if (result.code !== 0) throw new Error(result.stderr || "No hay repositorio Git en este proyecto.");
        this.branches = result.stdout.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean).slice(0, 100);
        this.output = this.branches.length ? "Elegí una rama para ver los cambios respecto de ella." : "No hay ramas locales para comparar.";
        cx.notify();
      } catch (error) { this.output = String(error); cx.notify(); }
    });
  }

  compare(branch, cx) {
    if (this.busy) return;
    let args;
    try { args = diffArgs(branch, this.branches); }
    catch (error) { notify({ title: "Comparar ramas", body: String(error), level: "warning" }); return; }
    this.busy = true;
    this.selected = branch;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const result = await exec("git", args, { cwd: this.folder(), timeout: 20000 });
        if (result.code !== 0) throw new Error(result.stderr || "Git no pudo generar el diff.");
        this.output = result.stdout ? result.stdout.slice(0, 120000) : "No hay cambios de archivos rastreados respecto de esta rama.";
        if (result.stdout.length > 120000) this.output += "\n\n… diff truncado a 120 000 caracteres.";
      } catch (error) { this.output = String(error); }
      finally { this.busy = false; cx.notify(); }
    });
  }

  render() {
    const t = theme();
    return v_flex().size_full().p(16).gap(10).bg(t.background).text_color(t.foreground)
      .child(div().font_semibold().text_size(18).child("Comparar ramas"))
      .child(div().text_size(11).text_color(t.muted).child("Diff de archivos rastreados entre la rama elegida y el estado actual del proyecto."))
      .child(h_flex().gap(6).flex_wrap().children(this.branches.map((branch) => div().id(`compare-${branch}`).px(10).h(28)
        .flex().items_center().rounded(5).border_1().border_color(this.selected === branch ? t.accent : t.border)
        .text_size(11).cursor_pointer().role("button").accessibility_label(`Comparar con ${branch}`)
        .on_click((_event, cx) => this.compare(branch, cx)).child(branch))))
      .child(v_flex().flex_1().min_h(0).overflow_y_scrollbar().p(10).rounded(6).bg(t.surface)
        .children((this.busy ? "Cargando diff…" : this.output).split(/\r?\n/u).slice(0, 800).map((line) =>
          div().whitespace_nowrap().font_family("monospace").text_size(11)
            .text_color(line.startsWith("+") ? t.done : line.startsWith("-") ? t.blocked : t.foreground)
            .child(line || " "))));
  }
}
