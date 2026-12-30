import { View, div } from "gpui-kit";
import { v_flex, h_flex, InputState, Input } from "gpui-base";
import { checking, spaces, props, theme, exec, notify, shared } from "herdr";
import { listArgs, fileDiffArgs } from "./model.js";
import { parseDiff, diffSummary, parseNameStatus, applyNumstat } from "./parse.js";

const tr = (en, es) => shared("mate.locale") === "es" ? es : en;

export default class MateCompare extends View {
  init(_props, cx) {
    this.branches = [];
    this.selected = null;
    this.selectedFile = 0;
    this.files = [];
    this.error = null;
    this.busy = false;
    this.loadingBranches = true;
    this.truncated = false;
    this.fileLoading = false;
    this.fileError = null;
    this.fileGeneration = 0;
    this.branchOpen = false;
    this.searchEn = InputState.new({ placeholder: "Filter branches" });
    this.searchEs = InputState.new({ placeholder: "Filtrar ramas" });
    this.searchEn.on("change", (_event, cx) => { if (this.searchEs.value() !== this.searchEn.value()) this.searchEs.set_value(this.searchEn.value()); cx.notify(); });
    this.searchEs.on("change", (_event, cx) => { if (this.searchEn.value() !== this.searchEs.value()) this.searchEn.set_value(this.searchEs.value()); cx.notify(); });
    if (!checking()) this.loadBranches(cx);
  }

  folder() {
    const space = spaces().find((entry) => entry.id === props()?.project);
    return space && !space.machine ? space.folder : null;
  }

