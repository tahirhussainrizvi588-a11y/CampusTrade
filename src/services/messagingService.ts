import { assertSupabaseConfigured, isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import type { Conversation, Message } from '@/src/types/database';

const CONVERSATION_SELECT = `
  *,
  product:products(id, title, price, listing_type, status, product_images(id, product_id, storage_path, image_url, display_order, created_at)),
  buyer:profiles!buyer_id(id, full_name, avatar_url, verification_status),
  seller:profiles!seller_id(id, full_name, avatar_url, verification_status)
`;

export async function getOrCreateConversation(payload: {
  productId: string | null;
  buyerId: string;
  sellerId: string;
}): Promise<Conversation> {
  assertSupabaseConfigured();

  let existingQuery = supabase
    .from('conversations')
    .select(CONVERSATION_SELECT)
    .eq('buyer_id', payload.buyerId)
    .eq('seller_id', payload.sellerId);

  if (payload.productId) {
    existingQuery = existingQuery.eq('product_id', payload.productId);
  } else {
    existingQuery = existingQuery.is('product_id', null);
  }

  const { data: existing, error: findErr } = await existingQuery.maybeSingle();
  if (findErr) throw findErr;
  if (existing) return existing as Conversation;

  const { data: created, error: createErr } = await supabase
    .from('conversations')
    .insert({
      product_id: payload.productId,
      buyer_id: payload.buyerId,
      seller_id: payload.sellerId,
    })
    .select(CONVERSATION_SELECT)
    .single();
  if (createErr) throw createErr;
  return created as Conversation;
}

export async function fetchConversations(userId: string): Promise<Conversation[]> {
  if (!isSupabaseConfigured) return [];

  const { data, error } = await supabase
    .from('conversations')
    .select(CONVERSATION_SELECT)
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('last_message_at', { ascending: false });

  if (error) throw error;

  const conversations = (data ?? []) as Conversation[];
  if (conversations.length === 0) return [];

  // Fetch unread message counts per conversation for messages not sent by current user
  const convIds = conversations.map((c) => c.id);
  const { data: unreadRows } = await supabase
    .from('messages')
    .select('conversation_id')
    .in('conversation_id', convIds)
    .neq('sender_id', userId)
    .eq('is_read', false);

  const countMap = new Map<string, number>();
  for (const row of unreadRows ?? []) {
    const cid = row.conversation_id as string;
    countMap.set(cid, (countMap.get(cid) ?? 0) + 1);
  }

  return conversations.map((conv) => ({
    ...conv,
    unread_count: countMap.get(conv.id) ?? 0,
  }));
}

export async function fetchTotalUnreadMessages(userId: string): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const { count, error } = await supabase
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .neq('sender_id', userId)
    .eq('is_read', false);
  if (error) return 0;
  return count ?? 0;
}

export async function fetchMessages(conversationId: string): Promise<Message[]> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Message[];
}

export async function sendMessage(
  conversationId: string,
  senderId: string,
  content: string
): Promise<Message> {
  assertSupabaseConfigured();
  const { data, error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: content.trim(),
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as Message;
}

export async function markConversationAsRead(
  conversationId: string,
  currentUserId: string
): Promise<void> {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase
    .from('messages')
    .update({ is_read: true })
    .eq('conversation_id', conversationId)
    .neq('sender_id', currentUserId)
    .eq('is_read', false);
  if (error) throw error;
}
