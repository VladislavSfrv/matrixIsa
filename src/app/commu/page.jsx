// import {
//   FiMessageCircle,
//   FiChevronDown,
//   FiArrowLeft,
//   FiSearch,
//   FiSend,
//   FiUser, // Профиль
//   FiRss, // Лента
//   FiPhone, // Звонки
//   FiUsers, // Друзья
//   FiGrid, // Сообщества
//   FiCamera, // Фото
//   FiMusic, // Музыка
//   FiVideo, // Видео
//   FiMic, // Голоса
//   FiBookmark, // Закладки
//   FiBox, // Матрица
//   FiLayers, // Комната
//   FiBookOpen, // Учение
//   FiShoppingBag, // Магазины
//   FiBriefcase, // Работа
//   FiShoppingCart, // Покупатели
//   FiHelpCircle, // Поддержка
//   FiHome, // Главное
//   FiBell, // Уведомления
//   FiTrendingUp, // Продвижение
//   FiBook, // Обучение
//   FiCreditCard, // Финуслуги
// } from "react-icons/fi";

"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";

import {
  FiMessageCircle,
  FiArrowLeft,
  FiSearch,
  FiSend,
  FiPaperclip,
  FiSmile,
  FiMoreHorizontal,
  FiEdit2,
  FiTrash2,
  FiCornerUpRight,
  FiX,
  FiUser, // Профиль
  FiRss, // Лента
  FiPhone, // Звонки
  FiUsers, // Друзья
  FiGrid, // Сообщества
  FiCamera, // Фото
  FiMusic, // Музыка
  FiVideo, // Видео
  FiMic, // Голоса
  FiBookmark, // Закладки
  FiBox, // Матрица
  FiLayers, // Комната
  FiBookOpen, // Учение
  FiShoppingBag, // Магазины
  FiBriefcase, // Работа
  FiShoppingCart, // Покупатели
  FiHelpCircle, // Поддержка
  FiHome, // Главное
  FiBell, // Уведомления
  FiTrendingUp, // Продвижение
  FiBook, // Обучение
  FiCreditCard, // Финуслуги
} from "react-icons/fi";

import styles from "../commu/styles.module.css";

const commuMenu = [
  { label: "Профиль", icon: FiUser },
  { label: "Лента", icon: FiRss },
  { label: "Мессенджер", icon: FiMessageCircle },
  { label: "Звонки", icon: FiPhone },
  { label: "Друзья", icon: FiUsers },
  { label: "Сообщества", icon: FiGrid },
  { label: "Фото", icon: FiCamera },
  { label: "Музыка", icon: FiMusic },
  { label: "Видео", icon: FiVideo },
  { label: "Голоса", icon: FiMic },
  { label: "Закладки", icon: FiBookmark },
  // Пункты с реальными страницами — подставь свои маршруты
  { label: "Матрица", icon: FiBox, href: "/matrix" },
  { label: "Комната", icon: FiLayers, href: "/roomUser" },
  { label: "Учение", icon: FiBookOpen, href: "/education" },
  { label: "Организации", icon: FiShoppingBag, href: "/ked-shops" },
  { label: "Работа", icon: FiBriefcase, href: "/work" },
  { label: "Покупатели", icon: FiShoppingCart },
  { label: "Поддержка", icon: FiHelpCircle },
  { label: "Главное", icon: FiHome },
  { label: "Уведомления", icon: FiBell },
  { label: "Продвижение", icon: FiTrendingUp },
  { label: "Обучение", icon: FiBook },
  { label: "Финуслуги", icon: FiCreditCard },
];

const emojiOptions = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
const maxAttachmentSize = 10 * 1024 * 1024;

