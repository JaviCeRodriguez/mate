import { View, div, PathBuilder } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, exec, theme, shared } from "herdr";
import { READ, logArgs, parseLog, commitUrl } from "./data.js";
import { layoutLanes } from "./lanes.js";

const ROW = 44, LANE = 12, LIMIT = 100;
const colors = (t) => [t.ansi4, t.ansi2, t.ansi5, t.ansi3, t.ansi6, t.ansi1];
const message = (error) => String(error?.message ?? error);
const tr = (en, es) => shared("mate.locale") === "es" ? es : en;
const dateLocale = () => shared("mate.locale") === "es" ? "es-AR" : "en-US";

export default class MateHistory extends View {
  init(_props, cx) {
    this.context = null;
    this.commits = [];
    this.graph = { rows: [], width: 1 };
    this.selected = null;
    this.details = null;
    this.published = false;
    this.loading = false;
    this.error = null;
    this.generation = 0;
    this.refresh(cx);
  }

  refresh(cx) {
    const space = spaces().find((item) => item.active);
    const folder = space?.folder;
    const on = space?.machine ?? null;
    this.context = JSON.stringify([folder, on]);
    const generation = ++this.generation;
    this.commits = [];
    this.graph = { rows: [], width: 1 };
    this.selected = null;
    this.details = null;
    this.published = false;
    this.remote = null;
    this.loading = Boolean(folder);
    this.error = folder ? null : tr("Open a project to view its history.", "Abrí un proyecto para ver su historial.");
    if (!folder) { cx.notify(); return; }
    cx.spawn(async (cx) => {
      try {
        const top = await exec("git", [...READ, "rev-parse", "--show-toplevel"], { cwd: folder, on, timeout: 10000 });
        if (top.code !== 0) throw new Error(tr("This folder is not a Git repository.", "Esta carpeta no es un repositorio Git."));
        const root = top.stdout.trim();
        const [history, remote] = await Promise.all([
          exec("git", logArgs(LIMIT), { cwd: root, on, timeout: 15000 }),
          exec("git", [...READ, "config", "--get", "remote.origin.url"], { cwd: root, on, timeout: 10000 }),
        ]);
        if (history.code !== 0) throw new Error(history.stderr.trim() || tr("Could not read Git history.", "No se pudo leer el historial Git."));
        const commits = parseLog(history.stdout);
        if (generation !== this.generation) return;
        this.root = root;
        this.on = on;
        this.remote = remote.code === 0 ? remote.stdout.trim() : null;
        this.commits = commits;
        this.graph = layoutLanes(commits);
      } catch (error) {
        if (generation === this.generation) this.error = message(error);
      } finally {
        if (generation === this.generation) { this.loading = false; cx.notify(); }
      }
    });
    cx.notify();
  }

  select(commit, cx) {
    this.selected = commit.hash;
    this.details = null;
    this.published = false;
    const generation = this.generation;
    const root = this.root, on = this.on;
    cx.spawn(async (cx) => {
      try {
        const [body, remoteRefs] = await Promise.all([
          exec("git", [...READ, "show", "-s", "--format=%B", "--no-show-signature", commit.hash], { cwd: root, on, timeout: 10000 }),
          exec("git", [...READ, "for-each-ref", `--contains=${commit.hash}`, "--format=%(refname)", "refs/remotes/origin"], { cwd: root, on, timeout: 10000 }),
        ]);
        if (body.code !== 0) throw new Error(body.stderr.trim() || tr("Could not read the commit.", "No se pudo leer el commit."));
        if (generation === this.generation && this.selected === commit.hash) {
          const full = body.stdout.trim();
          this.details = full.length > 12000 ? `${full.slice(0, 12000)}\n… (${tr("description truncated", "descripción recortada")})` : full;
          this.published = remoteRefs.code === 0 && Boolean(remoteRefs.stdout.trim());
        }
      } catch (error) {
        if (generation === this.generation && this.selected === commit.hash) this.details = message(error);
      } finally { cx.notify(); }
    });
    cx.notify();
  }

