import type { AppServerThreadClient } from "../appServer/threadClient";
import {
  decodeDataImageUrl,
  decodeRawBase64Image,
  type DecodedDataImage,
} from "../content/dataImage";
import type {
  ThreadImageReadResponse,
  ThreadImageRef,
} from "../protocol/generated";

export type ThreadImageClient = Pick<AppServerThreadClient, "readThreadImage">;

export type ResolvedThreadImage =
  | {
      readonly kind: "image";
      readonly dataUrl: string;
      readonly image: DecodedDataImage;
    }
  | {
      readonly kind: "text";
      readonly text: string;
    };

export type ThreadImageReader = ((
  threadId: string,
  imageRef: ThreadImageRef,
) => Promise<ResolvedThreadImage>) & {
  readonly peek?: (
    threadId: string,
    imageRef: ThreadImageRef,
  ) => ResolvedThreadImage | null;
};

const DEFAULT_MAX_CACHED_IMAGES = 128;

export function threadImageCacheKey(
  threadId: string,
  imageRef: ThreadImageRef,
): string {
  return JSON.stringify([
    threadId,
    imageRef.turnId,
    imageRef.itemId,
    imageRef.index,
    imageRef.sourceKey ?? null,
  ]);
}

export function decodeImageGenerationResult(result: string): ResolvedThreadImage {
  if (/^data:/iu.test(result)) {
    const decoded = decodeDataImageUrl(result);
    if (decoded === null) {
      throw new Error("图片数据无效、格式不支持或超过 16 MiB");
    }
    return {
      kind: "image",
      dataUrl: result,
      image: {
        ...decoded,
        name: `生成图片.${decoded.extension}`,
      },
    };
  }

  const rawDecoded = decodeRawBase64Image(result, "生成图片");
  if (rawDecoded.kind === "image") {
    return rawDecoded;
  }
  if (rawDecoded.kind === "tooLarge") {
    throw new Error("图片超过 16 MiB，无法预览");
  }
  return { kind: "text", text: result };
}

export function decodeThreadImageReadResponse(
  response: ThreadImageReadResponse,
): ResolvedThreadImage {
  if ("url" in response && typeof response.url === "string") {
    const decoded = decodeDataImageUrl(response.url);
    if (decoded === null) {
      throw new Error("图片数据无效、格式不支持或超过 16 MiB");
    }
    return {
      kind: "image",
      dataUrl: response.url,
      image: decoded,
    };
  }
  if ("result" in response && typeof response.result === "string") {
    return decodeImageGenerationResult(response.result);
  }
  throw new Error("服务端返回了无效的图片响应");
}

export function createThreadImageLoader(
  client: ThreadImageClient,
  options: { readonly maxEntries?: number } = {},
): ThreadImageReader {
  const maxEntries = Math.max(1, options.maxEntries ?? DEFAULT_MAX_CACHED_IMAGES);
  const cache = new Map<string, ResolvedThreadImage>();
  const inFlight = new Map<string, Promise<ResolvedThreadImage>>();

  const touchCache = (key: string, value: ResolvedThreadImage) => {
    cache.delete(key);
    cache.set(key, value);
    while (cache.size > maxEntries) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      cache.delete(oldest);
    }
  };

  const peek = (
    threadId: string,
    imageRef: ThreadImageRef,
  ): ResolvedThreadImage | null => {
    const key = threadImageCacheKey(threadId, imageRef);
    const hit = cache.get(key);
    if (hit === undefined) {
      return null;
    }
    touchCache(key, hit);
    return hit;
  };

  const read = (
    threadId: string,
    imageRef: ThreadImageRef,
  ): Promise<ResolvedThreadImage> => {
    const key = threadImageCacheKey(threadId, imageRef);
    const cached = cache.get(key);
    if (cached !== undefined) {
      touchCache(key, cached);
      return Promise.resolve(cached);
    }
    const existing = inFlight.get(key);
    if (existing !== undefined) {
      return existing;
    }

    const request = (async (): Promise<ResolvedThreadImage> => {
      const response = await client.readThreadImage({
        threadId,
        turnId: imageRef.turnId,
        itemId: imageRef.itemId,
        index: imageRef.index,
        ...(imageRef.sourceKey !== undefined && imageRef.sourceKey !== null
          ? { sourceKey: imageRef.sourceKey }
          : {}),
      }).result;
      const resolved = decodeThreadImageReadResponse(response);
      touchCache(key, resolved);
      return resolved;
    })();

    const cleanup = () => {
      if (inFlight.get(key) === request) {
        inFlight.delete(key);
      }
    };
    inFlight.set(key, request);
    void request.then(cleanup, cleanup);
    return request;
  };

  return Object.assign(read, { peek });
}
