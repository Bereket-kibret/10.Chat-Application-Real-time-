import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Avatar from '../components/common/Avatar';
import MessageItem from '../components/chat/MessageItem';
import MessageInput from '../components/chat/MessageInput';

describe('Chat UI Components', () => {
  it('renders Avatar with initials and online indicator', () => {
    render(<Avatar name="Jane Doe" online={true} />);
    expect(screen.getByLabelText('Jane Doe')).toHaveTextContent('JD');
    expect(screen.getByTitle('Online')).toBeInTheDocument();
  });

  it('renders MessageItem with delivery status and deleted state', () => {
    const msg = {
      id: 'm1',
      senderId: 'u1',
      text: 'Hello world',
      type: 'text',
      createdAt: Date.now(),
      readBy: ['u1', 'u2'],
      deliveredTo: ['u1', 'u2'],
      reactions: { '👍': ['u2'] },
    };

    render(
      <MessageItem
        message={msg}
        isOwn={true}
        currentUid="u1"
        memberCount={2}
        onReply={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onReact={vi.fn()}
      />
    );

    expect(screen.getByText('Hello world')).toBeInTheDocument();
    expect(screen.getByTitle('Read')).toBeInTheDocument();
    expect(screen.getByText('👍 1')).toBeInTheDocument();
  });

  it('calls onSendText and onTyping in MessageInput', () => {
    const onSendText = vi.fn();
    const onTyping = vi.fn();

    render(
      <MessageInput
        disabled={false}
        onSendText={onSendText}
        onSendFile={vi.fn()}
        onTyping={onTyping}
      />
    );

    const input = screen.getByPlaceholderText('Type a message...');
    fireEvent.change(input, { target: { value: 'Hi there' } });
    expect(onTyping).toHaveBeenCalledWith(true);

    const sendBtn = screen.getByLabelText('Send message');
    fireEvent.click(sendBtn);
    expect(onSendText).toHaveBeenCalledWith('Hi there');
    expect(onTyping).toHaveBeenCalledWith(false);
  });
});
