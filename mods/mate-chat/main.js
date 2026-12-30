import { View, div, svg } from 'gpui-kit';
import { v_flex, h_flex, TextareaState, Textarea } from 'gpui-base';
import { appHome, home, props, theme, shared, checking, exec, readTextFile, writeTextFile, notify } from 'herdr';

const tr = (en, es) => shared('mate.locale') === 'es' ? es : en;

export default class MateChat extends View {
  init(_props, cx) {
    const options = props() ?? {};
    this.id = /^[a-f0-9-]{16,64}$/u.test(options.session ?? '') ? options.session : null;
    this.path = this.id ? `${appHome()}\\mate-chat-${this.id}.json` : null;
    this.controlPath = this.id ? `${appHome()}\\mate-chat-${this.id}-control.json` : null;
    this.state = { status: 'idle', messages: [] };
    this.raw = null;
    this.input = TextareaState.new({ placeholder: '', rows: 2 });
    this.input.on('change', (_event, cx) => cx.notify());
    if (!checking() && this.id) cx.spawn(async (cx) => {
      try {
        let raw = null;
        try { raw = await readTextFile(this.path); } catch { /* New chat: no state file yet. */ }
        if (raw) { this.raw = raw; this.state = JSON.parse(raw); }
        else if (typeof options.message === 'string' && options.message.trim()) {
          const cwd = options.cwd || home();
          this.state = { status: 'idle', threadId: null, messages: [] };
          await this.startTurn(options.message, { cwd, project: Boolean(options.project), model: options.model || '', effort: options.effort || 'default', permission: options.permission || 'default' }, cx);
        }
      } catch (error) { this.state = { ...this.state, status: 'error', error: String(error) }; cx.notify(); }
      this.poll(cx);
    });
  }

