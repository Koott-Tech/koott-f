"use client";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "../../../contexts/AuthContext";
import { messagesApi } from "../../../lib/backendApi";
import { useNotification } from "../../../contexts/NotificationContext";
import { RiArrowLeftLine, RiChat3Line, RiSendPlane2Line, RiUserLine } from "@remixicon/react";
import { Button } from "@/components/board/base/buttons/button";
import { EmptyState } from "@/components/admin/kit";
import { CARD, FIELD, KitPage, PageSpinner } from "@/components/admin/kit/pageUi";
import { useRouter } from "next/navigation";

export default function PsychologistMessagesPage() {
  const { user } = useAuth();
  const { showError } = useNotification();
  const router = useRouter();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState(null);
  const [showChatScreen, setShowChatScreen] = useState(false);
  const messagesEndRef = useRef(null);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    // Only load once when component first mounts
    if (!hasLoadedRef.current) {
      loadConversations();
      hasLoadedRef.current = true;
    }
  }, []);

  // Focus on input when conversation is selected
  useEffect(() => {
    if (selectedConversation) {
      // Focus on the input field after a short delay
      setTimeout(() => {
        const input = document.querySelector('input[type="text"]');
        if (input) {
          input.focus();
        }
      }, 100);
    }
  }, [selectedConversation]);

  useEffect(() => {
    if (selectedConversation) {
      loadMessages(selectedConversation.id);
    }
  }, [selectedConversation]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const loadConversations = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await messagesApi.getConversations();
      console.log('Psychologist conversations response:', response);
      
      // Handle both response formats
      let conversationsData = [];
      if (response.success && response.message && response.message.conversations) {
        conversationsData = response.message.conversations;
      } else if (response.data && response.data.conversations) {
        conversationsData = response.data.conversations;
      } else if (Array.isArray(response)) {
        conversationsData = response;
      }
      
      console.log('Parsed conversations:', conversationsData);
      // Deduplicate conversations by ID to avoid double listing
      const seenIds = new Set();
      const uniqueConversations = (conversationsData || []).filter((c) => {
        const id = c?.id;
        if (!id) return true; // keep if id is missing to avoid dropping data
        if (seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
      });
      setConversations(uniqueConversations);
    } catch (err) {
      console.error('Error loading conversations:', err);
      setError(err.message);
      showError(`Failed to load conversations: ${err.message}`, 'Load Error');
    } finally {
      setIsLoading(false);
    }
  };

  const loadMessages = async (conversationId) => {
    // Prevent loading messages for the same conversation
    if (messages.length > 0 && messages[0]?.conversation_id === conversationId) {
      console.log('Messages already loaded for conversation:', conversationId);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      
      const response = await messagesApi.getMessages(conversationId);
      console.log('Messages API response:', response);
      
      const messagesData = response.data?.messages || response.message?.messages || [];
      console.log('Parsed messages:', messagesData);
      
      // Ensure we have valid messages
      const validMessages = messagesData.filter(message => message && message.id);
      console.log('Valid messages:', validMessages);
      
      setMessages(validMessages);
      
      // Mark messages as read (non-blocking)
      messagesApi.markAsRead(conversationId).catch(err => 
        console.error('Failed to mark messages as read:', err)
      );
    } catch (err) {
      console.error('Error loading messages:', err);
      setError(err.message);
      setMessages([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedConversation) return;

    try {
      setIsSending(true);
      const response = await messagesApi.sendMessage(selectedConversation.id, {
        content: newMessage.trim(),
        messageType: 'text'
      });

      console.log('Send message response:', response);

      // Add new message to the list - handle both response formats
      let newMessageData = null;
      if (response.success && response.message && response.message.message) {
        newMessageData = response.message.message;
      } else if (response.data && response.data.message) {
        newMessageData = response.data.message;
      } else if (response.message) {
        newMessageData = response.message;
      }

      if (newMessageData) {
        console.log('Adding new message to UI:', newMessageData);
        setMessages(prev => [...prev, newMessageData]);
        setNewMessage("");
      } else {
        console.error('Could not extract message data from response:', response);
        setError('Message sent but could not update UI. Please refresh.');
      }

      // Update conversation in list
      setConversations(prev => 
        prev.map(conv => 
          conv.id === selectedConversation.id 
            ? { ...conv, last_message_at: new Date().toISOString() }
            : conv
        )
      );
    } catch (err) {
      console.error('Error sending message:', err);
      setError(err.message);
    } finally {
      setIsSending(false);
    }
  };

  const handleInputChange = (e) => {
    setNewMessage(e.target.value);
  };

  const handleConversationSelect = (conversation) => {
    setSelectedConversation(conversation);
    // Show chat screen when conversation is selected
    setShowChatScreen(true);
  };

  const handleBackToConversations = () => {
    // Go back to conversation list
    setShowChatScreen(false);
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatTimeSlot = (timeStr) => {
    if (!timeStr || typeof timeStr !== 'string') return '';
    const parts = timeStr.trim().split(':');
    const hour = parseInt(parts[0], 10);
    const minute = parts[1] ? parseInt(parts[1], 10) : 0;
    if (Number.isNaN(hour)) return '';
    const d = new Date(2000, 0, 1, hour, minute);
    return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getConversationName = (conversation) => {
    return `${conversation.client?.first_name} ${conversation.client?.last_name}`;
  };

  const getConversationSubtitle = (conversation) => {
    const session = conversation.session;
    if (!session?.scheduled_date) return '—';
    const dateStr = formatDate(session.scheduled_date);
    const timeStr = session.scheduled_time ? formatTimeSlot(session.scheduled_time) : '';
    return timeStr ? `${dateStr}, ${timeStr}` : dateStr;
  };

  if (isLoading) {
    return (
      <KitPage>
        <PageSpinner label="Loading messages" />
      </KitPage>
    );
  }

  if (error) {
    return (
      <KitPage>
        <div className={CARD}>
          <EmptyState icon={RiChat3Line} message={`Something went wrong. ${error}`} />
        </div>
      </KitPage>
    );
  }

  const getInitials = (conversation) => {
    const first = conversation.client?.first_name?.charAt(0) || '';
    const last = conversation.client?.last_name?.charAt(0) || '';
    return (first + last).toUpperCase() || '?';
  };

  const getRelativeTime = (timestamp) => {
    if (!timestamp) return '';
    const d = new Date(timestamp);
    const now = new Date();
    const diffMs = now - d;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m`;
    if (diffHours < 24) return `${diffHours}h`;
    if (diffDays < 7) return `${diffDays}d`;
    return formatDate(timestamp);
  };

  return (
    <KitPage
      title="Messages"
      maxWidth="max-w-[960px]"
      actions={showChatScreen ? (
        <Button variant="secondary" size="small" leadingIcon={RiArrowLeftLine} onClick={handleBackToConversations}>
          Back
        </Button>
      ) : null}
    >
      {/* Conversations List */}
      <div className={`${showChatScreen ? 'hidden' : 'block'}`}>
        {isLoading ? (
          <PageSpinner className="py-16" />
        ) : conversations.length === 0 ? (
          <div className={CARD}>
            <EmptyState icon={RiChat3Line} message="No conversations yet. When clients message you, they’ll appear here." />
          </div>
        ) : (
          <div className={`${CARD} overflow-hidden`}>
            <div className="border-b border-separator-border px-4 py-3">
              <p className="text-caption-1-medium text-text-secondary">{conversations.length} conversation{conversations.length !== 1 ? 's' : ''}</p>
            </div>
            <ul className="divide-y divide-separator-border">
              {conversations.map((conversation) => {
                const isSelected = selectedConversation?.id === conversation.id;
                return (
                  <li key={conversation.id}>
                    <button
                      type="button"
                      onClick={() => handleConversationSelect(conversation)}
                      className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 ${
                        isSelected
                          ? 'bg-accent-50'
                          : 'hover:bg-background-secondary-default'
                      }`}
                    >
                      <div className={`flex size-10 shrink-0 items-center justify-center rounded-full text-body-medium ${
                        isSelected ? 'bg-accent-700 text-text-white' : 'bg-background-tertiary-default text-text-secondary'
                      }`}>
                        {getInitials(conversation)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-body-medium text-text-primary">
                          {getConversationName(conversation)}
                        </p>
                        <p className="truncate text-caption-1-regular text-text-secondary">
                          {getConversationSubtitle(conversation)}
                        </p>
                      </div>
                      <span className="shrink-0 text-caption-1-regular tabular-nums text-text-tertiary">
                        {getRelativeTime(conversation.last_message_at)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      {/* Chat Screen - Full Height WhatsApp Style */}
      {showChatScreen && selectedConversation && (
        <div className="fixed inset-0 z-50 flex flex-col bg-background-full" style={{ height: '100vh' }}>
          {/* Chat Header */}
          <div className="flex shrink-0 items-center gap-2 border-b border-separator-border bg-background-full px-3 py-3 sm:gap-3 sm:px-4">
            <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowLeftLine} aria-label="Back to conversations" onClick={handleBackToConversations} />
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-50 text-accent-700">
              <RiUserLine className="size-5" aria-hidden />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-body-semibold text-text-primary">
                {getConversationName(selectedConversation)}
              </h2>
              <p className="truncate text-caption-1-regular text-text-secondary">
                Session: {formatDate(selectedConversation.session?.scheduled_date)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2 text-caption-1-medium text-status-completed-text">
              <span className="size-2 rounded-full bg-status-completed-dot" aria-hidden />
              Active
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-background-secondary-default p-4">
            {isLoading ? (
              <PageSpinner className="py-4" />
            ) : messages.length === 0 ? (
              <EmptyState icon={RiChat3Line} message={`Start a conversation. Type a message below to begin chatting with ${getConversationName(selectedConversation)}`} />
            ) : (
              messages
                .filter(message => message && message.id)
                .map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${
                      (message?.sender_type || '') === user?.role ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-xl px-3.5 py-2 lg:max-w-md ${
                        (message?.sender_type || '') === user?.role
                          ? 'bg-accent-700 text-text-white'
                          : 'border border-separator-border bg-background-full text-text-primary'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-body-regular">{message?.content || 'Message content unavailable'}</p>
                      <p className="mt-1 text-caption-2-regular opacity-70">
                        {formatTime(message?.created_at)}
                      </p>
                    </div>
                  </div>
                ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input - Fixed at Bottom */}
          <div className="shrink-0 border-t border-separator-border bg-background-full p-3 sm:p-4">
            <form onSubmit={handleSendMessage} className="flex items-center gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={handleInputChange}
                aria-label="Message"
                placeholder={`Type a message to ${getConversationName(selectedConversation)}...`}
                className={`${FIELD} flex-1`}
              />
              <Button
                type="submit"
                iconOnly
                leadingIcon={RiSendPlane2Line}
                aria-label="Send"
                disabled={!newMessage.trim() || isSending}
              />
            </form>
          </div>
        </div>
      )}
    </KitPage>
  );
}
