import { useEffect, useMemo, useState, type ReactNode } from "react";

import type { ThreadTurn } from "../app/useServerThreads";
import type { ServerRequestFailure } from "../appServer/interactionClient";
import type { ServerEventRecord, ServerEventSnapshot } from "../appServer/serverEventState";
import type { ThreadRealtimeAudioChunk } from "../protocol/generated/types/ServerNotification";
import { commandActivityTitle, commandStatus } from "./commandDisplay";
import { formatTerminalInput } from "./formatTerminalInput";
import styles from "./ThreadEvents.module.css";

export type RequestFailure = Pick<ServerRequestFailure, "receivedAt" | "key" | "message" | "threadId">;

const STATUS_LABELS = {
  running: "进行中", completed: "已完成", failed: "失败", warning: "需注意", unknown: "状态待同步", info: "已更新",
};
const BACKGROUND_METHODS = new Set([
  "thread/tokenUsage/updated", "thread/goal/updated", "turn/diff/updated",
  "turn/plan/updated", "thread/queue/changed", "thread/readState/changed",
  "thread/project/updated", "thread/section/changed", "thread/settings/updated",
  "thread/environment/connected", "thread/environment/disconnected",
]);

export function visibleEvent(record: ServerEventRecord, threadId: string) {
  if (record.threadId !== threadId || record.status === "completed") return false;
  if (BACKGROUND_METHODS.has(record.method)) return false;
  return !record.method.startsWith("thread/realtime/") || record.status === "failed";
}

function ReceivedTime({ time }: { time: number }) {
  const date = new Date(time);
  return <time dateTime={date.toISOString()} title={date.toLocaleString("zh-CN")}>
    {date.toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false })}
  </time>;
}

export function ThreadEvents({ records, turns, failures }: {
  records: readonly ServerEventRecord[];
  turns: readonly ThreadTurn[];
  failures: readonly RequestFailure[];
}) {
  // 终端输入可以发生在后续回合，itemId 始终指向最初启动的命令
  const commands = useMemo(() => new Map(turns.flatMap((turn) => turn.items.flatMap((item) =>
    item.type === "commandExecution" ? [[item.id, item] as const] : [],
  ))), [turns]);
  const entries = [...records, ...failures].reverse().sort((a, b) => b.receivedAt - a.receivedAt);
  if (entries.length === 0) return <p className={styles.empty}>暂无会话事件</p>;
  return <ol className={styles.records} aria-label="会话事件">{entries.map((record) => {
    if (!("status" in record)) return <li className={styles.card} data-status="failed" key={"failure:" + record.key}>
      <header><h4>客户端请求未完成</h4><ReceivedTime time={record.receivedAt} /></header>
      <p>{record.message}</p>
    </li>;
    const command = record.terminalInput === undefined ? undefined : commands.get(record.terminalInput.itemId);
    return <li className={styles.card} data-status={record.status} key={record.id}>
      <header><h4>{record.title}</h4><span>{record.terminalInput === undefined ? STATUS_LABELS[record.status] : "已发送"}</span><ReceivedTime time={record.receivedAt} /></header>
      {record.terminalInput === undefined ? <>
        {record.detail ? <p>{record.detail}</p> : null}
        {record.text || record.params !== undefined ? <Detail title="查看详情">{() => <>
          {record.text ? <pre className={styles.output}>{record.text}</pre> : null}
          {record.params === undefined ? null : <pre className={styles.output}>{formatDetails(record.params)}</pre>}
        </>}</Detail> : null}
      </> : <>
        {command === undefined
          ? <p className={styles.muted}>命令记录未加载</p>
          : <p aria-label="对应命令" className={styles.terminalCommand} data-status={commandStatus(command)}>{commandActivityTitle(command)}</p>}
        <p className={styles.muted}>进程 {record.terminalInput.processId}</p>
        <pre aria-label="已发送的终端输入" className={styles.output}>{formatTerminalInput(record.text ?? "")}</pre>
      </>}
      {record.truncated ? <Truncated /> : null}
    </li>;
  })}</ol>;
}

function Detail({ title, children }: { readonly title: ReactNode; readonly children: ReactNode | (() => ReactNode) }) {
  const [open, setOpen] = useState(false);
  return <details className={styles.detail} onToggle={(event) => setOpen(event.currentTarget.open)}>
    <summary>{title}</summary>{open ? <div>{typeof children === "function" ? children() : children}</div> : null}
  </details>;
}