  graphCell(row, t) {
    const width = Math.min(180, Math.max(30, this.graph.width * LANE + 12));
    const x = (lane) => 10 + lane * LANE;
    const lines = new Map();
    for (const [a, ya, b, yb, colorLane] of row.segments) {
      const color = colors(t)[colorLane % colors(t).length];
      let path = lines.get(color) ?? PathBuilder.stroke(1.5);
      path = path.move_to(x(a), ya * ROW);
      if (a === b) path = path.line_to(x(b), yb * ROW);
      else path = path.cubic_bezier_to(x(b), yb * ROW, x(a), (ya + yb) * ROW / 2, x(b), (ya + yb) * ROW / 2);
      lines.set(color, path);
    }
    const color = colors(t)[row.lane % colors(t).length];
    return div().relative().w(width).h(ROW).flex_none().overflow_hidden()
      .children([...lines].map(([stroke, path]) => window.paint_path(path.build(), stroke).absolute().top(0).left(0).size_full()))
      .child(div().absolute().left(x(row.lane) - 4).top(ROW / 2 - 4).size(8).rounded(4).bg(color));
  }

  render(cx) {
    const space = spaces().find((item) => item.active);
    if (JSON.stringify([space?.folder, space?.machine ?? null]) !== this.context) this.refresh(cx);
    const t = theme();
    const selected = this.commits.find((item) => item.hash === this.selected);
    const link = selected && this.published ? commitUrl(this.remote, selected.hash) : null;
    return v_flex().id("mate-history").size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(12)
      .child(h_flex().h(36).px(12).items_center().border_b(1).border_color(t.border)
        .child(div().font_semibold().child(tr("Git history", "Historial Git")))
        .child(div().ml(6).text_size(10).text_color(t.dim).child(this.commits.length === LIMIT ? tr("100 recent", "100 recientes") : `${this.commits.length} commits`))
        .child(div().flex_1())
        .child(div().id("history-refresh").px(6).cursor_pointer().text_color(t.accent).on_click((_event, cx) => this.refresh(cx)).child(tr("Refresh", "Actualizar"))))
      .when(Boolean(this.error) || this.loading || !this.commits.length, (el) => el.child(div().p(12).text_color(t.muted).child(this.error || (this.loading ? tr("Loading…", "Cargando…") : tr("No commits yet.", "Todavía no hay commits.")))))
      .child(v_flex().id("history-rows").flex_1().min_h(0).overflow_y_scrollbar()
        .children(this.commits.map((commit, i) => h_flex().id(`history-${commit.hash}`).h(ROW).w_full().flex_none().items_center().overflow_hidden()
          .when(this.selected === commit.hash, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover)).cursor_pointer().on_click((_event, cx) => this.select(commit, cx))
          .child(this.graphCell(this.graph.rows[i], t))
          .child(v_flex().flex_1().min_w(0).pr(8)
            .child(div().truncate().font_medium().child(commit.subject || tr("(no message)", "(sin mensaje)")))
            .child(div().truncate().text_size(10).text_color(t.muted).child(`${commit.author} · ${new Date(commit.date).toLocaleDateString(dateLocale())} · ${commit.hash.slice(0, 8)}${commit.refs.length ? " · " + commit.refs.join(", ") : ""}`))))))
      .when(Boolean(selected), (el) => el.child(v_flex().h(190).min_h(0).p(10).gap(6).border_t(1).border_color(t.border).overflow_y_scrollbar()
        .child(div().font_semibold().child(selected.subject || tr("(no message)", "(sin mensaje)")))
        .child(div().text_color(t.muted).child(`${selected.author} · ${new Date(selected.date).toLocaleString(dateLocale())}`))
        .child(div().text_color(t.muted).child(`Commit ${selected.hash}`))
        .child(div().child(this.details ?? tr("Loading description…", "Cargando descripción…")))
        .when(Boolean(this.remote) && !link, (detail) => detail.child(div().text_color(t.dim).child(tr("A link will appear when origin contains this commit.", "El enlace aparecerá cuando origin contenga este commit."))))
        .when(Boolean(link), (detail) => detail.child(div().id("history-link").text_color(t.accent).cursor_pointer()
          .on_click((_event, cx) => cx.open_url(link)).child(tr("Open commit in browser ↗", "Abrir commit en navegador ↗"))))));
  }
}
