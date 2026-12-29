//! Terminal protocol boundary shared by the opt-in herdr-core adapter.
//! Codex app-server remains a separate structured conversation path.

use serde::Deserialize;
use serde_json::Value;
use std::collections::HashMap;

const MAX_PLAIN_MESSAGE: usize = 1024 * 1024;
const MAX_FRAME_PAYLOAD: usize = 16 * 1024 * 1024;
const MAX_EVENT_LINE: usize = 1024 * 1024;

#[derive(Debug, PartialEq, Eq)]
pub enum RuntimeError {
    Oversized,
    InvalidJson,
    InvalidEnvelope,
    RemoteError,
    InvalidFrame,
}

#[derive(Deserialize)]
struct RpcReply {
    jsonrpc: String,
    id: serde_json::Value,
    result: Option<serde_json::Value>,
    error: Option<serde_json::Value>,
}

/// Validate one plain-mode response before any preview adapter consumes it.
/// An unsolicited event or a response for a different request must never be
/// interpreted as a successful handshake.
pub fn parse_reply(line: &[u8], expected_id: u64) -> Result<serde_json::Value, RuntimeError> {
    if line.len() > MAX_PLAIN_MESSAGE {
        return Err(RuntimeError::Oversized);
    }
    let reply: RpcReply = serde_json::from_slice(line).map_err(|_| RuntimeError::InvalidJson)?;
    if reply.jsonrpc != "2.0" || reply.id.as_u64() != Some(expected_id) {
        return Err(RuntimeError::InvalidEnvelope);
    }
    if reply.error.is_some() {
        return Err(RuntimeError::RemoteError);
    }
    reply.result.ok_or(RuntimeError::InvalidEnvelope)
}