function Truncated() {
  return <p className={styles.muted}>内容较长，仅展示保留的片段</p>;
}

function number(value: number): string {
  return value.toLocaleString("zh-CN");
}

function formatDetails(value: unknown): string {
  if (typeof value === "string") {
    try { return JSON.stringify(redactSensitive(JSON.parse(value)), null, 2); }
    catch { return "详情已截断，无法显示完整结构"; }
  }
  return JSON.stringify(redactSensitive(value), null, 2) ?? "";
}

function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSensitive);
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [
    key, /token|password|secret|authorization|cookie|private.?key|api.?key|credential/iu.test(key) ? "••••••" : redactSensitive(item),
  ]));
}

export function RealtimeStatus({ realtime }: { readonly realtime: ServerEventSnapshot["realtimeByThread"][string] }) {
  return <article className={styles.realtime}>
    <header><h4>实时会话</h4>{realtime.status === "completed" ? null : <span>{STATUS_LABELS[realtime.status]}</span>}</header>
    {realtime.transcripts.map((transcript, index) => <div className={styles.transcript} key={index}>
      <span>{transcript.role === "user" ? "用户" : transcript.role === "assistant" ? "助手" : transcript.role}{transcript.completed ? "" : " · 转写中"}</span>
      <p>{transcript.text}</p>
      {transcript.truncated ? <Truncated /> : null}
    </div>)}
    {realtime.audioChunks > 0 ? <p className={styles.muted}>已接收 {number(realtime.audioChunks)} 个音频片段 · {number(realtime.audioBytes)} 字节</p> : null}
    {realtime.audioTruncated ? <p className={styles.muted}>音频缓存已达到上限，仅保留最近片段</p> : null}
    {realtime.chunks.length > 0 ? <AudioPlayback chunks={realtime.chunks} /> : null}
    {realtime.sdp ? <p className={styles.muted}>实时音频连接参数已收到</p> : null}
  </article>;
}

function AudioPlayback({ chunks }: { readonly chunks: readonly ThreadRealtimeAudioChunk[] }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => () => { if (url !== null) URL.revokeObjectURL(url); }, [url]);
  const prepare = () => {
    try {
      setUrl(URL.createObjectURL(pcmWave(chunks)));
      setError(null);
    } catch {
      setError("音频片段格式无效，无法播放");
    }
  };
  return <div className={styles.audio}>
    <button onClick={prepare} type="button">{url === null ? "加载已接收音频" : "更新音频片段"}</button>
    {url === null ? null : <audio aria-label="已接收音频" controls preload="none" src={url} />}
    {error === null ? null : <p role="status">{error}</p>}
  </div>;
}

// The upstream realtime transport uses audio/pcm: signed 16-bit little-endian samples.
function pcmWave(chunks: readonly ThreadRealtimeAudioChunk[]): Blob {
  const first = chunks[0];
  if (first === undefined || !Number.isInteger(first.sampleRate) || first.sampleRate < 1 || first.sampleRate > 192_000
    || !Number.isInteger(first.numChannels) || first.numChannels < 1 || first.numChannels > 8) throw new Error("Invalid PCM format");
  const payloads = chunks.map((chunk) => {
    if (chunk.sampleRate !== first.sampleRate || chunk.numChannels !== first.numChannels) throw new Error("Mixed PCM formats");
    return atob(chunk.data);
  });
  const length = payloads.reduce((total, chunk) => total + chunk.length, 0);
  if (length === 0 || length > 1_048_576 || length % (first.numChannels * 2) !== 0) throw new Error("Invalid PCM length");
  const bytes = new Uint8Array(44 + length);
  const view = new DataView(bytes.buffer);
  const label = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index += 1) bytes[offset + index] = value.charCodeAt(index);
  };
  label(0, "RIFF"); view.setUint32(4, 36 + length, true); label(8, "WAVE");
  label(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
  view.setUint16(22, first.numChannels, true); view.setUint32(24, first.sampleRate, true);
  view.setUint32(28, first.sampleRate * first.numChannels * 2, true);
  view.setUint16(32, first.numChannels * 2, true); view.setUint16(34, 16, true);
  label(36, "data"); view.setUint32(40, length, true);
  let offset = 44;
  for (const payload of payloads) {
    for (let index = 0; index < payload.length; index += 1) bytes[offset++] = payload.charCodeAt(index);
  }
  return new Blob([bytes], { type: "audio/wav" });
}
