"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FiMessageCircle, FiX } from "react-icons/fi";

import styles from "./GlobalMessagesWidget.module.css";

export default function GlobalMessagesWidget() {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [authStatus, setAuthStatus] = useState("idle");
  const [conversations, setConversations] = useState([]);
  const [error, setError] = useState("");

  const loadConversations = useCallback(async () => {
    try {
      setError("");
      const response = await fetch("/api/conversations", {
        cache: "no-store",
      });

      if (response.status === 401) {
        setAuthStatus("unauthenticated");
        setConversations([]);
        return;
      }

      if (!response.ok) {
        throw new Error("Не удалось загрузить список диалогов");
      }

      const data = await response.json();
      setConversations(data.conversations || []);
      setAuthStatus("authenticated");
    } catch (loadError) {
      console.error("Global messages widget load error:", loadError);
      setAuthStatus("error");
      setError("Не удалось загрузить диалоги. Попробуйте ещё раз.");
    }
  }, []);

  const checkAuth = useCallback(async () => {
    setAuthStatus("checking");
    setError("");

    try {
      const response = await fetch("/api/auth/me", { cache: "no-store" });
      if (response.status === 401) {
        setAuthStatus("unauthenticated");
        setConversations([]);
        return;
      }

      if (!response.ok) {
        throw new Error("Не удалось проверить авторизацию");
      }

      const data = await response.json();
      if (!data.authenticated) {
        setAuthStatus("unauthenticated");
        setConversations([]);
        return;
      }

      await loadConversations();
    } catch (authError) {
      console.error("Global messages widget auth error:", authError);
      setAuthStatus("error");
      setError("Не удалось проверить авторизацию. Попробуйте ещё раз.");
    }
  }, [loadConversations]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (authStatus !== "authenticated") {
      return undefined;
    }

    const intervalId = window.setInterval(loadConversations, 15_000);
    return () => window.clearInterval(intervalId);
  }, [authStatus, loadConversations]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  const unreadCount = conversations.reduce(
    (total, conversation) => total + Number(conversation.unread_count || 0),
    0,
  );

  const openConversation = (conversation) => {
    setIsOpen(false);
  if (window.location.pathname === "/commu") {
    window.dispatchEvent(
      new CustomEvent("matrix:open-conversation", {
        detail: { conversationId: conversation.conversation_id },
      }),
    );
    return;
  }

    router.push(`/commu?conversation=${conversation.conversation_id}`);
  };

  const toggleWidget = () => {
  const opening = !isOpen;
  setIsOpen(opening);
  if (!opening || authStatus === "checking") return;

  if (authStatus === "authenticated") {
    loadConversations();
  } else {
    checkAuth();
  }
  };

  return (
    <div className={styles.widget}>
      {isOpen && (
        <section
          className={styles.panel}
          aria-label="Сообщения"
          role="dialog"
          aria-modal="false"
        >
          <header className={styles.header}>
            <div>
              <strong>Сообщения</strong>
              <span>Ваши диалоги</span>
            </div>
            <button
              type="button"
              className={styles.closeButton}
              onClick={() => setIsOpen(false)}
              aria-label="Закрыть сообщения"
            >
              <FiX aria-hidden="true" />
            </button>
          </header>

          {authStatus === "checking" || authStatus === "idle" ? (
            <p className={styles.message} role="status">
              Проверяем авторизацию...
            </p>
          ) : null}

          {authStatus === "unauthenticated" && (
            <div className={styles.message}>
              <p>Войдите, чтобы просматривать сообщения.</p>
              <a href="/LoginPage">Войти</a>
            </div>
          )}

          {authStatus === "error" && (
            <div className={styles.message} role="alert">
              <p>{error}</p>
              <button type="button" onClick={checkAuth}>
                Повторить
              </button>
            </div>
          )}

          {authStatus === "authenticated" && (
            <div className={styles.conversations}>
              {error ? (
                <div className={styles.message} role="alert">
                  <p>{error}</p>
                  <button type="button" onClick={loadConversations}>
                    Повторить
                  </button>
                </div>
              ) : conversations.length === 0 ? (
                <p className={styles.message}>У вас пока нет диалогов.</p>
              ) : (
                conversations.map((conversation) => (
                  <button
                    type="button"
                    className={styles.conversation}
                    key={conversation.conversation_id}
                    onClick={() => openConversation(conversation)}
                  >
                    <span className={styles.avatar} aria-hidden="true">
                      {conversation.username?.charAt(0).toUpperCase() || "?"}
                    </span>
                    <span className={styles.conversationText}>
                      <strong>{conversation.username}</strong>
                      <span>{conversation.last_message || "Нет сообщений"}</span>
                    </span>
                    {Number(conversation.unread_count) > 0 && (
                      <span className={styles.unread}>
                        {conversation.unread_count}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </section>
      )}

      <button
        type="button"
        className={styles.toggle}
        onClick={toggleWidget}
        aria-label={isOpen ? "Закрыть сообщения" : "Открыть сообщения"}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
      >
        {isOpen ? (
          <FiX aria-hidden="true" />
        ) : (
          <FiMessageCircle aria-hidden="true" />
        )}
        {!isOpen && unreadCount > 0 && (
          <span className={styles.badge} aria-label={`${unreadCount} непрочитанных`}>
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