/// `hello` must explicitly report generation 1 before framed terminal streams
/// are negotiated. A missing or changed generation is unsupported.
pub fn supports_generation_one(hello: &serde_json::Value) -> bool {
    hello.get("generation").and_then(|v| v.as_u64()) == Some(1)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RuntimeTerminalState {
    Live,
    Lost,
    Finished,
}

/// Only process lifetime is reconciled here. OSC status is deliberately not
/// interpreted as agent identity, permission or approval state.
pub struct EventTracker {
    seq: u64,
    terminals: HashMap<String, RuntimeTerminalState>,
    pending: Vec<u8>,
}

impl EventTracker {
    pub fn from_snapshot(snapshot: &Value) -> Result<Self, RuntimeError> {
        let mut tracker = Self {
            seq: 0,
            terminals: HashMap::new(),
            pending: Vec::new(),
        };
        tracker.replace_snapshot(snapshot)?;
        Ok(tracker)
    }

    fn replace_snapshot(&mut self, snapshot: &Value) -> Result<(), RuntimeError> {
        let seq = snapshot["seq"]
            .as_u64()
            .ok_or(RuntimeError::InvalidEnvelope)?;
        let records = snapshot["terminals"]
            .as_array()
            .ok_or(RuntimeError::InvalidEnvelope)?;
        let mut terminals = HashMap::new();
        for record in records {
            let address = record["address"]
                .as_str()
                .ok_or(RuntimeError::InvalidEnvelope)?;
            let state = Self::record_state(record)?;
            if terminals.insert(address.to_owned(), state).is_some() {
                return Err(RuntimeError::InvalidEnvelope);
            }
        }
        self.seq = seq;
        self.terminals = terminals;
        Ok(())
    }

    fn record_state(record: &Value) -> Result<RuntimeTerminalState, RuntimeError> {
        match record["state"].as_str() {
            Some("finished") => Ok(RuntimeTerminalState::Finished),
            Some("live") if record["pid"].is_null() && !record["reason"].is_null() => {
                Ok(RuntimeTerminalState::Lost)
            }
            Some("live") => Ok(RuntimeTerminalState::Live),
            _ => Err(RuntimeError::InvalidEnvelope),
        }
    }

    pub fn terminal_state(&self, address: &str) -> Option<RuntimeTerminalState> {
        self.terminals.get(address).copied()
    }

    /// Event channels are JSON lines. A line may be split across framed DATA
    /// payloads; each pending line has a strict size cap.
    pub fn push(&mut self, bytes: &[u8]) -> Result<(), RuntimeError> {
        for part in bytes.split_inclusive(|b| *b == b'\n') {
            if self.pending.len().saturating_add(part.len()) > MAX_EVENT_LINE {
                return Err(RuntimeError::Oversized);
            }
            self.pending.extend_from_slice(part);
            if self.pending.last() == Some(&b'\n') {
                let line = std::mem::take(&mut self.pending);
                self.apply_line(&line)?;
            }
        }
        Ok(())
    }

    fn apply_line(&mut self, line: &[u8]) -> Result<(), RuntimeError> {
        let message: Value = serde_json::from_slice(line).map_err(|_| RuntimeError::InvalidJson)?;
        if message["jsonrpc"] != "2.0" || message.get("id").is_some() {
            return Err(RuntimeError::InvalidEnvelope);
        }
        let params = &message["params"];
        let seq = params["seq"]
            .as_u64()
            .ok_or(RuntimeError::InvalidEnvelope)?;
        if seq <= self.seq {
            return Ok(());
        }
        match message["method"].as_str() {
            Some("missed") => self.replace_snapshot(params),
            Some("heartbeat") => {
                self.seq = seq;
                Ok(())
            }
            Some("event") => {
                let address = params["terminal"]
                    .as_str()
                    .ok_or(RuntimeError::InvalidEnvelope)?;
                match params["type"].as_str() {
                    Some("created" | "restarted") => {
                        let record = &params["data"];
                        if record["address"].as_str() != Some(address) {
                            return Err(RuntimeError::InvalidEnvelope);
                        }
                        self.terminals
                            .insert(address.to_owned(), Self::record_state(record)?);
                    }
                    Some("finished") => {
                        self.terminals
                            .insert(address.to_owned(), RuntimeTerminalState::Finished);
                    }
                    Some("lost") => {
                        self.terminals
                            .insert(address.to_owned(), RuntimeTerminalState::Lost);
                    }
                    Some("removed") => {
                        self.terminals.remove(address);
                    }
                    Some("labels") => {
                        if let Some(record) = params["data"].get("record") {
                            self.terminals
                                .insert(address.to_owned(), Self::record_state(record)?);
                        } else {
                            // Without a full record, a label change can mean
                            // either continued membership or removal from the
                            // filtered view. Re-subscribe for an exact snapshot.
                            return Err(RuntimeError::InvalidEnvelope);
                        }
                    }
                    Some("keep" | "status" | "turn" | "title" | "size" | "foreground") => {}
                    _ => return Err(RuntimeError::InvalidEnvelope),
                }
                self.seq = seq;
                Ok(())
            }
            _ => Err(RuntimeError::InvalidEnvelope),
        }
    }
}

/// Decode a complete frame without interpreting terminal bytes as JSON or
/// accepting an unbounded payload allocation. The caller owns stream buffering.
pub fn parse_frame(frame: &[u8]) -> Result<(u32, u8, &[u8]), RuntimeError> {
    if frame.len() < 9 {
        return Err(RuntimeError::InvalidFrame);
    }
    let channel = u32::from_le_bytes(frame[0..4].try_into().unwrap());
    let kind = frame[4];
    let length = u32::from_le_bytes(frame[5..9].try_into().unwrap()) as usize;
    if kind > 7 || length > MAX_FRAME_PAYLOAD || frame.len() != 9 + length {
        return Err(RuntimeError::InvalidFrame);
    }
    Ok((channel, kind, &frame[9..]))
}

/// Stream decoder. Check the advertised size as soon as the nine-byte header
/// is available, before collecting the payload from an untrusted peer.
#[derive(Default)]
pub struct FrameBuffer {
    pending: Vec<u8>,
}

impl FrameBuffer {
    pub fn push(&mut self, chunk: &[u8]) -> Result<(), RuntimeError> {
        if self.pending.len().saturating_add(chunk.len()) > MAX_FRAME_PAYLOAD + 9 + 8192 {
            return Err(RuntimeError::Oversized);
        }
        self.pending.extend_from_slice(chunk);
        self.check_header()
    }

    fn check_header(&self) -> Result<(), RuntimeError> {
        if self.pending.len() >= 9 {
            let length = u32::from_le_bytes(self.pending[5..9].try_into().unwrap()) as usize;
            if length > MAX_FRAME_PAYLOAD || self.pending[4] > 7 {
                return Err(RuntimeError::InvalidFrame);
            }
        }
        Ok(())
    }

    pub fn next(&mut self) -> Result<Option<(u32, u8, Vec<u8>)>, RuntimeError> {
        self.check_header()?;
        if self.pending.len() < 9 {
            return Ok(None);
        }
        let length = u32::from_le_bytes(self.pending[5..9].try_into().unwrap()) as usize;
        let end = 9 + length;
        if self.pending.len() < end {
            return Ok(None);
        }
        let frame = self.pending.drain(..end).collect::<Vec<_>>();
        let (channel, kind, payload) = parse_frame(&frame)?;
        Ok(Some((channel, kind, payload.to_vec())))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_matching_plain_response() {
        let result =
            parse_reply(br#"{"jsonrpc":"2.0","id":7,"result":{"terminals":[]}}"#, 7).unwrap();
        assert_eq!(result["terminals"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn rejects_events_other_ids_errors_and_oversize() {
        assert_eq!(
            parse_reply(br#"{"jsonrpc":"2.0","method":"event","params":{}}"#, 7),
            Err(RuntimeError::InvalidJson)
        );
        assert_eq!(
            parse_reply(br#"{"jsonrpc":"2.0","id":8,"result":{}}"#, 7),
            Err(RuntimeError::InvalidEnvelope)
        );
        assert_eq!(
            parse_reply(br#"{"jsonrpc":"2.0","id":7,"error":{"code":-32000}}"#, 7),
            Err(RuntimeError::RemoteError)
        );
        assert_eq!(
            parse_reply(&vec![b'x'; MAX_PLAIN_MESSAGE + 1], 7),
            Err(RuntimeError::Oversized)
        );
    }

    #[test]
    fn unknown_generation_fails_closed() {
        assert!(!supports_generation_one(&serde_json::json!({})));
        assert!(!supports_generation_one(
            &serde_json::json!({"generation": 2})
        ));
        assert!(supports_generation_one(
            &serde_json::json!({"generation": 1})
        ));
    }

    #[test]
    fn framed_data_is_bounded_and_channelled() {
        let raw = [3, 0, 0, 0, 0, 2, 0, 0, 0, b'o', b'k'];
        assert_eq!(parse_frame(&raw), Ok((3, 0, &b"ok"[..])));
        assert_eq!(parse_frame(&raw[..10]), Err(RuntimeError::InvalidFrame));
        let mut wrong_kind = raw;
        wrong_kind[4] = 8;
        assert_eq!(parse_frame(&wrong_kind), Err(RuntimeError::InvalidFrame));
        let mut oversized = raw;
        oversized[5..9].copy_from_slice(&((MAX_FRAME_PAYLOAD + 1) as u32).to_le_bytes());
        assert_eq!(parse_frame(&oversized), Err(RuntimeError::InvalidFrame));
    }

    #[test]
    fn fragmented_frames_reject_large_header_early() {
        let raw = [3, 0, 0, 0, 0, 2, 0, 0, 0, b'o', b'k'];
        let mut stream = FrameBuffer::default();
        stream.push(&raw[..5]).unwrap();
        assert_eq!(stream.next(), Ok(None));
        stream.push(&raw[5..9]).unwrap();
        assert_eq!(stream.next(), Ok(None));
        stream.push(&raw[9..]).unwrap();
        assert_eq!(stream.next(), Ok(Some((3, 0, b"ok".to_vec()))));
        let huge = [0, 0, 0, 0, 0, 1, 0, 0, 1];
        assert_eq!(stream.push(&huge), Err(RuntimeError::InvalidFrame));
    }

    #[test]
    fn event_snapshot_missed_and_stale_sequences_reconcile_lifecycle() {
        let mut tracker = EventTracker::from_snapshot(&serde_json::json!({
            "seq": 4,
            "terminals": [{"address":"t1","state":"live","pid":42,"reason":null}]
        }))
        .unwrap();
        assert_eq!(
            tracker.terminal_state("t1"),
            Some(RuntimeTerminalState::Live)
        );
        let created = b"{\"jsonrpc\":\"2.0\",\"method\":\"event\",\"params\":{\"seq\":5,\"type\":\"created\",\"terminal\":\"t2\",\"data\":{\"address\":\"t2\",\"state\":\"live\",\"pid\":43}}}\n";
        tracker.push(&created[..19]).unwrap();
        assert_eq!(tracker.terminal_state("t2"), None);
        tracker.push(&created[19..]).unwrap();
        assert_eq!(
            tracker.terminal_state("t2"),
            Some(RuntimeTerminalState::Live)
        );
        tracker.push(b"{\"jsonrpc\":\"2.0\",\"method\":\"missed\",\"params\":{\"seq\":9,\"terminals\":[{\"address\":\"t1\",\"state\":\"finished\"}]}}\n").unwrap();
        assert_eq!(
            tracker.terminal_state("t1"),
            Some(RuntimeTerminalState::Finished)
        );
        assert_eq!(tracker.terminal_state("t2"), None);
        tracker.push(created).unwrap();
        assert_eq!(tracker.terminal_state("t2"), None);
        tracker.push(b"{\"jsonrpc\":\"2.0\",\"method\":\"event\",\"params\":{\"seq\":10,\"type\":\"lost\",\"terminal\":\"t1\",\"data\":{}}}\n").unwrap();
        assert_eq!(
            tracker.terminal_state("t1"),
            Some(RuntimeTerminalState::Lost)
        );
    }

    #[test]
    fn event_feed_rejects_unbounded_or_invalid_lines() {
        let mut tracker =
            EventTracker::from_snapshot(&serde_json::json!({"seq":0,"terminals":[]})).unwrap();
        assert_eq!(
            tracker.push(&vec![b'x'; MAX_EVENT_LINE + 1]),
            Err(RuntimeError::Oversized)
        );
        let mut tracker =
            EventTracker::from_snapshot(&serde_json::json!({"seq":0,"terminals":[]})).unwrap();
        assert_eq!(tracker.push(b"not json\n"), Err(RuntimeError::InvalidJson));
        assert!(EventTracker::from_snapshot(
            &serde_json::json!({"seq":0,"terminals":[{"address":"t1","state":"maybe"}]})
        )
        .is_err());
        let mut tracker = EventTracker::from_snapshot(&serde_json::json!({
            "seq": 0, "terminals": [{"address":"t1","state":"live","pid":1}]
        }))
        .unwrap();
        assert_eq!(
            tracker.push(b"{\"jsonrpc\":\"2.0\",\"method\":\"event\",\"params\":{\"seq\":1,\"type\":\"labels\",\"terminal\":\"t1\",\"data\":{\"labels\":{}}}}\n"),
            Err(RuntimeError::InvalidEnvelope)
        );
        assert_eq!(
            tracker.terminal_state("t1"),
            Some(RuntimeTerminalState::Live)
        );
    }
}
