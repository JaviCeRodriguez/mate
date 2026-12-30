import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea } from "gpui-base";
import { spaces, props, theme, writeTextFile, notify } from "herdr";
import { saveNewDocument } from "./model.js";

export default class MateDocument extends View {
  init() {
    this.name = InputState.new({ placeholder: "Nombre del archivo" });
    this.body = TextareaState.new({ placeholder: "", rows: 12 });
    this.saving = false;
    this.saved = null;
    this.savedPath = null;
    this.savedContent = null;
    this.body.focus();
  }

  save(cx) {
    if (this.saving) return;
    const space = spaces().find((entry) => entry.id === props()?.project);
    if (!space?.folder || space.machine) { notify({ title: "Guardar documento", body: "Elegí un proyecto local con carpeta.", level: "warning" }); return; }
    this.saving = true;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const content = this.body.value();
        if (content.length > 250000) throw new Error("El documento supera 250 000 caracteres.");
        if (this.savedPath) {
          await writeTextFile(this.savedPath, content, this.savedContent);
          this.savedContent = content;
        } else {
          const saved = await saveNewDocument(space.folder, this.name.value(), content, async (path, text, expected) => {
            await writeTextFile(path, text, expected);
            this.savedPath = path;
          });
          if (saved) { this.saved = this.name.value().trim(); this.savedContent = content; }
        }
      } catch (error) {
        notify({ title: "Guardar documento", body: String(error), level: "error" });
      } finally { this.saving = false; cx.notify(); }
    });
  }

  render() {
    const t = theme();
    return v_flex().size_full().p(20).gap(12).bg(t.background).text_color(t.foreground)
      .child(div().font_semibold().text_size(18).child(this.saved ?? "Documento nuevo"))
      .child(div().text_size(11).text_color(t.muted).child("Texto sin formato. Se guarda como archivo nuevo en la carpeta del proyecto; nunca reemplaza uno existente."))
      .child(this.saved ? div().text_size(11).text_color(t.muted).child(this.savedPath) : Input.new(this.name).w_full().h(34).text_size(12).text_color(t.foreground))
      .child(Textarea.new(this.body).w_full().flex_1().min_h(0).text_size(13).text_color(t.foreground))
      .child(h_flex().items_center()
        .child(div().flex_1().text_size(11).text_color(t.muted).child(this.saved ? "Guardado" : "Sin guardar"))
        .child(div().id("document-save").px(14).h(32).flex().items_center().rounded(6)
          .bg(t.solid).text_color(t.solid_foreground).font_semibold().text_size(11)
          .cursor_pointer().role("button").accessibility_label("Guardar documento nuevo")
          .on_click((_event, cx) => this.save(cx)).child(this.saving ? "Guardando…" : "Guardar")));
  }
}
