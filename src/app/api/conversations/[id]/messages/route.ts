import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }
  const userId = user.id;

  const { id } = await params;
  const conversationId = Number(id);

  if (!conversationId || Number.isNaN(conversationId)) {
    return NextResponse.json({ error: "Некорректный диалог" }, { status: 400 });
  }

  try {
    const access = await pool.query(
      `SELECT 1 FROM conversation_participants
       WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId],
    );

    if (access.rowCount === 0) {
      return NextResponse.json(
        { error: "Нет доступа к этому диалогу" },
        { status: 403 },
      );
    }

    await pool.query(
      `UPDATE messages
       SET is_read = true
       WHERE conversation_id = $1 AND sender_id <> $2 AND is_read = false`,
      [conversationId, userId],
    );

    await pool.query(
      `INSERT INTO conversation_presence (conversation_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (conversation_id, user_id)
       DO UPDATE SET last_seen = CURRENT_TIMESTAMP`,
      [conversationId, userId],
    );

    const result = await pool.query(
      `SELECT m.id,
              m.content,
              m.sent_at AS created_at,
              (m.sender_id = $1) AS is_mine,
              m.is_read,
              m.edited_at,
              (m.forwarded_from_id IS NOT NULL) AS is_forwarded,
              EXISTS (
                SELECT 1 FROM conversation_pins cp
                WHERE cp.conversation_id = m.conversation_id
                  AND cp.message_id = m.id
              ) AS is_pinned,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'emoji', reaction_totals.emoji,
                  'count', reaction_totals.reaction_count,
                  'reactedByMe', reaction_totals.reacted_by_me
                ))
                FROM (
                  SELECT mr.emoji,
                         COUNT(*)::INTEGER AS reaction_count,
                         BOOL_OR(mr.user_id = $1) AS reacted_by_me
                  FROM message_reactions mr
                  WHERE mr.message_id = m.id
                  GROUP BY mr.emoji
                ) reaction_totals
              ), '[]'::json) AS reactions,
              COALESCE((
                SELECT json_agg(json_build_object(
                  'id', ma.id,
                  'filename', ma.filename,
                  'contentType', ma.content_type,
                  'fileSize', ma.file_size
                ))
                FROM message_attachments ma
                WHERE ma.message_id = m.id
              ), '[]'::json) AS attachments
       FROM messages m
       JOIN conversation_participants p
         ON p.conversation_id = m.conversation_id AND p.user_id = $1
       WHERE m.conversation_id = $2
       ORDER BY m.sent_at ASC`,
      [userId, conversationId],
    );

    const presence = await pool.query(
      `SELECT cp.typing_until > CURRENT_TIMESTAMP AS is_typing, cp.last_seen
       FROM conversation_participants other
       LEFT JOIN conversation_presence cp
         ON cp.conversation_id = other.conversation_id
        AND cp.user_id = other.user_id
       WHERE other.conversation_id = $1 AND other.user_id <> $2
       LIMIT 1`,
      [conversationId, userId],
    );

    return NextResponse.json({
      messages: result.rows,
      presence: presence.rows[0] || { is_typing: false, last_seen: null },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось загрузить сообщения" },
      { status: 500 },
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }
  const userId = user.id;

  const { id } = await params;
  const conversationId = Number(id);

  if (!conversationId || Number.isNaN(conversationId)) {
    return NextResponse.json({ error: "Некорректный диалог" }, { status: 400 });
  }

  try {
    const requestSize = Number(request.headers.get("content-length"));
    if (
      Number.isFinite(requestSize) &&
      requestSize > 11 * 1024 * 1024
    ) {
      return NextResponse.json(
        { error: "Максимальный размер файла — 10 МБ" },
        { status: 413 },
      );
    }

    let content = "";
    let attachment: File | null = null;
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const formData = await request.formData();
      const formContent = formData.get("content");
      const formAttachment = formData.get("attachment");
      content = typeof formContent === "string" ? formContent : "";
      if (formAttachment !== null && typeof File === "undefined") {
        return NextResponse.json(
          { error: "Неподдерживаемый тип вложения" },
          { status: 400 },
        );
      }
      if (
        formAttachment !== null &&
        typeof File !== "undefined" &&
        !(formAttachment instanceof File)
      ) {
        return NextResponse.json(
          { error: "Неподдерживаемый тип вложения" },
          { status: 400 },
        );
      }
      attachment =
        typeof File !== "undefined" && formAttachment instanceof File
          ? formAttachment
          : null;
    } else {
      const body = await request.json();
      content = typeof body?.content === "string" ? body.content : "";
    }

    if (!content.trim() && !attachment) {
      return NextResponse.json(
        { error: "Введите текст или добавьте файл" },
        { status: 400 },
      );
    }

    if (content.length > 10_000) {
      return NextResponse.json(
        { error: "Сообщение не может быть длиннее 10000 символов" },
        { status: 400 },
      );
    }

    const maxAttachmentSize = 10 * 1024 * 1024;
    if (attachment && (attachment.size === 0 || attachment.size > maxAttachmentSize)) {
      return NextResponse.json(
        { error: "Файл должен быть не пустым и не больше 10 МБ" },
        { status: 413 },
      );
    }

    // Проверяем, что пользователь — участник этого диалога
    const access = await pool.query(
      `SELECT 1 FROM conversation_participants
       WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, userId],
    );

    if (access.rowCount === 0) {
      return NextResponse.json(
        { error: "Нет доступа к этому диалогу" },
        { status: 403 },
      );
    }

    const client = await pool.connect();
    let inserted;
    try {
      await client.query("BEGIN");
      inserted = await client.query(
        `INSERT INTO messages (conversation_id, sender_id, content)
         VALUES ($1, $2, $3)
         RETURNING id, content, sent_at`,
        [conversationId, userId, content.trim()],
      );

      if (attachment) {
        await client.query(
          `INSERT INTO message_attachments
             (message_id, filename, content_type, file_size, data)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            inserted.rows[0].id,
            attachment.name.slice(0, 255),
            attachment.type || "application/octet-stream",
            attachment.size,
            Buffer.from(await attachment.arrayBuffer()),
          ],
        );
      }

      await client.query(
        `UPDATE messages
         SET is_read = true
         WHERE conversation_id = $1 AND sender_id <> $2 AND is_read = false`,
        [conversationId, userId],
      );
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }

    const message = {
      ...inserted.rows[0],
      is_mine: true,
      is_read: false,
    };

    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось отправить сообщение" },
      { status: 500 },
    );
  }
}
