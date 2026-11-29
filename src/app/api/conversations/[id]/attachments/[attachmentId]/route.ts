import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; attachmentId: string }> },
) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const { id, attachmentId } = await params;
  const conversationId = Number(id);
  const parsedAttachmentId = Number(attachmentId);
  if (
    !Number.isSafeInteger(conversationId) ||
    conversationId <= 0 ||
    !Number.isSafeInteger(parsedAttachmentId) ||
    parsedAttachmentId <= 0
  ) {
    return NextResponse.json({ error: "Некорректный файл" }, { status: 400 });
  }

  try {
    const result = await pool.query(
      `SELECT a.filename, a.content_type, a.data
       FROM message_attachments a
       JOIN messages m ON m.id = a.message_id
       JOIN conversation_participants p
         ON p.conversation_id = m.conversation_id AND p.user_id = $3
       WHERE a.id = $1 AND m.conversation_id = $2`,
      [parsedAttachmentId, conversationId, user.id],
    );

    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Файл не найден" }, { status: 404 });
    }

    const attachment = result.rows[0];
    const contentType = /^[\w.+-]+\/[\w.+-]+$/.test(attachment.content_type)
      ? attachment.content_type
      : "application/octet-stream";
    const safeInlineTypes = new Set([
      "image/gif",
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    const fallbackName = attachment.filename
      .replace(/[^\x20-\x7E]/g, "_")
      .replace(/["\\;]/g, "_");
    const encodedName = encodeURIComponent(attachment.filename).replace(
      /['()*]/g,
      (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    const disposition = safeInlineTypes.has(contentType)
      ? "inline"
      : "attachment";

    return new NextResponse(new Uint8Array(attachment.data), {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
        "Content-Length": String(attachment.data.length),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось загрузить файл" },
      { status: 500 },
    );
  }
}
