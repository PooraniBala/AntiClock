/**
 * Comment thread component — embeddable on any record (COMM-10).
 * Supports @mention autocomplete via simple pattern detection.
 */
import React, { useState, useRef } from 'react';
import { cn } from '../../../lib/cn';
import {
  useComments,
  useCreateComment,
  useDeleteComment,
} from '../hooks/use-comms';
import type { Comment } from '../api/comms-api';

interface CommentThreadProps {
  entityType: string;
  entityId: string;
  /** Optional list of users for @mention autocomplete */
  users?: { id: string; name: string; email: string }[];
}

function formatRelativeTime(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(dateStr).toLocaleDateString();
}

interface MentionSuggestion {
  id: string;
  name: string;
  email: string;
}

export function CommentThread({
  entityType,
  entityId,
  users = [],
}: CommentThreadProps): React.ReactElement {
  const [body, setBody] = useState('');
  const [mentionQuery, setMentionQuery] = useState('');
  const [showMentions, setShowMentions] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: comments = [], isLoading } = useComments(entityType, entityId);
  const createComment = useCreateComment(entityType, entityId);
  const deleteComment = useDeleteComment(entityType, entityId);

  // Filter mention candidates
  const mentionSuggestions: MentionSuggestion[] = mentionQuery
    ? users.filter(
        (u) =>
          u.name.toLowerCase().includes(mentionQuery.toLowerCase()) ||
          u.email.toLowerCase().includes(mentionQuery.toLowerCase())
      )
    : [];

  const handleBodyChange = (e: React.ChangeEvent<HTMLTextAreaElement>): void => {
    const val = e.target.value;
    setBody(val);

    // Check for @mention trigger
    const match = val.match(/@(\w*)$/);
    if (match) {
      setMentionQuery(match[1]);
      setShowMentions(true);
    } else {
      setShowMentions(false);
      setMentionQuery('');
    }
  };

  const insertMention = (user: MentionSuggestion): void => {
    const newBody = body.replace(/@\w*$/, `@${user.email.split('@')[0]} `);
    setBody(newBody);
    setShowMentions(false);
    setMentionQuery('');
    textareaRef.current?.focus();
  };

  const handleSubmit = (): void => {
    if (!body.trim()) return;
    createComment.mutate(
      { body: body.trim(), entityType, entityId },
      {
        onSuccess: () => setBody(''),
      }
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>): void => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="space-y-4" data-testid="comment-thread">
      {/* Comment list */}
      {isLoading && (
        <div className="flex justify-center py-4">
          <span className="loading loading-spinner loading-sm" />
        </div>
      )}

      {!isLoading && comments.length === 0 && (
        <p className="text-sm text-gray-400 text-center py-4" data-testid="no-comments">
          No comments yet. Be the first to comment.
        </p>
      )}

      <div className="space-y-3">
        {comments.map((comment: Comment) => (
          <div
            key={comment.id}
            data-testid={`comment-${comment.id}`}
            className="flex gap-3"
          >
            <div className="w-8 h-8 rounded-full bg-[#507d2a] text-white flex items-center justify-center text-sm font-bold flex-shrink-0">
              {comment.authorId ? comment.authorId[0].toUpperCase() : '?'}
            </div>
            <div className="flex-1 bg-base-200 rounded-xl px-4 py-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-gray-500">
                  {formatRelativeTime(comment.createdAt)}
                </span>
                <button
                  data-testid={`delete-comment-${comment.id}`}
                  className="text-xs text-red-400 hover:text-red-600"
                  onClick={() => deleteComment.mutate(comment.id)}
                >
                  Delete
                </button>
              </div>
              <p className="text-sm whitespace-pre-wrap">{comment.body}</p>
            </div>
          </div>
        ))}
      </div>

      {/* New comment input */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          data-testid="comment-input"
          className="textarea textarea-bordered w-full resize-none text-sm"
          rows={3}
          placeholder="Write a comment... Use @username to mention someone (Ctrl+Enter to submit)"
          value={body}
          onChange={handleBodyChange}
          onKeyDown={handleKeyDown}
        />

        {/* @mention autocomplete */}
        {showMentions && mentionSuggestions.length > 0 && (
          <div
            data-testid="mention-autocomplete"
            className="absolute bottom-full left-0 mb-1 w-64 bg-base-100 border border-base-300 rounded-lg shadow-lg z-10"
          >
            {mentionSuggestions.slice(0, 5).map((user) => (
              <button
                key={user.id}
                data-testid={`mention-suggestion-${user.id}`}
                className="w-full text-left px-3 py-2 hover:bg-base-200 text-sm"
                onClick={() => insertMention(user)}
              >
                <span className="font-medium">{user.name}</span>
                <span className="text-gray-400 ml-1">{user.email}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex justify-end mt-2">
          <button
            data-testid="submit-comment-btn"
            className={cn('btn btn-sm', body.trim() ? 'btn-primary bg-[#507d2a] border-[#507d2a]' : 'btn-disabled')}
            disabled={!body.trim() || createComment.isPending}
            onClick={handleSubmit}
          >
            {createComment.isPending ? (
              <span className="loading loading-spinner loading-xs" />
            ) : (
              'Post'
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
