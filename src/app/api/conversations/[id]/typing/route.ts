import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import pool from "@/lib/db";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser(request);
  if (!user) {
    return NextResponse.json({ error: "Требуется вход" }, { status: 401 });
  }

  const conversationId = Number((await params).id);
  if (!Number.isSafeInteger(conversationId) || conversationId <= 0) {
    return NextResponse.json({ error: "Некорректный диалог" }, { status: 400 });
  }

  try {
    const body = await request.json();
    if (typeof body?.isTyping !== "boolean") {
      return NextResponse.json(
        { error: "Не указан статус набора текста" },
        { status: 400 },
      );
    }

    const access = await pool.query(
      `SELECT 1 FROM conversation_participants
       WHERE conversation_id = $1 AND user_id = $2`,
      [conversationId, user.id],
    );
    if (access.rowCount === 0) {
      return NextResponse.json(
        { error: "Нет доступа к этому диалогу" },
        { status: 403 },
      );
    }

    await pool.query(
      `INSERT INTO conversation_presence
         (conversation_id, user_id, last_seen, typing_until)
       VALUES (
         $1,
         $2,
         CURRENT_TIMESTAMP,
         CASE WHEN $3 THEN CURRENT_TIMESTAMP + INTERVAL '5 seconds' ELSE NULL END
       )
       ON CONFLICT (conversation_id, user_id)
       DO UPDATE SET
         last_seen = CURRENT_TIMESTAMP,
         typing_until = CASE
           WHEN $3 THEN CURRENT_TIMESTAMP + INTERVAL '5 seconds'
           ELSE NULL
         END`,
      [conversationId, user.id, body.isTyping],
    );

    return NextResponse.json({ updated: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Не удалось обновить статус набора текста" },
      { status: 500 },
    );
  }
}
