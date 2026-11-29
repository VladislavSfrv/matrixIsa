import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

type RouteContext = {
  params: Promise<{ id: string; messageId: string }>;
};

function parseIds(id: string, messageId: string) {
  const conversationId = Number(id);
  const parsedMessageId = Number(messageId);

  if (
    !Number.isSafeInteger(conversationId) ||
    conversationId <= 0 ||
    !Number.isSafeInteger(parsedMessageId) ||
    parsedMessageId <= 0
  ) {
    return null;
  }

  return { conversationId, messageId: parsedMessageId };
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const { id, messageId } = await params;
  const ids = parseIds(id, messageId);
  if (!ids) {
    return NextResponse.json(
      { error: "Некорректное сообщение" },
      { status: 400 },
    );
  }

  try {
    const body = await request.json();
    const content = typeof body?.content === "string" ? body.content.trim() : "";
    if (!content || content.length > 10_000) {
      return NextResponse.json(
        { error: "Сообщение должно содержать от 1 до 10000 символов" },
        { status: 400 },
      );
    }

    const result = await pool.query(
      `UPDATE messages m
       SET content = $1, edited_at = CURRENT_TIMESTAMP
       FROM conversation_participants p
       WHERE m.id = $2
         AND m.conversation_id = $3
         AND m.sender_id = $4
         AND p.conversation_id = m.conversation_id
         AND p.user_id = $4
       RETURNING m.id, m.content, m.edited_at`,
      [content, ids.messageId, ids.conversationId, user.id],
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Сообщение не найдено или недоступно" },
        { status: 404 },
      );
    }

    return NextResponse.json({ message: result.rows[0] });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось изменить сообщение" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const { id, messageId } = await params;
  const ids = parseIds(id, messageId);
  if (!ids) {
    return NextResponse.json(
      { error: "Некорректное сообщение" },
      { status: 400 },
    );
  }

  try {
    const result = await pool.query(
      `DELETE FROM messages m
       USING conversation_participants p
       WHERE m.id = $1
         AND m.conversation_id = $2
         AND m.sender_id = $3
         AND p.conversation_id = m.conversation_id
         AND p.user_id = $3
       RETURNING m.id`,
      [ids.messageId, ids.conversationId, user.id],
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: "Сообщение не найдено или недоступно" },
        { status: 404 },
      );
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось удалить сообщение" },
      { status: 500 },
    );
  }
}