  async startTurn(message, choices, cx) {
    const requestNonce = `${Date.now()}-${Math.random()}`;
    const next = { ...this.state, status: 'connecting', error: null, requestNonce,
      messages: [...(this.state.messages ?? []), { role: 'user', text: message.trim() }],
      request: { message: message.trim(), threadId: this.state.threadId ?? null, ...choices } };
    const serialized = JSON.stringify(next);
    await writeTextFile(this.path, serialized, this.raw);
    this.raw = serialized;
    this.state = next;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const bridge = `${appHome()}\\mods\\mate-chat\\bridge.mjs`;
        const result = await exec('node', [bridge, this.path, this.controlPath], { cwd: choices.cwd, timeout: 600000 });
        if (result?.exitCode && this.state.status !== 'error') this.state = { ...this.state, status: 'error', error: result.stderr || 'Chat bridge failed.' };
      } catch (error) { this.state = { ...this.state, status: 'error', error: String(error) }; }
      cx.notify();
    });
  }

  poll(cx) {
    cx.spawn(async (cx) => {
      while (true) {
        await cx.sleep(350);
        try {
          const raw = await readTextFile(this.path);
          if (raw && raw !== this.raw) { this.raw = raw; this.state = JSON.parse(raw); cx.notify(); }
        } catch { /* The first write may still be in progress. */ }
      }
    });
  }

  send(cx) {
    const message = this.input.value().trim();
    if (!message || !['idle', 'done', 'interrupted', 'error'].includes(this.state.status)) return;
    const options = props() ?? {};
    cx.spawn(async (cx) => {
      try {
        await this.startTurn(message, { cwd: options.cwd || home(), project: Boolean(options.project), model: options.model || '', effort: options.effort || 'default', permission: options.permission || 'default' }, cx);
        this.input = TextareaState.new({ placeholder: '', rows: 2 });
        this.input.on('change', (_event, cx) => cx.notify());
        cx.notify();
      } catch (error) { notify({ title: 'Codex chat', body: String(error), level: 'error' }); }
    });
  }

  control(action, cx) {
    cx.spawn(async (cx) => {
      try {
        let previous = null;
        try { previous = await readTextFile(this.controlPath); } catch { /* First control action. */ }
        await writeTextFile(this.controlPath, JSON.stringify({ action, requestId: this.state.approval?.id, turnNonce: this.state.requestNonce, nonce: Date.now() }), previous);
      }
      catch (error) { notify({ title: 'Codex chat', body: String(error), level: 'error' }); }
      cx.notify();
    });
  }

  render() {
    const t = theme();
    const state = this.state;
    const active = ['connecting', 'working', 'approval'].includes(state.status);
    return v_flex().id('mate-chat').size_full().bg(t.background).text_color(t.foreground)
      .child(h_flex().h(53).px(20).gap(10).items_center().border_b(1).border_color(t.border)
        .child(div().font_semibold().text_size(14).child('Codex'))
        .child(div().text_size(11).text_color(t.muted).child(state.status === 'working' ? tr('Working…', 'Trabajando…') : state.status === 'approval' ? tr('Needs approval', 'Requiere aprobación') : ''))
        .child(div().flex_1())
        .when(active, (el) => el.child(div().id('chat-stop').px(10).h(28).flex().items_center().rounded(6).border_1().border_color(t.border)
          .cursor_pointer().role('button').accessibility_label(tr('Stop response', 'Detener respuesta'))
          .on_click((_event, cx) => this.control('cancel', cx)).child(tr('Stop', 'Detener')))))
      .child(v_flex().id('chat-transcript').flex_1().min_h(0).overflow_y_scrollbar().p(22).gap(16)
        .when(!(state.messages ?? []).length, (el) => el.child(v_flex().flex_1().items_center().justify_center().gap(8)
          .child(div().font_semibold().text_size(21).child(tr('Talk with Codex', 'Conversá con Codex')))
          .child(div().text_size(12).text_color(t.muted).child(tr('Write a message to start this thread.', 'Escribí un mensaje para iniciar este hilo.')))))
        .children((state.messages ?? []).map((item, index) => v_flex().id(`chat-message-${index}`).w_full().max_w(780).gap(6)
          .child(div().font_semibold().text_size(11).text_color(t.muted).child(item.role === 'user' ? tr('You', 'Vos') : 'Codex'))
          .child(div().p(13).rounded(9).bg(item.role === 'user' ? t.selected : t.surface).text_size(13).child(item.text))))
        .when(Boolean(state.activity), (el) => el.child(div().text_size(11).text_color(t.muted).child(state.activity)))
        .when(Boolean(state.error), (el) => el.child(div().p(10).rounded(7).bg(t.selected).text_size(11).child(state.error)))
        .when(Boolean(state.approval), (el) => el.child(v_flex().p(13).gap(9).rounded(9).border_1().border_color(t.border).bg(t.surface)
          .child(div().font_semibold().text_size(12).child(tr('Codex requests approval', 'Codex solicita aprobación')))
          .child(div().text_size(11).text_color(t.muted).child(state.approval.detail))
          .child(h_flex().gap(8)
            .child(div().id('chat-decline').px(12).h(30).flex().items_center().rounded(6).border_1().border_color(t.border).cursor_pointer().role('button')
              .accessibility_label(tr('Decline request', 'Rechazar solicitud')).on_click((_event, cx) => this.control('decline', cx)).child(tr('Decline', 'Rechazar')))
            .child(div().id('chat-accept').px(12).h(30).flex().items_center().rounded(6).bg(t.solid).text_color(t.solid_foreground).cursor_pointer().role('button')
              .accessibility_label(tr('Approve once', 'Aprobar una vez')).on_click((_event, cx) => this.control('accept', cx)).child(tr('Approve once', 'Aprobar una vez')))))))
      .child(v_flex().p(14).gap(8).border_t(1).border_color(t.border)
        .child(Textarea.new(this.input).w_full().h(65).text_size(13).text_color(t.foreground).accessibility_label(tr('Message Codex', 'Mensaje a Codex')))
        .child(h_flex().items_center().child(div().flex_1().text_size(10).text_color(t.muted)
          .child(tr('Approvals are always requested. Your Codex account handles authentication.', 'Las aprobaciones se solicitan siempre. Tu cuenta de Codex gestiona la autenticación.')))
          .child(div().id('chat-send').px(14).h(31).flex().items_center().rounded(7).bg(t.solid).text_color(t.solid_foreground)
            .cursor_pointer().role('button').accessibility_label(tr('Send message', 'Enviar mensaje'))
            .on_click((_event, cx) => this.send(cx)).child(tr('Send', 'Enviar')))));
  }
}
