// Synthetic stdio replay peer. Does not call any provider, network or filesystem.
use std::io::{self, BufRead, Write};
fn send(line: &str) {
    println!("{line}");
    io::stdout().flush().unwrap();
}
fn main() {
    let mut resumed = false;
    for line in io::stdin().lock().lines().map_while(Result::ok) {
        if line.contains(r#""method":"initialize""#) {
            send(r#"{"id":1,"result":{"userAgent":"mock","platformFamily":"test"}}"#);
        } else if line.contains(r#""method":"initialized""#) {
        } else if line.contains(r#""method":"thread/start""#) {
            send(
                r#"{"id":2,"result":{"thread":{"id":"mock-thread","turns":[]},"sandbox":{"type":"readOnly"},"approvalPolicy":"on-request","approvalsReviewer":"user"}}"#,
            );
        } else if line.contains(r#""method":"thread/resume""#) {
            resumed = true;
            send(
                r#"{"id":2,"result":{"thread":{"id":"mock-thread","turns":[{"id":"first","items":[{"id":"previous","type":"agentMessage","text":"Prior message"}]}]},"sandbox":{"type":"readOnly"},"approvalPolicy":"on-request","approvalsReviewer":"user"}}"#,
            );
        } else if line.contains(r#""method":"thread/read""#) {
            send(r#"{"id":2,"result":{"thread":{"id":"mock-thread","turns":[{"id":"first","items":[{"id":"previous","type":"agentMessage","text":"Prior message"}]}]}}}"#);
        } else if line.contains(r#""method":"turn/start""#) {
            send(r#"{"id":3,"result":{"turn":{"id":"t","items":[],"status":"inProgress"}}}"#);
            send(
                r#"{"method":"turn/started","params":{"threadId":"mock-thread","turn":{"id":"t","items":[],"status":"inProgress"}}}"#,
            );
            if !resumed {
                send(
                    r#"{"method":"item/agentMessage/delta","params":{"threadId":"mock-thread","turnId":"t","itemId":"msg","delta":"Hello"}}"#,
                );
                send(
                    r#"{"id":"permission-1","method":"item/commandExecution/requestApproval","params":{"threadId":"mock-thread","turnId":"t","itemId":"cmd","command":"echo synthetic","cwd":"test-root","reason":"synthetic request"}}"#,
                );
            }
        } else if line.contains(r#""id":"permission-1""#)
            && line.contains(r#""decision":"decline""#)
        {
            send(
                r#"{"method":"item/completed","params":{"threadId":"mock-thread","turnId":"t","item":{"id":"msg","type":"agentMessage","text":"Hello after decline"}}}"#,
            );
            send(
                r#"{"method":"turn/completed","params":{"threadId":"mock-thread","turn":{"id":"t","items":[],"status":"completed"}}}"#,
            );
        } else if line.contains(r#""method":"turn/interrupt""#) {
            send(r#"{"id":4,"result":{}}"#);
            send(
                r#"{"method":"turn/completed","params":{"threadId":"mock-thread","turn":{"id":"t","items":[],"status":"interrupted"}}}"#,
            );
        }
    }
}
