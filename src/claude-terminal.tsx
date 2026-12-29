import { useEffect, useRef, useState } from "react";
import { Terminal, type ITheme } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { api, type TerminalEvent } from "./api";
import type { ResolvedTheme } from "./theme";

function terminalTheme(): ITheme {
  // xterm needs concrete CSS colors (not custom-property expressions).
  const styles = getComputedStyle(document.documentElement);
  const color = (role: string) =>
    styles.getPropertyValue("--mate-" + role).trim();
  return {
    background: color("surface"),
    foreground: color("text"),
    cursor: color("accent"),
    cursorAccent: color("surface"),
    selectionBackground: color("selection"),
    black: color("deep"),
    red: color("danger"),
    green: color("success"),
    yellow: color("warning"),
    blue: color("link"),
    magenta: color("danger"),
    cyan: color("link"),
    white: color("text"),
    brightBlack: color("muted"),
    brightRed: color("danger"),
    brightGreen: color("accent"),
    brightYellow: color("warning"),
    brightBlue: color("link"),
    brightMagenta: color("danger"),
    brightCyan: color("link"),
    brightWhite: color("text"),
  };
}

export function ClaudeTerminal({
  onActive,
  theme,
}: {
  onActive: (active: boolean) => void;
  theme: ResolvedTheme;
}) {
  const host = useRef<HTMLDivElement>(null),
    term = useRef<Terminal | null>(null),
    fit = useRef<FitAddon | null>(null);
  const run = useRef(""),
    queued = useRef(0),
    stopping = useRef(false),
    onActiveRef = useRef(onActive);
  onActiveRef.current = onActive;
  const [ready, setReady] = useState(false),
    [active, setActive] = useState(false),
    [backend, setBackend] = useState("Native PTY"),
    [notice, setNotice] = useState(
      "Ready to launch or reattach the installed official CLI",
    );
  useEffect(() => {
    if (!host.current) return;
    const t = new Terminal({
      fontFamily: getComputedStyle(document.documentElement)
        .getPropertyValue("--mate-mono")
        .trim(),
      fontSize: 12,
      lineHeight: 1.25,
      scrollback: 2000,
      theme: terminalTheme(),
      allowProposedApi: false,
    });
    const f = new FitAddon();
    t.loadAddon(f);
    t.open(host.current);
    f.fit();
    term.current = t;
    fit.current = f;
    const input = t.onData((data) => {
      if (run.current && !stopping.current)
        void api
          .terminalInput(run.current, data)
          .catch(() => setNotice("Terminal input could not be sent"));
    });
    let timer: number | undefined;
    const observer = new ResizeObserver(() => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        f.fit();
        if (run.current)
          void api.terminalResize(run.current, t.rows, t.cols).catch(() => {});
      }, 80);
    });
    observer.observe(host.current);
    let dispose: (() => void) | undefined;
    let unmounted = false;
    api
      .onTerminal((ev: TerminalEvent) => {
        if (ev.run_id !== run.current) return;
        if (ev.kind === "data") {
          if (queued.current + ev.data.length > 512 * 1024) {
            if (!stopping.current) {
              stopping.current = true;
              setNotice(
                "Terminal output exceeded renderer limit; stopping safely",
              );
              void api.terminalStop(run.current).catch(() => {});
            }
            return;
          }
          queued.current += ev.data.length;
          t.write(new Uint8Array(ev.data), () => {
            queued.current = Math.max(0, queued.current - ev.data.length);
            void api.terminalCredit(ev.run_id, ev.data.length).catch(() => {});
          });
          return;
        }
        if (ev.kind === "ready") {
          setNotice(ev.text);
          f.fit();
          void api.terminalResize(run.current, t.rows, t.cols).catch(() => {});
          t.focus();
          return;
        }
        if (ev.kind === "backend") setBackend(ev.text);
        if (ev.kind === "error" || ev.kind === "status") setNotice(ev.text);
        if (ev.kind === "end") {
          run.current = "";
          stopping.current = false;
          setActive(false);
          onActiveRef.current(false);
        }
      })
      .then((fn) => {
        if (unmounted) fn();
        else {
          dispose = fn;
          setReady(true);
        }
      })
      .catch(() => setNotice("Terminal event connection unavailable"));
    return () => {
      unmounted = true;
      dispose?.();
      if (run.current) void api.terminalDetach(run.current).catch(() => {});
      run.current = "";
      onActiveRef.current(false);
      observer.disconnect();
      if (timer !== undefined) clearTimeout(timer);
      input.dispose();
      t.dispose();
      term.current = null;
      fit.current = null;
    };
  }, []);
  useEffect(() => {
    if (term.current) term.current.options.theme = terminalTheme();
  }, [theme]);
  const start = async () => {
    if (!ready || active) return;
    if (
      !confirm(
        "Open or launch the unmodified local Claude Code CLI in this workspace? Its own authentication, permissions, usage and billing apply, and prompts/context may leave your computer. Mate does not store sign-in credentials. If herdr-core is enabled, it retains terminal state locally. Verify provider terms and do not paste secrets.",
      )
    )
      return;
    const id = crypto.randomUUID();
    run.current = id;
    stopping.current = false;
    setActive(true);
    onActiveRef.current(true);
    queued.current = 0;
    term.current?.reset();
    try {
      await api.terminalStart(id);
    } catch (e) {
      setNotice(String(e));
      run.current = "";
      setActive(false);
      onActiveRef.current(false);
    }
  };
  const stop = async () => {
    if (run.current) {
      stopping.current = true;
      try {
        await api.terminalStop(run.current);
      } catch (e) {
        setNotice(String(e));
      }
    }
  };
  return (
    <div className="claude-terminal">
      <div className="terminal-toolbar">
        <div>
          <b>Claude Code · {backend}</b>
          <small>{notice}</small>
        </div>
        {active ? (
          <button className="secondary" onClick={stop}>
            Stop terminal
          </button>
        ) : (
          <button className="primary" disabled={!ready} onClick={start}>
            Launch or reattach CLI
          </button>
        )}
      </div>
      <p className="terminal-note">
        Official CLI controls approval and sign-in. Use the provider’s native
        authentication route.{" "}
        {backend === "herdr-core"
          ? "herdr-core keeps local terminal state."
          : "Native terminal output is ephemeral."}
      </p>
      <div className="terminal-host" ref={host} />
    </div>
  );
}