export default function Commu() {
  const [messagesAuthStatus, setMessagesAuthStatus] = useState("unknown");
  const [activeMenuItem, setActiveMenuItem] = useState(null);

  // Диалоги
  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);

  // Сообщения
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [selectedAttachment, setSelectedAttachment] = useState(null);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editingMessageText, setEditingMessageText] = useState("");
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [forwardMessageId, setForwardMessageId] = useState(null);
  const [forwardTargetId, setForwardTargetId] = useState("");
  const [peerTyping, setPeerTyping] = useState(false);
  const [peerLastSeen, setPeerLastSeen] = useState(null);

  // Поиск пользователей
  const [userSearch, setUserSearch] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Состояния загрузки
  const [loadingConversations, setLoadingConversations] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const composerRef = useRef(null);
  const attachmentInputRef = useRef(null);
  const lastTypingSentAtRef = useRef(0);
  const messageActionRefs = useRef(new Map());
  const longPressTimerRef = useRef(null);

  const clearMessageLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const openMessageActions = (messageId) => {
    clearMessageLongPress();
    if (editingMessageId === messageId) {
      return;
    }

    const actions = messageActionRefs.current.get(messageId);
    if (actions) {
      actions.open = true;
    }
  };

  useEffect(
    () => () => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    },
    [],
  );

  const updateTypingStatus = useCallback(
    (isTyping) => {
      if (!activeConversation) {
        return;
      }

      fetch(`/api/conversations/${activeConversation.conversation_id}/typing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isTyping }),
      }).then((response) => {
        if (!response.ok) {
          throw new Error("Сервер отклонил обновление статуса набора текста");
        }
      }).catch((error) => {
        console.error("Не удалось обновить статус набора текста", error);
      });
    },
    [activeConversation],
  );

  // =====================================
  // Загрузка списка диалогов
  // =====================================

  const loadConversations = useCallback(async () => {
    try {
      setLoadingConversations(true);

      const response = await fetch("/api/conversations", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Не удалось загрузить диалоги");
      }

      const data = await response.json();

      const items = data.conversations || [];

      setConversations(items);

      return items;
    } catch (error) {
      console.error(error);
      setError("Не удалось загрузить список диалогов");

      return [];
    } finally {
      setLoadingConversations(false);
    }
  }, []);

  // =====================================
  // Загрузка сообщений
  // =====================================

  const loadMessages = useCallback(async (conversationId) => {
    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/messages`,
        {
          cache: "no-store",
        },
      );

      if (!response.ok) {
        throw new Error("Не удалось загрузить сообщения");
      }

      const data = await response.json();

      setMessages(data.messages || []);
      setPeerTyping(Boolean(data.presence?.is_typing));
      setPeerLastSeen(data.presence?.last_seen || null);
      setError("");
    } catch (error) {
      console.error(error);
      setError("Не удалось загрузить сообщения");
    }
  }, []);

  // =====================================
  // Проверка авторизации при открытии виджета
  // =====================================

  const checkAuth = useCallback(async () => {
    setMessagesAuthStatus("checking");
    setError("");

    try {
      const response = await fetch("/api/auth/me", {
        cache: "no-store",
      });

      if (response.status === 401) {
        setMessagesAuthStatus("unauthenticated");
        setConversations([]);
        setActiveConversation(null);
        setMessages([]);
        return;
      }

      if (!response.ok) {
        throw new Error("Не удалось проверить авторизацию");
      }

      const data = await response.json();

      if (!data.authenticated) {
        setMessagesAuthStatus("unauthenticated");
        setConversations([]);
        setActiveConversation(null);
        setMessages([]);
        return;
      }

      setMessagesAuthStatus("authenticated");
      await loadConversations();
    } catch (error) {
      console.error(error);
      setMessagesAuthStatus("error");
      setError("Не удалось проверить авторизацию. Попробуйте ещё раз.");
    }
  }, [loadConversations]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // =====================================
  // Поиск пользователей
  // =====================================

  useEffect(() => {
    if (userSearch.trim().length < 2) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setSearchLoading(true);

        const response = await fetch(
          `/api/users/search?q=${encodeURIComponent(userSearch.trim())}`,
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error("Ошибка поиска пользователей");
        }

        const data = await response.json();

        if (!cancelled) {
          setSearchResults(data.users || []);
        }
      } catch (error) {
        console.error(error);

        if (!cancelled) {
          setSearchResults([]);
        }
      } finally {
        if (!cancelled) {
          setSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [userSearch]);

  // =====================================
  // Создание нового диалога
  // =====================================

  const startConversation = async (targetUserId) => {
    try {
      setStartingChat(true);
      setError("");

      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          targetUserId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось создать диалог");
      }

      // Обновляем список диалогов
      const updatedConversations = await loadConversations();

      // Ищем созданный диалог
      const conversation = updatedConversations.find(
        (item) => Number(item.user_id) === Number(targetUserId),
      );

      if (!conversation) {
        throw new Error("Диалог создан, но не найден в списке");
      }

      // Открываем переписку
      shouldAutoScrollRef.current = true;
      setActiveConversation(conversation);

      setMessages([]);
      resetComposer();

      // Очищаем поиск
      setUserSearch("");
      setSearchResults([]);
    } catch (error) {
      console.error(error);

      setError(error.message || "Ошибка создания диалога");
    } finally {
      setStartingChat(false);
    }
  };

  // =====================================
  // Загрузка сообщений выбранного диалога
  // =====================================

  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        setLoadingMessages(true);

        const response = await fetch(
          `/api/conversations/${activeConversation.conversation_id}/messages`,
          {
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error("Ошибка загрузки сообщений");
        }

        const data = await response.json();

        if (!cancelled) {
          setMessages(data.messages || []);
          setPeerTyping(Boolean(data.presence?.is_typing));
          setPeerLastSeen(data.presence?.last_seen || null);
          setError("");
        }
      } catch (error) {
        console.error(error);

        if (!cancelled) {
          setError("Не удалось загрузить переписку");
        }
      } finally {
        if (!cancelled) {
          setLoadingMessages(false);
        }
      }
    };

    load();

    // Автоматическое обновление переписки
    const interval = setInterval(() => {
      if (!cancelled) {
        loadMessages(activeConversation.conversation_id);
      }
    }, 2000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeConversation, loadMessages]);

  // =====================================
  // Прокрутка к последнему сообщению
  // =====================================

  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "auto" });
    }
  }, [messages]);

  const handleComposerChange = (event) => {
    const value = event.target.value;
    setMessageText(value);

    event.target.style.height = "auto";
    event.target.style.height = `${Math.min(event.target.scrollHeight, 144)}px`;

    if (!value.trim()) {
      lastTypingSentAtRef.current = 0;
      updateTypingStatus(false);
    } else if (Date.now() - lastTypingSentAtRef.current >= 1000) {
      lastTypingSentAtRef.current = Date.now();
      updateTypingStatus(true);
    }
  };

  const handleComposerKeyDown = (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const handleAttachmentSelect = (event) => {
    const file = event.target.files?.[0] || null;
    if (file && file.size > maxAttachmentSize) {
      setSelectedAttachment(null);
      setError("Максимальный размер файла — 10 МБ");
      event.target.value = "";
      return;
    }

    setSelectedAttachment(file);
    setError("");
  };

  const resetComposer = useCallback(() => {
    setMessageText("");
    setSelectedAttachment(null);
    setEmojiPickerOpen(false);
    if (attachmentInputRef.current) {
      attachmentInputRef.current.value = "";
    }
    if (composerRef.current) {
      composerRef.current.style.height = "auto";
    }
  }, []);

  const insertEmoji = (emoji) => {
    setMessageText((current) => `${current}${emoji}`);
    updateTypingStatus(true);
    setEmojiPickerOpen(false);
    composerRef.current?.focus();
  };

  const saveEditedMessage = async (messageId) => {
    try {
      const response = await fetch(
        `/api/conversations/${activeConversation.conversation_id}/messages/${messageId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: editingMessageText }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Не удалось изменить сообщение");
      }

      setEditingMessageId(null);
      setEditingMessageText("");
      await loadMessages(activeConversation.conversation_id);
    } catch (error) {
      console.error(error);
      setError(error.message || "Не удалось изменить сообщение");
    }
  };

  const deleteMessage = async (messageId) => {
    if (!window.confirm("Удалить это сообщение?")) {
      return;
    }

    try {
      const response = await fetch(
        `/api/conversations/${activeConversation.conversation_id}/messages/${messageId}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Не удалось удалить сообщение");
      }

      await loadMessages(activeConversation.conversation_id);
      await loadConversations();
    } catch (error) {
      console.error(error);
      setError(error.message || "Не удалось удалить сообщение");
    }
  };

  const toggleReaction = async (messageId, emoji) => {
    try {
      const response = await fetch(
        `/api/conversations/${activeConversation.conversation_id}/messages/${messageId}/reactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ emoji }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Не удалось добавить реакцию");
      }

      await loadMessages(activeConversation.conversation_id);
    } catch (error) {
      console.error(error);
      setError(error.message || "Не удалось добавить реакцию");
    }
  };

  const togglePinnedMessage = async (message) => {
    try {
      const response = await fetch(
        `/api/conversations/${activeConversation.conversation_id}/messages/${message.id}/pin`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pinned: !message.is_pinned }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Не удалось изменить закрепление");
      }

      await loadMessages(activeConversation.conversation_id);
    } catch (error) {
      console.error(error);
      setError(error.message || "Не удалось изменить закрепление");
    }
  };

  const forwardMessage = async () => {
    if (!forwardMessageId || !forwardTargetId) {
      return;
    }

    try {
      const response = await fetch(
        `/api/conversations/${activeConversation.conversation_id}/messages/${forwardMessageId}/forward`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetConversationId: Number(forwardTargetId),
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Не удалось переслать сообщение");
      }

      setForwardMessageId(null);
      setForwardTargetId("");
    } catch (error) {
      console.error(error);
      setError(error.message || "Не удалось переслать сообщение");
    }
  };

  // =====================================
  // Отправка сообщения
  // =====================================

  const sendMessage = async (e) => {
    if (e) e.preventDefault();

    const content = messageText.trim();

    if ((!content && !selectedAttachment) || !activeConversation || sending) {
      return;
    }

    try {
      setSending(true);
      setError("");

      const formData = new FormData();
      formData.append("content", content);
      if (selectedAttachment) {
        formData.append("attachment", selectedAttachment);
      }

      const response = await fetch(
        `/api/conversations/${activeConversation.conversation_id}/messages`,
        {
          method: "POST",
          body: formData,
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Не удалось отправить сообщение");
      }

      resetComposer();
      lastTypingSentAtRef.current = 0;
      updateTypingStatus(false);

      shouldAutoScrollRef.current = true;

      await loadMessages(activeConversation.conversation_id);
      await loadConversations();
    } catch (error) {
      console.error(error);

      setError(error.message || "Ошибка отправки сообщения");
    } finally {
      setSending(false);
    }
  };

  // =====================================
  // Открытие существующего диалога
  // =====================================

  const openConversation = useCallback((conversation) => {
    updateTypingStatus(false);
    resetComposer();
    shouldAutoScrollRef.current = true;
    setActiveConversation(conversation);
    setMessages([]);
    setPeerTyping(false);
    setPeerLastSeen(null);
    setEditingMessageId(null);
    setForwardMessageId(null);
    setError("");
  }, [resetComposer, updateTypingStatus]);

  useEffect(() => {
    const requestedConversationId = Number(
      new URLSearchParams(window.location.search).get("conversation"),
    );
    if (
      !requestedConversationId ||
      Number(activeConversation?.conversation_id) === requestedConversationId
    ) {
      return;
    }

    const conversation = conversations.find(
      (item) => Number(item.conversation_id) === requestedConversationId,
    );
    if (conversation) {
      openConversation(conversation);
    }
  }, [conversations, activeConversation, openConversation]);

  useEffect(() => {
    const handleConversationSelect = (event) => {
      const conversation = conversations.find(
        (item) =>
          Number(item.conversation_id) ===
          Number(event.detail?.conversationId),
      );
      if (conversation) openConversation(conversation);
    };

    window.addEventListener(
      "matrix:open-conversation",
      handleConversationSelect,
    );
    return () =>
      window.removeEventListener(
        "matrix:open-conversation",
        handleConversationSelect,
      );
  }, [conversations, openConversation]);

  // =====================================
  // Возврат к списку диалогов
  // =====================================

  const backToConversations = () => {
    updateTypingStatus(false);
    resetComposer();
    shouldAutoScrollRef.current = true;
    setActiveConversation(null);
    setMessages([]);
    setPeerTyping(false);
    setPeerLastSeen(null);
    setEditingMessageId(null);
    setForwardMessageId(null);
    setError("");

    loadConversations();
  };

  // =====================================
  // Фильтрация диалогов
  // =====================================

  const filteredConversations = conversations.filter((conversation) => {
    const value = userSearch.toLowerCase();

    return (
      conversation.username.toLowerCase().includes(value) ||
      conversation.email.toLowerCase().includes(value)
    );
  });
  const pinnedMessage = messages.find((message) => message.is_pinned);
  const peerLastSeenAt = peerLastSeen ? new Date(peerLastSeen).getTime() : 0;
  const peerIsOnline =
    peerLastSeenAt > 0 && Date.now() - peerLastSeenAt < 30_000;

  // =====================================
  // JSX
  // =====================================

  return (
    <main className={styles.messagesPage}>
      <div className={styles.messagesPanel}>
        {/* Заголовок */}

        <div className={styles.messagesHeader}>
          <strong>Сообщения</strong>

          <span className={styles.onlineIndicator}>
            {messagesAuthStatus === "unauthenticated"
              ? "Требуется вход"
              : messagesAuthStatus === "checking"
                ? "Проверка..."
                : "Вы на связи"}
          </span>
        </div>

        {messagesAuthStatus === "unauthenticated" ? (
          <div className={styles.authPrompt} role="alert">
            <strong>Требуется вход</strong>
            <Link href="/LoginPage" className={styles.authLink}>
              Авторизоваться
            </Link>
          </div>
        ) : messagesAuthStatus === "error" ? (
          <div className={styles.authPrompt} role="alert">
            <strong>{error}</strong>
            <button
              type="button"
              className={styles.authLink}
              onClick={checkAuth}
            >
              Повторить проверку
            </button>
          </div>
        ) : (
          <div className={styles.chatLayout}>
            {/* ================================= */}
            {/* Меню сообщества */}
            {/* ================================= */}

            <nav className={styles.menuColumn} aria-label="Меню сообщества">
              {commuMenu.map(({ label, icon: Icon, href }) =>
                href ? (
                  <Link
                    key={label}
                    href={href}
                    className={styles.menuItem}
                    onClick={() => setActiveMenuItem(null)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                ) : (
                  <button
                    key={label}
                    type="button"
                    className={`${styles.menuItem} ${
                      activeMenuItem === label ? styles.menuItemActive : ""
                    }`}
                    onClick={() => setActiveMenuItem(label)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                ),
              )}
            </nav>

            {/* ================================= */}
            {/* Список диалогов и поиск пользователей */}
            {/* ================================= */}

            <div
              className={`${styles.conversationsList} ${
                activeConversation ? styles.conversationsListHidden : ""
              }`}
            >
              {/* Поиск пользователей */}

              <div className={styles.searchMessages}>
                <FiSearch />

                <input
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Найти пользователя..."
                />
              </div>

              {/* Результаты поиска */}

              {userSearch.trim().length >= 2 && (
                <div className={styles.searchResults}>
                  <div className={styles.searchResultsTitle}>
                    Результаты поиска
                  </div>

                  {searchLoading && (
                    <p className={styles.searchStatus}>Поиск...</p>
                  )}

                  {!searchLoading && searchResults.length === 0 && (
                    <p className={styles.searchStatus}>
                      Пользователи не найдены
                    </p>
                  )}

                  {searchResults.map((user) => (
                    <div key={user.id} className={styles.searchUser}>
                      <div className={styles.userAvatar}>
                        {user.username.charAt(0).toUpperCase()}
                      </div>

                      <div className={styles.conversationInfo}>
                        <strong>{user.username}</strong>
                        <span>{user.email}</span>
                      </div>

                      <button
                        type="button"
                        disabled={startingChat}
                        onClick={() => startConversation(user.id)}
                        className={styles.startChatButton}
                      >
                        {startingChat ? "..." : "Написать"}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Существующие диалоги */}

              <div className={styles.conversations}>
                {loadingConversations && conversations.length === 0 && (
                  <div className={styles.chatEmpty}>Загрузка диалогов...</div>
                )}

                {!loadingConversations &&
                  filteredConversations.length === 0 &&
                  userSearch.trim().length < 2 && (
                    <div className={styles.chatEmpty}>
                      <FiMessageCircle />

                      <strong>Диалогов пока нет</strong>

                      <span>
                        Найдите пользователя выше, чтобы начать общение
                      </span>
                    </div>
                  )}

                {filteredConversations.map((conversation) => (
                  <button
                    key={conversation.conversation_id}
                    type="button"
                    className={`${styles.conversationItem} ${
                      activeConversation?.conversation_id ===
                      conversation.conversation_id
                        ? styles.conversationItemActive
                        : ""
                    }`}
                    onClick={() => openConversation(conversation)}
                  >
                    <div className={styles.userAvatar}>
                      {conversation.username.charAt(0).toUpperCase()}
                    </div>

                    <div className={styles.conversationInfo}>
                      <strong>{conversation.username}</strong>

                      <span>
                        {conversation.last_message || conversation.email}
                      </span>
                    </div>

                    {conversation.unread_count > 0 && (
                      <span className={styles.unreadBadge}>
                        {conversation.unread_count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* ================================= */}
            {/* Окно переписки */}
            {/* ================================= */}

            {activeMenuItem && !activeConversation ? (
              /* Заглушка выбранного раздела меню */
              <div className={styles.menuPlaceholder}>
                <FiHelpCircle />

                <strong>{activeMenuItem}</strong>

                <span>
                  Раздел «{activeMenuItem}» скоро появится. Пока общайтесь в
                  мессенджере — выберите диалог слева.
                </span>
              </div>
            ) : activeConversation ? (
              <div className={styles.chatWindow}>
                {/* Собеседник */}

                <div className={styles.chatUserHeader}>
                  <button
                    type="button"
                    className={styles.backButton}
                    onClick={backToConversations}
                    aria-label="Назад к диалогам"
                  >
                    <FiArrowLeft />
                  </button>

                  <div className={styles.userAvatar}>
                    {activeConversation.username.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <strong>{activeConversation.username}</strong>
                    <span className={peerTyping ? styles.typingIndicator : ""}>
                      {peerTyping
                        ? "печатает..."
                        : peerIsOnline
                          ? "В сети"
                          : peerLastSeen
                            ? "Был(а) недавно"
                            : activeConversation.email}
                    </span>
                  </div>
                </div>

                {/* История сообщений */}

                {pinnedMessage && (
                  <button
                    type="button"
                    className={styles.pinnedBanner}
                    onClick={() =>
                      document
                        .getElementById(`message-${pinnedMessage.id}`)
                        ?.scrollIntoView({ behavior: "smooth", block: "center" })
                    }
                  >
                    <span>Закреплено</span>
                    <strong>
                      {pinnedMessage.content ||
                        pinnedMessage.attachments?.[0]?.filename ||
                        "Вложение"}
                    </strong>
                  </button>
                )}

                <div
                  className={styles.chatMessages}
                  onScroll={(event) => {
                    const element = event.currentTarget;
                    shouldAutoScrollRef.current =
                      element.scrollHeight -
                        element.scrollTop -
                        element.clientHeight <
                      80;
                  }}
                >
                  {loadingMessages && messages.length === 0 && (
                    <div className={styles.chatEmpty}>
                      Загрузка сообщений...
                    </div>
                  )}

                  {!loadingMessages && messages.length === 0 && (
                    <div className={styles.chatEmpty}>
                      <FiMessageCircle />

                      <strong>Начните общение</strong>

                      <span>Напишите первое сообщение пользователю</span>
                    </div>
                  )}

                  {messages.map((message) => (
                    <div
                      key={message.id}
                      id={`message-${message.id}`}
                      className={`${styles.messageRow} ${
                        message.is_mine ? styles.messageRowMine : ""
                      }`}
                    >
                      <div
                        className={styles.messageBubble}
                        onPointerDown={(event) => {
                          if (event.pointerType !== "touch") {
                            return;
                          }

                          clearMessageLongPress();
                          longPressTimerRef.current = window.setTimeout(() => {
                            longPressTimerRef.current = null;
                            openMessageActions(message.id);
                          }, 550);
                        }}
                        onPointerUp={clearMessageLongPress}
                        onPointerMove={clearMessageLongPress}
                        onPointerCancel={clearMessageLongPress}
                        onContextMenu={(event) => {
                          if (window.matchMedia("(hover: none)").matches) {
                            event.preventDefault();
                            openMessageActions(message.id);
                          }
                        }}
                      >
                        {message.is_forwarded && (
                          <span className={styles.forwardedLabel}>
                            Пересланное сообщение
                          </span>
                        )}

                        {editingMessageId === message.id ? (
                          <div className={styles.messageEditForm}>
                            <textarea
                              value={editingMessageText}
                              maxLength={10_000}
                              onChange={(event) =>
                                setEditingMessageText(event.target.value)
                              }
                              aria-label="Редактировать сообщение"
                            />
                            <button
                              type="button"
                              onClick={() => saveEditedMessage(message.id)}
                              disabled={!editingMessageText.trim()}
                            >
                              Сохранить
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMessageId(null);
                                setEditingMessageText("");
                              }}
                            >
                              Отмена
                            </button>
                          </div>
                        ) : (
                          <>
                            {message.content && <p>{message.content}</p>}

                            {message.attachments?.map((attachment) => {
                              const attachmentUrl = `/api/conversations/${activeConversation.conversation_id}/attachments/${attachment.id}`;
                              const isImage =
                                attachment.contentType?.startsWith("image/") &&
                                !attachment.contentType.includes("svg");

                              return (
                                <a
                                  key={attachment.id}
                                  className={styles.messageAttachment}
                                  href={attachmentUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  download={!isImage}
                                >
                                  {isImage ? (
                                    <Image
                                      src={attachmentUrl}
                                      alt={attachment.filename}
                                      width={280}
                                      height={240}
                                      unoptimized
                                      loading="lazy"
                                    />
                                  ) : (
                                    <FiPaperclip aria-hidden="true" />
                                  )}
                                  <span>
                                    {attachment.filename}
                                    <small>
                                      {(attachment.fileSize / (1024 * 1024)).toFixed(2)}{" "}
                                      МБ
                                    </small>
                                  </span>
                                </a>
                              );
                            })}

                            {message.reactions?.length > 0 && (
                              <div className={styles.reactionList}>
                                {message.reactions.map((reaction) => (
                                  <button
                                    key={reaction.emoji}
                                    type="button"
                                    className={`${styles.reactionChip} ${
                                      reaction.reactedByMe
                                        ? styles.reactionChipActive
                                        : ""
                                    }`}
                                    aria-pressed={reaction.reactedByMe}
                                    onClick={() =>
                                      toggleReaction(message.id, reaction.emoji)
                                    }
                                  >
                                    {reaction.emoji} {reaction.count}
                                  </button>
                                ))}
                              </div>
                            )}
                          </>
                        )}

                        <div className={styles.messageMetadata}>
                          {message.edited_at && (
                            <span className={styles.editedLabel}>изменено</span>
                          )}
                          <time>
                            {new Date(message.created_at).toLocaleTimeString(
                              "ru-RU",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </time>
                          {message.is_mine && (
                            <span
                              className={`${styles.messageStatus} ${
                                message.is_read ? styles.messageStatusRead : ""
                              }`}
                              aria-label={
                                message.is_read ? "Прочитано" : "Отправлено"
                              }
                              title={
                                message.is_read ? "Прочитано" : "Отправлено"
                              }
                            >
                              {message.is_read ? "✓✓" : "✓"}
                            </span>
                          )}
                        </div>
                      </div>

                      {editingMessageId !== message.id && (
                        <details
                          ref={(element) => {
                            if (element) {
                              messageActionRefs.current.set(message.id, element);
                            } else {
                              messageActionRefs.current.delete(message.id);
                            }
                          }}
                          className={styles.messageActions}
                        >
                          <summary aria-label="Действия с сообщением">
                            <FiMoreHorizontal aria-hidden="true" />
                          </summary>
                          <div className={styles.messageActionMenu}>
                            {message.is_mine && message.content && (
                              <>
                              <button
                                type="button"
                                onClick={(event) => {
                                  const actions = event.currentTarget.closest(
                                    "details",
                                  );
                                  if (actions) {
                                    actions.open = false;
                                  }
                                  setEditingMessageId(message.id);
                                  setEditingMessageText(message.content);
                                }}
                              >
                                <FiEdit2 aria-hidden="true" />
                                Изменить
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteMessage(message.id)}
                              >
                                <FiTrash2 aria-hidden="true" />
                                Удалить
                              </button>
                              </>
                            )}
                            <div className={styles.quickReactions}>
                              {emojiOptions.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  aria-label={`Поставить реакцию ${emoji}`}
                                  onClick={() =>
                                    toggleReaction(message.id, emoji)
                                  }
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => togglePinnedMessage(message)}
                            >
                              {message.is_pinned ? "Открепить" : "Закрепить"}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setForwardMessageId(message.id);
                                setForwardTargetId("");
                              }}
                            >
                              <FiCornerUpRight aria-hidden="true" />
                              Переслать
                            </button>
                          </div>
                        </details>
                      )}
                    </div>
                  ))}

                  <div ref={messagesEndRef} />
                </div>

                {/* Ошибка */}

                {error && <div className={styles.chatError}>{error}</div>}

                {forwardMessageId && (
                  <div className={styles.forwardDialog} role="dialog" aria-modal="true">
                    <div className={styles.forwardDialogHeader}>
                      <strong>Переслать сообщение</strong>
                      <button
                        type="button"
                        onClick={() => setForwardMessageId(null)}
                        aria-label="Закрыть"
                      >
                        <FiX />
                      </button>
                    </div>
                    <select
                      value={forwardTargetId}
                      onChange={(event) => setForwardTargetId(event.target.value)}
                      aria-label="Выберите диалог"
                    >
                      <option value="">Выберите диалог</option>
                      {conversations
                        .filter(
                          (conversation) =>
                            conversation.conversation_id !==
                            activeConversation.conversation_id,
                        )
                        .map((conversation) => (
                          <option
                            key={conversation.conversation_id}
                            value={conversation.conversation_id}
                          >
                            {conversation.username}
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      className={styles.forwardConfirm}
                      disabled={!forwardTargetId}
                      onClick={forwardMessage}
                    >
                      Переслать
                    </button>
                  </div>
                )}

                {/* Форма отправки сообщения */}

                <form className={styles.chatInput} onSubmit={sendMessage}>
                  <div className={styles.composerToolbar}>
                    <button
                      type="button"
                      className={styles.composerTool}
                      onClick={() => setEmojiPickerOpen((open) => !open)}
                      aria-label="Вставить эмодзи"
                      aria-expanded={emojiPickerOpen}
                    >
                      <FiSmile />
                    </button>
                    <button
                      type="button"
                      className={styles.composerTool}
                      onClick={() => attachmentInputRef.current?.click()}
                      aria-label="Прикрепить файл"
                    >
                      <FiPaperclip />
                    </button>
                    <input
                      ref={attachmentInputRef}
                      className={styles.fileInput}
                      type="file"
                      onChange={handleAttachmentSelect}
                      disabled={sending}
                    />
                  </div>

                  {emojiPickerOpen && (
                    <div className={styles.emojiPicker}>
                      {emojiOptions.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => insertEmoji(emoji)}
                          aria-label={`Вставить ${emoji}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}

                  {selectedAttachment && (
                    <div className={styles.attachmentPreview}>
                      <FiPaperclip aria-hidden="true" />
                      <span>
                        {selectedAttachment.name}
                        <small>
                          {(selectedAttachment.size / (1024 * 1024)).toFixed(2)}{" "}
                          МБ
                        </small>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedAttachment(null);
                          if (attachmentInputRef.current) {
                            attachmentInputRef.current.value = "";
                          }
                        }}
                        aria-label="Убрать вложение"
                      >
                        <FiX />
                      </button>
                    </div>
                  )}

                  <div className={styles.composerInputRow}>
                    <textarea
                      ref={composerRef}
                      value={messageText}
                      onChange={handleComposerChange}
                      onKeyDown={handleComposerKeyDown}
                      onBlur={() => updateTypingStatus(false)}
                      placeholder="Напишите сообщение..."
                      disabled={sending}
                      maxLength={10_000}
                      rows={1}
                      aria-label="Сообщение"
                    />

                    <button
                      type="submit"
                      className={styles.sendButton}
                      disabled={
                        sending || (!messageText.trim() && !selectedAttachment)
                      }
                      aria-label="Отправить сообщение"
                    >
                      <FiSend />
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className={styles.chatEmpty}>
                <FiMessageCircle />

                <strong>Выберите диалог</strong>

                <span>
                  Выберите пользователя слева или найдите нового собеседника
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
