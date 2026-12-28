const MAX_DATA_IMAGE_BYTES = 16 * 1024 * 1024;

const SUPPORTED_DATA_IMAGE_TYPES = Object.freeze({
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const);

export type SupportedDataImageMediaType = keyof typeof SUPPORTED_DATA_IMAGE_TYPES;

interface ParsedDataImage {
  readonly dataBase64: string;
  readonly extension: (typeof SUPPORTED_DATA_IMAGE_TYPES)[SupportedDataImageMediaType];
  readonly mediaType: SupportedDataImageMediaType;
}

export interface DecodedDataImage extends ParsedDataImage {
  readonly blob: Blob;
  readonly name: string;
}

export type DecodedRawBase64ImageResult =
  | {
      readonly kind: "image";
      readonly dataUrl: string;
      readonly image: DecodedDataImage;
    }
  | { readonly kind: "tooLarge" }
  | { readonly kind: "notImage" };

export function parseDataImageUrl(dataUrl: string): ParsedDataImage | null {
  const separator = dataUrl.indexOf(",");
  if (separator < 0) return null;
  const metadata = dataUrl.slice(0, separator).toLocaleLowerCase();
  if (!metadata.endsWith(";base64")) return null;
  const mediaType = metadata.slice("data:".length, -";base64".length);
  if (!Object.hasOwn(SUPPORTED_DATA_IMAGE_TYPES, mediaType)) return null;
  const dataBase64 = dataUrl.slice(separator + 1);
  if (!/^[a-z\d+/]*={0,2}$/iu.test(dataBase64)) return null;
  return {
    dataBase64,
    extension: SUPPORTED_DATA_IMAGE_TYPES[
      mediaType as keyof typeof SUPPORTED_DATA_IMAGE_TYPES
    ],
    mediaType: mediaType as keyof typeof SUPPORTED_DATA_IMAGE_TYPES,
  };
}

export function decodeDataImageUrl(dataUrl: string): DecodedDataImage | null {
  const parsed = parseDataImageUrl(dataUrl);
  if (
    parsed === null
    || decodedBase64Size(parsed.dataBase64) > MAX_DATA_IMAGE_BYTES
  ) {
    return null;
  }
  try {
    return {
      ...parsed,
      blob: new Blob(
        [decodeBase64Bytes(parsed.dataBase64)],
        { type: parsed.mediaType },
      ),
      name: `粘贴图片.${parsed.extension}`,
    };
  } catch {
    return null;
  }
}

export function sniffImageMediaType(
  bytes: Uint8Array,
): SupportedDataImageMediaType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 6 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38 &&
    (bytes[4] === 0x37 || bytes[4] === 0x39) &&
    bytes[5] === 0x61
  ) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function decodeRawBase64Image(
  raw: string,
  baseName = "生成图片",
): DecodedRawBase64ImageResult {
  const normalized = raw.replace(/\s+/gu, "");
  if (
    normalized.length < 4 ||
    normalized.length % 4 === 1 ||
    !/^[a-z\d+/]+={0,2}$/iu.test(normalized)
  ) {
    return { kind: "notImage" };
  }
  if (normalized.includes("=") && normalized.length % 4 !== 0) {
    return { kind: "notImage" };
  }
  const padded = normalized.length % 4 === 0
    ? normalized
    : normalized.padEnd(normalized.length + (4 - (normalized.length % 4)), "=");

  let headerMediaType: SupportedDataImageMediaType | null;
  try {
    const headerPrefix = padded.length <= 24 ? padded : padded.slice(0, 24);
    headerMediaType = sniffImageMediaType(decodeBase64Bytes(headerPrefix));
  } catch {
    return { kind: "notImage" };
  }
  if (headerMediaType === null) {
    return { kind: "notImage" };
  }
  if (decodedBase64Size(padded) > MAX_DATA_IMAGE_BYTES) {
    return { kind: "tooLarge" };
  }
  try {
    const bytes = decodeBase64Bytes(padded);
    const mediaType = sniffImageMediaType(bytes);
    if (mediaType === null) {
      return { kind: "notImage" };
    }
    const extension = SUPPORTED_DATA_IMAGE_TYPES[mediaType];
    return {
      kind: "image",
      dataUrl: `data:${mediaType};base64,${padded}`,
      image: {
        dataBase64: padded,
        extension,
        mediaType,
        blob: new Blob([bytes], { type: mediaType }),
        name: `${baseName}.${extension}`,
      },
    };
  } catch {
    return { kind: "notImage" };
  }
}

export function decodeBase64Bytes(
  dataBase64: string,
): Uint8Array<ArrayBuffer> {
  const binary = atob(dataBase64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function decodedBase64Size(dataBase64: string): number {
  const padding = dataBase64.endsWith("==")
    ? 2
    : dataBase64.endsWith("=")
      ? 1
      : 0;
  return Math.max(0, Math.floor(dataBase64.length * 3 / 4) - padding);
}
