import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string; messageId: string }>;
};

export async function POST(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const { id, messageId } = await params;
  const conversationId = Number(id);
  const parsedMessageId = Number(messageId);

  try {
    const body = await request.json();
    const targetConversationId = Number(body?.targetConversationId);
    if (
      !Number.isSafeInteger(conversationId) ||
      conversationId <= 0 ||
      !Number.isSafeInteger(parsedMessageId) ||
      parsedMessageId <= 0 ||
      !Number.isSafeInteger(targetConversationId) ||
      targetConversationId <= 0 ||
      targetConversationId === conversationId
    ) {
      return NextResponse.json(
        { error: "Некорректный диалог или сообщение" },
        { status: 400 },
      );
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const source = await client.query(
        `SELECT m.content
         FROM messages m
         JOIN conversation_participants p
           ON p.conversation_id = m.conversation_id AND p.user_id = $3
         WHERE m.id = $1 AND m.conversation_id = $2
         FOR SHARE OF m`,
        [parsedMessageId, conversationId, user.id],
      );
      if (source.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Исходное сообщение не найдено или недоступно" },
          { status: 404 },
        );
      }

      const target = await client.query(
        `SELECT 1 FROM conversation_participants
         WHERE conversation_id = $1 AND user_id = $2`,
        [targetConversationId, user.id],
      );
      if (target.rowCount === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Нет доступа к целевому диалогу" },
          { status: 403 },
        );
      }

      const forwarded = await client.query(
        `INSERT INTO messages
           (conversation_id, sender_id, content, forwarded_from_id)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [
          targetConversationId,
          user.id,
          source.rows[0].content,
          parsedMessageId,
        ],
      );

      await client.query(
        `INSERT INTO message_attachments
           (message_id, filename, content_type, file_size, data)
         SELECT $1, filename, content_type, file_size, data
         FROM message_attachments
         WHERE message_id = $2`,
        [forwarded.rows[0].id, parsedMessageId],
      );

      await client.query("COMMIT");
      return NextResponse.json(
        { messageId: forwarded.rows[0].id },
        { status: 201 },
      );
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось переслать сообщение" },
      { status: 500 },
    );
  }
}
