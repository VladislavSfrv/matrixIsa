import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string; messageId: string }>;
};

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const { id, messageId } = await params;
  const conversationId = Number(id);
  const parsedMessageId = Number(messageId);
  if (
    !Number.isSafeInteger(conversationId) ||
    conversationId <= 0 ||
    !Number.isSafeInteger(parsedMessageId) ||
    parsedMessageId <= 0
  ) {
    return NextResponse.json(
      { error: "Некорректное сообщение" },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    if (typeof body?.pinned !== "boolean") {
      return NextResponse.json(
        { error: "Не указан статус закрепления" },
        { status: 400 },
      );
    }

    const access = await pool.query(
      `SELECT 1 FROM messages m
       JOIN conversation_participants p
         ON p.conversation_id = m.conversation_id AND p.user_id = $3
       WHERE m.id = $1 AND m.conversation_id = $2`,
      [parsedMessageId, conversationId, user.id],
    );
    if (access.rowCount === 0) {
      return NextResponse.json(
        { error: "Сообщение не найдено или недоступно" },
        { status: 404 },
      );
    }

    if (body.pinned) {
      await pool.query(
        `INSERT INTO conversation_pins (conversation_id, message_id, pinned_by)
         VALUES ($1, $2, $3)
         ON CONFLICT (conversation_id)
         DO UPDATE SET message_id = EXCLUDED.message_id,
                       pinned_by = EXCLUDED.pinned_by,
                       pinned_at = CURRENT_TIMESTAMP`,
        [conversationId, parsedMessageId, user.id],
      );
    } else {
      await pool.query(
        `DELETE FROM conversation_pins
         WHERE conversation_id = $1 AND message_id = $2`,
        [conversationId, parsedMessageId],
      );
    }

    return NextResponse.json({ pinned: body.pinned });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось изменить закрепление сообщения" },
      { status: 500 },
    );
  }
}
