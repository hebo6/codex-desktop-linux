import { describe, expect, it, vi } from "vitest";

import type { RequestHandle } from "../protocol/rpc";
import type {
  ThreadImageReadParams,
  ThreadImageReadResponse,
  ThreadImageRef,
} from "../protocol/generated";
import {
  createThreadImageLoader,
  decodeImageGenerationResult,
  decodeThreadImageReadResponse,
  threadImageCacheKey,
  type ThreadImageClient,
} from "./threadImageLoader";

const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==";
const PNG_DATA_URL = `data:image/png;base64,${PNG_BASE64}`;
const JPEG_BASE64 = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]).toString("base64");
const GIF_BASE64 = Buffer.from("GIF89a\x01\x00\x01\x00", "latin1").toString("base64");
const WEBP_BASE64 = Buffer.from("RIFF\x10\x00\x00\x00WEBPVP8 ", "latin1").toString("base64");

function handleOf<T>(result: Promise<T>): RequestHandle<T> {
  return {
    epoch: 1,
    id: "req-1",
    stage: "pending",
    result,
  };
}

describe("threadImageLoader", () => {
  it("解码 url data URL 与 result（data URL、裸 Base64 图片魔数、普通文本）", () => {
    const userResolved = decodeThreadImageReadResponse({ url: PNG_DATA_URL });
    expect(userResolved.kind).toBe("image");
    if (userResolved.kind === "image") {
      expect(userResolved.dataUrl).toBe(PNG_DATA_URL);
      expect(userResolved.image.mediaType).toBe("image/png");
      expect(userResolved.image.name).toBe("粘贴图片.png");
    }

    const genDataUrl = decodeThreadImageReadResponse({ result: PNG_DATA_URL });
    expect(genDataUrl.kind).toBe("image");
    if (genDataUrl.kind === "image") {
      expect(genDataUrl.dataUrl).toBe(PNG_DATA_URL);
      expect(genDataUrl.image.name).toBe("生成图片.png");
    }

    for (const [raw, mediaType, extension] of [
      [`\n${PNG_BASE64.slice(0, 20)}\n${PNG_BASE64.slice(20)} `, "image/png", "png"],
      [JPEG_BASE64, "image/jpeg", "jpg"],
      [GIF_BASE64, "image/gif", "gif"],
      [WEBP_BASE64, "image/webp", "webp"],
    ] as const) {
      const decoded = decodeImageGenerationResult(raw);
      expect(decoded.kind).toBe("image");
      if (decoded.kind === "image") {
        expect(decoded.image.mediaType).toBe(mediaType);
        expect(decoded.image.extension).toBe(extension);
        expect(decoded.image.name).toBe(`生成图片.${extension}`);
        expect(decoded.dataUrl).toBe(`data:${mediaType};base64,${decoded.image.dataBase64}`);
      }
    }

    expect(decodeImageGenerationResult("生成完成")).toEqual({
      kind: "text",
      text: "生成完成",
    });
    expect(decodeImageGenerationResult("done")).toEqual({
      kind: "text",
      text: "done",
    });

    expect(() =>
      decodeThreadImageReadResponse({ url: "data:image/svg+xml;base64,PHN2Zy8+" }),
    ).toThrow();
    expect(() =>
      decodeThreadImageReadResponse({ result: "data:image/svg+xml;base64,PHN2Zy8+" }),
    ).toThrow();
  });

  it("缓存键唯一包含 threadId、turnId、itemId、index 与 sourceKey", () => {
    const base: ThreadImageRef = {
      index: 0,
      itemId: "item-1",
      sourceKey: "msg-1:0",
      turnId: "turn-1",
    };
    const variants = [
      threadImageCacheKey("thread-1", base),
      threadImageCacheKey("thread-2", base),
      threadImageCacheKey("thread-1", { ...base, turnId: "turn-2" }),
      threadImageCacheKey("thread-1", { ...base, itemId: "item-2" }),
      threadImageCacheKey("thread-1", { ...base, index: 1 }),
      threadImageCacheKey("thread-1", { ...base, sourceKey: "msg-1:1" }),
      threadImageCacheKey("thread-1", { ...base, sourceKey: null }),
    ];
    expect(new Set(variants).size).toBe(variants.length);
    expect(threadImageCacheKey("thread-1", { ...base, sourceKey: null })).toBe(
      threadImageCacheKey("thread-1", { index: 0, itemId: "item-1", turnId: "turn-1" }),
    );
  });

  it("对并发请求去重、缓存成功结果，并按加载器实例隔离连接缓存", async () => {
    let resolveRpc!: (value: ThreadImageReadResponse) => void;
    const readThreadImage = vi.fn((_params: ThreadImageReadParams) =>
      handleOf(
        new Promise<ThreadImageReadResponse>((resolve) => {
          resolveRpc = resolve;
        }),
      ),
    );
    const client: ThreadImageClient = { readThreadImage };
    const loader = createThreadImageLoader(client);
    const ref: ThreadImageRef = {
      height: 100,
      index: 1,
      itemId: "item-1",
      sourceKey: "msg-1:0",
      turnId: "turn-1",
      width: 200,
    };

    expect(loader.peek?.("thread-1", ref)).toBeNull();
    const first = loader("thread-1", ref);
    const second = loader("thread-1", { ...ref });
    expect(readThreadImage).toHaveBeenCalledTimes(1);
    expect(readThreadImage).toHaveBeenCalledWith({
      index: 1,
      itemId: "item-1",
      sourceKey: "msg-1:0",
      threadId: "thread-1",
      turnId: "turn-1",
    });

    resolveRpc({ url: PNG_DATA_URL });
    const [r1, r2] = await Promise.all([first, second]);
    expect(r1).toBe(r2);
    expect(r1.kind).toBe("image");
    expect(loader.peek?.("thread-1", ref)).toBe(r1);

    const third = await loader("thread-1", ref);
    expect(third).toBe(r1);
    expect(readThreadImage).toHaveBeenCalledTimes(1);

    // 另一连接/会话的加载器不共享缓存
    const otherClient: ThreadImageClient = {
      readThreadImage: vi.fn(() => handleOf(Promise.resolve({ url: PNG_DATA_URL }))),
    };
    const otherLoader = createThreadImageLoader(otherClient);
    expect(otherLoader.peek?.("thread-1", ref)).toBeNull();
    await otherLoader("thread-1", ref);
    expect(otherClient.readThreadImage).toHaveBeenCalledTimes(1);
  });

  it("失败结果不缓存，重试会重新发起请求并透传或省略 sourceKey", async () => {
    const readThreadImage = vi
      .fn<ThreadImageClient["readThreadImage"]>()
      .mockImplementationOnce(() => handleOf(Promise.reject(new Error("网络中断"))))
      .mockImplementationOnce(() => handleOf(Promise.resolve({ result: PNG_BASE64 })));
    const loader = createThreadImageLoader({ readThreadImage });
    const ref: ThreadImageRef = {
      index: 0,
      itemId: "gen-1",
      sourceKey: null,
      turnId: "turn-2",
    };

    await expect(loader("thread-1", ref)).rejects.toThrow("网络中断");
    expect(loader.peek?.("thread-1", ref)).toBeNull();

    const retried = await loader("thread-1", ref);
    expect(readThreadImage).toHaveBeenCalledTimes(2);
    expect(readThreadImage).toHaveBeenLastCalledWith({
      index: 0,
      itemId: "gen-1",
      threadId: "thread-1",
      turnId: "turn-2",
    });
    expect("sourceKey" in readThreadImage.mock.calls[1]![0]).toBe(false);
    expect(retried.kind).toBe("image");
    if (retried.kind === "image") {
      expect(retried.dataUrl).toBe(PNG_DATA_URL);
      expect(retried.image.name).toBe("生成图片.png");
    }
  });
});
