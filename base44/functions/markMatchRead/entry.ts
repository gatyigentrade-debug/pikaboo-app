import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

/**
 * Marks all unread messages in a match where the current user is the recipient
 * as read, and resets the current user's Match.unread_count to 0.
 *
 * Called from ChatView when the user opens a conversation.
 */
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { match_id } = await req.json().catch(() => ({}));
    if (!match_id) return Response.json({ error: 'match_id is required' }, { status: 400 });

    // Mark all unread messages where the current user is the recipient as read
    await base44.asServiceRole.entities.Message.updateMany(
      { match_id, recipient_id: user.id, read: false },
      { $set: { read: true } }
    );

    // Reset the current user's match unread_count to 0
    await base44.asServiceRole.entities.Match.updateMany(
      { id: match_id, created_by_id: user.id },
      { $set: { unread_count: 0 } }
    );

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}