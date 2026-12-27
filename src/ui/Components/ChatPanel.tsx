
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import API, { URL_PATH, getMatchWebSocketUrl } from "../../common/API";
import { useAuth } from "../../context/AuthContext";
import { colors } from "../../common/Colors";

interface ChatMessage {
  _id: string;
  message: string;
  matchId: string;
  userId: string | { name: string };
  createdAt: string;
}

interface ChatResponse {
  success: boolean;
  messages: ChatMessage[];
}

interface SendChatResponse {
  success: boolean;
  message: ChatMessage;
}

interface ChatEvent {
  type: string;
  message?: ChatMessage;
}

interface ChatPanelProps {
  matchId: string;
  currentSeq: number;
}

export default function ChatPanel({
  matchId,
  currentSeq,
}: ChatPanelProps) {
  const { isAuthenticated } = useAuth();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  // Load previous chat messages
  useEffect(() => {
    let isActive = true;

    const fetchMessages = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await API<ChatResponse>(
          "GET",
          URL_PATH.ChatMessages(matchId)
        );

        if (isActive) {
          setMessages(response.messages || []);
        }
      } catch (err) {
        console.error("Unable to load chat:", err);

        if (isActive) {
          setError("Unable to load chat messages.");
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    void fetchMessages();

    return () => {
      isActive = false;
    };
  }, [matchId]);

  // Connect to WebSocket for live chat updates
  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let isActive = true;

    const connect = () => {
      if (!isActive) return;

      socket = new WebSocket(
        getMatchWebSocketUrl(matchId, currentSeq)
      );

      socket.onmessage = (event) => {
        try {
          const data: ChatEvent = JSON.parse(event.data);

          if (data.type === "chat" && data.message) {
            setMessages((previous) => {
              if (
                previous.some(
                  (item) => item._id === data.message!._id
                )
              ) {
                return previous;
              }

              return [...previous, data.message!].slice(-100);
            });
          }
        } catch (err) {
          console.error("Invalid WebSocket message:", err);
        }
      };

      socket.onclose = () => {
        if (isActive) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      isActive = false;
      clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [matchId]);

  // Scroll to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Send a new chat message
  const handleSendMessage = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const message = newMessage.trim();

    if (!message || sending) return;

    try {
      setSending(true);
      setError("");

      const response = await API<SendChatResponse>(
        "POST",
        URL_PATH.SendChatMessage,
        { matchId, message }
      );

      if (response.message) {
        setMessages((previous) => {
          if (
            previous.some(
              (item) => item._id === response.message._id
            )
          ) {
            return previous;
          }

          return [...previous, response.message].slice(-100);
        });
      }

      setNewMessage("");
    } catch (err: any) {
      console.error("Unable to send message:", err);

      setError(
        err.response?.data?.message ||
          "Unable to send message. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  const getUserName = (userId: ChatMessage["userId"]) => {
    return typeof userId === "object"
      ? userId.name
      : "Player";
  };

  return (
    <section
      className="mt-8 rounded-2xl border p-5 shadow-sm"
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
      }}
    >
      {/* Header */}
      <div className="mb-5">
        <div className="flex items-center justify-between">
          <h2
            className="text-xl font-bold"
            style={{ color: colors.textPrimary }}
          >
            Live Match Chat
          </h2>

          <span
            className="rounded-full px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: "#FEE2E2",
              color: colors.danger,
            }}
          >
            LIVE
          </span>
        </div>

        <p
          className="mt-1 text-sm"
          style={{ color: colors.textSecondary }}
        >
          Discuss the match with other cricket fans.
        </p>
      </div>

      {/* Messages Container */}
      <div
        className="h-80 space-y-4 overflow-y-auto rounded-xl p-4"
        style={{
          backgroundColor: colors.surfaceSecondary,
          scrollbarWidth: "thin",
          scrollbarColor: `${colors.disabled} transparent`,
        }}
      >
        {loading ? (
          <p
            className="text-center text-sm"
            style={{ color: colors.textSecondary }}
          >
            Loading messages...
          </p>
        ) : messages.length === 0 ? (
          <p
            className="text-center text-sm"
            style={{ color: colors.textSecondary }}
          >
            No messages yet. Start the conversation!
          </p>
        ) : (
          messages.map((item) => (
            <div
              key={item._id}
              className="rounded-lg p-3"
              style={{
                backgroundColor: colors.surface,
                border: `1px solid ${colors.border}`,
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="text-sm font-semibold"
                  style={{ color: colors.accent }}
                >
                  {getUserName(item.userId)}
                </span>

                <span
                  className="text-xs"
                  style={{ color: colors.textMuted }}
                >
                  {new Date(item.createdAt).toLocaleTimeString()}
                </span>
              </div>

              <p
                className="mt-1 break-words text-sm leading-6"
                style={{ color: colors.textPrimary }}
              >
                {item.message}
              </p>
            </div>
          ))
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error Message */}
      {error && (
        <p
          className="mt-3 rounded-lg p-3 text-sm"
          style={{
            backgroundColor: "#FEF2F2",
            color: colors.danger,
          }}
        >
          {error}
        </p>
      )}

      {/* Authenticated User */}
      {isAuthenticated ? (
        <form
          onSubmit={handleSendMessage}
          className="mt-4 flex gap-2"
        >
          <input
            type="text"
            value={newMessage}
            onChange={(event) => setNewMessage(event.target.value)}
            placeholder="Write a message..."
            maxLength={500}
            className="min-w-0 flex-1 rounded-lg border px-4 py-3 text-sm outline-none transition"
            style={{
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.textPrimary,
            }}
          />

          <button
            type="submit"
            disabled={sending || !newMessage.trim()}
            className="rounded-lg px-5 py-3 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
            style={{
              backgroundColor: colors.accent,
            }}
          >
            {sending ? "Sending..." : "Send"}
          </button>
        </form>
      ) : (
        <div
          className="mt-4 rounded-lg p-4 text-center"
          style={{ backgroundColor: colors.surfaceSecondary }}
        >
          <p
            className="text-sm"
            style={{ color: colors.textSecondary }}
          >
            Login to join the conversation.
          </p>

          <Link
            to="/login"
            className="mt-2 inline-block font-semibold hover:underline"
            style={{ color: colors.accent }}
          >
            Login
          </Link>
        </div>
      )}
    </section>
  );
}
