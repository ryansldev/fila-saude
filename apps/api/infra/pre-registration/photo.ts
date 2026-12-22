import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { PHOTO_MAX_BYTES } from "@fila-saude/schemas/pre-registration";
import env from "infra/env";
import { ApiError } from "infra/errors";

const key = Buffer.from(env.DOCUMENT_KEY, "hex");
const IV = 12;
const TAG = 16;

/** O tipo pelos primeiros bytes, não pelo que o app diz; `null` se não é JPEG nem PNG. */
function imageType(photo: Buffer): "image/jpeg" | "image/png" | null {
  if (photo.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (photo.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return null;
}

export function readPhoto(base64: string): Buffer {
  const photo = Buffer.from(base64, "base64");
  if (imageType(photo) === null || photo.length > PHOTO_MAX_BYTES)
    throw new ApiError(400, "invalid_input", { photo: ["Envie uma foto em JPEG ou PNG, de até 8 MB."] });
  return photo;
}

/** RNF-LGPD-03: AES-256-GCM, preso ao id do cadastro (a foto de um não abre no lugar da de outro). */
export function encryptPhoto(photo: Buffer, id: string): Buffer {
  const iv = randomBytes(IV);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(id));
  const body = Buffer.concat([cipher.update(photo), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function photoDataUrl(content: Buffer, id: string): string {
  const decipher = createDecipheriv("aes-256-gcm", key, content.subarray(0, IV), { authTagLength: TAG })
    .setAAD(Buffer.from(id))
    .setAuthTag(content.subarray(IV, IV + TAG));
  const photo = Buffer.concat([decipher.update(content.subarray(IV + TAG)), decipher.final()]);
  return `data:${imageType(photo)};base64,${photo.toString("base64")}`;
}
