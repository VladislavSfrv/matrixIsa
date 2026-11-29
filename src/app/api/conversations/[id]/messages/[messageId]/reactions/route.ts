import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string; messageId: string }>;
};

const allowedReactions = new Set(["👍", "❤️", "😂", "😮", "😢", "🙏"]);

export async function POST(request: NextRequest, { params }: RouteContext) {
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
    const emoji = typeof body?.emoji === "string" ? body.emoji : "";
    if (!allowedReactions.has(emoji)) {
      return NextResponse.json(
        { error: "Эта реакция не поддерживается" },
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

    const removed = await pool.query(
      `DELETE FROM message_reactions
       WHERE message_id = $1 AND user_id = $2 AND emoji = $3
       RETURNING message_id`,
      [parsedMessageId, user.id, emoji],
    );

    if (removed.rowCount === 0) {
      await pool.query(
        `INSERT INTO message_reactions (message_id, user_id, emoji)
         VALUES ($1, $2, $3)
         ON CONFLICT DO NOTHING`,
        [parsedMessageId, user.id, emoji],
      );
    }

    return NextResponse.json({ reacted: removed.rowCount === 0 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось изменить реакцию" },
      { status: 500 },
    );
  }
}
