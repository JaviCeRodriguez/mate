//! Terminal protocol boundary shared by the opt-in herdr-core adapter.
//! Codex app-server remains a separate structured conversation path.

use serde::Deserialize;

const MAX_PLAIN_MESSAGE: usize = 1024 * 1024;
const MAX_FRAME_PAYLOAD: usize = 16 * 1024 * 1024;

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
}