  loadBranches(cx) {
    const folder = this.folder();
    if (!folder) { this.error = tr("Branch comparison needs a local project.", "La comparación necesita un proyecto local."); this.loadingBranches = false; return; }
    cx.spawn(async (cx) => {
      try {
        const result = await exec("git", ["branch", "--format=%(refname:short)"], { cwd: folder, timeout: 10000 });
        if (result.code !== 0) throw new Error(result.stderr || "Git repository not found in this project.");
        this.branches = result.stdout.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean).slice(0, 100);
        this.error = null;
      } catch (error) { this.error = String(error); }
      finally { this.loadingBranches = false; cx.notify(); }
    });
  }

  compare(branch, cx) {
    if (this.busy) return;
    let namesArgs, statsArgs;
    try { namesArgs = listArgs(branch, this.branches, "name-status"); statsArgs = listArgs(branch, this.branches, "numstat"); }
    catch (error) { notify({ title: tr("Compare branches", "Comparar ramas"), body: String(error), level: "warning" }); return; }
    this.busy = true;
    this.selected = branch;
    this.selectedFile = 0;
    this.files = [];
    this.error = null;
    this.fileError = null;
    this.branchOpen = false;
    this.fileGeneration++;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const [names, stats] = await Promise.all([
          exec("git", namesArgs, { cwd: this.folder(), timeout: 20000 }),
          exec("git", statsArgs, { cwd: this.folder(), timeout: 20000 }),
        ]);
        if (names.code !== 0 || stats.code !== 0) throw new Error(names.stderr || stats.stderr || "Git could not list the changes.");
        this.files = applyNumstat(parseNameStatus(names.stdout), stats.stdout);
        if (this.files.length) {
          try {
            const path = this.files[0].path;
            const detail = await exec("git", fileDiffArgs(branch, path, this.branches, this.files.map((file) => file.path)),
              { cwd: this.folder(), timeout: 20000 });
            if (detail.code !== 0) throw new Error(detail.stderr || "Git could not read the file diff.");
            this.truncated = detail.stdout.length > 120000;
            this.files[0].hunks = parseDiff(detail.stdout.slice(0, 120000))[0]?.hunks || [];
          } catch (error) { this.fileError = String(error); }
        }
      } catch (error) { this.error = String(error); }
      finally { this.busy = false; cx.notify(); }
    });
  }

  selectFile(index, cx) {
    if (this.busy || index === this.selectedFile) return;
    this.selectedFile = index;
    this.truncated = false;
    this.fileError = null;
    const file = this.files[index];
    if (file.hunks.length) { cx.notify(); return; }
    this.fileLoading = true;
    const generation = ++this.fileGeneration;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const result = await exec("git", fileDiffArgs(this.selected, file.path, this.branches, this.files.map((item) => item.path)),
          { cwd: this.folder(), timeout: 20000 });
        if (result.code !== 0) throw new Error(result.stderr || "Git could not read the file diff.");
        if (generation === this.fileGeneration) {
          this.truncated = result.stdout.length > 120000;
          file.hunks = parseDiff(result.stdout.slice(0, 120000))[0]?.hunks || [];
        }
      } catch (error) { if (generation === this.fileGeneration) this.fileError = String(error); }
      finally { if (generation === this.fileGeneration) { this.fileLoading = false; cx.notify(); } }
    });
  }

  render() {
    const t = theme();
    const summary = diffSummary(this.files);
    const current = this.files[this.selectedFile];
    const search = shared("mate.locale") === "es" ? this.searchEs : this.searchEn;
    const branches = this.branches.filter((branch) => branch.toLocaleLowerCase().includes(search.value().trim().toLocaleLowerCase()));
    const surface = v_flex().id("mate-compare").size_full().min_h(0).bg(t.background).text_color(t.foreground);
    const header = v_flex().px(20).pt(18).pb(14).gap(12).border_b(1).border_color(t.border)
      .child(h_flex().items_center().gap(12)
        .child(v_flex().flex_1().min_w(0).gap(3)
          .child(div().font_semibold().text_size(20).child(tr("Compare branches", "Comparar ramas")))
          .child(div().text_size(11).text_color(t.muted).child(tr("Review tracked changes against a local branch", "Revisá los cambios rastreados respecto de una rama local"))))
        .when(Boolean(this.selected), (el) => el.child(h_flex().gap(10).text_size(11)
          .child(div().text_color(t.muted).child(`${summary.files} ${tr("files", "archivos")}`))
          .child(div().text_color(t.done).child(`+${summary.added}`))
          .child(div().text_color(t.blocked).child(`−${summary.removed}`)))))
      .child(h_flex().items_center().gap(9)
        .child(div().text_size(11).font_semibold().text_color(t.muted).child(tr("Base branch", "Rama base")))
        .child(div().id("compare-branch-trigger").px(12).h(32).min_w(165).flex().items_center().rounded(6)
          .border_1().border_color(t.border).bg(t.surface).text_size(12).cursor_pointer().role("button")
          .accessibility_label(tr("Choose base branch", "Elegir rama base"))
          .on_click((_event, cx) => { this.branchOpen = !this.branchOpen; cx.notify(); })
          .child(this.selected || tr("Choose a branch", "Elegí una rama")))
        .when(this.busy, (el) => el.child(div().text_size(11).text_color(t.muted).child(tr("Comparing…", "Comparando…")))));
    surface.child(header);
    if (this.branchOpen) surface.child(v_flex().id("compare-branch-menu").ml(20).mt(8).p(8).gap(4).w_full().max_w(360).h(170).min_h(0)
      .overflow_y_scrollbar().rounded(7).border_1().border_color(t.border).bg(t.popover)
      .child(div().w_full().px(7).rounded(5).border_1().border_color(t.border).bg(t.input)
        .child(Input.new(search).w_full().h(30).text_size(12).text_color(t.foreground)
          .accessibility_label(tr("Filter branches", "Filtrar ramas"))))
      .children(branches.map((branch, index) => div().id(`compare-branch-${index}`).h(26).px(8).flex().items_center().rounded(4)
        .text_size(11).cursor_pointer().role("button").accessibility_label(`${tr("Compare with", "Comparar con")} ${branch}`)
        .hover((s) => s.bg(t.hover)).on_click((_event, cx) => this.compare(branch, cx)).child(branch))));
    if (this.error || this.loadingBranches || !this.selected || !this.files.length) {
      const message = this.error || (this.loadingBranches ? tr("Finding local branches…", "Buscando ramas locales…")
        : !this.branches.length ? tr("No local branches are available.", "No hay ramas locales disponibles.")
        : this.busy ? tr("Listing changed files…", "Listando archivos modificados…")
        : !this.selected ? tr("Choose a base branch to inspect its changes.", "Elegí una rama base para ver los cambios.")
        : tr("No tracked changes against this branch.", "No hay cambios rastreados respecto de esta rama."));
      return surface.child(v_flex().flex_1().items_center().justify_center().gap(7)
        .child(div().font_semibold().text_size(15).child(this.error ? tr("Comparison unavailable", "Comparación no disponible") : tr("Ready to review", "Listo para revisar")))
        .child(div().text_size(12).text_color(t.muted).child(message)));
    }
    surface.child(h_flex().flex_1().min_h(0)
      .child(v_flex().id("compare-file-list").w(246).min_w(190).h_full().min_h(0).overflow_y_scrollbar()
        .bg(t.chrome).border_r(1).border_color(t.border)
        .child(div().h(34).px(13).flex().items_center().text_size(11).font_semibold().text_color(t.muted)
          .child(tr("Changed files", "Archivos modificados")))
        .children(this.files.map((file, index) => h_flex().id(`compare-file-${index}`).h(47).px(12).gap(8).items_center()
          .cursor_pointer().role("button").accessibility_label(`${file.path}, +${file.added}, -${file.removed}`)
          .when(this.selectedFile === index, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover)).on_click((_event, cx) => this.selectFile(index, cx))
          .child(div().w(19).flex_none().font_semibold().text_size(11).text_color(file.status === "deleted" ? t.blocked : t.done)
            .child(({ added: "A", deleted: "D", renamed: "R", binary: "B" })[file.status] || "M"))
          .child(v_flex().flex_1().min_w(0).gap(2)
            .child(div().truncate().font_semibold().text_size(11).child(file.path.split(/[\\/]/u).pop()))
            .child(div().truncate().text_size(10).text_color(t.muted).child(file.path)))
          .child(div().text_size(10).text_color(t.done).child(`+${file.added}`))
          .child(div().text_size(10).text_color(t.blocked).child(`−${file.removed}`)))))
      .child(v_flex().id("compare-diff-panel").flex_1().min_w(0).min_h(0).bg(t.surface)
        .child(h_flex().h(42).px(14).gap(10).items_center().border_b(1).border_color(t.border)
          .child(div().flex_1().min_w(0).truncate().font_semibold().text_size(12).child(current?.path || ""))
          .child(div().text_size(10).text_color(t.muted).child(tr("Scroll for long lines →", "Desplazá para líneas largas →")))
          .when(this.truncated, (el) => el.child(div().text_size(10).text_color(t.blocked)
            .child(tr("Diff truncated", "Diff truncado")))))
        .child(v_flex().id("compare-diff-lines").flex_1().min_h(0).overflow_y_scrollbar().overflow_x_scrollbar()
          .when(this.fileLoading || this.fileError || !current?.hunks.length, (el) => el.child(div().p(20).text_size(12).text_color(t.muted)
            .child(this.fileError || (this.fileLoading ? tr("Loading file changes…", "Cargando cambios del archivo…")
              : tr("No text changes to display.", "No hay cambios de texto para mostrar.")))))
          .children((current?.hunks || []).flatMap((hunk, hunkIndex) => [
            div().id(`compare-hunk-${hunkIndex}`).w_full().px(14).py(7).font_family("monospace").text_size(11)
              .bg(t.raised).text_color(t.muted).child(hunk.header),
            ...hunk.lines.slice(0, 500).map((line, lineIndex) => h_flex().id(`compare-line-${hunkIndex}-${lineIndex}`)
              .w_full().min_w(0).min_h(22).items_center().font_family("monospace").text_size(11)
              .bg(line.kind === "added" ? (t.diff_added_bg || t.selected) : line.kind === "removed" ? (t.diff_removed_bg || t.raised) : t.surface)
              .child(div().w(35).flex_none().text_color(t.dim).child(line.old == null ? "" : String(line.old)))
              .child(div().w(35).flex_none().text_color(t.dim).child(line.current == null ? "" : String(line.current)))
              .child(div().w(18).flex_none().font_semibold().text_color(line.kind === "added" ? t.done : line.kind === "removed" ? t.blocked : t.muted)
                .child(line.kind === "added" ? "+" : line.kind === "removed" ? "−" : " "))
              .child(div().whitespace_nowrap().text_color(t.foreground).child(line.text || " "))),
          ])))));
    return surface;
  }
}
